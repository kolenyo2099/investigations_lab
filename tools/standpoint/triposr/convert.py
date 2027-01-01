"""Turns TripoSR (MIT, Stability AI and Tripo AI) into the two files that ../shape-worker.js runs in the browser.

  picture.onnx   picture [1, 3, 512, 512], 0 to 1, grey around the thing  ->  planes [3, 40, 64, 64]
  spots.onnx     spots [n, 120], what the planes say about n spots        ->  inside [n], above 0 within the thing

  python convert.py TRIPOSR WEIGHTS OUT [bits]

TRIPOSR: a copy of github.com/VAST-AI-Research/TripoSR. WEIGHTS: a folder with config.yaml and model.ckpt of huggingface.co/stabilityai/TripoSR, and
config.json of huggingface.co/facebook/dino-vitb16. bits: 4 (the one that is used), 8, 16 or 32. Needs torch, transformers 4.35, onnx, omegaconf, einops.

Nothing about the model is changed but the size of its numbers. What does not depend on the picture (the first look of the planes at themselves, the
places of the picture tokens, the scaling of the colours) is worked out here once. Colours are left out: the page never shows a guess as if it were seen.
"""
import json, math, os, sys, types
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np, onnx, torch
from onnx import helper as H, numpy_helper as NH, TensorProto as TP

POOL = ThreadPoolExecutor(os.cpu_count())
INSIDE, BIAS = 25.0, -1.0  # where TripoSR draws its surface, and what it adds to a density before exp()


def original(code, weights):
    """the model as its makers wrote it. Without model.ckpt it gets random numbers, to test this script"""
    for name in ("torchmcubes", "rembg", "imageio", "trimesh"):  # only needed to cut out pictures and to write files
        try: __import__(name)
        except ImportError: sys.modules[name] = types.ModuleType(name)
    if not hasattr(sys.modules["torchmcubes"], "marching_cubes"): sys.modules["torchmcubes"].marching_cubes = None
    sys.path.insert(0, str(code)); from omegaconf import OmegaConf; from tsr.models.tokenizers import image; from tsr.system import TSR
    image.hf_hub_download = lambda repo_id, filename: str(Path(weights) / filename)
    cfg = OmegaConf.load(Path(weights) / "config.yaml"); OmegaConf.resolve(cfg); torch.manual_seed(1); model = TSR(cfg).eval(); ckpt = Path(weights) / "model.ckpt"
    if ckpt.exists(): model.load_state_dict(torch.load(ckpt, map_location="cpu", weights_only=True))
    return model


class Graph:
    def __init__(self, real): self.nodes, self.init, self.n, self.real, self.kept = [], [], 0, real, {}
    def name(self, what): self.n += 1; return f"{what}_{self.n}"
    def const(self, a, what="c", kind=None):
        a = a.detach().numpy() if isinstance(a, torch.Tensor) else np.asarray(a); a = a.astype(kind or (self.real if a.dtype.kind == "f" else a.dtype)); key = (a.dtype.str, a.shape, a.tobytes()) if a.size < 64 else len(self.init)
        if key not in self.kept: self.kept[key] = self.name(what); self.init.append(NH.from_array(np.ascontiguousarray(a), self.kept[key]))
        return self.kept[key]
    def op(self, kind, *inputs, outs=1, domain="", **attrs): o = [self.name(kind.lower()) for _ in range(outs)]; self.nodes.append(H.make_node(kind, list(inputs), o, name=o[0], domain=domain, **attrs)); return o[0] if outs == 1 else o
    def shape(self, x, *dims): return self.op("Reshape", x, self.const(np.array(dims, np.int64)))
    def save(self, path, inputs, outputs, about):
        for (n, _, _), o in zip(outputs, self.out): self.nodes.append(H.make_node("Cast", [o], [n], to=TP.FLOAT))
        g = H.make_graph(self.nodes, path.stem, [H.make_tensor_value_info(*i) for i in inputs], [H.make_tensor_value_info(*o) for o in outputs], self.init)
        m = H.make_model(g, opset_imports=[H.make_opsetid("", 20), H.make_opsetid("com.microsoft", 1)], producer_name="standpoint/triposr/convert.py", ir_version=10); m.doc_string = about; onnx.checker.check_model(m, full_check=False) if self.real == np.float32 else None; onnx.save(m, path)


