// The three models, beside the page, so that it stays at hand while they work. They run on this device: only the models themselves are downloaded.
// SAM 2.1 tiny traces the outline of what was clicked. TripoSR guesses the shape of a thing from one picture of it. BlazePose finds the joints of a person.
import * as ort from '../censorama/vendor/ort.webgpu.min.mjs';
import { anyCamera, cutOut, facing, looked, looking, onFeet, planes as read, simpler, trace, upright, viewOf } from './objects.js';
import { surface, thinner, tidy } from './surface.js';
import { search } from './figure.js';
// The large ones live on Hugging Face, and each address names one commit, so that everyone gets the files that were tested. The browser keeps them after the first time. The small one lies beside this file
const HUB = 'https://huggingface.co/', SAM = `${HUB}kolenyo/censorama-2/resolve/de471df6c74a5cf048f7a13e172cf7884a40eabb/sam2.1-tiny/onnx/`, OWN = `${HUB}kolenyo/standpoint/resolve/2e53c242c95aeb743f2aff0efe80d25e50688774/triposr/`, FILES = { // name: [address, megabytes, and whether its numbers lie in a second file beside it]
  eye: [`${SAM}vision_encoder_q4f16.onnx`, 28.9, true], hand: [`${SAM}prompt_encoder_mask_decoder_q4f16.onnx`, 4.8, true], picture: [`${OWN}picture.onnx`, 240.7], spots: [`${OWN}spots.onnx`, .2], joints: [new URL('./pose/joints.onnx', import.meta.url).href, 6.3]
};
ort.env.wasm.wasmPaths = new URL('../censorama/vendor/', import.meta.url).href;
const fail = (t) => { throw Object.assign(new Error(t), { final: true }); }; let device = null, open = {};
async function get(url, heard) { // heard: is told how many megabytes have arrived
  const shelf = url.startsWith(HUB) && await self.caches?.open('standpoint').catch(() => null), had = shelf && await shelf.match(url), parts = []; let n = 0;
  try { const r = had || await fetch(url); if (!r.ok) throw r.status; for (let rd = r.body.getReader(), q; !(q = await rd.read()).done;) { parts.push(q.value); heard(n += q.value.length); } } catch (e) { console.warn(url, e); fail('The model could not be loaded. Is there an internet connection?'); }
  const b = new Blob(parts); if (shelf && !had) await shelf.put(url, new Response(b)).catch(() => {}); return new Uint8Array(await b.arrayBuffer()); // without room to keep it, it is loaded again the next time
}
async function use(names, tell, work) { // what work() gets from these models, which are loaded when they are first needed. They count with 16 bits, which not every graphics card can do
  device ??= (await self.navigator.gpu?.requestAdapter().catch(() => null))?.features.has('shader-f16') ? 'webgpu' : 'wasm'; const miss = names.filter(k => !open[k]), all = miss.reduce((s, k) => s + FILES[k][1], 0), got = {};
  try { for (const k of miss) { const [url, , more] = FILES[k], load = (u) => get(u, (n) => { got[u] = n / 1e6; tell({ got: Object.values(got).reduce((a, b) => a + b, 0), all }); }), bytes = await load(url), externalData = more && [{ path: `${url.split('/').pop()}_data`, data: await load(`${url}_data`) }]; tell({ run: device }); open[k] = await ort.InferenceSession.create(bytes, { executionProviders: [device], ...(more && { externalData }) }); } tell({ run: device }); return await work(...names.map(k => open[k])); } catch (e) {
    if (e.final || device === 'wasm') throw e; console.warn(e); for (const k in open) await open[k].release().catch(() => {}); open = {}; device = 'wasm'; return use(names, tell, work); } // a graphics card can run out of memory, or give up. The processor is slow, but it gets there
}
const sound = (l) => { for (let i = 0; i < l.length; i += 997) if (!Number.isFinite(l[i])) throw new Error('The model gave an answer that cannot be used.'); return l; };

