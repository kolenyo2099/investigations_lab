// Run with: node --test tools/embedscape/tests/graph.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../graph.js';

const D = 64;
const gauss = (r) => Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r());
// Items around `topics` centres; `push` adds what a medium or language has in common to all its items.
function make({ n, topics = 0, spread = 2, seed = 1, kind = () => 'text', push = {} }) {
  const r = G.rng(seed), C = Array.from({ length: topics }, () => Array.from({ length: D }, () => gauss(r) * spread)), X = new Float32Array(n * D), topic = [], kinds = [];
  const shove = Object.fromEntries(Object.entries(push).map(([k, size]) => [k, Array.from({ length: D }, () => gauss(r) * size)]));
  for (let i = 0; i < n; i++) {
    const t = topics ? Math.floor(r() * topics) : -1, k = kind(i); let s = 0; topic.push(t); kinds.push(k);
    for (let j = 0; j < D; j++) { const v = gauss(r) + (t < 0 ? 0 : C[t][j]) + (shove[k]?.[j] || 0); X[i * D + j] = v; s += v * v; }
    for (let j = 0; j < D; j++) X[i * D + j] /= Math.sqrt(s);
  }
  return { X, n, topic, kinds, media: kinds.map((k) => k.split(':')[0]) };
}
const run = (c, o) => { const l = G.links(c.X, c.n, D, c.media, { kinds: c.kinds, ...o }); return { ...l, ...G.groups(l.links, c.n) }; };

test('a collection without structure gets no links and no groups', () => {
  for (const seed of [1, 2, 3, 4, 5]) { const r = run(make({ n: 200, seed })); assert.equal(r.links.length, 0); assert.equal(r.sizes.length, 0); }
});
test('real topics are found, and groups do not mix them', () => {
  const c = make({ n: 200, topics: 5 }), r = run(c);
  assert.ok(r.links.every(([a, b]) => c.topic[a] === c.topic[b]));
  assert.ok(r.sizes.reduce((a, b) => a + b, 0) > 150);
  r.sizes.forEach((_, g) => assert.equal(new Set(c.topic.filter((_, i) => r.group[i] === g)).size, 1));
});
test('photos and texts about the same thing are linked although the model keeps the media apart', () => {
  const c = make({ n: 240, topics: 5, kind: (i) => (i % 2 ? 'photo' : 'text'), push: { photo: 4, text: 4 } }), r = run(c), cross = r.links.filter(([a, b]) => c.media[a] !== c.media[b]);
  assert.ok(cross.length > 100, `${cross.length} links across media`);
  assert.ok(cross.filter(([a, b]) => c.topic[a] === c.topic[b]).length / cross.length > 0.9);
});
test('languages are linked by topic, not by language', () => {
  const c = make({ n: 240, topics: 5, kind: (i) => ['text:English', 'text:Arabic script'][i % 2], push: { 'text:English': 3, 'text:Arabic script': 3 } }), r = run(c);
  const same = r.links.filter(([a, b]) => c.kinds[a] === c.kinds[b]).length / r.links.length;
  assert.ok(same > 0.35 && same < 0.65, `${same} of links stay in one language`);
});
test('photos that have nothing to do with the texts are not linked to them', () => {
  const c = make({ n: 200, topics: 5, seed: 7 }), p = make({ n: 100, topics: 5, seed: 8, kind: () => 'photo' });
  const all = { X: Float32Array.from([...c.X, ...p.X]), n: 300, media: [...c.media, ...p.media], kinds: [...c.kinds, ...p.kinds] }, r = run(all);
  const cross = r.links.filter(([a, b]) => all.media[a] !== all.media[b]).length;
  assert.ok(cross / r.links.length < 0.1, `${cross} of ${r.links.length}`);
});
test('a medium with a handful of items is not linked, and is named', () => {
  const c = make({ n: 105, topics: 3, kind: (i) => (i < 5 ? 'video' : 'text') }), r = run(c);
  assert.deepEqual(r.few, ['video']);
  assert.ok(r.links.length && r.links.every(([a, b]) => a >= 5 && b >= 5));
});
test('chance gives at most a tenth of the links, by the tool\'s own count', () => {
  for (const r of Object.values(run(make({ n: 300, topics: 8, spread: 1 })).rule)) if (r.at != null) assert.ok(r.chance <= G.CHANCE * r.found);
});
test('the same collection gives the same result', () => {
  const c = make({ n: 150, topics: 4 }), a = run(c), b = run(c);
  assert.deepEqual(a.links, b.links); assert.deepEqual([...a.group], [...b.group]);
});
test('two tight clusters joined by one link are two communities', () => {
  const e = []; for (const o of [0, 6]) for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) e.push([o + i, o + j, 1]);
  const l = G.communities([...e, [0, 6, 1]], 12, G.rng(1));
  assert.equal(new Set(l.slice(0, 6)).size, 1); assert.equal(new Set(l.slice(6)).size, 1); assert.notEqual(l[0], l[6]);
});
test('the drawing score is 1 for a true drawing and low for a shuffled one', () => {
  const xy = Array.from({ length: 60 }, (_, i) => [i, 0]), k = 2, idx = new Int32Array(120);
  xy.forEach((_, i) => { const near = xy.map((_, j) => j).filter((j) => j !== i).sort((a, b) => Math.abs(a - i) - Math.abs(b - i)); idx.set(near.slice(0, 2), i * 2); });
  const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  assert.ok(mean(G.drawn({ idx, k }, xy, 60)) > 0.95);
  assert.ok(mean(G.drawn({ idx, k }, xy.map((_, i) => [(i * 37) % 60, 0]), 60)) < 0.3);
});