def small(W, bits, block=32, part=8192):
    """W: outputs x inputs. Each run of 32 numbers becomes whole numbers of few bits and one scale, the one that fits the run best"""
    n, k = W.shape; b = math.ceil(k / block); X = torch.zeros(n, b * block); X[:, :k] = W; X = X.reshape(-1, block); half = 2 ** (bits - 1); cuts = torch.linspace(1, .55, 16).tolist() if bits == 4 else [1, .97]
    def run(i):
        x = X[i:i + part]; top = x.gather(1, x.abs().argmax(1, True)); top = torch.where(top == 0, 1., top); best = torch.full_like(top, math.inf); scale = top
        for cut in cuts:  # whole numbers go from -8 to 7, so the largest number becomes -8. A smaller scale cuts it off, but fits the others better
            q = (x * (-half / (top * cut))).round_().clamp_(-half, half - 1); s = (x * q).sum(1, True) / (q * q).sum(1, True).clamp_(min=1e-9); s = torch.where(s == 0, top, s); e = (q.mul_(s) - x).square_().sum(1, True); up = e < best; best = torch.where(up, e, best); scale = torch.where(up, s, scale)
        return ((x / scale).round_().clamp_(-half, half - 1) + half).to(torch.uint8), scale, float(best.sum())
    l = list(POOL.map(run, range(0, len(X), part))); q = torch.cat([v[0] for v in l]).reshape(n, b, block); return (q[..., ::2] | q[..., 1::2] << 4 if bits == 4 else q), torch.cat([v[1] for v in l]).reshape(n, b), sum(v[2] for v in l) / float(X.square().sum())


