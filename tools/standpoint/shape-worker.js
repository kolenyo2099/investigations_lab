// The two models, beside the page, so that it stays at hand while they work. They run on this device: only the models themselves are downloaded.
// SAM 2.1 tiny traces the outline of what was clicked. TripoSR guesses the shape of a thing from one picture of it.
import * as ort from '../censorama/vendor/ort.webgpu.min.mjs';
import { anyCamera, cutOut, facing, looking, onFeet, planes as read, simpler, surface, tidy, trace, upright, viewOf } from './objects.js';
// The models live on Hugging Face, and each address names one commit, so that everyone gets the files that were tested. The browser keeps them after the first time
const HUB = 'https://huggingface.co/', FILES = {
  eye: [`${HUB}kolenyo/censorama-2/resolve/de471df6c74a5cf048f7a13e172cf7884a40eabb/sam2.1-tiny/onnx/vision_encoder_q4f16.onnx`, 24], hand: [`${HUB}kolenyo/censorama-2/resolve/de471df6c74a5cf048f7a13e172cf7884a40eabb/sam2.1-tiny/onnx/prompt_encoder_mask_decoder_q4f16.onnx`, 10],
  picture: [`${HUB}kolenyo/standpoint/resolve/main/triposr/picture.onnx`, 240], spots: [`${HUB}kolenyo/standpoint/resolve/main/triposr/spots.onnx`, 1]
};
ort.env.wasm.wasmPaths = new URL('../censorama/vendor/', import.meta.url).href;
let device = null; const open = {};
async function get(url, heard) { // heard: is told how many megabytes have arrived
  const shelf = await self.caches?.open('standpoint').catch(() => null), had = await shelf?.match(url), r = had || await fetch(url).catch(() => null); if (!r?.ok) throw new Error('The model could not be loaded. Is there an internet connection?');
  const parts = [], rd = r.body.getReader(); for (let n = 0, q; !(q = await rd.read()).done;) { parts.push(q.value); heard(n += q.value.length); } const b = new Blob(parts); if (!had) await shelf?.put(url, new Response(b)).catch(() => {}); return new Uint8Array(await b.arrayBuffer()); // without room to keep it, it is loaded again the next time
}
async function models(names, tell) { // ready to run, loaded when they are first needed
  device ??= self.navigator.gpu && await self.navigator.gpu.requestAdapter().catch(() => null) ? 'webgpu' : 'wasm'; const miss = names.filter(k => !open[k]), all = miss.reduce((s, k) => s + FILES[k][1], 0), got = {};
  for (const k of miss) { const bytes = await get(FILES[k][0], (n) => { got[k] = n / 1e6; tell({ got: Object.values(got).reduce((a, b) => a + b, 0), all }); }); tell({ run: device }); open[k] = await ort.InferenceSession.create(bytes, { executionProviders: [device] }); } tell({ run: device }); return names.map(k => open[k]);
}
const nan = (l) => { for (let i = 0; i < l.length; i += 997) if (!Number.isFinite(l[i])) return true; return false; }, bad = () => { throw new Error('This graphics card gave an answer that cannot be used.'); };

