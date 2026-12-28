/* Makes voices.js: what a language adds to the numbers of the model, whatever the text is about. It is the average difference
   between the 30 articles of the Universal Declaration of Human Rights in this language and in all of them. The articles say
   the same in every language, so what they are about cancels out.
   node tools/embedscape/tests/voices.mjs map.json… > tools/embedscape/voices.js
   with maps saved from this tool whose items are named “Article 5, Spanish”. Needed again only when the model changes. */
import { readFileSync } from 'node:fs';
import { DIM, MODEL, REVISION } from '../model.js';

const AS = { Arabic: 'Arabic script', Persian: 'Arabic script', Russian: 'Cyrillic script', Ukrainian: 'Cyrillic script', Greek: 'Greek script', Hebrew: 'Hebrew script', Hindi: 'Devanagari script', Bengali: 'Bengali script', Thai: 'Thai script', Amharic: 'Ethiopic script', Georgian: 'Georgian script', Armenian: 'Armenian script', Tamil: 'Tamil script' }; // as the page names them, which tells only the script of these
const of = {};
for (const f of process.argv.slice(2)) {
  const m = JSON.parse(readFileSync(f)), X = new Float32Array(new Uint8Array(Buffer.from(m.vecs, 'base64')).buffer);
  if (m.model !== MODEL || m.revision !== REVISION) throw new Error(`${f} was made with another model`);
  m.items.forEach((x, i) => { const [, a, l] = /^Article (\d+), (.+)$/.exec(x.label); ((of[l] ??= [])[a - 1]) = X.subarray(i * DIM, (i + 1) * DIM); });
}
const langs = Object.keys(of), avg = (l) => Float64Array.from({ length: DIM }, (_, j) => l.reduce((s, v) => s + v[j], 0) / l.length);
for (const l of langs) if (of[l].filter(Boolean).length !== 30) throw new Error(`${l} does not have 30 articles`);
const all = avg(langs.flatMap((l) => of[l])), voices = {};
for (const l of langs) (voices[AS[l] || l] ??= []).push(avg(of[l]).map((v, j) => v - all[j]));
const V = Object.entries(voices).map(([l, vs]) => [l, avg(vs)]), top = Math.max(...V.flatMap(([, v]) => [...v].map(Math.abs))), scale = +(top / 127).toPrecision(4);
console.log(`/* What a language adds to the numbers of ${MODEL} (${REVISION.slice(0, 7)}), whatever the text is about, so that a search does not
   prefer texts in its own language. Measured on the 30 articles of the Universal Declaration of Human Rights in
   ${langs.length} languages, and made by tests/voices.mjs. ${DIM} numbers each, as signed bytes. */
const V = {
${V.map(([l, v]) => `  '${l}': '${Buffer.from(Int8Array.from(v, (x) => Math.round(x / scale)).buffer).toString('base64')}',`).join('\n')}
};
export const VOICES = Object.fromEntries(Object.entries(V).map(([l, s]) => [l, Float32Array.from(atob(s), (c) => ((c.charCodeAt(0) << 24) >> 24) * ${scale})]));`);
