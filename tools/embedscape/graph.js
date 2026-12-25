/* The method: from vectors to links, groups and a check of the drawing. No page or model code, so tests can run it. */

export const K = 10;          // how many closest items each item is compared with
export const RUNS = 20;       // reruns, each on a random part of the collection
export const PART = 0.8;      // the part used in each rerun
export const HOLD = 0.8;      // two linked items stay in one group if they did so in at least this share of the reruns
export const MIN_GROUP = 3;
export const APART = 0.03;   // parts of a collection are separate when fewer links than this run between them, as a share of what random linking gives
export const COARSE = 0.5;   // how coarse the groups are; at 1 the method cuts large topics into arbitrary pieces
export const MIN_MEDIUM = 10; // fewer items than this of one medium cannot be compared with chance
export const CHANCE = 0.1;   // at most this share of the links may be what chance gives

// Seeded, so the same collection gives the same result.
export function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Take out of each vector what all items of its kind share, which is mostly the fact that they are photos, or texts in Arabic.
 * Left in, photos sit with photos and Arabic with Arabic whatever they are about. `kinds` is a medium, or a medium and a
 * language ("text:Arabic script"); a language with too few items to average counts with the rest of its medium.
 */
export function level(X, n, d, kinds) {
  const Y = Float32Array.from(X), size = {}, of = new Map();
  for (const m of kinds) size[m] = (size[m] || 0) + 1;
  kinds.forEach((m, i) => { const key = size[m] >= MIN_MEDIUM ? m : m.split(':')[0]; if (!of.has(key)) of.set(key, []); of.get(key).push(i); });
  for (const [key, list] of of) {
    const mean = new Float64Array(d), base = list.length >= MIN_MEDIUM ? list : kinds.flatMap((m, i) => (m.split(':')[0] === key ? [i] : []));
    if (base.length >= MIN_MEDIUM) for (const i of base) for (let j = 0; j < d; j++) mean[j] += X[i * d + j] / base.length;
    for (const i of list) {
      let s = 0; for (let j = 0; j < d; j++) s += (Y[i * d + j] -= mean[j]) ** 2;
      s = Math.sqrt(s) || 1; for (let j = 0; j < d; j++) Y[i * d + j] /= s;
    }
  }
  return Y;
}

/**
 * Separate parts, medium by medium. A collection about three quite different things has three parts with hardly a link between
 * them; one without structure stays in one piece. Returns a label per item, "photo#2". Tiny parts count with the rest.
 */
export function parts(pairs, n, media, seed = 42) {
  const own = pairs.filter(([a, b]) => media[a] === media[b]).map(([a, b]) => [a, b, 1]), lab = new Array(n).fill(0);
  for (const m of new Set(media)) {
    const c = communities(own, n, rng(seed), media.map((x) => x === m), APART), size = {};
    media.forEach((x, i) => { if (x === m) size[c[i]] = (size[c[i]] || 0) + 1; });
    const keep = Object.keys(size).filter((k) => size[k] >= MIN_MEDIUM);
    media.forEach((x, i) => { if (x === m) lab[i] = `${m}#${keep.length > 1 ? keep.indexOf(String(c[i])) + 1 : 0}`; });
  }
  return lab;
}

/**
 * A copy of the collection without any structure: every made-up item is a random blend of how real items differ from the rest
 * of their part, so it is as varied as the real ones, but nothing belongs together. What links here, links by chance.
 */
export function shuffled(X, n, d, media, rand, part = media) {
  const Y = new Float32Array(n * d), of = new Map(), mean = new Map();
  const add = (key, i) => { if (!mean.has(key)) mean.set(key, { sum: new Float64Array(d), n: 0 }); const m = mean.get(key); m.n++; for (let j = 0; j < d; j++) m.sum[j] += X[i * d + j]; };
  media.forEach((m, i) => { if (!of.has(m)) of.set(m, []); of.get(m).push(i); add('m' + m, i); add('p' + part[i], i); });
  for (const m of mean.values()) for (let j = 0; j < d; j++) m.sum[j] /= m.n;
  const gauss = () => Math.sqrt(-2 * Math.log(rand() || 1e-12)) * Math.cos(2 * Math.PI * rand()), BLEND = 48;
  for (const list of of.values()) {
    const centre = mean.get('m' + media[list[0]]).sum;
    for (const i of list) {
      const v = Float64Array.from(centre); let s = 0;
      for (let b = 0; b < BLEND; b++) {
        const q = list[Math.floor(rand() * list.length)], own = mean.get('p' + part[q]), p = q * d, w = gauss() * Math.sqrt(own.n / Math.max(1, own.n - 1) / BLEND);
        for (let j = 0; j < d; j++) v[j] += w * (X[p + j] - own.sum[j]);
      }
      for (let j = 0; j < d; j++) s += v[j] * v[j];
      s = Math.sqrt(s) || 1;
      for (let j = 0; j < d; j++) Y[i * d + j] = v[j] / s;
    }
  }
  return Y;
}

