// Videologue: a catalogue of the things that appear in a set of videos, kept in this browser
// (IndexedDB), with subjects, collections and contact sheets. Everything runs in the page.
import { iou, nms, Tracker, dot, decodeYunet, isCut, timecode, safeName, csv, zip, GROUPS, groupOf, quality, refresh, upgrade, overlap, mergeThings, canSplit, splitOff, reconcile, together } from './core.js';

// All pinned. D-FINE (Apache-2.0 code; weights trained on Objects365). fp16 is NOT used for
// D-FINE: on WebGPU it runs without an error and finds nothing.
const MODELS = {
  gpu: { id: 'onnx-community/dfine_m_obj365-ONNX', revision: 'f78e69849ffb6dfacbc648b61a11b3af83a06204', dtype: 'fp32', label: 'D-FINE M (Objects365)', mb: 79 },
  cpu: { id: 'onnx-community/dfine_s_obj365-ONNX', revision: 'a61e4cdfe4f9d3188a305d91e37dbf38688ffbb8', dtype: 'q8', label: 'D-FINE S (Objects365, 8-bit)', mb: 11 },
  looks: { id: 'onnx-community/dinov2-with-registers-small', revision: 'ec7abea1a8757ec4f9f7b26399d31234ffaa6e6a', label: 'DINOv2 small' },
  words: { id: 'onnx-community/grounding-dino-tiny-ONNX', revision: 'ff690b0a8050566c290287545bd059350f3e9096', label: 'Grounding DINO tiny' },
};
const LIBRARY = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js', MEDIAPIPE = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0';
const GUN_MIN = 0.2, WAR_MIN = 0.5, FACE_MIN = 0.8, WORDS_MIN = 0.35; // what the README's check measured, or each model's usual setting
const FRAME_MAX = 1600, CROP_MAX = 900, PAGE = 120, HASH_MAX = 512 * 1024 * 1024;
// The step-by-step example (../learn/) opens the page with ?learn. It has a catalogue of its own and brings along what the
// models said about its films, so that they need not be downloaded: samples/answers.json, made by tests/record.cjs, by the
// SHA-256 of each film. {things: {second: {model, boxes: [[label, score, …box]…]}}, faces: {second: …}, looks: [[second, box, vector]…]}
const LEARN = new URLSearchParams(location.search).has('learn'), brought = LEARN ? await fetch('samples/answers.json').then(r => r.json()).catch(() => ({})) : {};

const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = (n) => n.toLocaleString('en-US');
const plural = (n, one, many = one + 's') => `${nf(n)} ${n === 1 ? one : many}`;
const uid = () => crypto.randomUUID();
const stamp = () => new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
const WARN = '<svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><path d="M8 1.8 14.8 14H1.2Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M8 6.2v3.6M8 11.6v.2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';