def convert(model, out, bits, chunks=3, real=None):
    S = {k: v.detach().float() for k, v in model.state_dict().items()}; real = real or (np.float32 if bits == 32 else np.float16); g = Graph(real); ms = "com.microsoft"; loss = []
    def linear(x, name, k=None, W=None, b=None, full=False):
        W = S[f"{name}.weight"] if W is None else W; b = S.get(f"{name}.bias") if b is None and name else b
        if bits > 8 or full: y = g.op("MatMul", x, g.const(W.T, "w"))
        else: q, s, e = small(W, bits); loss.append((e, name)); y = g.op("MatMulNBits", x, g.const(q, "q"), g.const(s, "s"), domain=ms, K=W.shape[1], N=W.shape[0], bits=bits, block_size=32, accuracy_level=4)
        return y if b is None else g.op("Add", y, g.const(b, "b"))
    def norm(x, name, eps): return g.op("LayerNormalization", x, g.const(S[f"{name}.weight"], "w"), g.const(S[f"{name}.bias"], "b"), axis=-1, epsilon=eps)
    def look(x, to, q, k, v, heads, parts=1):  # attention, from plain multiplications: the ready-made MultiHeadAttention of ONNX Runtime 1.31 was up to 17% off on an emulated graphics card. In parts, so that the largest table stays small
        size = S[f"{q}.weight"].shape[0] // heads; cut = lambda y, *order: g.op("Transpose", g.shape(y, 1, -1, heads, size), perm=order); fine = size ** -.5; b = S.get(f"{q}.bias")
        Q, K, V = cut(linear(x, q, W=S[f"{q}.weight"] * fine, b=None if b is None else b * fine), 0, 2, 1, 3), cut(linear(to, k), 0, 2, 3, 1), cut(linear(to, v), 0, 2, 1, 3)
        l = [g.op("MatMul", g.op("Softmax", g.op("MatMul", part, K), axis=-1), V) for part in (g.op("Split", Q, outs=parts, axis=2, num_outputs=parts) if parts > 1 else [Q])]; return g.shape(g.op("Transpose", g.op("Concat", *l, axis=2) if parts > 1 else l[0], perm=[0, 2, 1, 3]), 1, -1, heads * size)

    # ---- the picture: DINO, a vision transformer
    vit, E = model.image_tokenizer.model, "image_tokenizer.model."; mean, std = model.image_tokenizer.image_mean.reshape(1, 3, 1, 1), model.image_tokenizer.image_std.reshape(1, 3, 1, 1); W, b = S[E + "embeddings.patch_embeddings.projection.weight"], S[E + "embeddings.patch_embeddings.projection.bias"]
    place = vit.embeddings.interpolate_pos_encoding(torch.zeros(1, 1025, 768), 512, 512).detach(); eps = vit.config.layer_norm_eps
    x = g.op("Conv", g.op("Cast", "picture", to=H.np_dtype_to_tensor_dtype(np.dtype(real))), g.const(W / std, "w"), g.const(b - (W * mean / std).sum((1, 2, 3)), "b"), kernel_shape=[16, 16], strides=[16, 16])
    x = g.op("Add", g.op("Transpose", g.shape(x, 1, 768, 1024), perm=[0, 2, 1]), g.const(place[:, 1:], "place")); x = g.op("Concat", g.const(S[E + "embeddings.cls_token"] + place[:, :1], "first"), x, axis=1)
    for i in range(vit.config.num_hidden_layers):
        L = f"{E}encoder.layer.{i}."; A = L + "attention.attention."; y = norm(x, L + "layernorm_before", eps); y = look(y, y, A + "query", A + "key", A + "value", vit.config.num_attention_heads); x = g.op("Add", x, linear(y, L + "attention.output.dense"))
        y = norm(x, L + "layernorm_after", eps); x = g.op("Add", x, linear(g.op("Gelu", linear(y, L + "intermediate.dense")), L + "output.dense"))
    seen = norm(x, E + "layernorm", eps)

    # ---- the three planes, which look at themselves and at the picture 16 times
    B = model.backbone; heads = B.num_attention_heads; n = model.tokenizer.cfg.plane_size; c = model.post_processor.cfg.out_channels
    with torch.no_grad(): start = model.tokenizer(1); h = B.proj_in(B.norm(start).permute(0, 2, 1)); first = B.transformer_blocks[0]; h = h + first.attn1(first.norm1(h))
    x = g.const(h, "planes")
    for i in range(len(B.transformer_blocks)):
        L = f"backbone.transformer_blocks.{i}."
        if i: y = norm(x, L + "norm1", 1e-5); y = look(y, y, L + "attn1.to_q", L + "attn1.to_k", L + "attn1.to_v", heads, chunks); x = g.op("Add", x, linear(y, L + "attn1.to_out.0"))
        y = norm(x, L + "norm2", 1e-5); y = look(y, seen, L + "attn2.to_q", L + "attn2.to_k", L + "attn2.to_v", heads); x = g.op("Add", x, linear(y, L + "attn2.to_out.0"))
        a, gate = g.op("Split", linear(norm(x, L + "norm3", 1e-5), L + "ff.net.0.proj"), outs=2, axis=-1, num_outputs=2); x = g.op("Add", x, linear(g.op("Mul", a, g.op("Gelu", gate)), L + "ff.net.2"))

    # ---- from each token 2 x 2 places of a plane, with 40 numbers each
    U, ub = S["post_processor.upsample.weight"].reshape(-1, c * 4), S["post_processor.upsample.bias"].repeat_interleave(4); P, pb = S["backbone.proj_out.weight"], S["backbone.proj_out.bias"]  # what follows the last layer is one single step
    y = linear(x, None, W=(P.T @ U).T, b=(pb + start[0].T) @ U + ub, full=True); y = g.op("Transpose", g.shape(y, 3, n, n, c, 2, 2), perm=[0, 3, 1, 4, 2, 5]); g.out = [g.shape(y, 3, c, 2 * n, 2 * n)]
    about = f"TripoSR (MIT, Stability AI and Tripo AI), converted for Standpoint, {bits} bits"; g.save(out / "picture.onnx", [("picture", TP.FLOAT, [1, 3, 512, 512])], [("planes", TP.FLOAT, [3, c, 2 * n, 2 * n])], about)

    # ---- is a spot within the thing?
    s = Graph(np.float32); x = "spots"; L = [k[:-7] for k in S if k.startswith("decoder.layers.") and k.endswith(".weight")]
    for k in L[:-1]: x = s.op("Gemm", x, s.const(S[k + ".weight"], "w"), s.const(S[k + ".bias"], "b"), transB=1); x = s.op("Mul", x, s.op("Sigmoid", x))
    x = s.op("Gemm", x, s.const(S[L[-1] + ".weight"][:1], "w"), s.const(S[L[-1] + ".bias"][:1] + BIAS - math.log(INSIDE), "b"), transB=1); s.out = [s.op("Reshape", x, s.const(np.array([-1], np.int64)))]
    s.save(out / "spots.onnx", [("spots", TP.FLOAT, ["n", 3 * c])], [("inside", TP.FLOAT, ["n"])], about); return sorted(loss, reverse=True)


if __name__ == "__main__":
    code, weights, out = map(Path, sys.argv[1:4]); bits = int((sys.argv + ["4"])[4]); out.mkdir(parents=True, exist_ok=True); torch.set_num_threads(1); model = original(code, weights); loss = convert(model, out, bits)
    print(json.dumps({f.name: round(f.stat().st_size / 1e6, 1) for f in sorted(out.glob("*.onnx"))})); [print(f"{100 * math.sqrt(e):.1f}% of {n} lost") for e, n in loss[:3]]
