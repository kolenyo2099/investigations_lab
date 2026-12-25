// Run: node --test tools/videologue/tests/core.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { Tracker, timecode, csv, quality, refresh, upgrade, mergeThings, splitOff, canSplit, samePath, reconcile, together } from '../core.js';

const seen = (t0, t1, box = [0, 0, 100, 100], o = {}) => {
  const path = []; for (let t = t0; t <= t1; t += .5) path.push([t, ...box]);
  return { group: 'people', label: 'person', model: 'm', score: .5, t: t0, t0, t1, n: path.length, box, path, vec: [1], crop: `crop${t0}`, frame: `frame${t0}`, thumb: 'x', q: quality(o.score ?? .5, box), ...o };
};
const thing = (id, ss, o = {}) => refresh({ id, videoId: 'v', status: 'unchecked', own: '', subjectId: null, seen: ss, ...o });

test('times and table', () => {
  assert.equal(timecode(59.9996), '0:01:00.000');
  assert.match(csv([['=1+1']]), /"'=1\+1"/);
});
test('the tracker follows a box and closes it', () => {
  const k = new Tracker(1), d = { group: 'a', box: [0, 0, 10, 10] };
  k.update([d], 0); assert.equal(k.update([d], .5).hits[0][0].n, 2);
  assert.equal(k.update([], 3).closed.length, 1);
});
test('merge keeps every appearance and split gives it back', () => {
  const a = thing('a', [seen(0, 1)], { status: 'confirmed' }), b = thing('b', [seen(5, 6, [0, 0, 300, 300])], { own: 'red cap', subjectId: 's' });
  const m = mergeThings([a, b]);
  assert.equal(m.id, 'a'); assert.equal(m.seen.length, 2); assert.equal(m.crop, 'crop5');
  assert.equal(m.status, 'unchecked'); assert.equal(m.own, 'red cap'); assert.equal(m.subjectId, 's');
  const s = splitOff(m, 1, 'c');
  assert.equal(s.crop, 'crop5'); assert.equal(m.crop, 'crop0'); assert.equal(s.subjectId, null); assert.equal(canSplit(m, 0), false);
});
test('merging cannot hide an unvalidated lead', () => {
  const m = mergeThings([thing('a', [seen(0, 1, [0, 0, 300, 300], { hand: true, score: null })]), thing('b', [seen(0, 1, [0, 0, 9, 9], { lead: true })])]);
  assert.equal(m.hand, true); assert.equal(m.lead, true);
});
test('entries from before are upgraded, and only what has pictures can be split', () => {
  const t = upgrade({ id: 'a', videoId: 'v', group: 'people', label: 'person', model: 'm', score: .9, t: 5, box: [0, 0, 10, 10], vec: [1], crop: 'c', frame: 'f', lead: false, seen: [{ t0: 0, t1: 1, n: 3 }, { t0: 4, t1: 6, n: 5 }] });
  assert.equal(t.seen[1].crop, 'c'); assert.equal(t.seen[0].crop, undefined); assert.equal(canSplit(t, 0), false); assert.equal(canSplit(t, 1), false);
});
test('a repeat search does not add the same thing twice', () => {
  const known = [thing('a', [seen(0, 2)], { status: 'rejected', own: 'mine' })];
  const same = reconcile([thing('n', [seen(0, 4)])], known, .25);
  assert.equal(same.fresh.length, 0); assert.equal(same.again, 1); assert.equal(known[0].seen[0].t1, 4); assert.equal(known[0].seen[0].n, 9);
  assert.equal(known[0].status, 'rejected'); assert.equal(known[0].own, 'mine');
  assert.equal(reconcile([thing('n', [seen(0, 4)])], known, .25).touched.length, 0);
  // somewhere else in the picture, or another kind of thing, is new
  assert.equal(reconcile([thing('n', [seen(0, 2, [500, 0, 600, 100])])], known, .25).fresh.length, 1);
  assert.equal(reconcile([thing('n', [seen(0, 2, undefined, { group: 'face' })])], known, .25).fresh.length, 1);
  // two things that only cross are not one
  const cross = seen(0, 4); cross.path = cross.path.map(([t], i) => [t, i * 60, 0, i * 60 + 100, 100]);
  assert.equal(samePath(cross, known[0].seen[0], .25), 0);
});
test('who is on screen together', () => {
  const a = thing('a', [seen(0, 3), seen(8, 9)]), b = thing('b', [seen(2, 5)]), c = { ...thing('c', [seen(0, 9)]), videoId: 'w' };
  assert.deepEqual(together([a], [b, c]), [{ videoId: 'v', t0: 2, t1: 3 }]);
});