// ---------------------------------------------------------------- storage
// videos: {id,key,name,size,modified,sha256,w,h,dur,added,passes:[{at,every,min,same,kinds,models,through,looked,skipped,stopped,error}]}
// things: {id,videoId,subjectId,status,own,seen:[{t0,t1,n,thumb,path,q,hand,lead,group,label,model,score,t,box,crop,frame,vec}]}
//   and, copied from the best of `seen` by refresh(): group,label,lead,hand,model,score,t,box,crop,frame,vec
// subjects: {id,name,kind,about,created}
// collections: {id,name,about,items:[{id,note}],created}
const STORES = ['videos', 'things', 'collections', 'subjects'];
let db = null, videos = [], things = [], collections = [], subjects = [];
const files = new Map();             // video id -> File, for this visit only
const byId = (id) => things.find(t => t.id === id), vid = (t) => videos.find(v => v.id === t.videoId);
function open() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(LEARN ? 'videologue-learn' : 'videologue', 2);
    r.onupgradeneeded = () => { for (const s of STORES) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s, { keyPath: 'id' }); };
    r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); res(r.result); }; r.onerror = () => rej(r.error); r.onblocked = () => rej(new Error('another tab is using it'));
  });
}
// fn receives a function that gives each store; resolves only once everything is on disk.
function write(fn) {
  if (!db) return Promise.resolve();
  return new Promise((res, rej) => {
    const tx = db.transaction(STORES, 'readwrite');
    tx.oncomplete = res; tx.onerror = tx.onabort = () => rej(tx.error || new Error('the browser refused to save'));
    fn((s) => tx.objectStore(s));
  });
}
const saveFailed = (e) => alert(`This change could not be saved in the browser (${e.message}). It will be lost when you close the tab.`);
const save = (store, ...rows) => write(s => rows.forEach(r => s(store).put(r))).catch(saveFailed);
const all = (store) => new Promise((res, rej) => { const r = db.transaction(store).objectStore(store).getAll(); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
// Catalogues from before searches could be repeated kept the one search on the video itself.
function oldVideo(v) {
  if (v.passes) return v;
  const { every, through, looked, skipped, stopped, error, models, added } = v;
  v.passes = [{ at: added, every, kinds: [], models: models || [], through, looked, skipped, stopped: !!stopped, error: error || null }];
  for (const k of ['every', 'through', 'looked', 'skipped', 'stopped', 'error', 'models']) delete v[k];
  return v;
}
async function load() {
  try { db = await open(); [videos, things, collections, subjects] = await Promise.all(STORES.map(all)); videos.forEach(oldVideo); things.forEach(upgrade); }
  catch (e) { db = null; msg(`This browser does not let the tool save its work (${e.message}). You can still look through videos, but what is found will be gone when you close the tab.`); }
}

// ---------------------------------------------------------------- words shown for a thing
const name = (t) => t.own || t.label;
const vname = (t) => vid(t)?.name || 'unknown file';
const status = (t) => t.status === 'confirmed' ? '<span class="ok-t">Marked as right</span>' : t.status === 'rejected' ? '<span class="no-t">Marked as wrong</span>' : t.lead ? `<span class="lead">${WARN} Unvalidated lead</span>` : t.hand ? '<span class="ok-t">Added by hand</span>' : '';
const plainStatus = (t) => t.status === 'confirmed' ? 'Marked as right by a person' : t.status === 'rejected' ? 'Marked as wrong by a person' : t.lead ? 'UNVALIDATED LEAD, not checked by a person' : t.hand ? 'Added by hand by a person' : 'Not checked by a person';
const unchecked = (t) => t.status === 'unchecked' && (t.lead || !t.hand);
const short = (sec) => timecode(sec).slice(0, -4);
const passText = (p) => `${p.kinds.length ? p.kinds.join(', ') : 'kinds not recorded'}, one picture every ${p.every} seconds${p.stopped || p.error ? `, only up to ${short(p.through)}` : ''}${p.skipped ? `, ${plural(p.skipped, 'picture')} skipped` : ''}`;
const urls = new Map();
function url(blob) { let u = urls.get(blob); if (!u) urls.set(blob, u = URL.createObjectURL(blob)); return u; }

// ---------------------------------------------------------------- models
let device = null; const loaded = {};
async function pickDevice() {
  if (device) return device;
  try { const a = await navigator.gpu?.requestAdapter(); device = a ? { gpu: true, f16: a.features.has('shader-f16') } : { gpu: false }; } catch { device = { gpu: false }; }
  $('#dl-note').textContent = `The first time you add a video, this tool downloads about ${device.gpu ? 150 : 60} MB: its models from Hugging Face and the code that runs them from jsDelivr. The browser keeps a copy. ${device.gpu ? '' : 'This browser cannot use the graphics card for this work, so the tool uses a smaller model and reads videos more slowly.'}`;
  if (!device.gpu) $('#described-hint').textContent = 'Use this for anything that is not in the lists above. This browser cannot use the graphics card, so every description adds about 12 seconds for each picture. Try it on a short video first.';
  return device;
}
const progress = (label) => { const f = {}; return (p) => { if (p.status !== 'progress' || !p.total) return; f[p.file] = [p.loaded, p.total]; const [l, t] = Object.values(f).reduce((a, b) => [a[0] + b[0], a[1] + b[1]], [0, 0]); prog(l / t, `Downloading ${label}: ${Math.round(l / 1e6)} of ${Math.round(t / 1e6)} MB. This happens once.`); }; };
const once = (key, fn) => loaded[key] ||= fn().catch(e => { delete loaded[key]; throw e; });

// The library that runs the models comes from another server, so it is fetched only when a model is needed. Everything else works without it.
let T; const library = () => once('library', async () => { T = await import(LIBRARY); T.env.allowLocalModels = false; T.env.localModelPath = new URL('models/', import.meta.url).href; });
const things365 = () => once('things', async () => {
  await library();
  const load = async (m, dev) => { const o = { revision: m.revision, progress_callback: progress('the model that finds things') }; return { m, proc: await T.AutoProcessor.from_pretrained(m.id, o), net: await T.AutoModelForObjectDetection.from_pretrained(m.id, { ...o, dtype: m.dtype, device: dev }) }; };
  if (!(await pickDevice()).gpu) return load(MODELS.cpu, 'wasm');
  try { return await load(MODELS.gpu, 'webgpu'); } catch (e) { console.warn('WebGPU failed; using the processor.', e); return load(MODELS.cpu, 'wasm'); }
});
const faceNet = () => once('faces', async () => {
  await library();
  T.env.allowLocalModels = true; // YuNet is served from this folder, not from a model host
  try { return await T.AutoModel.from_pretrained('yunet', { local_files_only: true, dtype: 'fp32', device: 'wasm' }); } finally { T.env.allowLocalModels = false; }
});
const looksNet = (safe) => once(safe ? 'looks-cpu' : 'looks', async () => {
  await library();
  const d = await pickDevice(), gpu = d.gpu && d.f16 && !safe, o = { revision: MODELS.looks.revision, progress_callback: progress('the model that compares pictures') };
  return { gpu, proc: await T.AutoProcessor.from_pretrained(MODELS.looks.id, o), net: await T.AutoModel.from_pretrained(MODELS.looks.id, { ...o, dtype: gpu ? 'fp16' : 'q8', device: gpu ? 'webgpu' : 'wasm' }) };
});
const wordsNet = () => once('words', async () => {
  await library();
  const d = await pickDevice(), gpu = d.gpu && d.f16;
  return T.pipeline('zero-shot-object-detection', MODELS.words.id, { revision: MODELS.words.revision, dtype: gpu ? 'fp16' : 'q8', device: gpu ? 'webgpu' : 'wasm', progress_callback: progress('the model that reads descriptions') });
});
const warNet = () => once('war', async () => {
  prog(0, 'Loading the earlier weapon and victim model.');
  const M = await import(MEDIAPIPE + '/vision_bundle.mjs');
  return M.ObjectDetector.createFromOptions(await M.FilesetResolver.forVisionTasks(MEDIAPIPE + '/wasm'), { baseOptions: { modelAssetPath: 'exported_model 2/war-c2yrn_detector.tflite', delegate: 'CPU' }, scoreThreshold: WAR_MIN, runningMode: 'IMAGE' });
});

async function detect(frame) {
  const { m, proc, net } = await things365(), size = [[frame.height, frame.width]];
  const out = await net(await proc(T.RawImage.fromCanvas(frame)));
  const r = proc.image_processor.post_process_object_detection(out, GUN_MIN, size)[0]; // the lowest score that anyone can ask for
  return { model: m.label, boxes: r.boxes.map((box, i) => [net.config.id2label[r.classes[i]], r.scores[i], ...box]) };
}
async function findThings(frame, opt, told, t) {
  const { model, boxes } = told?.things[t] || await detect(frame), dets = []; if (told) told.things[t] = { model, boxes };
  for (const [label, score, ...box] of boxes) {
    const group = groupOf(label);
    if (group === 'gun') { if (opt.gun && score >= GUN_MIN) dets.push({ group, label: 'possible firearm', lead: true, score, box, model }); }
    else if (score >= opt.min && opt.groups.has(group) && label !== 'None') dets.push({ group, label: label.toLowerCase(), score, box, model });
  }
  return nms(dets, 0.8);
}
// YuNet reads a 640 px square, so a large frame is also read in four overlapping parts to keep small faces.
const sq = Object.assign(document.createElement('canvas'), { width: 640, height: 640 }), sqx = sq.getContext('2d', { willReadFrequently: true });
async function findFaces(frame, told, t) {
  if (told?.faces[t]) return told.faces[t];
  const net = await faceNet(), { width: W, height: H } = frame, parts = [[0, 0, W, H]], dets = [];
  if (Math.max(W, H) > 960) for (const x of [0, .45]) for (const y of [0, .45]) parts.push([x * W, y * H, .55 * W, .55 * H]);
  for (const [x0, y0, w, h] of parts) {
    const scale = 640 / Math.max(w, h), x = new Float32Array(3 * 640 * 640);
    sqx.fillStyle = '#000'; sqx.fillRect(0, 0, 640, 640); sqx.drawImage(frame, x0, y0, w, h, 0, 0, w * scale, h * scale);
    const px = sqx.getImageData(0, 0, 640, 640).data;
    for (let i = 0, n = 640 * 640; i < n; i++) { x[i] = px[i * 4 + 2]; x[n + i] = px[i * 4 + 1]; x[2 * n + i] = px[i * 4]; } // blue, green, red, as trained
    dets.push(...decodeYunet(await net({ input: new T.Tensor('float32', x, [1, 3, 640, 640]) }), FACE_MIN, { x0, y0, scale }));
  }
  const out = nms(dets, 0.3).map(d => ({ ...d, label: 'face', model: 'YuNet' })); if (told) told.faces[t] = out;
  return out;
}
async function findDescribed(frame, phrases) {
  const net = await wordsNet(), img = T.RawImage.fromCanvas(frame), dets = [];
  // One phrase at a time: asked together, a strong match for one hides the others.
  for (const p of phrases) for (const o of await net(img, [p + '.'], { threshold: WORDS_MIN }))
    dets.push({ group: 'described: ' + p, label: p, score: o.score, box: [o.box.xmin, o.box.ymin, o.box.xmax, o.box.ymax], model: MODELS.words.label });
  return nms(dets, 0.6);
}
async function findWar(frame) {
  const r = (await warNet()).detect(frame);
  return nms(r.detections.map(d => {
    const c = d.categories[0], l = c.categoryName, b = d.boundingBox;
    const label = l === 'victim' || l === 'soldier' || l === 'Knife' ? `possible ${l.toLowerCase()}` : /heavy/i.test(l) ? 'possible heavy weapon' : 'possible weapon';
    return { group: 'war ' + label, label, lead: true, score: c.score, box: [b.originX, b.originY, b.originX + b.width, b.originY + b.height], model: 'Lab weapon and victim model (unvalidated)' };
  }), 0.5);
}
async function describeLook(canvas, safe = false) {
  const { gpu, proc, net } = await looksNet(safe);
  const h = (await net(await proc([T.RawImage.fromCanvas(canvas)]))).last_hidden_state, v = Float32Array.from(h.data.slice(0, h.dims[2]));
  const n = Math.sqrt(dot(v, v));
  if (!(n > 0 && isFinite(n))) { if (gpu) return describeLook(canvas, true); throw new Error('the picture model gave no usable answer'); }
  return v.map(x => x / n);
}

// How the example's film looked to the model there. A box that a person drew is never quite the same, so the nearest one counts.
const toldLook = (told, t, d) => {
  const [near, v] = (told?.looks || []).filter(l => Math.abs(l[0] - t) < .02).map(l => [iou(l[1], d.box), l[2]]).sort((a, b) => b[0] - a[0])[0] || [0];
  return near > (d.hand ? .6 : .999) ? typeof v === 'string' ? new Float32Array(Uint8Array.from(atob(v), c => c.charCodeAt(0)).buffer) : v : null;
};

// ---------------------------------------------------------------- reading a video
const isVideo = (f) => f.type.startsWith('video/') || /\.(mp4|m4v|mov|webm|mkv|ogv|3gp)$/i.test(f.name);
const fileKey = (f) => `${f.webkitRelativePath || f.name}|${f.size}|${f.lastModified}`;
const canvasOf = (src, sx, sy, sw, sh, max) => { const s = Math.min(1, max / Math.max(sw, sh)), c = new OffscreenCanvas(Math.max(1, Math.round(sw * s)), Math.max(1, Math.round(sh * s))), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, sx, sy, sw, sh, 0, 0, c.width, c.height); return c; };
// Pictures are encoded in a worker: on the page itself the browser waits for an idle moment first,
// which cost up to a second for each picture here.
const encoder = new Worker(URL.createObjectURL(new Blob([`onmessage = async ({ data: [id, b, quality] }) => {
  try { const c = new OffscreenCanvas(b.width, b.height); c.getContext('2d').drawImage(b, 0, 0); b.close(); postMessage([id, await c.convertToBlob({ type: 'image/jpeg', quality })]); }
  catch (e) { postMessage([id, null, String(e.message || e)]); } }`], { type: 'text/javascript' })));
const waiting = new Map(); let nextJpeg = 0;
encoder.onmessage = ({ data: [id, blob, error] }) => { const [res, rej] = waiting.get(id); waiting.delete(id); blob ? res(blob) : rej(new Error('a picture could not be stored: ' + error)); };
const jpeg = async (c, quality = 0.9) => { const b = await createImageBitmap(c), id = nextJpeg++; return new Promise((res, rej) => { waiting.set(id, [res, rej]); encoder.postMessage([id, b, quality], [b]); }); };
const tinyx = new OffscreenCanvas(32, 18).getContext('2d', { willReadFrequently: true });
const tiny = (c) => { tinyx.drawImage(c, 0, 0, 32, 18); return tinyx.getImageData(0, 0, 32, 18).data; };
const sha256 = async (f) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', await f.arrayBuffer()))].map(b => b.toString(16).padStart(2, '0')).join('');
let busy = false, stopAsked = false;

function openVideo(file) {
  return new Promise((res, rej) => {
    const v = document.createElement('video'); v.muted = true; v.preload = 'auto'; v.playsInline = true;
    v.onerror = () => rej(new Error('this browser cannot play this kind of video'));
    v.onloadeddata = () => v.videoWidth && isFinite(v.duration) ? res(v) : rej(new Error('this browser cannot read its pictures or its length'));
    v.src = URL.createObjectURL(file);
  });
}
const seek = (v, t) => new Promise((res, rej) => {
  if (Math.abs(v.currentTime - t) < 1e-4) return res(); // already there, and no event would come
  const to = setTimeout(() => rej(new Error('timeout')), 10000);
  v.onseeked = () => { clearTimeout(to); res(); };
  v.currentTime = t;
});

// Everything one appearance needs to stand on its own: the cut-out, the whole frame, a small picture and its look.
async function sighting(frame, d, o, told) {
  const { width: W, height: H } = frame, [x0, y0, x1, y1] = d.box, px = (x1 - x0) * .08, py = (y1 - y0) * .08;
  const cx = Math.max(0, x0 - px), cy = Math.max(0, y0 - py), crop = canvasOf(frame, cx, cy, Math.min(W, x1 + px) - cx, Math.min(H, y1 + py) - cy, CROP_MAX);
  let vec = toldLook(told, o.t, d);
  if (!vec) try { vec = await describeLook(crop); told?.looks.push([o.t, d.box, vec]); } catch (e) { if (!d.hand) throw e; console.warn('No look for this entry.', e); } // what a person marked is kept even without the model
  return { ...o, group: d.group, label: d.label, model: d.model, score: d.score, lead: !!d.lead, hand: !!d.hand, box: d.box, q: quality(d.score, d.box), vec,
    thumb: await jpeg(canvasOf(crop, 0, 0, crop.width, crop.height, 200), .8), crop: await jpeg(crop), frame: await jpeg(canvasOf(frame, 0, 0, W, H, FRAME_MAX), .85) };
}
const kindsOf = (opt) => [...[...opt.groups].map(g => g === 'other' ? 'everything else' : GROUPS[g][0].toLowerCase()), ...(opt.faces ? ['faces'] : []), ...opt.phrases.map(p => `"${p}"`), ...(opt.gun ? ['possible firearms'] : []), ...(opt.war ? ['earlier weapon and victim model'] : [])];

// Reads a new video, or with `rec` searches one that is already in the catalogue once more.
async function readVideo(file, opt, say, rec = null) {
  const v = await openVideo(file), W = v.videoWidth, H = v.videoHeight, found = [], used = new Set(), kinds = kindsOf(opt), told = LEARN ? brought[await sha256(file)] ||= { things: {}, faces: {}, looks: [] } : null;
  rec ||= { id: uid(), key: fileKey(file), name: file.webkitRelativePath || file.name, size: file.size, modified: file.lastModified, sha256: null, w: W, h: H, dur: v.duration, passes: [], added: Date.now() };
  const pass = { at: Date.now(), every: opt.every, min: opt.min, same: opt.same, kinds, models: [], through: 0, looked: 0, skipped: 0, stopped: false, error: null };
  // A track is finished: describe its best picture, then join it to an earlier entry that looks alike, or start one.
  const finish = async (k) => {
    const seen = await sighting(k.frame, k.best, { t0: k.t0, t1: k.t1, n: k.n, t: k.at, path: k.path }, told);
    let twin = null, s = opt.same;
    if (opt.same < 1) for (const f of found) if (f.group === k.group) { const d = dot(f.vec, seen.vec); if (d >= s && !f.seen.some(o => overlap(o, k))) { s = d; twin = f; } } // two things on screen together are two things
    if (twin) { twin.seen.push(seen); refresh(twin); }
    else found.push(refresh({ id: uid(), videoId: rec.id, subjectId: null, status: 'unchecked', own: '', seen: [seen] }));
  };
  const tracker = new Tracker(Math.max(opt.every * 2.5, 1)), count = kinds.length && Math.max(1, Math.ceil((v.duration - 0.05) / opt.every)), began = performance.now();
  let error = null, before = null;
  try {
    for (let i = 0; i < count && !stopAsked; i++) {
      const t = Math.min(Math.max(0, v.duration - 0.05), i * opt.every);
      try { await seek(v, t); } catch { pass.skipped++; continue; }
      const frame = canvasOf(v, 0, 0, W, H, Infinity), dets = [];
      if (opt.groups.size || opt.gun) dets.push(...await findThings(frame, opt, told, t));
      if (opt.faces) dets.push(...await findFaces(frame, told, t));
      if (opt.phrases.length) dets.push(...await findDescribed(frame, opt.phrases));
      if (opt.war) dets.push(...await findWar(frame));
      for (const d of dets) { d.box = [Math.max(0, d.box[0]), Math.max(0, d.box[1]), Math.min(W, d.box[2]), Math.min(H, d.box[3])]; used.add(d.model); }
      // After a cut, a box in the same place is something else, so nothing is followed across one.
      const now = tiny(frame); if (before && isCut(before, now)) for (const k of tracker.finish()) await finish(k);
      before = now;
      const { hits, closed } = tracker.update(dets.filter(d => d.box[2] - d.box[0] >= 8 && d.box[3] - d.box[1] >= 8), t);
      for (const [k, d] of hits) { (k.path ||= []).push([+t.toFixed(3), ...d.box.map(Math.round)]); const q = quality(d.score, d.box); if (!(q <= k.q)) Object.assign(k, { q, best: d, at: t, frame }); }
      for (const k of closed) await finish(k);
      pass.looked++; pass.through = t;
      const left = (performance.now() - began) / (i + 1) * (count - i - 1) / 1000;
      say((i + 1) / count, `${timecode(t).slice(0, -4)} of ${timecode(v.duration).slice(0, -4)}, ${plural(found.length + tracker.open.length, 'thing')} so far, ${left > 90 ? `about ${Math.round(left / 60)} minutes left` : left > 5 ? `about ${Math.round(left / 5) * 5} seconds left` : 'nearly done'}`);
      await new Promise(r => setTimeout(r));
    }
  } catch (e) { error = e; }
  try { for (const k of tracker.finish()) await finish(k); } catch (e) { error ||= e; }
  URL.revokeObjectURL(v.src); v.removeAttribute('src'); v.load();
  if (kinds.length) {
    if (!pass.looked) throw error || new Error(stopAsked ? 'stopped before it was read' : 'none of its pictures could be read');
    pass.stopped = stopAsked && pass.looked + pass.skipped < count; pass.error = error ? String(error.message || error) : null; pass.models = [...used];
  }
  if (!rec.sha256 && file.size <= HASH_MAX) try { rec.sha256 = await sha256(file); } catch { }
  for (const f of found) f.seen.sort((a, b) => a.t0 - b.t0);
  return { rec, found, pass: kinds.length ? pass : null };
}

function options() {
  const f = $('#look').elements, num = (n, d) => { const x = parseFloat(f[n].value); return Number.isFinite(x) ? Math.min(+f[n].max, Math.max(+f[n].min, x)) : d; };
  return {
    groups: new Set($$('#look-groups input:checked').map(i => i.value)), faces: f.faces.checked, gun: f.gun.checked, war: f.war.checked,
    phrases: f.described.checked ? [...new Set(f.phrases.value.toLowerCase().split(/[,;\n]/).map(s => s.replace(/[.\s]+/g, ' ').trim()).filter(Boolean))].slice(0, 5) : [],
    every: num('every', .5), min: num('min', .4), same: num('same', .8),
  };
}
const nothing = (opt) => !kindsOf(opt).length;
async function ingest(list) {
  if (busy) return;
  const given = [...list], opt = options();
  if (!given.length) return;
  again = []; show('import'); msg('');
  const rep = { done: [], failed: [], dup: [], other: 0 }, have = new Set(videos.map(v => v.key)), todo = [];
  for (const f of given) {
    if (!isVideo(f)) rep.other++;
    else if (have.has(fileKey(f))) { const v = videos.find(v => v.key === fileKey(f)); if (v) { rep.dup.push(v.id); files.set(v.id, f); } }
    else { have.add(fileKey(f)); todo.push([f]); }
  }
  await readAll(todo, opt, rep);
}
// Searches videos that are already in the catalogue once more, with the choices on the first screen.
async function searchAgain() {
  const opt = options(), list = again.map(id => videos.find(v => v.id === id)).filter(v => v && files.has(v.id));
  if (busy || !list.length) return;
  if (nothing(opt)) return msg('Please choose at least one kind of thing to look for, and then search again.');
  msg(''); await readAll(list.map(v => [files.get(v.id), v]), opt, { done: [], failed: [], dup: [], other: 0 });
}
async function readAll(todo, opt, rep) {
  const lock = (on) => { $('#drop').inert = $('#look').inert = $('#again').inert = $('#import-btn').disabled = on; };
  busy = true; stopAsked = false; $('#stop').disabled = false; lock(true);
  try {
    navigator.storage?.persist?.().catch(() => { });
    const known = LEARN && (await Promise.all(todo.map(([f]) => sha256(f)))).every(h => brought[h]);
    if (todo.length && !nothing(opt) && !known) {
      prog(0, 'Loading the models.');
      if (opt.groups.size || opt.gun) await things365();
      if (opt.faces) await faceNet();
      if (opt.phrases.length) await wordsNet();
      if (opt.war) await warNet();
      await looksNet();
    }
    for (const [i, [f, old]] of todo.entries()) {
      if (stopAsked) { rep.failed.push(`${f.name} (stopped before it was read)`); continue; }
      try {
        const { rec, found, pass } = await readVideo(f, opt, (p, text) => prog((i + p) / todo.length, `Reading ${todo.length > 1 ? `video ${i + 1} of ${todo.length}, ` : ''}${f.name}: ${text}.`), old);
        if (old && !videos.includes(old)) throw new Error('it was removed from the catalogue in the meantime');
        const { fresh, touched, again: known } = reconcile(found, things.filter(t => t.videoId === rec.id), Math.max(opt.every, ...rec.passes.map(p => p.every)) / 2);
        if (pass) rec.passes.push(pass);
        if (!old) videos.push(rec);
        things.push(...fresh); files.set(rec.id, f); rep.done.push({ v: rec, pass, n: fresh.length, known, old: !!old });
        try { await write(s => { s('videos').put(rec); [...fresh, ...touched].forEach(x => s('things').put(x)); }); } catch (e) { rep.unsaved = e.message; }
      } catch (e) { rep.failed.push(`${f.name} (${e.message || e})`); }
    }
  } catch (e) { rep.error = String(e.message || e); }
  busy = false; again = []; $('#prog').hidden = true; lock(false);
  review(rep);
}

// ---- finding a video's file again. The browser forgets files between visits, so the person points to it.
let connWanted = null;
function needFile(v, then) { if (files.has(v.id)) return then(); connWanted = [v, then]; $('#conn').click(); }
async function connect(f) {
  const [v, then] = connWanted || []; connWanted = null; if (!v || !f) return;
  let ok = f.size === v.size && (f.lastModified === v.modified && f.name === v.name.split('/').pop());
  if (!ok && f.size === v.size && v.sha256) ok = await sha256(f) === v.sha256; // a copy, or a file someone else sent
  if (!ok) return alert(`This is not the file that was read as ${v.name}. Please choose that file.`);
  files.set(v.id, f); then();
}
let again = []; // ids of the videos that are about to be searched once more
function startAgain(ids) { again = ids; msg(''); show('import'); $('#again-go').focus(); }

// ---------------------------------------------------------------- 2. check
function review(rep) {
  const ck = [], add = (st, html) => ck.push(`<li class="ck ${st}"><span class="ic" aria-hidden="true">${st === 'ok' ? '✓' : st === 'warn' ? '!' : '✕'}</span><span><span class="sr">${st === 'ok' ? 'Done: ' : st === 'warn' ? 'Warning: ' : 'Problem: '}</span>${html}</span></li>`);
  let n = 0;
  for (const { v, pass: p, n: c, known, old } of rep.done) {
    n += c;
    if (!p) { add('ok', `${esc(v.name)} was added without being searched, because no kind of thing was chosen. You can add things from it by hand, or search it later.`); continue; }
    const cut = p.stopped || p.error;
    add(cut || p.skipped ? 'warn' : 'ok', `${esc(v.name)} gave ${plural(c, old ? 'new thing' : 'thing')} from ${plural(p.looked, 'picture')}, one every ${p.every} seconds.${known ? ` ${plural(known, 'appearance was', 'appearances were')} already in the catalogue and not added again.` : ''}${cut ? ` ${p.error ? `Reading ended with an error (${esc(p.error)})` : 'You stopped it'} at ${timecode(p.through)}, so the rest of this video has not been looked at.` : ''}${p.skipped ? ` ${plural(p.skipped, 'picture')} could not be read and ${p.skipped === 1 ? 'was' : 'were'} skipped.` : ''}`);
  }
  if (rep.imported) { n = rep.imported.n; add('ok', `The collection "${esc(rep.imported.name)}" was opened with ${plural(n, 'thing')}. The labels and marks in it were made by whoever sent it to you.`); }
  if (rep.failed.length) add(rep.done.length ? 'warn' : 'bad', `${plural(rep.failed.length, 'video')} could not be read: ${rep.failed.slice(0, 8).map(esc).join('; ')}${rep.failed.length > 8 ? '; and others' : ''}.`);
  if (rep.dup?.length) add('ok', `${plural(rep.dup.length, 'video was', 'videos were')} already in the catalogue and not searched again. The file is connected now, so you can watch it, add things from it by hand, or search it for something else.`);
  if (rep.other) add('warn', `${plural(rep.other, 'file is', 'files are')} not a video and ${rep.other === 1 ? 'was' : 'were'} left out.`);
  if (rep.unsaved) add('bad', `The results could not be saved in this browser (${esc(rep.unsaved)}), so they will be gone when you close this tab. Export what you need before then.`);
  if (rep.error) add('bad', `The work stopped with an error: ${esc(rep.error)}. If a model was still downloading, check the connection, reload this page and add the videos again.`);
  if (!db) add('warn', 'This browser is not saving your work, so it will be gone when you close this tab.');
  $('#rev').innerHTML = `<div><p class="eyebrow">Check what was read</p><h2>${n ? `${plural(n, 'thing')} added to your catalogue` : 'Nothing new was added'}</h2><ul class="checks">${ck.join('')}</ul>
    <p class="note">These are suggestions from a model that has never seen your case. It misses things, gives things the wrong name, and may list one person several times or group two similar things under one entry. If something is not here, that does not mean it is not in the video.</p></div>
    <div class="rev-side">${videos.length ? `<button class="btn pri lg" type="button" id="rev-go">${rep.imported ? 'Open the collection' : 'See what was found'}</button>` : ''}${rep.dup?.length ? '<button class="btn" type="button" id="rev-again">Search them for something else</button>' : ''}<button class="btn" type="button" id="rev-add">${rep.done.length ? 'Add more videos' : 'Go back'}</button></div>`;
  $('#rev-go')?.addEventListener('click', () => work(rep.imported ? 'collections' : 'things'));
  $('#rev-again')?.addEventListener('click', () => startAgain(rep.dup));
  $('#rev-add').addEventListener('click', () => show('import'));
  show('review'); $('#rev-go')?.focus();
}

// ---------------------------------------------------------------- screens
// like: {vecs, title, skip, subject}. at: which appearance of the open entry is on show.
let view = 'things', like = null, shown = PAGE, order = [], current = null, at = 0, coll = null, subj = null;
const hidden = new Set(), chosen = new Set();
function show(s) {
  for (const x of ['import', 'review', 'work']) $('#scr-' + x).hidden = x !== s;
  $('#views').hidden = $('#hdr-add').hidden = s !== 'work';
  $('#hdr-count').textContent = things.length ? `${plural(things.length, 'thing')} from ${plural(videos.length, 'video')}` : '';
  if (s === 'import') {
    const list = again.map(id => videos.find(v => v.id === id)).filter(Boolean);
    $('#again').hidden = !list.length; $('#drop').hidden = !!list.length;
    $('#again-list').textContent = list.length === 1 ? list[0].name : `${plural(list.length, 'video')}: ${list.slice(0, 5).map(v => v.name).join(', ')}${list.length > 5 ? ' and others' : ''}`;
    $('#saved').innerHTML = videos.length ? `<button class="sample" type="button"><span class="badge">Saved in this browser</span><strong>Go back to your catalogue</strong><span class="muted">It holds ${plural(things.length, 'thing')} from ${plural(videos.length, 'video')}${collections.length ? ` and ${plural(collections.length, 'collection')}` : ''}.</span><span class="go">Open the catalogue</span></button>` : '';
    $('#saved button')?.addEventListener('click', () => work());
  }
}
function work(v = view) {
  if (v !== view) $('#main').scrollTop = 0;
  view = v; show('work');
  for (const b of $$('#views button')) { const on = b.dataset.view === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
  for (const e of $$('#scr-work [data-for]')) e.hidden = e.dataset.for !== v;
  draw();
}
const draw = () => ({ things: renderThings, subjects: renderSubjects, collections: renderCollections })[view]();
const msg = (t) => { const m = $('#imp-msg'); m.hidden = !t; m.textContent = t; m.classList.toggle('err', !!t); };
const prog = (f, text) => { if (!busy) return; $('#prog').hidden = false; $('#prog-fill').style.width = Math.round(Math.min(1, f) * 100) + '%'; $('#prog-text').textContent = text; };

// ---------------------------------------------------------------- 3. found things
function listThings() {
  const v = $('#f-video').value, st = $('#f-status').value, so = $('#f-sort').value;
  const passed = things.filter(t => (!v || t.videoId === v) && (st === 'all' || (st === 'open' ? t.status !== 'rejected' : st === 'unchecked' ? unchecked(t) : st === 'hand' ? t.hand : t.status === st)));
  const at = new Map(videos.map((x, i) => [x.id, i])), often = (t) => t.seen.reduce((a, s) => a + s.n, 0);
  let list = passed.filter(t => !hidden.has(name(t)));
  if (like) { list = list.filter(t => t.vec && !like.skip?.has(t.id)); const s = new Map(list.map(t => [t, Math.max(...like.vecs.map(v => dot(v, t.vec)))])); list.sort((a, b) => s.get(b) - s.get(a)); }
  else list.sort(so === 'score' ? (a, b) => (b.score ?? 2) - (a.score ?? 2) : so === 'often' ? (a, b) => often(b) - often(a) : (a, b) => at.get(a.videoId) - at.get(b.videoId) || a.seen[0].t0 - b.seen[0].t0);
  return { passed, list };
}
const tile = (t, extra = '') => `<div class="tile${chosen.has(t.id) ? ' sel' : ''}" data-id="${esc(t.id)}">
  <button class="im" type="button" data-open aria-label="Open ${esc(name(t))} from ${esc(vname(t))} at ${timecode(t.t)}"><img src="${url(t.crop)}" alt="" loading="lazy"></button>${extra}</div>`;
function renderThings() {
  const fv = $('#f-video'), keep = fv.value;
  fv.innerHTML = `<option value="">All ${plural(videos.length, 'video')}</option>` + videos.map(v => `<option value="${esc(v.id)}">${esc(v.name)}</option>`).join('');
  fv.value = videos.some(v => v.id === keep) ? keep : '';
  const { passed, list } = listThings(), counts = new Map();
  for (const t of passed) counts.set(name(t), (counts.get(name(t)) || 0) + 1);
  $('#f-labels').innerHTML = [...counts].sort((a, b) => b[1] - a[1]).map(([l, n]) => `<label class="${hidden.has(l) ? 'off' : ''}" style="grid-template-columns:16px minmax(0,1fr) auto"><input type="checkbox" value="${esc(l)}" ${hidden.has(l) ? '' : 'checked'}><span class="t">${esc(l)}</span><span class="n">${nf(n)}</span></label>`).join('') || '<p class="hint">Nothing matches these filters.</p>';
  $('#vids').innerHTML = videos.map(v => `<div class="vrow"><b>${esc(v.name)}</b><button class="lnk" type="button" data-rm="${esc(v.id)}" aria-label="Remove ${esc(v.name)}">Remove</button><span class="muted">${v.dur ? `${short(v.dur)} long, ` : ''}${plural(things.filter(t => t.videoId === v.id).length, 'thing')}${v.imported ? ', from a collection file' : ''}</span>
    <span class="muted">${v.passes.length ? v.passes.map(p => `Searched for ${esc(passText(p))}.`).join('<br>') : 'Not searched yet.'}</span><button class="lnk" type="button" data-again="${esc(v.id)}" aria-label="Search ${esc(v.name)} again">Search ${v.passes.length ? 'again' : 'it'}</button></div>`).join('');
  order = list.map(t => t.id);
  const leads = list.filter(t => t.lead && t.status === 'unchecked').length;
  $('#t-mark').hidden = !videos.length;
  $('#t-head').innerHTML = !things.length ? videos.length ? 'Nothing is in your catalogue yet. You can add things from your videos by hand, or search them.' : 'There is nothing in your catalogue yet. Add a video to begin.'
    : like ? `These are ordered by how much they look like the <b style="font-size:inherit">${esc(like.title)}</b>, most alike first.${like.subject ? ' What already belongs to it is left out. Tick the ones that show the same subject.' : ''} A resemblance is not an identification. <button class="lnk" type="button" id="unlike">Go back to the full list</button>`
    : `<b>${nf(list.length)}</b> ${list.length === 1 ? 'thing' : 'things'} from ${plural(new Set(list.map(t => t.videoId)).size, 'video')}${leads ? `, including ${plural(leads, 'unvalidated lead')} that a person still needs to check` : ''}.`;
  $('#unlike')?.addEventListener('click', () => { like = null; renderThings(); });
  $('#t-grid').innerHTML = list.slice(0, shown).map(t => tile(t, `<label class="tick"><span class="sr">Choose ${esc(name(t))} at ${timecode(t.t)}</span><input type="checkbox" data-pick ${chosen.has(t.id) ? 'checked' : ''}></label>
    <div class="cap"><b>${esc(name(t))}</b>${status(t)}<span class="mono">${timecode(t.t)}</span><span class="f" title="${esc(vname(t))}">${esc(vname(t))}</span>${t.seen.length > 1 ? `<span>Seen ${t.seen.length} separate times</span>` : ''}${t.subjectId && subjOf(t) ? `<span>Part of <b style="font-size:inherit">${esc(subjOf(t).name)}</b></span>` : ''}</div>`)).join('');
  $('#t-more').hidden = list.length <= shown; $('#t-more button').textContent = `Show more of the ${nf(list.length)}`;
  renderPicked();
}
const collOptions = () => `<option value="new">A new collection</option>${collections.map(c => `<option value="${esc(c.id)}" ${c === coll ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}`;
const subjOf = (t) => subjects.find(s => s.id === t.subjectId);
const subjOptions = (sel, none) => `${none ? '<option value="">None</option>' : ''}<option value="new">A new subject</option>${subjects.map(s => `<option value="${esc(s.id)}" ${s.id === sel ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}`;
function renderPicked() {
  const n = chosen.size, vs = new Set([...chosen].map(i => byId(i)?.videoId));
  $('#picked').innerHTML = n ? `<b>${plural(n, 'thing')} chosen</b>
      <span class="grp"><label class="sr" for="p-to">Collection</label><select id="p-to">${collOptions()}</select><button class="btn sm${like?.subject ? '' : ' pri'}" type="button" data-act="add">Add to this collection</button></span>
      <span class="grp"><label class="sr" for="p-sub">Subject</label><select id="p-sub">${subjOptions(like?.subject || subj?.id)}</select><button class="btn sm${like?.subject ? ' pri' : ''}" type="button" data-act="subject">Same subject</button></span>
      ${n > 1 && vs.size === 1 ? '<button class="btn sm" type="button" data-act="merge" title="For one thing that was listed more than once in the same video">Merge into one entry</button>' : ''}
      <button class="btn sm" type="button" data-act="confirmed">Mark as right</button><button class="btn sm" type="button" data-act="rejected">Mark as wrong</button><button class="lnk" type="button" data-act="none">Clear the choice</button>`
    : `<span class="muted">Tick pictures to add them to a collection, say that they show the same subject, merge repeats, or mark whether the tool was right.</span>${order.length ? `<button class="lnk" type="button" data-act="all">Choose all ${nf(order.length)}</button>` : ''}`;
}
function addTo(id, ids) {
  let c = collections.find(x => x.id === id);
  if (!c) {
    const n = prompt('What would you like to call this collection?', `Collection ${collections.length + 1}`); if (n === null) return null;
    collections.push(c = { id: uid(), name: n.trim().slice(0, 140) || `Collection ${collections.length + 1}`, about: '', items: [], created: Date.now() });
  }
  const have = new Set(c.items.map(i => i.id)); c.items.push(...ids.filter(i => !have.has(i)).map(id => ({ id, note: '' })));
  coll = c; save('collections', c); return c;
}
// Subjects are the investigator's own decision that several entries, in any video, show the same person or thing.
function toSubject(id, ids) {
  const list = ids.map(byId).filter(Boolean); let s = subjects.find(x => x.id === id);
  if (!s) {
    const n = prompt('What would you like to call this subject? For a person nobody has identified, a description such as "man in red cap" is best.', `Subject ${subjects.length + 1}`); if (n === null) return null;
    subjects.push(s = { id: uid(), name: n.trim().slice(0, 140) || `Subject ${subjects.length + 1}`, kind: '', about: '', created: Date.now() });
  }
  const moved = list.filter(t => t.subjectId && t.subjectId !== s.id && subjOf(t));
  if (moved.length && !confirm(`${plural(moved.length, 'entry belongs', 'entries belong')} to another subject (${[...new Set(moved.map(t => subjOf(t).name))].join(', ')}). Move ${moved.length === 1 ? 'it' : 'them'} to "${s.name}"?`)) { if (!subjects.some(x => x.id === id)) subjects.pop(); return null; }
  list.forEach(t => { t.subjectId = s.id; }); subj = s;
  write(w => { w('subjects').put(s); list.forEach(t => w('things').put(t)); }).catch(saveFailed); return s;
}
async function merge(ids) {
  const list = ids.map(byId).filter(Boolean); if (list.length < 2) return false;
  if (new Set(list.map(t => t.subjectId).filter(Boolean)).size > 1) { alert('These entries belong to different subjects. Take them out of one subject first, and then merge them.'); return false; }
  const clash = list.some((a, i) => list.slice(i + 1).some(b => a.group === b.group && a.seen.some(x => b.seen.some(y => overlap(x, y)))));
  if (!confirm(`Merge ${list.length} entries into one?${clash ? ' Some of them are on screen at the same moment, so they may be different things.' : ''} ${list.some(t => t.seen.some(s => !s.crop)) ? 'Some appearances were saved by an earlier version of this tool, and those cannot be taken out again.' : 'You can take an appearance out again later by opening the entry.'}`)) return false;
  const [keep, ...rest] = list, gone = new Set(rest.map(t => t.id)); mergeThings(list);
  const inColl = collections.filter(c => c.items.some(i => gone.has(i.id)));
  for (const c of inColl) {
    let kept = null; // the merged entry takes the place of the first of them, with all their notes
    c.items = c.items.filter(i => {
      if (i.id !== keep.id && !gone.has(i.id)) return true;
      if (!kept) { kept = i; i.id = keep.id; return true; }
      if (i.note) kept.note = [kept.note, i.note].filter(Boolean).join(' / '); return false;
    });
  }
  things = things.filter(t => !gone.has(t.id)); if (like) like.skip?.forEach(i => { if (gone.has(i)) like.skip.add(keep.id); });
  await write(s => { s('things').put(keep); gone.forEach(i => s('things').delete(i)); inColl.forEach(c => s('collections').put(c)); }).catch(saveFailed);
  return true;
}
function split(t, i) {
  if (!canSplit(t, i)) return null;
  const n = splitOff(t, i, uid()); things.push(n); save('things', t, n); return n;
}
async function deleteThing(t) {
  const inColl = collections.filter(c => c.items.some(i => i.id === t.id));
  if (!confirm(`Delete "${name(t)}" from the catalogue?${inColl.length ? ' It will also disappear from your collections.' : ''} This cannot be undone.`)) return false;
  for (const c of inColl) c.items = c.items.filter(i => i.id !== t.id);
  things = things.filter(x => x !== t); chosen.delete(t.id);
  await write(s => { s('things').delete(t.id); inColl.forEach(c => s('collections').put(c)); }).catch(saveFailed); return true;
}
function mark(ids, st) { const l = ids.map(byId).filter(Boolean); l.forEach(t => { t.status = st; }); return save('things', ...l); }

async function remove(videoId) {
  const v = videos.find(x => x.id === videoId), gone = things.filter(t => t.videoId === videoId), ids = new Set(gone.map(t => t.id));
  const inColl = collections.filter(c => c.items.some(i => ids.has(i.id)));
  if (!confirm(`Remove ${v.name} and the ${plural(gone.length, 'thing')} found in it?${inColl.length ? ` They will also disappear from ${inColl.map(c => `"${c.name}"`).join(', ')}.` : ''} This cannot be undone. Your own video file is not touched.`)) return;
  for (const c of inColl) c.items = c.items.filter(i => !ids.has(i.id));
  things = things.filter(t => !ids.has(t.id)); videos = videos.filter(x => x !== v); ids.forEach(i => chosen.delete(i)); like = null; files.delete(videoId);
  await write(s => { s('videos').delete(videoId); ids.forEach(i => s('things').delete(i)); inColl.forEach(c => s('collections').put(c)); });
  show('work'); renderThings();
}
async function wipe() {
  if (!confirm(`Delete all ${plural(things.length, 'thing')}${subjects.length ? `, ${plural(subjects.length, 'subject')}` : ''} and ${plural(collections.length, 'collection')} from this browser? This cannot be undone, so download the collections you want to keep first. Your own video files are not touched.`)) return;
  await write(s => STORES.forEach(x => s(x).clear()));
  videos = []; things = []; collections = []; subjects = []; chosen.clear(); like = coll = subj = null; again = []; for (const u of urls.values()) URL.revokeObjectURL(u); urls.clear(); show('import');
}

// ---------------------------------------------------------------- one thing
const boxStyle = (t, box = t.box) => { const v = vid(t), [a, b, c, d] = box; return `left:${a / v.w * 100}%;top:${b / v.h * 100}%;width:${(c - a) / v.w * 100}%;height:${(d - b) / v.h * 100}%`; };
const span = (s) => `${timecode(s.t0)}${s.t1 > s.t0 ? ` to ${timecode(s.t1)}` : ''}`;
function openThing(id, n = null) {
  const t = byId(id), v = t && vid(t); if (!t || !v) return;
  if (n === null || !t.seen[n]?.crop) n = Math.max(0, t.seen.findIndex(s => s.crop && s.crop === t.crop));
  current = id; at = n; const s = t.seen[n], pos = order.indexOf(id), file = files.get(v.id), old = t.seen.some(x => !x.crop);
  $('#dlg-prev').disabled = pos <= 0; $('#dlg-next').disabled = pos < 0 || pos >= order.length - 1;
  $('#dlg-t').textContent = name(t);
  $('#dlg-b').innerHTML = `<div><div class="view" id="d-view"><img src="${url(s.frame)}" alt="The frame at ${timecode(s.t)}"><span class="bx" style="${boxStyle(t, s.box)}"></span></div>
      <p class="hint" style="margin-top:8px"><button class="lnk" type="button" data-d="play">${file ? 'Watch this moment in the video' : 'Choose the video file to watch this moment'}</button>${file ? '' : '. The browser does not keep your files between visits. The video will not be read a second time.'}</p>
      <h3 style="margin:16px 0 0;font-size:15px">Where it was seen</h3>
      <p class="hint">${t.seen.length > 1 ? 'Choose a picture to see its frame. These appearances were grouped because they look alike to a model, or because a person merged them. If one shows something else, take it out and it becomes an entry of its own.' : 'The tool follows a thing by its place in the picture, so it can switch from one person to another when they cross.'}${old ? ' Appearances without a frame were saved by an earlier version of this tool and cannot be opened or taken out.' : ''}</p>
      <div class="seen">${t.seen.slice(0, 200).map((x, i) => `<figure><button class="im" type="button" data-seen="${i}" aria-pressed="${i === n}" ${x.crop ? '' : 'disabled'} aria-label="Show the frame at ${timecode(x.t ?? x.t0)}"><img src="${url(x.thumb)}" alt=""></button><figcaption class="tl-time">${span(x)}${canSplit(t, i) ? `<br><button class="lnk" type="button" data-split="${i}" aria-label="Take out the appearance at ${timecode(x.t0)}">Take out</button>` : ''}</figcaption></figure>`).join('')}</div></div>
    <div>${t.lead && t.status === 'unchecked' ? `<p class="note" style="margin-top:0;border-color:var(--caveat)"><span class="lead">${WARN} This is an unvalidated lead.</span> The detector that suggested it is often wrong. Please look at the frame, and at the video around it, before you rely on it.</p>` : ''}
      <dl><dt>File</dt><dd>${esc(v.name)}</dd><dt>Time</dt><dd class="mono">${timecode(s.t)}</dd>${s.hand ? `<dt>Label</dt><dd>${esc(s.label)}, written by a person</dd>` : `<dt>The tool's label</dt><dd>${esc(s.label)}</dd><dt>Score</dt><dd>${s.score.toFixed(2)} from ${esc(s.model)}. It ranks guesses and is not a probability.</dd>`}<dt>Checked</dt><dd>${esc(plainStatus(t))}</dd>${v.sha256 ? `<dt>File's SHA-256</dt><dd class="mono" style="font-size:11.5px">${esc(v.sha256)}</dd>` : ''}</dl>
      <div class="acts"><button class="btn" type="button" data-d="confirmed" aria-pressed="${t.status === 'confirmed'}">The label is right</button><button class="btn" type="button" data-d="rejected" aria-pressed="${t.status === 'rejected'}">The label is wrong</button>${t.status !== 'unchecked' ? '<button class="lnk" type="button" data-d="unchecked">Undo the mark</button>' : ''}</div>
      <label class="fld"><span>Your own label, if you would call it something else</span><input type="text" id="d-own" maxlength="80" value="${esc(t.own)}" placeholder="${esc(t.label)}"></label>
      <label class="fld"><span>Subject it shows</span><select id="d-sub">${subjOptions(t.subjectId, true)}</select></label>
      <label class="fld"><span>Collection</span><select id="d-to">${collOptions()}</select></label>
      <div class="acts"><button class="btn pri" type="button" data-d="add">Add to this collection</button><button class="btn" type="button" data-kit-save>Save to case</button>${t.vec ? '<button class="btn" type="button" data-d="like">Find things that look like this</button>' : ''}<button class="btn" type="button" data-d="mark">Add something else from this video</button>${t.seen.every(x => x.hand) ? '<button class="btn ghost" type="button" data-d="delete">Delete</button>' : ''}</div>
      <p class="hint" id="d-msg" role="status" style="margin-top:8px"></p></div>`;
  if (!$('#dlg').open) $('#dlg').showModal();
}
// What the kit's "Save to case" button offers: the open entry, or the ticked ones, or everything in view. What a person has gathered in a collection or a subject is ticked at once.
window.kitCase = {
  async offer() {
    if ($('#scr-work').hidden) return [];
    const one = $('#dlg').open && byId(current), own = !one && view !== 'things', notes = new Map(own && view === 'collections' && coll ? coll.items.map(i => [i.id, i.note]) : []), list = one ? [one] : chosen.size && !own ? [...chosen].map(byId) : order.map(byId).filter(t => t && t.status !== 'rejected').slice(0, 200);
    return Promise.all(list.filter(t => t && vid(t)).map(async t => {
      const v = vid(t), s = one ? t.seen[at] : t.seen.find(x => x.crop && x.crop === t.crop) || t.seen[0], who = subjOf(t)?.name;
      return { key: `videologue:${v.sha256 || v.id}:${t.id}`, title: name(t), kind: 'moment', at: { t0: s.t0, t1: s.t1 }, thumb: await dataUrl(s.thumb), concerns: who ? [who] : null, source: v.sha256 ? { sha256: v.sha256, name: v.name, size: v.size } : files.has(v.id) ? { file: files.get(v.id) } : { name: v.name, size: v.size },
        text: [notes.get(t.id), t.seen.length > 1 && `Seen ${t.seen.length} times: ${t.seen.slice(0, 20).map(span).join(', ')}${t.seen.length > 20 ? ' and later' : ''}.`, t.own && t.own !== t.label && !s.hand && `The tool called it ${t.label}.`, t.lead && 'An unvalidated lead: the detector that suggested it is often wrong.', t.status === 'confirmed' && 'A person marked the label as right in Videologue.'].filter(Boolean).join(' '),
        made: s.hand ? null : { by: `Videologue (${s.model || 'object detector'})` }, pick: !!one || own || chosen.size > 0 };
    }));
  },
  file: () => files.get($('#dlg').open ? byId(current)?.videoId : files.size === 1 ? [...files.keys()][0] : '') || null
};
async function dlgAct(a) {
  const t = byId(current), s = t.seen[at];
  if (['confirmed', 'rejected', 'unchecked'].includes(a)) { mark([t.id], a); openThing(t.id, at); $(`#dlg-b [data-d=${a}]`)?.focus(); }
  if (a === 'add') { const c = addTo($('#d-to').value, [t.id]); if (c) { $('#d-to').innerHTML = collOptions(); $('#d-msg').textContent = `It is now in "${c.name}".`; } }
  if (a === 'like') { like = { vecs: [s.vec || t.vec], title: `${name(t)} from ${vname(t)}` }; $('#f-video').value = ''; shown = PAGE; $('#dlg').close(); work('things'); $('#main').scrollTop = 0; } // from all videos, whatever the list was showing
  if (a === 'mark') { $('#dlg').close(); openMark(t.videoId, s.t); }
  if (a === 'delete' && await deleteThing(t)) $('#dlg').close();
  if (a === 'play') needFile(vid(t), () => {
    if (current !== t.id || !$('#dlg').open) return;
    const v = document.createElement('video'), u = URL.createObjectURL(files.get(t.videoId)); v.controls = v.muted = true; v.src = u; v.onloadedmetadata = () => { v.currentTime = Math.max(0, s.t - 1); v.play().catch(() => { }); }; $('#d-view').replaceChildren(v);
  });
}

// ---------------------------------------------------------------- adding a thing by hand
// shot: {frame, box, t}, the picture and box as they were when the person drew it.
const mk = { v: null, el: null, shot: null, from: 0, to: 0 };
function openMark(videoId, t = 0) {
  const v = videos.find(x => x.id === videoId) || videos.find(x => files.has(x.id)) || videos[0]; if (!v) return;
  const f = $('#mark-f').elements;
  f.video.innerHTML = videos.map(x => `<option value="${esc(x.id)}" ${x === v ? 'selected' : ''}>${esc(x.name)}</option>`).join('');
  $('#mark-labels').innerHTML = [...new Set(things.map(name))].sort().map(l => `<option value="${esc(l)}">`).join('');
  f.sub.innerHTML = subjOptions(like?.subject, true); f.coll.innerHTML = `<option value="">None</option>${collOptions().replace(' selected', '')}`;
  $('#mark-msg').textContent = '';
  if (!$('#mark').open) $('#mark').showModal();
  markVideo(v, t);
}
function markVideo(v, t = 0) {
  markClear(); dropMarkVideo(); mk.v = v;
  const has = files.has(v.id); $('#mark-need').hidden = has; $('#mark-play').hidden = !has;
  $('#mark-name').textContent = v.name; if (!has) return;
  const el = document.createElement('video'); mk.el = el; el.muted = true; el.playsInline = true; el.preload = 'auto';
  el.onloadedmetadata = () => { $('#mark-at').max = el.duration; el.currentTime = Math.min(t, el.duration); };
  el.onerror = () => { if (mk.el === el) $('#mark-msg').textContent = 'This browser cannot play this video.'; };
  el.ontimeupdate = el.onseeked = markTime; el.onplay = el.onpause = () => { $('#mark-pp').textContent = el.paused ? 'Play' : 'Pause'; };
  el.src = URL.createObjectURL(files.get(v.id)); $('#mark-view').prepend(el);
}
function dropMarkVideo() { const el = mk.el; mk.el = null; if (el) { el.pause(); el.onerror = null; URL.revokeObjectURL(el.src); el.remove(); el.removeAttribute('src'); el.load(); } }
function markTime() {
  const t = mk.el?.currentTime ?? 0; $('#mark-at').value = t; $('#mark-t').textContent = timecode(t);
  $('#mark-box').hidden = !mk.shot || Math.abs(mk.shot.t - t) > .02;
}
function markClear() { mk.shot = null; $('#mark-box').hidden = true; markState(); }
function markState() {
  const s = mk.shot; $('#mark-save').disabled = !s; $('#mark-span').hidden = !s;
  $('#mark-how').textContent = s ? `You marked the picture at ${timecode(s.t)}. Draw again to change it.` : 'Stop at the right moment, and then draw a box around the thing with the mouse or a finger.';
  if (s) $('#mark-range').textContent = `In view from ${timecode(mk.from)} to ${timecode(mk.to)}.`;
}
function markShot(box) {
  const el = mk.el, t = el.currentTime;
  mk.shot = { frame: canvasOf(el, 0, 0, el.videoWidth, el.videoHeight, Infinity), box, t }; mk.from = mk.to = t;
  $('#mark-box').style.cssText = boxStyle({ videoId: mk.v.id }, box); markTime(); markState();
}
function markDraw(e) { // pointer pressed on the picture
  const el = mk.el; if (!el || el.readyState < 2 || el.seeking || e.button) return;
  e.preventDefault(); el.pause();
  const area = $('#mark-draw'), R = area.getBoundingClientRect(), W = el.videoWidth, H = el.videoHeight, pt = (ev) => [Math.min(1, Math.max(0, (ev.clientX - R.left) / R.width)) * W, Math.min(1, Math.max(0, (ev.clientY - R.top) / R.height)) * H], a = pt(e);
  const box = (ev) => { const b = pt(ev); return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])].map(Math.round); };
  area.setPointerCapture(e.pointerId);
  area.onpointermove = (ev) => { $('#mark-box').hidden = false; $('#mark-box').style.cssText = boxStyle({ videoId: mk.v.id }, box(ev)); };
  area.onpointerup = area.onpointercancel = (ev) => {
    area.onpointermove = area.onpointerup = area.onpointercancel = null; const b = box(ev);
    if (ev.type === 'pointerup' && b[2] - b[0] >= 8 && b[3] - b[1] >= 8) { markShot(b); if (!$('#mark-f').elements.label.value) $('#mark-f').elements.label.focus(); }
    else if (mk.shot) { $('#mark-box').style.cssText = boxStyle({ videoId: mk.v.id }, mk.shot.box); markTime(); } else $('#mark-box').hidden = true;
  };
}
async function markSave() {
  const f = $('#mark-f').elements, label = f.label.value.trim(), say = (t) => { $('#mark-msg').textContent = t; }, { shot, v, from, to } = mk;
  if (!shot) return; if (!label) { say('Please write what it is.'); return f.label.focus(); }
  $('#mark-save').disabled = true; say('Saving. The first time, the tool also downloads the small model that compares pictures.');
  try {
    const seen = await sighting(shot.frame, { group: 'by hand', label, model: 'Added by hand', score: null, hand: true, box: shot.box }, { t0: from, t1: to, n: 1, t: shot.t, path: [[+shot.t.toFixed(3), ...shot.box]] }, brought[v.sha256]);
    if (!videos.includes(v)) throw new Error('the video was removed from the catalogue');
    const t = refresh({ id: uid(), videoId: v.id, subjectId: null, status: 'unchecked', own: '', seen: [seen] });
    things.push(t); await save('things', t);
    if (f.sub.value) { const s = toSubject(f.sub.value, [t.id]); f.sub.innerHTML = subjOptions(s?.id, true); }
    if (f.coll.value) { const c = addTo(f.coll.value, [t.id]); f.coll.innerHTML = `<option value="">None</option>${collOptions()}`; if (!c) f.coll.value = ''; }
    if (mk.shot === shot) markClear();
    f.label.value = ''; say(`"${label}" is now in your catalogue.${seen.vec ? '' : ' It could not be compared with other pictures, so it will not show up when you look for look-alikes.'} You can mark something else.`);
  } catch (e) { say(`It could not be added: ${e.message}`); markState(); }
}

// ---------------------------------------------------------------- subjects
const SUBJ_KINDS = ['Person', 'Vehicle', 'Place', 'Flag, logo or marking', 'Weapon or equipment', 'Something else'];
const membersOf = (s) => { const o = new Map(videos.map((v, i) => [v.id, i])); return things.filter(t => t.subjectId === s.id && vid(t)).sort((a, b) => o.get(a.videoId) - o.get(b.videoId) || a.seen[0].t0 - b.seen[0].t0); };
function renderSubjects() {
  if (!subjects.includes(subj)) subj = subjects[0] || null;
  $('#slist').innerHTML = subjects.map(s => { const m = membersOf(s); return `<button class="cbtn" type="button" data-s="${esc(s.id)}" aria-current="${s === subj}"><b>${esc(s.name)}</b><span class="muted">${m.length ? `${plural(m.length, 'entry', 'entries')} in ${plural(new Set(m.map(t => t.videoId)).size, 'video')}` : 'Nothing yet'}</span></button>`; }).join('') || '<p class="hint">You have not made any yet.</p>';
  const el = $('#sview');
  if (!subj) { order = []; el.innerHTML = '<p class="headline">A subject is one person, vehicle, place or symbol that you follow through your videos. You decide what belongs to it, and the tool shows where it appears and what else is on screen with it. Tick pictures under "Found things" and choose "Same subject", or start one here.</p>'; return; }
  const m = membersOf(subj), vs = [...new Set(m.map(t => t.videoId))].map(id => videos.find(v => v.id === id)), open = m.filter(unchecked).length; order = m.map(t => t.id);
  const met = subjects.filter(s => s !== subj).map(s => [s, together(m, membersOf(s))]).filter(([, l]) => l.length).map(([s, l]) => [s, l, new Set(l.map(x => x.videoId)).size]).sort((a, b) => b[2] - a[2] || b[1].length - a[1].length);
  el.innerHTML = `<section class="card"><div class="cform"><label class="fld"><span>Name</span><input type="text" id="s-name" maxlength="140" value="${esc(subj.name)}"></label>
      <label class="fld"><span>Kind</span><select id="s-kind"><option value="">Not chosen</option>${SUBJ_KINDS.map(k => `<option ${k === subj.kind ? 'selected' : ''}>${k}</option>`).join('')}</select></label>
      <label class="fld"><span>What you know, and why you think these show the same subject</span><textarea id="s-about" rows="3" maxlength="4000">${esc(subj.about)}</textarea></label>
      <div class="side-acts"><button class="btn pri" type="button" data-s-act="like" ${m.some(t => t.vec) ? '' : 'disabled'}>Find more that look like it</button><button class="btn" type="button" data-s-act="mark" ${videos.length ? '' : 'disabled'}>Add a sighting by hand</button><button class="btn" type="button" data-s-act="coll" ${m.length ? '' : 'disabled'}>Make a collection from it</button><button class="btn ghost" type="button" data-s-act="del">Delete</button></div>
      <p class="hint">A person decided that these entries show the same subject. The tool compares pictures, and never tells you who someone is.${open ? ` ${plural(open, 'entry', 'entries')} here ${open === 1 ? 'has' : 'have'} not been checked yet.` : ''}</p></div></section>
    ${m.length ? `<section class="card"><div class="cform"><h2 class="sub-h">Where it appears</h2>${vs.map(v => `<div class="strip"><span class="f" title="${esc(v.name)}">${esc(v.name)}</span><div class="lane">${m.filter(t => t.videoId === v.id).flatMap(t => t.seen.map((s, i) => `<button type="button" data-go="${esc(t.id)}" data-n="${i}" style="left:${Math.min(99, s.t0 / v.dur * 100)}%;width:${Math.max(0, s.t1 - s.t0) / v.dur * 100}%" title="${esc(name(t))}, ${span(s)}" aria-label="${esc(name(t))}, ${span(s)}"></button>`)).join('')}</div><span class="mono">${short(v.dur)}</span></div>`).join('')}
      ${met.length ? `<h2 class="sub-h">On screen at the same time</h2><ul class="met">${met.map(([s, l, n]) => `<li><button class="lnk" type="button" data-s="${esc(s.id)}">${esc(s.name)}</button> in ${plural(n, 'video')}: ${l.slice(0, 4).map(x => `<span class="mono">${timecode(x.t0)}</span> in ${esc(videos.find(v => v.id === x.videoId).name)}`).join('; ')}${l.length > 4 ? `; and ${l.length - 4} more` : ''}</li>`).join('')}</ul>` : ''}
      <p class="hint">A gap means that nobody has added a sighting there. It does not mean that the subject was absent.</p></div></section>
    <div class="grid">${m.map(t => tile(t, `<div class="cap"><b>${esc(name(t))}</b>${status(t)}<span class="mono">${timecode(t.t)}</span><span class="f" title="${esc(vname(t))}">${esc(vname(t))}</span><button class="lnk" type="button" data-s-out aria-label="Take ${esc(name(t))} at ${timecode(t.t)} out of this subject">Take out</button></div>`)).join('')}</div>` : '<p class="headline">Nothing belongs to this subject yet. Tick pictures under "Found things" and choose "Same subject".</p>'}`;
}
async function subjAct(a) {
  const s = subj, m = membersOf(s);
  if (a === 'like') { like = { vecs: m.flatMap(t => t.seen.map(x => x.vec)).filter(Boolean), title: s.name, skip: new Set(m.map(t => t.id)), subject: s.id }; $('#f-video').value = ''; shown = PAGE; chosen.clear(); work('things'); $('#main').scrollTop = 0; }
  if (a === 'mark') { openMark(m[0]?.videoId); $('#mark-f').elements.sub.value = s.id; }
  if (a === 'coll') { const c = { id: uid(), name: s.name, about: s.about, items: m.map(t => ({ id: t.id, note: '' })), created: Date.now() }; collections.push(c); coll = c; save('collections', c); work('collections'); }
  if (a === 'del') {
    if (!confirm(`Delete the subject "${s.name}" and what you wrote about it? Its entries stay in your catalogue. This cannot be undone.`)) return;
    const l = things.filter(t => t.subjectId === s.id); l.forEach(t => { t.subjectId = null; }); subjects = subjects.filter(x => x !== s); if (like?.subject === s.id) like = null;
    await write(w => { w('subjects').delete(s.id); l.forEach(t => w('things').put(t)); }).catch(saveFailed); renderSubjects();
  }
}

// ---------------------------------------------------------------- collections
const itemsOf = (c) => c.items.map(i => ({ ...i, t: byId(i.id) })).filter(i => i.t && vid(i.t));
function renderCollections() {
  if (!collections.includes(coll)) coll = collections[0] || null;
  $('#clist').innerHTML = collections.map(c => `<button class="cbtn" type="button" data-c="${esc(c.id)}" aria-current="${c === coll}"><b>${esc(c.name)}</b><span class="muted">${plural(c.items.length, 'thing')}</span></button>`).join('') || '<p class="hint">You have not made any yet.</p>';
  const el = $('#cview');
  if (!coll) { el.innerHTML = '<p class="headline">A collection is where you gather the things that matter, from any of your videos, in the order you want, with your own notes. Start one here, or tick pictures under "Found things" and add them.</p>'; return; }
  const items = itemsOf(coll); order = items.map(i => i.id);
  el.innerHTML = `<section class="card"><div class="cform"><label class="fld"><span>Name</span><input type="text" id="c-name" maxlength="140" value="${esc(coll.name)}"></label>
      <label class="fld"><span>What this collection is for</span><textarea id="c-about" rows="2" maxlength="4000">${esc(coll.about)}</textarea></label>
      <div class="side-acts"><button class="btn pri" type="button" data-c-act="sheet" ${items.length ? '' : 'disabled'}>Make a contact sheet</button><button class="btn" type="button" data-c-act="zip" ${items.length ? '' : 'disabled'}>Download pictures and table</button><button class="btn" type="button" data-c-act="file" ${items.length ? '' : 'disabled'}>Download the collection file</button><button class="btn" type="button" data-c-act="sort" ${items.length > 1 ? '' : 'disabled'}>Put in order of video and time</button><button class="btn ghost" type="button" data-c-act="del">Delete</button></div>
      <p class="hint" id="c-msg" role="status">The pictures and table come as a ZIP file with every picture, its source file and its time. The collection file can be opened again in Videologue on another computer.</p></div></section>
    ${items.length ? `<div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(210px,1fr))">${items.map((i, k) => tile(i.t, `<div class="cap"><b>${k + 1}. ${esc(name(i.t))}</b>${status(i.t)}<span class="mono">${timecode(i.t.t)}</span><span class="f" title="${esc(vname(i.t))}">${esc(vname(i.t))}</span>
      <textarea data-note maxlength="600" aria-label="Note for picture ${k + 1}" placeholder="Write a note about this picture">${esc(i.note)}</textarea>
      <span class="mv"><button class="lnk" type="button" data-mv="-1" ${k ? '' : 'disabled'} aria-label="Move picture ${k + 1} earlier">Earlier</button><button class="lnk" type="button" data-mv="1" ${k < items.length - 1 ? '' : 'disabled'} aria-label="Move picture ${k + 1} later">Later</button><button class="lnk" type="button" data-mv="0" aria-label="Take picture ${k + 1} out of the collection">Take out</button></span></div>`)).join('')}</div>` : '<p class="headline">This collection is empty. Tick pictures under "Found things" and add them here.</p>'}`;
}
async function collAct(a) {
  const c = coll, say = (t) => { $('#c-msg').textContent = t; };
  if (a === 'sheet') return openSheet();
  if (a === 'sort') { const at = new Map(videos.map((v, i) => [v.id, i])); c.items = itemsOf(c).sort((x, y) => at.get(x.t.videoId) - at.get(y.t.videoId) || x.t.t - y.t.t).map(({ id, note }) => ({ id, note })); save('collections', c); return renderCollections(); }
  if (a === 'del') { if (!confirm(`Delete the collection "${c.name}" and its notes? The things in it stay in your catalogue. This cannot be undone.`)) return; collections = collections.filter(x => x !== c); await write(s => s('collections').delete(c.id)); return renderCollections(); }
  say('Preparing the download.');
  try { a === 'zip' ? await exportZip(c) : await exportFile(c); say('The file is ready in your downloads.'); } catch (e) { say(`The file could not be made: ${e.message}`); }
}

// ---------------------------------------------------------------- exports
function download(blob, file) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
const dataUrl = (b) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(b); });
const CAVEAT = 'Labels and boxes were suggested by a computer model and can be wrong. Something that is missing here may still appear in the videos.';

async function exportZip(c) {
  const items = itemsOf(c), out = [], rows = [['Number', 'Label', 'Label given by the tool', 'Source file', 'Time in video', 'Seconds', 'All appearances', 'Subject', 'Checked', 'Added by hand', 'Unvalidated detector', 'Score', 'Model', 'Box left', 'Box top', 'Box right', 'Box bottom', 'Frame width', 'Frame height', 'Source SHA-256', 'Note', 'Picture', 'Frame']];
  for (const [k, { t, note }] of items.entries()) {
    const v = vid(t), base = `${String(k + 1).padStart(3, '0')}_${safeName(name(t), 30)}_${safeName(v.name.split('/').pop(), 50)}_${timecode(t.t).replace(/[:.]/g, '-')}.jpg`;
    out.push(['pictures/' + base, new Uint8Array(await t.crop.arrayBuffer())], ['frames/' + base, new Uint8Array(await t.frame.arrayBuffer())]);
    rows.push([k + 1, name(t), t.label, v.name, timecode(t.t), +t.t.toFixed(3), t.seen.map(s => `${timecode(s.t0)} to ${timecode(s.t1)}`).join('; '), subjOf(t)?.name || '', plainStatus(t), t.hand ? 'yes' : 'no', t.lead ? 'yes' : 'no', t.score === null ? '' : +t.score.toFixed(3), t.model, ...t.box.map(Math.round), v.w, v.h, v.sha256 || '', note, 'pictures/' + base, 'frames/' + base]);
  }
  out.push(['items.csv', csv(rows)], ['about.txt', `${c.name}\n\n${c.about ? c.about + '\n\n' : ''}Made with Videologue on ${stamp()}.\n${CAVEAT}\nTimes count from the start of each video file. They are not the date or hour when the events took place.\n\nHow the videos were searched\n${[...new Set(items.map(i => vid(i.t)))].map(v => `${v.name}\n${v.passes.map(p => `  - ${passText(p)}`).join('\n') || '  - not searched by the tool'}`).join('\n')}\n`]);
  download(new Blob(zip(out), { type: 'application/zip' }), safeName(c.name) + '.zip');
}
async function exportFile(c) {
  const items = itemsOf(c), vs = new Set(items.map(i => vid(i.t)));
  const subs = new Set(items.map(i => subjOf(i.t)).filter(Boolean));
  const out = { format: 'videologue-collection', version: 2, made: stamp(), name: c.name, about: c.about, videos: [...vs], subjects: [...subs], items: [] };
  const vec = (v) => v && Array.from(v, x => +x.toFixed(4)), full = async (s) => ({ ...s, thumb: await dataUrl(s.thumb), ...(s.crop ? { vec: vec(s.vec), crop: await dataUrl(s.crop), frame: await dataUrl(s.frame) } : {}) });
  for (const { t, note } of items) { const { id, videoId, subjectId, status, own } = t; out.items.push({ note, thing: { id, videoId, subjectId: subs.has(subjOf(t)) ? subjectId : null, status, own, seen: await Promise.all(t.seen.map(full)) } }); }
  download(new Blob([JSON.stringify(out)], { type: 'application/json' }), safeName(c.name) + '.videologue');
}
// A collection file comes from someone else, so every field is checked before it is kept.
async function importFile(file) {
  msg('');
  try {
    const d = JSON.parse(await file.text()); if (d?.format !== 'videologue-collection' || ![1, 2].includes(d.version) || !Array.isArray(d.items) || !Array.isArray(d.videos)) throw new Error('it is not a Videologue collection');
    const str = (x, n) => typeof x === 'string' ? x.slice(0, n) : '', num = (x) => { if (typeof x !== 'number' || !isFinite(x)) throw new Error('it is damaged'); return x; };
    const pic = (x) => { const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(x); if (!m) throw new Error('one of its pictures is damaged'); return new Blob([Uint8Array.from(atob(m[1]), ch => ch.charCodeAt(0))], { type: 'image/jpeg' }); };
    const smap = new Map(), newS = [], map = new Map(), newV = [], newT = [], oldT = [], items = [], list = (x) => Array.isArray(x) ? x : [];
    const vecOf = (x) => { if (x === null) return null; if (!Array.isArray(x) || x.length !== 384) throw new Error('it is damaged'); return Float32Array.from(x, num); };
    const boxOf = (x) => { if (!Array.isArray(x) || x.length !== 4) throw new Error('it is damaged'); return x.map(num); };
    const look = (x) => { const score = x.score === null ? null : num(x.score), box = boxOf(x.box); return { group: str(x.group, 120), label: str(x.label, 80), model: str(x.model, 120), score, t: num(x.t), box, vec: vecOf(x.vec), crop: pic(x.crop), frame: pic(x.frame), lead: !!x.lead, hand: !!x.hand || score === null }; };
    const passOf = (p) => ({ at: num(p.at ?? 0), every: num(p.every), kinds: list(p.kinds).slice(0, 40).map(k => str(k, 120)), models: [], through: num(p.through), looked: num(p.looked), skipped: num(p.skipped), stopped: !!p.stopped, error: str(p.error, 300) || null });
    for (const s of list(d.subjects)) { const have = subjects.find(x => x.id === s.id), n = have || { id: /^[0-9a-f-]{36}$/.test(s.id) ? s.id : uid(), name: str(s.name, 140) || 'Subject', kind: SUBJ_KINDS.includes(s.kind) ? s.kind : '', about: str(s.about, 4000), created: Date.now() }; smap.set(s.id, n); if (!have) newS.push(n); }
    for (const v of d.videos) {
      const key = str(v.key, 2000), have = videos.find(x => x.key === key);
      if (have) { map.set(v.id, have); continue; }
      const n = { id: uid(), key, name: str(v.name, 500) || 'unknown file', size: num(v.size), modified: num(v.modified), sha256: /^[0-9a-f]{64}$/.test(v.sha256) ? v.sha256 : null, w: num(v.w), h: num(v.h), dur: num(v.dur), passes: (d.version === 1 ? [v] : list(v.passes)).slice(0, 200).map(passOf), added: Date.now(), imported: true };
      map.set(v.id, n); newV.push(n);
    }
    for (const { note, thing: t } of d.items) {
      const v = map.get(t.videoId), sub = smap.get(t.subjectId)?.id || null; if (!v || !Array.isArray(t.seen) || !t.seen.length) throw new Error('it is damaged');
      const n = { id: uid(), videoId: v.id, subjectId: sub, status: ['confirmed', 'rejected'].includes(t.status) ? t.status : 'unchecked', own: str(t.own, 80), seen: t.seen.map(s => {
        const o = { t0: num(s.t0), t1: num(s.t1), n: num(s.n), thumb: pic(s.thumb) }; if (!s.crop) return o;
        const l = look(s); return { ...o, ...l, q: quality(l.score, l.box), path: list(s.path).slice(0, 1e5).map(p => { if (!Array.isArray(p) || p.length !== 5) throw new Error('it is damaged'); return p.map(num); }) };
      }) };
      if (d.version === 1) { Object.assign(n, look(t)); upgrade(n); }
      if (!n.seen.some(s => s.crop)) throw new Error('it is damaged');
      refresh(n);
      const same = things.find(x => x.videoId === v.id && x.t === n.t && x.label === n.label && iou(x.box, n.box) > .99);
      if (!same) newT.push(n); else if (sub && !same.subjectId) { oldT.push([same, sub]); }
      items.push({ id: (same || n).id, note: str(note, 600) });
    }
    const c = { id: uid(), name: str(d.name, 140) || 'Collection', about: str(d.about, 4000), items, created: Date.now() };
    oldT.forEach(([t, sub]) => { t.subjectId = sub; });
    await write(s => { newV.forEach(v => s('videos').put(v)); [...newT, ...oldT.map(([t]) => t)].forEach(t => s('things').put(t)); newS.forEach(x => s('subjects').put(x)); s('collections').put(c); });
    videos.push(...newV); things.push(...newT); subjects.push(...newS); collections.push(c); coll = c;
    review({ done: [], failed: [], imported: { name: c.name, n: items.length } });
  } catch (e) { msg(`This collection file could not be opened, because ${e instanceof SyntaxError ? 'it is not a Videologue collection' : e.message}. Nothing was added.`); }
}

// Contact sheets are drawn as A4 pages at 300 dots per inch, captions included, so that a picture
// cannot be separated from its source and time.
const PW = 2480, PH = 3508, MG = 130, GAP = 44;
function wrap(x, text, w, max) {
  const lines = []; let line = '';
  for (const word of String(text).split(/(?<=[\s/_-])/)) {
    let rest = word;
    if (line && x.measureText(line + rest).width > w) { lines.push(line); line = ''; }
    while (x.measureText(rest).width > w) { let n = rest.length - 1; while (n > 1 && x.measureText(rest.slice(0, n)).width > w) n--; lines.push(rest.slice(0, n)); rest = rest.slice(n); }
    line += rest;
  }
  if (line) lines.push(line);
  if (lines.length > max) { lines.length = max; lines[max - 1] = lines[max - 1].slice(0, -2) + '…'; }
  return lines.map(l => l.trimEnd());
}
async function sheetPages(c, o, only) {
  await document.fonts.ready; await Promise.all(['400 30px "Public Sans"', '700 30px "Public Sans"', '500 30px "Red Hat Mono"'].map(f => document.fonts.load(f)));
  const items = itemsOf(c), w = (PW - 2 * MG - GAP * (o.cols - 1)) / o.cols, ih = w * (o.pic === 'frame' ? .5625 : .85), fs = Math.max(24, 40 - o.cols * 2.5), lh = fs * 1.3;
  const sans = (b, s = fs) => `${b} ${s}px "Public Sans", sans-serif`, mono = `500 ${fs}px "Red Hat Mono", monospace`;
  const mx = document.createElement('canvas').getContext('2d');
  const cells = items.map(({ t, note }, k) => {
    const L = [], put = (font, text, max, color) => { mx.font = font; for (const l of wrap(mx, text, w, max)) L.push([font, l, color]); };
    put(sans(700), `${k + 1}. ${name(t)}`, 2, '#0f1720'); put(mono, timecode(t.t), 1, '#0f1720'); put(sans(400), vname(t), 3, '#4b5563');
    if (t.status !== 'unchecked' || t.lead || t.hand) put(sans(700, fs * .88), plainStatus(t), 2, t.status === 'confirmed' || (t.hand && !t.lead) ? '#0a7b5e' : '#9a5200');
    if (o.notes && note) put(sans(400), note, 5, '#0f1720');
    return { t, L, h: ih + 14 + L.length * lh };
  });
  const head = (x, n) => { let y = MG; if (!n) { x.fillStyle = '#0f1720'; x.font = sans(800, 72); for (const l of wrap(x, o.title, PW - 2 * MG, 2)) { y += 76; x.fillText(l, MG, y); } x.font = sans(400, 34); x.fillStyle = '#4b5563'; for (const l of c.about ? wrap(x, c.about.replace(/\s+/g, ' '), PW - 2 * MG, 4) : []) { y += 46; x.fillText(l, MG, y + 14); } y += 60; } return y; };
  // Lay the rows out over pages first, so each page can print "page 2 of 5".
  const rows = [], pages = [[]]; for (let i = 0; i < cells.length; i += o.cols) rows.push(cells.slice(i, i + o.cols));
  let y = head(mx, 0);
  for (const r of rows) { const h = Math.max(...r.map(q => q.h)); if (y + h > PH - MG - 110 && pages.at(-1).length) { pages.push([]); y = head(mx, 1); } pages.at(-1).push([y, r]); y += h + GAP; }
  const out = [];
  for (const [n, page] of pages.entries()) {
    if (only && n) break;
    const cv = document.createElement('canvas'); cv.width = PW; cv.height = PH; const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, PW, PH); x.imageSmoothingQuality = 'high'; head(x, n);
    for (const [top, r] of page) for (const [j, q] of r.entries()) {
      const X = MG + j * (w + GAP), b = await createImageBitmap(o.pic === 'frame' ? q.t.frame : q.t.crop), s = Math.min(w / b.width, ih / b.height), bw = b.width * s, bh = b.height * s, bx = X + (w - bw) / 2, by = top + (ih - bh) / 2;
      x.fillStyle = '#f4f5f7'; x.fillRect(X, top, w, ih); x.drawImage(b, bx, by, bw, bh); b.close();
      if (o.pic === 'frame') { const v = vid(q.t), [a, e, f, g] = q.t.box, R = [bx + a / v.w * bw, by + e / v.h * bh, (f - a) / v.w * bw, (g - e) / v.h * bh]; x.lineWidth = 9; x.strokeStyle = '#0f1720'; x.strokeRect(...R); x.lineWidth = 5; x.strokeStyle = '#ffe26a'; x.strokeRect(...R); }
      let ty = top + ih + 14; for (const [font, l, col] of q.L) { ty += lh; x.font = font; x.fillStyle = col; x.fillText(l, X, ty - lh * .25); }
    }
    x.fillStyle = '#cdd3db'; x.fillRect(MG, PH - MG - 78, PW - 2 * MG, 3); x.font = sans(400, 28); x.fillStyle = '#4b5563';
    x.fillText(`Videologue, ${stamp()}. ${CAVEAT}`, MG, PH - MG - 32); x.fillText(`Times count from the start of each file. Page ${n + 1} of ${pages.length}.`, MG, PH - MG + 8);
    out.push(cv);
  }
  return { out, total: pages.length };
}
const sheetOpts = () => { const f = $('#sheet-f').elements; return { title: f.title.value.trim() || coll.name, pic: f.pic.value, cols: +f.cols.value, notes: f.notes.checked }; };
let drawing = 0;
async function previewSheet() {
  const me = ++drawing, { out: [p], total } = await sheetPages(coll, sheetOpts(), true); if (me !== drawing) return;
  const c = $('#sheet-prev').getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(p, 0, 0, 1240, 1754);
  $('#sheet-n').textContent = `${plural(itemsOf(coll).length, 'picture')} on ${plural(total, 'A4 page')}. ${total > 1 ? 'You are looking at the first page.' : ''}`;
}
function openSheet() { $('#sheet-f').elements.title.value = coll.name; $('#sheet-msg').textContent = ''; $('#sheet').showModal(); previewSheet(); }
async function sheetPng() {
  const o = sheetOpts(), { out } = await sheetPages(coll, o), png = (c) => new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('the page is too large for this browser')), 'image/png'));
  if (out.length === 1) return download(await png(out[0]), safeName(o.title) + '.png');
  const f = []; for (const [i, c] of out.entries()) f.push([`${safeName(o.title)}-page-${String(i + 1).padStart(2, '0')}.png`, new Uint8Array(await (await png(c)).arrayBuffer())]);
  download(new Blob(zip(f), { type: 'application/zip' }), safeName(o.title) + '-contact-sheet.zip');
}
async function sheetHtml() {
  const o = sheetOpts(), figs = [];
  for (const [k, { t, note }] of itemsOf(coll).entries()) figs.push(`<figure><div class="p"><div class="i"><img src="${await dataUrl(o.pic === 'frame' ? t.frame : t.crop)}" alt="">${o.pic === 'frame' ? `<span style="${boxStyle(t)}"></span>` : ''}</div></div><figcaption><b>${k + 1}. ${esc(name(t))}</b><code>${timecode(t.t)}</code>${esc(vname(t))}${t.status !== 'unchecked' || t.lead || t.hand ? `<em>${esc(plainStatus(t))}</em>` : ''}${o.notes && note ? `<p>${esc(note)}</p>` : ''}</figcaption></figure>`);
  download(new Blob([`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(o.title)}</title><style>@page{size:A4;margin:12mm}body{font:12px/1.4 system-ui,sans-serif;color:#0f1720;margin:24px auto;max-width:1100px;padding:0 16px}h1{font-size:26px;margin:0 0 6px}.g{display:grid;grid-template-columns:repeat(${o.cols},minmax(0,1fr));gap:14px;margin-top:18px}figure{margin:0;break-inside:avoid}.p{background:#f4f5f7;aspect-ratio:${o.pic === 'frame' ? '16/9' : '1/.85'};display:grid;place-items:center;overflow:hidden}.i{position:relative;max-height:100%}img{display:block;max-width:100%;max-height:${o.pic === 'frame' ? '100%' : `${Math.round(900 / o.cols * .85)}px`}}.i span{position:absolute;border:2px solid #ffe26a;outline:1px solid #0f1720}figcaption{margin-top:5px;overflow-wrap:anywhere;color:#4b5563}figcaption b,figcaption code,figcaption em{display:block;color:#0f1720}figcaption em{font-style:normal;font-weight:700;color:#9a5200}figcaption p{margin:3px 0 0;color:#0f1720}footer{margin-top:22px;border-top:1px solid #cdd3db;padding-top:8px;color:#4b5563}@media print{body{margin:0;padding:0;max-width:none}*{print-color-adjust:exact;-webkit-print-color-adjust:exact}}</style></head><body><h1>${esc(o.title)}</h1>${coll.about ? `<p>${esc(coll.about)}</p>` : ''}<div class="g">${figs.join('')}</div><footer>Made with Videologue on ${stamp()}. ${CAVEAT} Times count from the start of each file.</footer></body></html>`], { type: 'text/html' }), safeName(o.title) + '-contact-sheet.html');
}

