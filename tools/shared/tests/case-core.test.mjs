// node --test tools/shared/tests/   (storage and encryption are exercised in a browser by case.e2e.cjs)
import test from 'node:test'; import assert from 'node:assert/strict'; import { createHash, randomBytes } from 'node:crypto';
await import('../case-core.js'); const K = globalThis.KitCase;
const rec = (id, n, updated, more = {}) => ({ id, type: 'finding', n, updated, title: id, ...more });

test('hashing in pieces agrees with SHA-256', () => {
  for (const n of [0, 1, 55, 56, 63, 64, 65, 119, 1000, 70001]) {
    const b = randomBytes(n), s = new K.Sha256(); for (let o = 0; o < n; o += 777) s.update(new Uint8Array(b.subarray(o, o + 777)));
    assert.equal(s.hex(), createHash('sha256').update(b).digest('hex'), `${n} bytes`);
  }
});
test('the newer version of a record wins', () => {
  const r = K.mergeRecords([rec('a', 1, '2'), rec('b', 2, '5')], [rec('a', 1, '3', { title: 'new' }), rec('b', 2, '4')]);
  assert.deepEqual(r.write.map(x => x.title), ['new']); assert.equal(r.updated, 1); assert.equal(r.added, 0);
});
test('two people using the same number: the incoming one moves to a free number', () => {
  const r = K.mergeRecords([rec('a', 1, '1'), rec('b', 2, '1')], [rec('a', 1, '1'), rec('c', 2, '1'), rec('d', 3, '1')]);
  assert.deepEqual(r.renumbered, [['finding', 2, 4]]);
  assert.deepEqual(r.write.map(x => [x.id, x.n]), [['c', 4], ['d', 3]]);
});
test('something removed here does not come back from an older copy', () => {
  assert.equal(K.mergeRecords([{ id: 'a', type: 'finding', n: 1, deleted: true, updated: '3' }], [rec('a', 1, '2')]).write.length, 0);
});
test('the losing write-up is kept, whichever side is newer', () => {
  const m = (updated, writeup) => ({ id: 'meta', type: 'meta', updated, writeup });
  assert.equal(K.mergeRecords([m('1', 'mine')], [m('2', 'theirs')]).write[0].older[0].text, 'mine');
  const w = K.mergeRecords([m('2', 'mine')], [m('1', 'theirs')]).write[0]; assert.equal(w.writeup, 'mine'); assert.equal(w.older[0].text, 'theirs');
});
test('a file copy kept on one side survives the merge', () => {
  const s = (updated, copy) => ({ id: 's', type: 'source', n: 1, updated, copy });
  assert.equal(K.mergeRecords([s('1', 'x')], [s('2', null)]).write[0].copy, 'x');
});
