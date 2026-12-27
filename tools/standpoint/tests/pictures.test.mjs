// node --test standpoint/tests/pictures.test.mjs      (from the tools folder): which satellite pictures there are of a place. Its servers are never contacted
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { facts, older, name, tiles } from '../pictures.js';
import { random } from '../solver.js';

// a made-up archive: 120 versions in no order of their numbers. Now and then the picture of the place changes. Long ago there was nothing fine, and for a while in between neither
const g = random(7), N = 120, L = Array.from({ length: N }, (_, i) => ({ id: String(1000 + (i * 77) % N), out: `${2026 - Math.floor(i / 10)}-${String(12 - i % 10).padStart(2, '0')}-10`, finest: i < 80 && (i < 30 || i > 35) ? 19 : 17 })); let last = null;
for (let i = N - 1; i >= 0; i--) { const v = L[i]; if (!last || g.u() < .15 || v.finest !== last.finest) last = { from: v.id, taken: `${2025 - Math.floor(i / 10)}-0${1 + i % 9}-01`, finest: v.finest }; v.pic = last; } for (const v of L.slice(0, 4)) v.pic = { ...L[12].pic, from: L[3].id }; // an earlier picture came back, placed better
let asked = []; const slow = () => new Promise(ok => setTimeout(ok, 5 * g.u()));
globalThis.fetch = async (u) => {
  asked.push(u); await slow(); const say = (json) => ({ ok: true, json: async () => json });
  if (/waybackconfig/.test(u)) return say(Object.fromEntries([...L].sort((a, b) => a.id - b.id).map(v => [v.id, { itemTitle: `World Imagery (Wayback ${v.out})`, metadataLayerUrl: `https://metadata.maptiles.arcgis.com/m/${v.id}/MapServer` }])));
  const t = /tilemap\/(\d+)\/(\d+)\/(\d+)\/(\d+)$/.exec(u); if (t) { assert.deepEqual([+t[3], +t[4]].map(v => Math.floor(v / 2 ** (t[2] - 14))), [5404, 8374], 'row and column'); const v = L.find(v => v.id === t[1]); return say(+t[2] > v.finest ? { data: [0] } : { data: [1], select: v.pic.from === v.id ? [] : [+v.pic.from], size: [1] }); }
  const m = /m\/(\d+)\/MapServer\/identify\?.*layers=all:([\d,]+)&/.exec(u); if (m) { const v = L.find(v => v.id === m[1]); return say({ results: m[2].split(',').filter(k => 23 - k <= v.finest).reverse().map(k => ({ layerId: +k, attributes: { SRC_DATE: 23 - k < v.finest ? '19990101' : v.pic.taken.replaceAll('-', ''), SRC_RES: '0.3', SRC_ACC: '99999', NICE_DESC: 'Maker' } })) }); }
  if (/identify/.test(u)) return say({ results: [[11, '20240615'], [9, 'Null'], [10, '20251229']].map(([layerId, SRC_DATE]) => ({ layerId, attributes: { SRC_DATE, SRC_RES: '0.31', SRC_ACC: '8.47', NICE_DESC: 'Now' } })) }); return { ok: false, status: 500 };
};

test('every picture of a place is found, by the day it was taken, with few questions', async () => {
  const l = await older([4, 52.1], 19), want = [...new Set(L.map(v => v.pic.taken))].sort().reverse(); assert.deepEqual(l.map(p => p.date), want); assert.ok(want.length > 8, String(want.length)); const q = asked.filter(u => /tilemap/.test(u)).length, changes = new Set(L.map(v => v.pic.from)).size; assert.ok(q <= 3 * changes + 18, `${q} questions for ${changes} changes`); assert.equal(asked.filter(u => /waybackconfig/.test(u)).length, 1);
  assert.equal(l.find(p => p.date === L[3].pic.taken).id, L[3].id, 'of a picture that came back, the newer version is taken'); assert.ok(l.every(p => p.within === null && p.by === 'Maker')); const far = l.at(-1); assert.ok(far.fine > .7 && far.fine < .74, `a pixel at level 17: ${far.fine}`); assert.ok(Math.abs(l[0].fine - .3) < 1e-9, 'as Esri states it, when that is coarser than the level');
  asked = []; await older([4, 52.1], 19); assert.ok(asked.every(u => /tilemap/.test(u)), 'the rest is remembered');
});
test('the list fills up as the dates come, and an answer that fails is asked for once more', async () => {
  const was = globalThis.fetch, day = (id) => L.find(v => v.id === id).pic.taken, ids = [...new Set(L.map(v => v.pic.from))], once = ids.filter(id => ids.filter(o => day(o) === day(id)).length === 1), [shaky, broken] = once; let failed = 0, down = true, steps = []; console.warn = () => {}; asked = [];
  globalThis.fetch = async (u) => { const id = /m\/(\d+)\/MapServer/.exec(u)?.[1]; if (id === shaky && !failed++ || id === broken && down) { asked.push(u); await slow(); return { ok: false, status: 502 }; } return was(u); };
  const at = [4.002, 52.1], all = await older([4, 52.1], 19), some = await older(at, 19, (l, left, lost) => steps.push([l.length, left, lost])); assert.deepEqual(some.map(p => p.date), all.map(p => p.date).filter(d => d !== day(broken)), 'all but the one that never came'); assert.equal(failed, 2);
  assert.deepEqual(steps[0].slice(1), [ids.length, 0]); assert.deepEqual(steps.map(s => s[1]), ids.map((_, i) => ids.length - i).concat(0), 'one after another'); assert.equal(steps.at(-1)[2], 1); assert.ok(steps.every((s, i) => !i || s[0] >= steps[i - 1][0]));
  down = false; asked = []; assert.deepEqual((await older(at, 19)).map(p => p.date), all.map(p => p.date)); assert.ok(asked.filter(u => /identify/.test(u)).every(u => u.includes(`/m/${broken}/`)), 'only the missing one is asked for again'); globalThis.fetch = was;
});
test('when the picture of today was taken, and what goes wrong', async () => {
  const f = await facts('now', [4, 52], 17.2); assert.deepEqual([f.date, f.within, f.by], ['2025-12-29', 8.47, 'Now']); assert.equal((await facts('now', [4, 52], 16)).date, '2024-06-15', 'zoomed out, another picture is shown'); assert.equal(await facts('now', [4, 52], 19), null, 'no date is better than a wrong one'); assert.equal(await facts('999999', [4, 52], 18), null, 'no such version');
  const was = globalThis.fetch; globalThis.fetch = async () => ({ ok: false, status: 503 }); console.warn = () => {}; assert.equal(await facts('now', [5, 52], 18), null); await assert.rejects(older([5, 52], 18)); globalThis.fetch = async () => ({ ok: true, json: async () => ({ error: { code: 500, message: 'Error performing query operation' } }) }); assert.equal(await facts('now', [5, 52], 18), null); globalThis.fetch = was; assert.equal((await facts('now', [5, 52], 17.2)).date, '2025-12-29', 'asked again after a failure, also one that is called an answer');
});
test('names of pictures', () => { assert.deepEqual([true, 'now', '31', 31, false, null, '../x', '1e3', ''].map(name), ['now', 'now', '31', '31', false, false, false, false, false]); assert.match(tiles('31'), /tile\/31\/\{z\}\/\{y\}\/\{x\}$/); assert.match(tiles('now'), /arcgisonline/); });
