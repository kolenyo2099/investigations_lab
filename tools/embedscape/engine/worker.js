// Turns texts, pictures, sound and video into vectors in one shared space, with EmbeddingGemma 2. Runs off the page.
import { AutoConfig, AutoModel, AutoProcessor, RawImage, RawVideo, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2';
import { MODEL, REVISION, CPU_GRAPH, DIM, PREFIX, BUDGET } from '../model.js';

env.allowLocalModels = false;
env.backends.onnx.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;
let gpu = false, model = null, processor = null, has = '';
const seen = {};

// Without a graphics card, two small files (the wiring, not the weights) have to come from a copy that processors can run.
const get = env.fetch ?? fetch;
env.fetch = (url, opts) => {
  let u = String(url.url ?? url);
  if (!gpu && /onnx\/(model|vision_encoder)_q4\.onnx(\?|$)/.test(u)) u = u.replace(MODEL, CPU_GRAPH.id).replace(REVISION, CPU_GRAPH.revision);
  return get(u, opts);
};
const track = (p) => {
  if (p.status !== 'progress' || !p.total) return;
  seen[p.file] = [p.loaded, p.total];
  const [loaded, total] = Object.values(seen).reduce((a, v) => [a[0] + v[0], a[1] + v[1]], [0, 0]);
  self.postMessage({ type: 'download', loaded, total });
};

// `needs` lists the media: the picture and sound parts are only fetched for collections that have them.
async function load(needs) {
  const want = ['photo', 'sound'].filter((m) => needs.includes(m) || (m === 'photo' && needs.includes('video')) || has.includes(m)).join();
  if (model && want === has) return;
  await model?.dispose?.();
  gpu = !!(await navigator.gpu?.requestAdapter().catch(() => null));
  const opts = { revision: REVISION, progress_callback: track };
  processor ??= await AutoProcessor.from_pretrained(MODEL, opts);
  const config = await AutoConfig.from_pretrained(MODEL, opts);
  if (!want.includes('photo')) config.vision_config = null;
  if (!want.includes('sound')) config.audio_config = null;
  model = await AutoModel.from_pretrained(MODEL, { ...opts, config, device: gpu ? 'webgpu' : 'wasm', dtype: 'q4' });
  has = want;
  self.postMessage({ type: 'ready', gpu });
}

const picture = (f) => new RawImage(new Uint8ClampedArray(f.data), f.width, f.height, 4).rgb();
async function embed(batch) {
  const m = batch[0].medium;
  let input;
  if (m === 'photo') { processor.image_processor.max_soft_tokens = gpu ? BUDGET.gpu : BUDGET.cpu; input = await processor(null, picture(batch[0].frames[0])); }
  else if (m === 'video') { processor.video_processor.max_soft_tokens = gpu ? BUDGET.gpuFrame : BUDGET.cpu; input = await processor(null, null, null, new RawVideo(batch[0].frames.map(picture), batch[0].seconds)); }
  else if (m === 'sound') input = await processor(null, null, batch[0].audio);
  else input = await processor(batch.map((x) => PREFIX[x.as || 'item'] + x.text));
  const out = (await model(input)).sentence_embedding, [n, d] = out.dims, vecs = [];
  for (let i = 0; i < n; i++) { // the first DIM numbers carry nearly all of it, by design; shortened vectors need length 1 again
    const v = Float32Array.from(out.data.subarray(i * d, i * d + DIM)), s = Math.hypot(...v) || 1;
    vecs.push(v.map((x) => x / s));
  }
  return vecs;
}

let queue = Promise.resolve();
self.onmessage = ({ data }) => { queue = queue.then(() => handle(data)); };
async function handle({ id, needs, batch }) {
  try {
    await load(needs);
    self.postMessage({ type: 'vecs', id, vecs: batch.length ? await embed(batch) : [] });
  } catch (err) {
    self.postMessage({ type: 'failed', id, message: err?.message || String(err) });
  }
}
