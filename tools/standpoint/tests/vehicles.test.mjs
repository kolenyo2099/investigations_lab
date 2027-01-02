// Ready-made vehicles: their shapes, and where, how large and which way round they are fitted to an outline. Checked with vehicles of the same kind but with other sizes, whose outline is worked out from where they stand.
// Run: node --test tools/standpoint/tests/vehicles.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import * as V from '../vehicles.js';
import { fitted, place, sure } from '../fit.js';
import { portrait, raster } from '../objects.js';
import { image, random } from '../solver.js';
import { glb } from '../model.js';
import { backs, traced } from './vehicles.mjs';
const RAD = Math.PI / 180, im = image(1600, 1066), street = [3.2, -15, 1.62, 8.5 * RAD, 1.2 * RAD, -1.1 * RAD, Math.log(1190), 0, 0, -.018, .01, -.006, -.12], near = (a, b, d, what) => assert.ok(Math.abs(a - b) <= d, `${what}: ${a}, not ${b}`), apart = (a, b) => Math.abs(((a - b) / Math.PI / 2 % 1 + 1.5) % 1 - .5) * 360, KINDS = Object.keys(V.KINDS);
const ends = (at, k) => { let a = Infinity, b = -Infinity; for (let i = k; i < at.length; i += 3) { a = Math.min(a, at[i]); b = Math.max(b, at[i]); } return [a, b]; }, share = (a, b) => Math.abs(Math.log(a / b));