// ---------------------------------------------------------------- wiring
async function dropped(dt) {
  const entries = [...dt.items].map(i => i.webkitGetAsEntry?.()).filter(Boolean), out = [];
  if (!entries.length) return [...dt.files];
  const walk = async (en, path) => {
    if (en.isFile) out.push(await new Promise((r, j) => en.file(f => { if (path) Object.defineProperty(f, 'webkitRelativePath', { value: path + f.name }); r(f); }, j)));
    else { const rd = en.createReader(); let b; do { b = await new Promise((r, j) => rd.readEntries(r, j)); for (const c of b) await walk(c, path + en.name + '/'); } while (b.length); }
  };
  for (const en of entries) await walk(en, '');
  return out;
}
const on = (s, ev, fn) => $(s).addEventListener(ev, fn);
const hit = (e, sel) => e.target.closest(sel), idOf = (e) => hit(e, '[data-id]')?.dataset.id;

$('#look-groups').innerHTML = Object.entries({ ...GROUPS, other: ['Everything else', ''] }).map(([k, [title, l]]) => `<label class="pick"><input type="checkbox" value="${k}" ${['people', 'vehicles', 'street', 'carried'].includes(k) ? 'checked' : ''}><strong>${title}</strong>${k === 'people' ? '' : `<span class="hint">${k === 'other' ? 'Adds furniture, food, sports equipment, clothing and some 200 other everyday things, which usually makes for a very long list.' : `For example ${{ vehicles: 'cars, pickup trucks, heavy trucks, ambulances, helicopters and boats', street: 'flags, traffic signs, tents, barrels and surveillance cameras', carried: 'helmets, masks, backpacks, phones, cameras, megaphones and knives', animals: 'dogs, horses, donkeys and camels' }[k]}.`}</span>`}</label>`).join('');
// The choices sit below the drop area, so say above it what the next search will look for.
const lookSum = () => {
  const f = $('#look').elements, on = $$('#look-groups input:checked').map(i => i.closest('.pick').querySelector('strong').textContent.toLowerCase());
  if (f.faces.checked) on.push('faces'); if (f.described.checked) on.push('what you describe'); if (f.gun.checked) on.push('possible firearms'); if (f.war.checked) on.push('weapons and possible victims (weak model)');
  $('#look-sum').textContent = on.length ? `It will look for ${new Intl.ListFormat('en').format(on)}.` : 'It will not search the videos; you add things by hand.';
};
$('#look').addEventListener('change', lookSum); lookSum();
$('#look-go').onclick = () => { const l = $('#look'); l.scrollIntoView({ block: 'start' }); l.querySelector('input').focus({ preventScroll: true }); };
on('#look', 'submit', e => e.preventDefault());
on('#look', 'input', () => { const f = $('#look').elements; $('#o-min').textContent = (+f.min.value).toFixed(2); $('#o-same').textContent = (+f.same.value).toFixed(2); $('#phrases-f').hidden = !f.described.checked; });
on('#brand', 'click', () => { if (!busy) show('import'); });
on('#pick', 'click', () => $('#file').click()); on('#pick-dir', 'click', () => $('#dir').click()); on('#hdr-add', 'click', () => { again = []; show('import'); });
for (const i of ['#file', '#dir']) on(i, 'change', e => { ingest(e.target.files); e.target.value = ''; });
on('#again-go', 'click', searchAgain); on('#again-no', 'click', () => { again = []; videos.length ? work('things') : show('import'); });
on('#conn', 'change', e => { const f = e.target.files[0]; e.target.value = ''; connect(f); }); on('#conn', 'cancel', () => { connWanted = null; });
on('#stop', 'click', () => { stopAsked = true; $('#stop').disabled = true; });
on('#import-btn', 'click', () => $('#import-file').click());
on('#import-file', 'change', e => { if (e.target.files[0]) importFile(e.target.files[0]); e.target.value = ''; });
for (const b of $$('#views button')) b.addEventListener('click', () => { like = null; work(b.dataset.view); });
for (const s of ['#f-video', '#f-status', '#f-sort']) on(s, 'change', () => { shown = PAGE; like = s === '#f-sort' ? null : like; renderThings(); });
on('#f-labels', 'change', e => { const l = e.target.value, focus = l; e.target.checked ? hidden.delete(l) : hidden.add(l); renderThings(); $$('#f-labels input').find(i => i.value === focus)?.focus(); });
on('#f-all', 'click', () => { hidden.clear(); renderThings(); }); on('#f-none', 'click', () => { things.forEach(t => hidden.add(name(t))); renderThings(); });
on('#t-more', 'click', () => { shown += PAGE; renderThings(); });
on('#vids', 'click', e => { const b = hit(e, '[data-rm]'), a = hit(e, '[data-again]')?.dataset.again; if (b) remove(b.dataset.rm); if (a && !busy) needFile(videos.find(v => v.id === a), () => startAgain([a])); });
on('#t-mark', 'click', () => openMark($('#f-video').value)); on('#wipe', 'click', wipe);
on('#t-grid', 'click', e => { if (hit(e, '[data-open]')) openThing(idOf(e)); });
on('#t-grid', 'change', e => { const id = idOf(e); e.target.checked ? chosen.add(id) : chosen.delete(id); hit(e, '.tile').classList.toggle('sel', e.target.checked); renderPicked(); });
on('#picked', 'click', async e => {
  const a = hit(e, '[data-act]')?.dataset.act, ids = order.filter(i => chosen.has(i)).concat([...chosen].filter(i => !order.includes(i))); if (!a) return;
  if (a === 'add') { const c = addTo($('#p-to').value, ids); if (!c) return; chosen.clear(); renderThings(); $('#picked').insertAdjacentHTML('afterbegin', `<b role="status">Added to "${esc(c.name)}".</b>`); return; }
  if (a === 'subject') { const s = toSubject($('#p-sub').value, ids); if (!s) return; if (like?.subject === s.id) ids.forEach(i => like.skip.add(i)); chosen.clear(); renderThings(); $('#picked').insertAdjacentHTML('afterbegin', `<b role="status">Now part of "${esc(s.name)}".</b>`); return; }
  if (a === 'merge') { if (!await merge(ids)) return; chosen.clear(); renderThings(); $('#picked').insertAdjacentHTML('afterbegin', '<b role="status">Merged into one entry.</b>'); return; }
  if (a === 'all') order.forEach(i => chosen.add(i)); else { if (a !== 'none') await mark(ids, a); chosen.clear(); }
  renderThings();
});
on('#dlg-b', 'click', e => {
  const a = hit(e, '[data-d]')?.dataset.d, n = hit(e, '[data-seen]')?.dataset.seen, x = hit(e, '[data-split]')?.dataset.split;
  if (a) dlgAct(a);
  if (n) { openThing(current, +n); $(`#dlg-b [data-seen="${n}"]`)?.focus(); }
  if (x && split(byId(current), +x)) { openThing(current); $('#d-msg').textContent = 'That appearance is now an entry of its own, which nobody has checked yet.'; $('#dlg-b [data-seen]')?.focus(); }
});
on('#dlg-b', 'change', e => { if (e.target.id === 'd-own') { const t = byId(current); t.own = e.target.value.trim(); $('#dlg-t').textContent = name(t); save('things', t); }
  if (e.target.id === 'd-sub') { const t = byId(current); if (e.target.value) { const s = toSubject(e.target.value, [t.id]); if (s) $('#d-msg').textContent = `It now belongs to "${s.name}".`; } else { t.subjectId = null; save('things', t); } e.target.innerHTML = subjOptions(t.subjectId, true); } });
