// Runs Whisper in a background thread so the page stays responsive.
// Main -> worker: {type:'load', modelId, device, dtype} | {type:'transcribe', audio, options}
// Worker -> main: {type:'progress', data} | {type:'ready'} | {type:'result', result} | {type:'error', message}

import { listenIn, place } from './sure.js';

// Keep this version identical to the one named in README.md.
const TRANSFORMERS_URL = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2';

let tf = null, asr = null, words = null, loadedKey = null;

self.addEventListener('message', async ({ data }) => {
    try {
        if (data.type === 'load') await load(data);
        else if (data.type === 'transcribe') {
            const result = await asr(data.audio, data.options), sure = words();
            if (data.options.return_timestamps === true && result.chunks) place(sure, result.chunks);
            self.postMessage({ type: 'result', result });
        }
    } catch (err) {
        self.postMessage({ type: 'error', message: err?.message || String(err) });
    }
});

async function load({ modelId, device, dtype }) {
    const key = `${modelId}|${device}|${dtype}`;
    if (asr && loadedKey === key) { self.postMessage({ type: 'ready' }); return; }
    if (!tf) {
        tf = await import(TRANSFORMERS_URL);
        tf.env.allowLocalModels = false;
        tf.env.useBrowserCache = true;
    }
    if (asr) { await asr.dispose?.(); asr = null; }
    asr = await tf.pipeline('automatic-speech-recognition', modelId, {
        device, dtype,
        progress_callback: (p) => self.postMessage({ type: 'progress', data: p }),
    });
    words = listenIn(tf, asr);
    loadedKey = key;
    self.postMessage({ type: 'ready' });
}
