// Measures the search on public questions (XQuAD, CC BY-SA 4.0): does the right passage reach the
// answer model, and does a question about something else get no passages?
//   npm install @huggingface/transformers@4.3.2   (in a folder outside the kit, and run from there)
//   node <kit>/tools/b-rag/tests/quality.mjs [model] [min score] [pooling] [prefix for questions] [prefix for passages]
// Without a model it takes the one B-RAG uses. MODELS=folder reads models from disk; ONE=en-ar runs one pair.
import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url'; import { readFileSync } from 'node:fs';
import { contextual, buildLex, lexScores, fuse } from '../prep.js';
const { pipeline, env } = await import(pathToFileURL(createRequire(process.cwd() + '/x.js').resolve('@huggingface/transformers')));
if (process.env.MODELS) { env.localModelPath = process.env.MODELS + '/'; env.allowRemoteModels = false; }
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8'), now = new Function(`return ${app.match(/const EMBED = (\{.*?\});/)[1]}`)();
const [, , id = now.id, min = now.minScore, pooling = 'mean', pq = '', pp = ''] = process.argv, own = id === now.id;
const pipe = await pipeline('feature-extraction', id, { dtype: own ? now.dtype : 'q8', revision: own ? now.rev : 'main', device: 'cpu' });
const embed = async (t) => { const out = []; for (let i = 0; i < t.length; i += 8) out.push(...(await pipe(t.slice(i, i + 8), { pooling, normalize: true })).tolist()); return out; };
const get = async (l) => (await (await fetch(`https://raw.githubusercontent.com/google-deepmind/xquad/master/xquad.${l}.json`)).json()).data.flatMap((a, art) => a.paragraphs.map((p) => ({ art, text: p.context, q: p.qas[0].question })));
const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
console.log(`${id}, minimum score ${min}\nquestions-passages: right passage found, of 80; questions about another subject that still get passages, of 80`);
for (const pair of process.env.ONE ? [process.env.ONE] : ['en-en', 'es-es', 'ar-ar', 'en-ar']) {
  const [ql, pl] = pair.split('-'), Q = await get(ql), P = await get(pl), texts = P.map((p) => contextual(p, 'file.txt')), pv = await embed(texts.map((t) => pp + t)), lex = buildLex(texts);
  const ask = Q.map((q, i) => ({ ...q, i })).filter((q) => q.i % 3 === 0), qv = await embed(ask.map((q) => pq + q.q)); let hit = 0, off = 0;
  ask.forEach((q, k) => {
    const l = lexScores(lex, q.q), r = fuse(P.map((p, i) => ({ i, art: p.art, score: dot(qv[k], pv[i]), ...l[i] })), { minScore: +min }).filter((x) => x.relevant);
    hit += r.slice(0, 5).some((x) => x.i === q.i); off += r.some((x) => x.art !== q.art);
  });
  console.log(`${pair}: ${hit}; ${off}`);
}
