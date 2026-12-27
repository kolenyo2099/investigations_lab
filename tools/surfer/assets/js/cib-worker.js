// Web worker for the coordination check, so the page stays responsive.
//   in:  { type: 'detect', rows, window, meaning } | { type: 'ping', pingId }
//   out: { type: 'progress', message } | { type: 'complete', result } | { type: 'error', error } | { type: 'pong', pingId }
// Every post is used; nothing is sampled. Who is in a group is decided in co-action.js alone. Names,
// creation dates and text are then compared inside each group, as context.

import { METHOD, findCoAction, createdTogether } from './co-action.js';
import { groupEvidence, rowsByGroup } from './evidence.js';
import { findTemplatePairs, findSimilarEmbeddingPairs, groupSimilarUsernames } from './cib-algorithms.js';

// Multilingual (50+ languages) paraphrase model, pinned to one revision so results stay reproducible.
// The weights come from huggingface.co once and are then kept in the browser cache.
const MODEL = { id: 'Xenova/paraphrase-multilingual-MiniLM-L12-v2', revision: '2c4055b12046f11709e9df2c122e59ffbdc2f900' };
const LIKE_NAME = 0.8, LIKE_WORDS = 0.3, LIKE_MEANING = 0.85, BURST = 5, MIN_TEXT = 20;

const progress = (message) => self.postMessage({ type: 'progress', message });
const yieldNow = () => new Promise(r => setTimeout(r, 0));

let model = null;
async function embed(texts, onBatch) {
  if (!model) {
    const { pipeline } = await import('./transformers.min.js');
    model = await pipeline('feature-extraction', MODEL.id, { revision: MODEL.revision, quantized: true });
  }
  let out = null, dims = 0;
  for (let i = 0; i < texts.length; i += 16) {
    const batch = texts.slice(i, i + 16), { data } = await model(batch, { pooling: 'mean', normalize: true });
    if (!out) { dims = data.length / batch.length; out = new Float32Array(texts.length * dims); }
    out.set(data, i * dims);
    onBatch(Math.min(i + 16, texts.length));
  }
  return { matrix: out, dims };
}

/** Accounts that wrote the same as another account of the group: by wording, and by meaning if asked. */
async function sameText(rows, meaning, onBatch) {
  const by = new Map(); // text -> accounts
  for (const r of rows) if (r.text.length >= MIN_TEXT) { if (!by.has(r.text)) by.set(r.text, new Set()); by.get(r.text).add(r.user); }
  const texts = [...by.keys()], users = [...by.values()];
  const cross = (i, j) => users[i].size > 1 || users[j].size > 1 || [...users[i]][0] !== [...users[j]][0];
  const collect = (pairs) => {
    const s = new Set();
    users.forEach(u => { if (u.size > 1) u.forEach(x => s.add(x)); });
    pairs.forEach(({ i, j }) => { users[i].forEach(x => s.add(x)); users[j].forEach(x => s.add(x)); });
    return s.size;
  };
  const text = collect(await findTemplatePairs(texts.map(t => ({ text: t })), LIKE_WORDS, 5, cross, yieldNow));
  if (!meaning || texts.length < 2) return { text };
  const { matrix, dims } = await embed(texts, (n) => onBatch(n, texts.length));
  return { text, meaning: collect(await findSimilarEmbeddingPairs(matrix, texts.length, dims, LIKE_MEANING, cross, yieldNow)) };
}

const hasBurst = (times, window) => { const s = times.filter(t => t > 0).sort((a, b) => a - b); return s.some((t, i) => i >= BURST - 1 && t - s[i - BURST + 1] <= window); };

async function detect(rows, window, meaning) {
  progress('Counting how often accounts act together');
  const r = await findCoAction(rows, { window, yieldFn: yieldNow, onProgress: (n, all) => progress(`Comparing with chance: round ${n} of ${all}`) });

  const names = new Map(), groups = r.groups.map(users => ({ users }));
  let notes = '';
  const parts = rowsByGroup(rows, groups);
  for (let i = 0; i < groups.length; i++) {
    const g = groups[i], mine = parts[i], label = `Group ${i + 1} of ${groups.length}`;
    progress(`${label}: comparing names and text`);
    const e = groupEvidence(mine, window, r.precision.dateOnly), created = new Map(), times = new Map();
    for (const x of mine) { names.set(x.user, x.name); if (x.created) created.set(x.user, x.created); if (!times.has(x.user)) times.set(x.user, []); times.get(x.user).push(x.t); }
    Object.assign(g, { posts: mine.length, times: e.moments.length, links: e.links.length, reposts: e.reposts.length });
    const alike = await groupSimilarUsernames(g.users.map(u => [u, names.get(u)]), LIKE_NAME, yieldNow);
    g.context = {
      created: createdTogether([...created.values()]), createdKnown: created.size,
      names: alike.reduce((n, a) => n + a.length, 0),
      bursts: [...times.values()].filter(t => hasBurst(t, window)).length,
    };
    try {
      Object.assign(g.context, await sameText(mine, meaning, (n, all) => progress(`${label}: reading text ${n} of ${all}`)));
    } catch (err) { // the model could not be fetched: everything else still stands
      notes = 'The text model could not be loaded, so meaning was not compared.';
      meaning = false;
      Object.assign(g.context, await sameText(mine, false));
    }
    await yieldNow();
  }
  // Most evidence first: times together, then shared links and reposts, then size.
  groups.sort((a, b) => b.times - a.times || (b.links + b.reposts) - (a.links + a.reposts) || b.users.length - a.users.length);

  const { signals, pairs, chanceAccounts, precision, usable, used, rounds, shift, accounts } = r;
  return { method: METHOD, window, meaning, notes, posts: rows.length, accounts, suspiciousUsers: groups.flatMap(g => g.users), names: [...names], groups, pairs, signals, chanceAccounts, precision, usable, used, rounds, shift };
}

self.onmessage = async ({ data: m }) => {
  if (m.type === 'ping') return self.postMessage({ type: 'pong', pingId: m.pingId });
  if (m.type !== 'detect') return;
  try { self.postMessage({ type: 'complete', result: await detect(m.rows, m.window, m.meaning) }); }
  catch (error) { self.postMessage({ type: 'error', error: error.message }); }
};