/**
 * Pairs where each is among the other's k closest of that medium. Photos are compared with texts apart from photos with photos:
 * the model gives two photos a higher score than a photo and a text about the same thing, so one list would hide the second.
 * Returns {pairs: [i, j, similarity] with i < j, near: for each item its closest items in every medium}.
 */
export function mutual(X, n, d, media, k = K, onRow) {
  const kinds = [...new Set(media)], M = kinds.length, md = media.map((m) => kinds.indexOf(m)), W = M * k;
  const idx = new Int32Array(n * W).fill(-1), sim = new Float32Array(n * W).fill(-2);
  const put = (i, j, s) => {
    const a = i * W + md[j] * k; let p = a + k - 1;
    if (s <= sim[p]) return;
    while (p > a && sim[p - 1] < s) { sim[p] = sim[p - 1]; idx[p] = idx[p - 1]; p--; }
    sim[p] = s; idx[p] = j;
  };
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      let s = 0;
      for (let a = i * d, b = j * d, e = a + d; a < e; a++, b++) s += X[a] * X[b];
      put(i, j, s); put(j, i, s);
    }
    onRow?.(i);
  }
  const pairs = [], has = (i, j) => { const a = i * W + md[j] * k; for (let p = a; p < a + k; p++) if (idx[p] === j) return true; return false; };
  for (let i = 0; i < n; i++) for (let p = i * W; p < (i + 1) * W; p++) if (idx[p] > i && has(idx[p], i)) pairs.push([i, idx[p], sim[p]]);
  return { pairs, near: { idx, sim, W, k, kinds } };
}

export const pairKind = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);

/**
 * Links: mutual pairs that are closer than structureless copies of the collection produce. For every pair of media, the lowest
 * similarity at which chance accounts for at most CHANCE of the pairs. Without such a point those media get no links.
 */
export function links(raw, n, d, media, { seed = 42, k = K, kinds = media, onRow } = {}) {
  const X = level(raw, n, d, kinds), size = {}; for (const m of media) size[m] = (size[m] || 0) + 1;
  const enough = ([a, b]) => size[media[a]] >= MIN_MEDIUM && size[media[b]] >= MIN_MEDIUM;
  const real = mutual(X, n, d, media, k, onRow), rand = rng(seed), rounds = Math.max(1, Math.min(5, Math.ceil(1500 / n)));
  const part = parts(real.pairs, n, media, seed), by = {}, get = (a, b) => (by[pairKind(media[a], media[b])] ??= { real: [], chance: [] });
  for (const [a, b, s] of real.pairs.filter(enough)) get(a, b).real.push(s);
  for (let r = 0; r < rounds; r++) for (const [a, b, s] of mutual(shuffled(X, n, d, media, rand, part), n, d, media, k, onRow).pairs.filter(enough)) get(a, b).chance.push(s);
  const rule = {};
  for (const [kind, { real: R, chance: C }] of Object.entries(by)) {
    R.sort((x, y) => y - x); C.sort((x, y) => y - x);
    let c = 0, at = null, found = 0, expect = 0;
    R.forEach((s, i) => {
      if (R[i + 1] === s) return;
      while (c < C.length && C[c] >= s) c++;
      if ((c + 1) / rounds <= CHANCE * (i + 1)) { at = s; found = i + 1; expect = c / rounds; }
    });
    rule[kind] = { at, found, chance: expect, compared: R.length };
  }
  return { links: real.pairs.filter(([a, b, s]) => { const t = rule[pairKind(media[a], media[b])]?.at; return t != null && s >= t; }), rule, near: real.near, rounds, parts: new Set(part).size, few: Object.keys(size).filter((m) => size[m] < MIN_MEDIUM) };
}

