// Run: node sure.test.mjs
import assert from 'node:assert/strict';
import { listenIn, place } from './sure.js';

// A stand-in for the library and the model. The model writes what the script says: [piece, chance]
const V = ['Mr', ' President', ',', ' Amnesty', ' Inter', 'national', ' stop'], END = 7, T = 8, tf = { LogitsProcessor: class {}, LogitsProcessorList: class extends Array {} };
const tokenizer = { timestamp_begin: T, decode: (ids) => ids.map((i) => V[i] ?? '').join('') };
const model = (script) => ({ generation_config: { eos_token_id: END }, async generate({ logits_processor: [ear] }) {
  const ids = [99]; for (let k = 0; k < 400 && ids.at(-1) !== END; k++) { const [id, q] = script(k), d = new Float32Array(40).fill(-30); d[id] = 0; d[39] = Math.log((1 - q) / q); ear._call([ids], [{ data: d }]); let best = 0; for (let i = 1; i < 39; i++) if (d[i] > d[best]) best = i; ids.push(best); } return ids;
} });

// a word is as sure as its least sure piece, and a comma does not count
const said = [[T, .9], [0, .9], [1, .8], [2, .1], [3, .95], [4, .9], [5, .3], [T + 5, .9], [END, .9]], asr = { tokenizer, model: model((k) => said[k]) }, words = listenIn(tf, asr);
await asr.model.generate({}); const w = words();
assert.deepEqual(w.map(([t, q]) => [t, Math.round(q * 100)]), [['Mr', 90], ['President,', 80], ['Amnesty', 95], ['International', 30]]);
assert.deepEqual(words(), []);   // each word is given once

// where the words stand in the lines
const lines = place(w, [{ text: ' Mr President,' }, { text: ' Amnesty International' }]);
assert.deepEqual(lines.map((l) => l.words.map(([a, z]) => l.text.slice(a, z))), [['Mr', 'President,'], ['Amnesty', 'International']]);

// a loop is stopped: first comes a time, then the end
const loop = { tokenizer, model: model((k) => k ? [[6, .9], [2, .9], [3, .9]][k % 3] : [T, .9]) }; listenIn(tf, loop);
const ids = await loop.model.generate({}); assert.ok(ids.length < 30 && ids.at(-1) === END && ids.at(-2) >= T, String(ids));
console.log('ok');