on('#mark-draw', 'pointerdown', markDraw);
on('#mark-pp', 'click', () => { const v = mk.el; if (v) v.paused ? v.play().catch(() => { }) : v.pause(); });
on('#mark-at', 'input', e => { if (mk.el) { mk.el.pause(); mk.el.currentTime = +e.target.value; } });
on('#mark', 'click', e => {
  const b = hit(e, '[data-step]')?.dataset.step, a = hit(e, '[data-m]')?.dataset.m, el = mk.el;
  if (b && el) { el.pause(); el.currentTime = Math.min(el.duration, Math.max(0, el.currentTime + +b)); }
  if (a === 'whole' && el?.readyState >= 2 && !el.seeking) { el.pause(); markShot([0, 0, el.videoWidth, el.videoHeight]); }
  if (a === 'from' && el) { if (el.currentTime <= mk.shot.t) { mk.from = el.currentTime; markState(); } else $('#mark-msg').textContent = 'The start has to come before the picture you marked.'; }
  if (a === 'to' && el) { if (el.currentTime >= mk.shot.t) { mk.to = el.currentTime; markState(); } else $('#mark-msg').textContent = 'The end has to come after the picture you marked.'; }
  if (a === 'file') { const v = mk.v; needFile(v, () => { if ($('#mark').open && mk.v === v) markVideo(v); }); }
});
on('#mark-f', 'change', e => { if (e.target.name === 'video') markVideo(videos.find(v => v.id === e.target.value)); });
on('#mark-f', 'submit', e => { e.preventDefault(); markSave(); });
on('#mark', 'close', () => { dropMarkVideo(); markClear(); if (!$('#scr-work').hidden) draw(); });
on('#s-new', 'click', () => { if (toSubject('new', [])) renderSubjects(); });
for (const s of ['#slist', '#sview']) on(s, 'click', e => {
  const b = hit(e, '[data-s]'), a = hit(e, '[data-s-act]')?.dataset.sAct, g = hit(e, '[data-go]'), out = hit(e, '[data-s-out]');
  if (b) { subj = subjects.find(x => x.id === b.dataset.s); renderSubjects(); } else if (a) subjAct(a); else if (g) openThing(g.dataset.go, +g.dataset.n);
  else if (out) { const t = byId(idOf(e)); t.subjectId = null; save('things', t); renderSubjects(); } else if (hit(e, '[data-open]')) openThing(idOf(e));
});
on('#sview', 'change', e => {
  const k = { 's-name': 'name', 's-kind': 'kind', 's-about': 'about' }[e.target.id]; if (!k) return;
  subj[k] = k === 'name' ? e.target.value.trim() || subj.name : e.target.value; save('subjects', subj); if (k === 'name') $('#slist [aria-current=true] b').textContent = subj.name;
});
on('#dlg-prev', 'click', () => openThing(order[order.indexOf(current) - 1])); on('#dlg-next', 'click', () => openThing(order[order.indexOf(current) + 1]));
on('#dlg', 'close', () => { $('#dlg-b').innerHTML = ''; if (!$('#scr-work').hidden) { draw(); $(`[data-id="${current}"] [data-open]`)?.focus({ preventScroll: true }); } });
for (const b of $$('[data-close]')) b.addEventListener('click', () => b.closest('dialog').close());
on('#c-new', 'click', () => { if (addTo('new', [])) renderCollections(); });
on('#clist', 'click', e => { const b = hit(e, '[data-c]'); if (b) { coll = collections.find(c => c.id === b.dataset.c); renderCollections(); } });
on('#cview', 'click', e => {
  const a = hit(e, '[data-c-act]')?.dataset.cAct; if (a) return collAct(a);
  if (hit(e, '[data-open]')) return openThing(idOf(e));
  const m = hit(e, '[data-mv]')?.dataset.mv; if (m == null) return;
  const i = coll.items.findIndex(x => x.id === idOf(e)), [x] = coll.items.splice(i, 1); if (m !== '0') coll.items.splice(i + +m, 0, x);
  save('collections', coll); renderCollections(); $(`#cview [data-id="${x.id}"] [data-mv="${m}"]`)?.focus();
});
on('#cview', 'change', e => {
  const v = e.target.value; if (e.target.id === 'c-name') coll.name = v.trim() || coll.name; else if (e.target.id === 'c-about') coll.about = v; else if (e.target.matches('[data-note]')) coll.items.find(x => x.id === idOf(e)).note = v; else return;
  save('collections', coll); if (e.target.id === 'c-name') $('#clist [aria-current=true] b').textContent = coll.name;
});
on('#sheet-f', 'input', previewSheet);
const sheetGo = async (fn) => { const m = $('#sheet-msg'); m.textContent = 'Preparing the contact sheet.'; try { await fn(); m.textContent = 'The contact sheet is ready in your downloads.'; } catch (e) { m.textContent = `The contact sheet could not be made: ${e.message}`; } };
on('#sheet-f', 'submit', e => { e.preventDefault(); sheetGo(sheetPng); }); on('#sheet-html', 'click', () => sheetGo(sheetHtml));
let depth = 0; const over = (v) => { depth = v; document.body.classList.toggle('dragging', v > 0); };
addEventListener('dragenter', e => { if (e.dataTransfer.types.includes('Files')) over(depth + 1); }); addEventListener('dragleave', () => over(Math.max(0, depth - 1)));
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', async e => { e.preventDefault(); over(0); if (!$$('dialog').some(d => d.open)) ingest(await dropped(e.dataTransfer)); });
addEventListener('beforeunload', e => { if (busy) e.preventDefault(); });

await load(); show('import'); await pickDevice();
if (LEARN) window.kitLearn = { brought, all: () => things.map(t => ({ ...t, film: vname(t) })) }; // for the steps and for tests/record.cjs