/** Louvain community detection on weighted links; `on` limits it to some items. Returns a label per item. */
export function communities(edges, n, rand, on = null, coarse = 1) {
  let N = n, lab = Int32Array.from({ length: n }, (_, i) => i), E = edges.filter(([a, b]) => !on || (on[a] && on[b]));
  for (let level = 0; level < 20; level++) {
    const adj = Array.from({ length: N }, () => []), deg = new Float64Array(N); let m2 = 0;
    for (const [a, b, w] of E) { deg[a] += w; deg[b] += w; m2 += 2 * w; if (a !== b) { adj[a].push([b, w]); adj[b].push([a, w]); } }
    if (!m2) break;
    const com = Int32Array.from({ length: N }, (_, i) => i), tot = deg.slice(), order = Array.from({ length: N }, (_, i) => i);
    for (let i = N - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    let any = false;
    for (let pass = 0, moved = true; moved && pass < 50; pass++) {
      moved = false;
      for (const i of order) {
        const to = new Map(); for (const [j, w] of adj[i]) to.set(com[j], (to.get(com[j]) || 0) + w);
        const own = com[i]; tot[own] -= deg[i];
        let best = own, gain = (to.get(own) || 0) - coarse * tot[own] * deg[i] / m2;
        for (const [c, w] of to) { const g = w - coarse * tot[c] * deg[i] / m2; if (g > gain + 1e-12) { gain = g; best = c; } }
        tot[best] += deg[i];
        if (best !== own) { com[i] = best; moved = any = true; }
      }
    }
    if (!any) break;
    const re = new Map(); for (const c of com) if (!re.has(c)) re.set(c, re.size);
    lab = lab.map((l) => re.get(com[l])); N = re.size;
    const sum = new Map(); // links between the new, larger units
    for (const [a, b, w] of E) { let x = re.get(com[a]), y = re.get(com[b]); if (x > y) [x, y] = [y, x]; const key = x * N + y; sum.set(key, (sum.get(key) || 0) + w); }
    E = [...sum].map(([key, w]) => [Math.floor(key / N), key % N, w]);
  }
  return lab;
}

/**
 * Groups that hold when the collection changes a little. Communities are looked for RUNS times, each time on a random part of
 * the items; a link counts as firm when its two ends shared a community in at least HOLD of the reruns that had both.
 * Items joined by firm links are a group. Everything else is left without a group (-1).
 * Returns {group, held (per link, 0..1), sizes, hold (per group: average share)}; groups are numbered from the largest.
 */
export function groups(edges, n, seed = 42, onRun) {
  const rand = rng(seed), both = new Uint8Array(edges.length), same = new Uint8Array(edges.length);
  for (let r = 0; r < RUNS; r++) {
    const on = Uint8Array.from({ length: n }, () => (rand() < PART ? 1 : 0)), lab = communities(edges, n, rand, on, COARSE);
    edges.forEach(([a, b], e) => { if (on[a] && on[b]) { both[e]++; if (lab[a] === lab[b]) same[e]++; } });
    onRun?.(r + 1);
  }
  const held = Array.from(both, (b, e) => (b ? same[e] / b : 0));
  const up = Int32Array.from({ length: n }, (_, i) => i), root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  edges.forEach(([a, b], e) => { if (held[e] >= HOLD) up[root(a)] = root(b); });
  const by = new Map(); for (let i = 0; i < n; i++) { const r = root(i); if (!by.has(r)) by.set(r, []); by.get(r).push(i); }
  const list = [...by.values()].filter((m) => m.length >= MIN_GROUP).sort((a, b) => b.length - a.length || a[0] - b[0]);
  const group = new Int32Array(n).fill(-1); list.forEach((m, g) => m.forEach((i) => { group[i] = g; }));
  const sum = list.map(() => [0, 0]);
  edges.forEach(([a, b], e) => { if (group[a] >= 0 && group[a] === group[b]) { sum[group[a]][0] += held[e]; sum[group[a]][1]++; } });
  return { group, held, sizes: list.map((m) => m.length), hold: sum.map(([s, c]) => (c ? s / c : 0)) };
}

/** How true the drawing is: the share of each item's closest items that are also among its closest dots. */
export function drawn({ idx, k }, xy, n) {
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const D = [], I = [];
    for (let j = 0; j < n; j++) {
      if (j === i) continue;
      const q = (xy[i][0] - xy[j][0]) ** 2 + (xy[i][1] - xy[j][1]) ** 2;
      if (D.length === k && q >= D[k - 1]) continue;
      let p = D.length < k ? D.length : k - 1;
      while (p > 0 && D[p - 1] > q) { D[p] = D[p - 1]; I[p] = I[p - 1]; p--; }
      D[p] = q; I[p] = j;
    }
    const near = new Set(I); let c = 0;
    for (let a = i * k; a < (i + 1) * k; a++) if (near.has(idx[a])) c++;
    out[i] = c / k;
  }
  return out;
}

/** The item with the highest summed similarity to its linked items inside the group: what to read first. */
export function examples(edges, group, count) {
  const s = new Float64Array(group.length), best = new Array(count).fill(-1);
  for (const [a, b, w] of edges) if (group[a] >= 0 && group[a] === group[b]) { s[a] += w; s[b] += w; }
  group.forEach((g, i) => { if (g >= 0 && (best[g] < 0 || s[i] > s[best[g]])) best[g] = i; });
  return best;
}
