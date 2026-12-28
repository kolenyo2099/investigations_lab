// The lock without a browser:  node --test tools/hrcshare/tests/lock.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { open, make, plain, suggest } from '../lock.js';
const iter = 2000, code = 'export default () => "Grüße, 你好";'; // few rounds, so that the test is quick
const A = 'maple orbit candle river seven moss', B = 'amber kiosk tundra lemon pivot crane', C = 'velvet anchor pepper grid lunar hazel';

test('every password opens it, nothing else does', async () => {
  const f = await make({ code, iter, add: [{ password: A }, { password: B }] });
  for (const [p, n] of [[A, 1], [B, 2]]) { const o = await open(f, p); assert.equal(o.code, code); assert.equal(o.n, n); }
  for (const p of [C, '', A.slice(0, -1), `${A}x`, A.split(' ').reverse().join(' ')]) assert.equal(await open(f, p), null);
  assert.ok(!JSON.stringify(f).includes('export') && !JSON.stringify(f).includes('maple'));
});
test('capitals, hyphens and extra spaces do not matter', async () => {
  const f = await make({ code, iter, add: [{ password: A }] });
  for (const p of [`  ${A.toUpperCase()} `, A.replaceAll(' ', '-'), A.replace(' ', '   '), A.replaceAll(' ', '\u2013'), A.replace(' ', '\u00a0')]) assert.ok(await open(f, p), p);
  assert.equal(plain('  Maple–ORBIT  x'), 'maple orbit x');
});
test('one password goes, the others stay without being typed', async () => {
  const f = await make({ code, iter, add: [{ password: A }, { password: B }] }), was = await open(f, A);
  const g = await make({ code: was.code, old: f, keep: f.keys.filter((k) => k.n !== 2), add: [{ password: C }] });
  assert.equal(await open(g, B), null); const a = await open(g, A), c = await open(g, C); assert.deepEqual([a.n, c.n, a.code], [1, 3, code]); assert.equal(a.secret, c.secret);
  assert.notEqual(a.secret, was.secret); // so nobody with the old file can read the codes of the new one
  const h = await make({ code, old: g, keep: g.keys.filter((k) => k.n !== 3), add: [{ password: B }] }); assert.equal((await open(h, B)).n, 4); // a number is never used twice
});
test('new code for the same passwords, without knowing them', async () => {
  const f = await make({ code, iter, add: [{ password: A }, { password: B }] }), g = await make({ code: 'new', old: f, keep: f.keys });
  assert.equal((await open(g, A)).code, 'new'); assert.equal((await open(g, B)).code, 'new');
});
test('the link for the first set-up is not a numbered password', async () => {
  const f = await make({ code, iter, add: [{ password: A, once: true }] }); assert.deepEqual(f.keys.map((k) => [k.n, k.once]), [[0, true]]); assert.equal((await open(f, A.replaceAll(' ', '-'))).n, 0);
  const g = await make({ code, old: f, keep: f.keys.filter((k) => !k.once), add: [{ password: B }] }); assert.equal(await open(g, A), null); assert.equal((await open(g, B)).n, 1);
});
test('a changed file does not open', async () => {
  const f = await make({ code, iter, add: [{ password: A }] }), flip = (s) => s.replace(/.(?=.{8}$)/, (c) => c === 'A' ? 'B' : 'A');
  assert.equal(await open({ ...f, keys: [{ ...f.keys[0], priv: flip(f.keys[0].priv) }] }, A), null);
  await assert.rejects(open({ ...f, box: flip(f.box) }, A)); await assert.rejects(open({ ...f, keys: [{ ...f.keys[0], key: flip(f.keys[0].key) }] }, A));
});
test('suggested passwords', () => {
  const words = readFileSync(new URL('../words.txt', import.meta.url), 'utf8').split('\n').slice(1).join(' ').trim().split(/\s+/); assert.ok(words.length > 1100 && new Set(words).size === words.length);
  const seen = new Set(); for (let i = 0; i < 20000; i++) { const s = suggest(words).split(' '); assert.equal(s.length, 6); s.forEach((w) => seen.add(w)); } assert.equal(seen.size, words.length);
});
test('the file that is online', async () => {
  const f = JSON.parse(readFileSync(new URL('../locked.json', import.meta.url), 'utf8')); assert.ok(f.iter >= 1000000 && f.keys.length > 0 && !/RTCPeerConnection|stun/.test(JSON.stringify(f)));
  assert.equal(await open(f, 'not the right words at all'), null);
});