// ---- the outline of what was clicked. photo: { data, width, height, box: the part of the photo that it is }, key: names that part, taps: [[x, y, 1 when it belongs to the thing, or 0]] in the photo. -> its outline in the photo, or null
let seen = { key: null }; const MEAN = [.485, .456, .406], STD = [.229, .224, .225], SIDE = 1024;
async function outline({ photo, key, taps }, tell) {
  const [eye, hand] = await models(['eye', 'hand'], tell);
  if (seen.key !== key) { const { data: D, width: W, height: H } = photo, px = new Float32Array(3 * SIDE * SIDE), N = SIDE * SIDE; for (let y = 0, o = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++, o++) { const u = Math.max(0, Math.min(W - 1.001, (x + .5) / SIDE * W - .5)), v = Math.max(0, Math.min(H - 1.001, (y + .5) / SIDE * H - .5)), i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j, q = (j * W + i) * 4; for (let c = 0; c < 3; c++) px[c * N + o] = (((D[q + c] * (1 - s) + D[q + 4 + c] * s) * (1 - t) + (D[q + W * 4 + c] * (1 - s) + D[q + W * 4 + 4 + c] * s) * t) / 255 - MEAN[c]) / STD[c]; } seen = { key, box: photo.box, of: await eye.run({ pixel_values: new ort.Tensor('float32', px, [1, 3, SIDE, SIDE]) }) }; }
  const [x0, y0, x1, y1] = seen.box, n = taps.length, feeds = { ...seen.of, input_points: new ort.Tensor('float32', taps.flatMap(([u, v]) => [(u - x0) / (x1 - x0) * SIDE, (v - y0) / (y1 - y0) * SIDE]), [1, 1, n, 2]), input_labels: new ort.Tensor('int64', BigInt64Array.from(taps, q => BigInt(q[2])), [1, 1, n]) }; if (hand.inputNames.includes('input_boxes')) feeds.input_boxes = new ort.Tensor('float32', [], [1, 0, 4]);
  const { pred_masks: M, iou_scores: I } = await hand.run(feeds), [h, w] = M.dims.slice(-2), score = [...I.data]; if (nan(M.data) || score.some(Number.isNaN)) bad(); const k = score.indexOf(Math.max(...score)) * w * h, g = 4, m = M.data;
  const at = (x, y) => { const u = Math.max(0, Math.min(w - 1.001, (x + .5) / g - .5)), v = Math.max(0, Math.min(h - 1.001, (y + .5) / g - .5)), i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j, o = k + j * w + i; return (m[o] * (1 - s) + m[o + 1] * s) * (1 - t) + (m[o + w] * (1 - s) + m[o + w + 1] * s) * t; }; // four times as fine, so that the edge does not run in steps
  const line = trace((x, y) => at(x, y) > 0, w * g, h * g); return line.length < 12 ? null : simpler(line, 2.2).map(([x, y]) => [x0 + x / w / g * (x1 - x0), y0 + y / h / g * (y1 - y0)]);
}

// ---- the shape of a thing from one picture of it
async function shape({ p, im, photo, line }, tell) { // p: the camera, or nothing when it is not known. -> the shape on its feet, x towards the viewer, and where the model looked from
  const [picture, spots] = await models(['picture', 'spots'], tell), q = p || anyCamera(im), V = facing(q, im, line), t0 = performance.now(), { planes } = await picture.run({ picture: new ort.Tensor('float32', cutOut(q, im, photo, line, V), [1, 3, 512, 512]) }); if (nan(planes.data)) bad();
  const D = planes.data, inner = async (at) => { const n = at.length / 3, out = new Float32Array(n), S = 32768; for (let i = 0; i < n; i += S) { const m = Math.min(S, n - i), r = await spots.run({ spots: new ort.Tensor('float32', read(D, at.subarray(3 * i, 3 * (i + m))), [m, 120]) }); out.set(r.inside.data, i); } return out; };
  const mesh = tidy(await surface(inner)); if (!mesh.tri.length) throw new Error('The model saw no thing with a shape in there.'); const view = viewOf(q, im, V), up = upright(mesh, looking(q, im, view).up), { at, tri } = onFeet(mesh, up.up); return { at, tri, view, lean: up.kept ? 0 : up.lean, took: (performance.now() - t0) / 1000, device };
}
const DO = { outline, shape }; let turn = Promise.resolve();
if (typeof onmessage !== 'undefined') onmessage = ({ data: { n, what, of } }) => { turn = turn.then(async () => { try { postMessage({ n, out: await DO[what](of, (t) => postMessage({ n, tell: t })) }); } catch (e) { console.error(e); postMessage({ n, error: e.message }); } }); };