// ---- the outline of what lies in a box, or of what was clicked. photo: { data, width, height, box: the part of the photo that it is }, key: names that part, frame: the box [left, top, right, bottom], or null, taps: [[x, y, 1 when it belongs to the thing, or 0]], all in the photo. -> its outline in the photo, or null
let seen = { key: null }; const MEAN = [.485, .456, .406], STD = [.229, .224, .225], SIDE = 1024, NONE = -10n; // NONE: no spot was clicked
const outline = ({ photo, key, taps, frame = null }, tell) => use(['eye', 'hand'], tell, async (eye, hand) => {
  if (seen.key !== key) { const { data: D, width: W, height: H } = photo, px = new Float32Array(3 * SIDE * SIDE), N = SIDE * SIDE; for (let y = 0, o = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++, o++) { const u = Math.max(0, Math.min(W - 1.001, (x + .5) / SIDE * W - .5)), v = Math.max(0, Math.min(H - 1.001, (y + .5) / SIDE * H - .5)), i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j, q = (j * W + i) * 4; for (let c = 0; c < 3; c++) px[c * N + o] = (((D[q + c] * (1 - s) + D[q + 4 + c] * s) * (1 - t) + (D[q + W * 4 + c] * (1 - s) + D[q + W * 4 + 4 + c] * s) * t) / 255 - MEAN[c]) / STD[c]; } seen = { key, box: photo.box, of: await eye.run({ pixel_values: new ort.Tensor('float32', px, [1, 3, SIDE, SIDE]) }) }; }
  const [x0, y0, x1, y1] = seen.box, to = (u, v) => [(u - x0) / (x1 - x0) * SIDE, (v - y0) / (y1 - y0) * SIDE], n = taps.length || 1, feeds = { ...seen.of, input_points: new ort.Tensor('float32', taps.length ? taps.flatMap(([u, v]) => to(u, v)) : [0, 0], [1, 1, n, 2]), input_labels: new ort.Tensor('int64', taps.length ? BigInt64Array.from(taps, q => BigInt(q[2])) : [NONE], [1, 1, n]), input_boxes: new ort.Tensor('float32', frame ? [...to(frame[0], frame[1]), ...to(frame[2], frame[3])] : [], [1, frame ? 1 : 0, 4]) };
  const { pred_masks: M, iou_scores: I } = await hand.run(feeds), [h, w] = M.dims.slice(-2), score = [...I.data], m = sound(M.data), k = score.indexOf(Math.max(...score)) * w * h, g = 4;
  const at = (x, y) => { const u = Math.max(0, Math.min(w - 1.001, (x + .5) / g - .5)), v = Math.max(0, Math.min(h - 1.001, (y + .5) / g - .5)), i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j, o = k + j * w + i; return (m[o] * (1 - s) + m[o + 1] * s) * (1 - t) + (m[o + w] * (1 - s) + m[o + w + 1] * s) * t; }; // four times as fine, so that the edge does not run in steps
  const line = trace((x, y) => at(x, y) > 0, w * g, h * g); return line.length < 12 ? null : simpler(line, 2.2).map(([x, y]) => [x0 + x / w / g * (x1 - x0), y0 + y / h / g * (y1 - y0)]);
});

// ---- the shape of a thing from one picture of it
const shape = ({ p, im, photo, line }, tell) => use(['picture', 'spots'], tell, async (picture, spots) => { // p: the camera, or nothing when it is not known. -> the shape on its feet, x towards the viewer, and where the model looked from
  const q = p || anyCamera(im), t0 = performance.now(), { V, mesh } = await looked(async (full) => {
    const V = facing(q, im, line, full), { planes } = await picture.run({ picture: new ort.Tensor('float32', cutOut(q, im, photo, line, V), [1, 3, 512, 512]) }), D = sound(planes.data);
    const inner = async (at) => { const n = at.length / 3, out = new Float32Array(n), S = 32768; for (let i = 0; i < n; i += S) { const m = Math.min(S, n - i), r = await spots.run({ spots: new ort.Tensor('float32', read(D, at.subarray(3 * i, 3 * (i + m))), [m, 120]) }); out.set(r.inside.data, i); } return out; };
    return { V, mesh: thinner(tidy(await surface(inner)), 2e4) };
  });
  if (!mesh.tri.length) fail('The model saw no thing with a shape in there.'); const view = viewOf(q, im, V), up = upright(mesh, looking(q, im, view).up), { at, tri } = onFeet(mesh, up.up); return { at, tri, view, lean: up.kept ? 0 : up.lean, took: (performance.now() - t0) / 1000, device };
});
// ---- the joints of a person in a box. frame: that box, in the photo
const pose = ({ photo, frame }, tell) => use(['joints'], tell, async (joints) => { const J = await search(photo, frame, async (px) => { const r = await joints.run({ picture: new ort.Tensor('float32', px, [1, 256, 256, 3]) }); return { joints: sound(r.joints.data), person: r.person.data, space: r.space.data }; }); return J.agree < 2.5 ? null : J; }); // less came out for 84 of 97 boxes without a person, and for 3 of 176 people. Below 5 the page says that the model is not sure: that were the other 13 boxes, and 19 people
const DO = { outline, shape, pose }; let turn = Promise.resolve();
if (typeof onmessage !== 'undefined') onmessage = ({ data: { n, what, of } }) => { turn = turn.then(async () => { try { postMessage({ n, out: await DO[what](of, (t) => postMessage({ n, tell: t })) }); } catch (e) { console.error(e); postMessage({ n, error: e.message }); } }); };