test('every kind is as long, wide and high as it should be, stands on the ground, and is the same left and right', () => {
  const g = random(3); for (const k of KINDS) for (const z of [[], ...Array.from({ length: 5 }, () => Array.from({ length: V.number(k) }, () => 1.3 * g.n()))]) { const d = V.sizesOf(k, z), m = V.build(k, d, { plain: true }), what = `${k} ${z.map(v => v.toFixed(1))}`; assert.ok(m.at.every(Number.isFinite), what);
    [d.L, d.W, d.H].forEach((v, i) => { const [a, b] = ends(m.at, i); near(b - a, v, i ? .03 : .06, `${what}, ${['length', 'width', 'height'][i]}`); if (i < 2) near(a + b, 0, .07, `${what}: its middle is above the spot`); else near(a, 0, 1e-6, `${what}: on the ground`); }); assert.ok(m.tri.every(i => i < m.at.length / 3), what);
    const key = (x, y, z) => [x, y, z].map(v => Math.round(50 * v) + 0).join(), all = new Set(Array.from({ length: m.at.length / 3 }, (_, i) => key(m.at[3 * i], m.at[3 * i + 1], m.at[3 * i + 2]))); let odd = 0; for (let i = 0; i < m.at.length; i += 3) if (![0, .005, -.005].some(e => all.has(key(m.at[i], -m.at[i + 1] + e, m.at[i + 2])))) odd++; assert.ok(odd < .02 * m.at.length / 3, `${what}: ${odd} spots have no twin on the other side`); }
});
test('every panel faces outwards: that decides what the photo is painted on', () => {
  const g = random(5); for (const k of KINDS) for (const z of [[], Array.from({ length: V.number(k) }, () => 1.3 * g.n())]) { const b = backs(V.build(k, V.sizesOf(k, z)), raster); assert.ok(b < .02, `${k}: from outside, ${(100 * b).toFixed(1)}% of what is seen is the back of a panel`); } // what is left is seen through the gaps around the wheels
});
test('sizes: what is given comes out, and the rest follows the way it does from one real vehicle to the next', () => {
  for (const k of KINDS) { const u = V.sizesOf(k); assert.ok(u.L > 3.5 && u.L < 13 && u.W > 1.6 && u.W < 2.6 && u.H > 1.25 && u.H < 3.7, `${k}: ${JSON.stringify(u)}`); const d = V.likely(k, [1.06 * u.L, null, 1.02 * u.H]); near(d.L, 1.06 * u.L, 1e-9, k); near(d.H, 1.02 * u.H, 1e-9, k); assert.ok(d.W > .99 * u.W && d.W < 1.1 * u.W, `${k}: a longer one is not narrower: ${u.W} to ${d.W}`); assert.deepEqual(Object.keys(V.likely(k, null)), Object.keys(u)); near(V.likely(k, null).L, u.L, 1e-9, 'nothing given: the usual one'); }
});
test('a little picture, and a file for other programs', async () => {
  const d = V.sizesOf('saloon'), m = V.build('saloon', d), P = portrait(m, [120, 60], 66 * RAD, 9 * RAD, 2); assert.equal(P.length, 120 * 60 * 4); const on = Array.from({ length: 120 * 60 }, (_, i) => P[4 * i + 3] > 128), n = on.filter(Boolean).length; assert.ok(n > 1200 && n < 5000, `${n} dots`); assert.ok([0, 119].every(x => Array.from({ length: 60 }, (_, y) => on[y * 120 + x]).every(v => !v)), 'nothing is cut off'); assert.ok(m.tri.length < 9000, `${m.tri.length / 3} triangles`); assert.equal(typeof glb, 'function');
});
// what somebody would draw around it in the photo
const shot = (kind, z, t, more) => { const d = V.sizesOf(kind, z); return { d, line: traced(street, im, V.build(kind, d, { plain: true }), t, more) }; };
test('fitted to its outline: its place, its front and its sizes', () => {
  for (const [kind, z, t] of [['hatch', [.6, -.5, .4], [5.2, -5.5, 40 * RAD]], ['saloon', [-.8, .5], [5.6, -3.6, 205 * RAD]], ['suv', [.5, .6, -.5], [4.4, -5, 320 * RAD]], ['van', [.4, -.6], [6.2, -2, 130 * RAD]]]) { const { d, line } = shot(kind, z, t), m = fitted({ p: street }, im, kind, line), what = `${kind}: ${JSON.stringify([m.l, m.w, m.h, m.far, m.q])}`; assert.ok(m.share > .96, `${what}, shared ${m.share}`); near(apart(m.q[2], t[2]), 0, 8, `front, ${what}`); const D = Math.hypot(t[0] - street[0], t[1] - street[1]); near(Math.hypot(m.q[0] - t[0], m.q[1] - t[1]), 0, .09 * D, `where, ${what}`); for (const [v, n] of [[m.l, 'L'], [m.w, 'W'], [m.h, 'H']]) assert.ok(share(v, d[n]) < .1, `${n} ${d[n]}, ${what}`); assert.ok(m.edge.length > 20 && m.lines.length > 3 && m.seen.at.length > 300 && m.made.at.length > 300, 'what the page draws');
    const k = fitted({ p: street }, im, kind, line, [d.L, d.W, d.H]); for (const [v, n] of [[k.l, 'L'], [k.w, 'W'], [k.h, 'H']]) assert.ok(share(v, d[n]) < .006, `${n} was typed in: ${v}, ${d[n]}`); near(Math.hypot(k.q[0] - t[0], k.q[1] - t[1]), 0, .03 * D, `where, sizes known, ${what}`); const b = fitted({ p: street }, im, kind, line, null, t[2] + Math.PI); near(apart(b.q[2], t[2] + Math.PI), 0, 40, 'its front is at the other end, if somebody says so'); assert.ok(b.share <= m.share + .01, 'and that fits no better'); }
});
test('what cannot be: an outline in the sky has no place', () => { assert.equal(place(street, im, 'hatch', [[700, 60], [900, 60], [900, 160], [700, 160]]), null); });
test('how sure: the truth lies within the ranges, and known sizes say how far away it is', () => {
  const g = random(11), sd = [.15, .15, .04, .25 * RAD, .15 * RAD, .15 * RAD, .01, 0, 0, 0, 0, 0, .02], hits = { l: 0, w: 0, h: 0, far: 0, turn: 0 }, all = [['hatch', [5.2, -5.5, 40 * RAD]], ['suv', [5.8, -3, 215 * RAD]], ['estate', [4.6, -5.8, 300 * RAD]], ['mpv', [6, -4, 120 * RAD]]], wide = []; for (const [kind, t] of all) { const z = Array.from({ length: V.number(kind) }, () => .8 * g.n()), { d, line } = shot(kind, z, t, { slip: 2, g }), p = street.map((v, i) => v + sd[i] * g.n()), A = { p, dots: Array.from({ length: 60 }, () => p.map((v, i) => v + sd[i] * g.n())) }, m = fitted(A, im, kind, line), r = sure(A, im, kind, line, null, m), far = fitted({ p: street }, im, kind, line, [d.L, d.W, d.H]).far, has = ([a, , b], v) => a <= v && v <= b;
    hits.l += has(r.lR, d.L); hits.w += has(r.wR, d.W); hits.h += has(r.hR, d.H); hits.far += has(r.farR, far); hits.turn += has(r.turnR, r.turnR[1] + (((t[2] / RAD - r.turnR[1]) % 360 + 540) % 360 - 180)); const K = [d.L, d.W, d.H], k = fitted(A, im, kind, line, K), s = sure(A, im, kind, line, K, k); assert.ok(has(s.farR, far), `${kind}, sizes known: ${far} is not in ${s.farR}`); wide.push([r.lR[2] / r.lR[0], s.lR[2] / s.lR[0]]); }
  const n = all.length; for (const [k, v] of Object.entries(hits)) assert.ok(v >= n - 1, `${k}: ${v} of ${n} within the range`); for (const [a, b] of wide) { assert.ok(a > 1.08 && a < 1.7, `a range that says something: ${a}`); assert.ok(b < 1.08, `a typed size stays: ${b}`); }
});
