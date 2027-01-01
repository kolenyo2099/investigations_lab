// People as plain figures: where they stand, how tall they are, which way they face and how sure this is. Checked with made-up people whose joints are known; what the model would say about them is worked out from that, then made wrong on purpose.
// Run: node --test tools/standpoint/tests/figure.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../figure.js';
import { inside } from '../model.js';
import { basis, ray, project, image, floor, random } from '../solver.js';
const RAD = Math.PI / 180, im = image(1600, 1066), street = [3.2, -15, 1.62, 8.5 * RAD, 1.2 * RAD, -1.1 * RAD, Math.log(1190), 0, 0, -.018, .01, -.006, -.12], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], near = (a, b, d, what) => assert.ok(Math.abs(a - b) <= d, `${what}: ${a}, not ${b}`), turned = (a, b) => Math.abs(((a - b) / Math.PI / 2 % 1 + 1.5) % 1 - .5) * 360;

// ---- a person with ordinary proportions, 1 high: x ahead, y to their left, z up. legs, knees, arms, elbows: how far each is bent, in degrees, left and right; feet: how far the toes are stretched, lie: tipped over onto the back (-90) or the front (90)
function person({ legs = [0, 0], knees = [0, 0], arms = [5, 5], elbows = [10, 10], feet = 0, lie = 0 } = {}) {
  const P = [], low = (a) => [Math.sin(a * RAD), 0, -Math.cos(a * RAD)], go = (q, d, l) => q.map((v, i) => v + l * d[i]), put = (i, q) => { P[i] = q; }; put(0, [.072, 0, .926]);
  for (const k of [0, 1]) { const y = k ? -1 : 1; put(1 + k, [0, .045 * y, .926]); put(3 + k, [0, .1 * y, .811]); put(5 + k, go(P[3 + k], low(arms[k]), .163)); put(7 + k, go(P[5 + k], low(arms[k] + elbows[k]), .143)); put(9 + k, [0, .055 * y, .523]); put(11 + k, go(P[9 + k], low(legs[k]), .243)); put(13 + k, go(P[11 + k], low(legs[k] - knees[k]), .235)); const a = (legs[k] - knees[k] - feet) * RAD, foot = (x, z) => [P[13 + k][0] + x * Math.cos(a) - z * Math.sin(a), P[13 + k][1], P[13 + k][2] + x * Math.sin(a) + z * Math.cos(a)]; put(15 + k, foot(-.012, -.033)); put(17 + k, foot(.094, -.033)); }
  const s = Math.sin(lie * RAD), c = Math.cos(lie * RAD), Q = P.map(([x, y, z]) => [x * c + z * s, y, -x * s + z * c]), down = lie ? Math.min(...[3, 4, 9, 10].map(i => Q[i][2])) - .06 : Math.min(...Q.map(q => q[2])) - .012; return Q.map(([x, y, z]) => [x, y, z - down]);
}
const WALK = { legs: [24, -18], knees: [4, 28], arms: [-20, 22], elbows: [14, 30] }, SIT = { legs: [88, 84], knees: [86, 80], arms: [30, 34], elbows: [40, 46] };
const put = (p, P, H, e, n, turn, up = 0) => { const s = Math.sin(turn), c = Math.cos(turn), z = floor(p, e, n) + p[12] + up; return P.map(q => [e + H * (q[0] * s - q[1] * c), n + H * (q[0] * c + q[1] * s), z + H * q[2]]); }; // into the scene, facing this bearing
function seen(p, X, { g = null, px = 0, deep = 0, size = .9 } = {}, I = im) { // what the model would say about them: the joints in the photo, and how they lie in space, in metres of its own. g: made wrong by chance
  const at = X.map(q => project(p, q, I).slice(0, 2)), [x, y] = [0, 1].map(k => at.map(q => q[k])), c = [x, y].map(l => (Math.min(...l) + Math.max(...l)) / 2), r = Math.max(Math.max(...x) - Math.min(...x), Math.max(...y) - Math.min(...y)), B = basis(p), A = ray(p, ...c, I, B), k = dot(B[0], A), R = B[0].map((v, i) => v - k * A[i]), l = Math.hypot(...R), U = [R[1] * A[2] - R[2] * A[1], R[2] * A[0] - R[0] * A[2], R[0] * A[1] - R[1] * A[0]], hip = X[9].map((v, i) => (v + X[10][i]) / 2), n = () => g ? g.n() : 0;
  return { at: at.map(q => q.map(v => v + px * r * n())), v: X.map(() => .95), space: X.map(q => { const d = q.map((v, i) => v - hip[i]); return [size * dot(d, R) / l, -size * dot(d, U) / l, size * (dot(d, A) + deep * n())]; }) };
}

test('a person comes out where they stand, as tall and turned as they are: standing, walking and sitting', () => {
  for (const [pose, name] of [[{}, 'standing'], [WALK, 'walking'], [SIT, 'sitting on the ground']]) for (const turn of [0, 70, 160, 250]) {
    const P = person(pose), X = put(street, P, 1.75, 5.5, -6, turn * RAD), r = F.posed(street, im, seen(street, X)), s = F.spotOf(r), t = F.spotOf({ X }), D = Math.hypot(t[0] - street[0], t[1] - street[1]), what = `${name}, ${turn} degrees`;
    near(r.H, 1.75, .07, `how tall, ${what}`); near(Math.hypot(s[0] - t[0], s[1] - t[1]), 0, .05 * D, `where, ${what}`); near(turned(F.bearings(r).turn, turn * RAD), 0, 6, `facing, ${what}`); assert.equal(F.bearings(r).lies, null, what);
  }
});
test('somebody who lies on the ground lies there, on the right side and with the head at the right end', () => {
  for (const [lie, on] of [[-90, 'back'], [90, 'front']]) for (const turn of [10, 100, 200]) { const X = put(street, person({ lie, legs: lie < 0 ? [6, 1] : [1, -3], feet: lie < 0 ? 20 : 75 }), 1.68, 4.4, -7, turn * RAD), r = F.posed(street, im, seen(street, X)), b = F.bearings(r), T = F.bearings({ X }); assert.equal(b.lies, on, `${on}, ${turn}`); near(turned(b.turn, T.turn), 0, 8, `where the head points, ${on}, ${turn}`); near(r.H, 1.68, .13, `how tall, ${on}, ${turn}`); const high = (q) => q[2] - floor(street, q[0], q[1]) - street[12]; r.X.forEach((q, i) => near(high(q), high(X[i]), .07, `${F.JOINTS[i]} above the street, ${on}, ${turn}`)); }
});
test('left and right swapped: they face away instead of towards the camera, and in the photo nothing changes', () => {
  const X = put(street, person(WALK), 1.7, 5, -7, 30 * RAD), J = seen(street, X), K = F.swapped(J), r = F.posed(street, im, J), q = F.posed(street, im, K), sight = Math.atan2(5 - street[0], -7 - street[1]); near(turned(F.bearings(q).turn, Math.PI + 2 * sight - 30 * RAD), 0, 12, 'mirrored in depth'); assert.deepEqual([...J.at].sort().flat(), [...K.at].sort().flat()); assert.deepEqual(F.swapped(K).space, J.space); near(r.H, q.H, .1, 'as tall as before');
});
test('a joint that is set by hand counts more, and takes heel and toes with it', () => {
  const X = put(street, person(), 1.8, 5, -7, 200 * RAD), good = seen(street, X), bad = { ...good, at: good.at.map((q, i) => i === 7 ? [q[0] + 60, q[1] - 80] : q) }, back = F.dragged(bad, 7, good.at[7]); assert.deepEqual(back.at, good.at); assert.ok(back.hand[7] && !back.hand[8]); const off = (J) => { const a = project(street, F.posed(street, im, J).X[7], im); return Math.hypot(a[0] - good.at[7][0], a[1] - good.at[7][1]); }; assert.ok(off(bad) > 3 * off(back));
  const q = F.dragged(good, 13, [good.at[13][0] + 10, good.at[13][1] + 4]); for (const i of [13, 15, 17]) assert.deepEqual(q.at[i].map((v, k) => +(v - good.at[i][k]).toFixed(6)), [10, 4]); assert.deepEqual(q.at[14], good.at[14]);
});
test('somebody on a step or a bicycle: taken to be as tall as people are, they come out as far away as they are', () => {
  const X = put(street, person(), 1.7, 6, -3, 190 * RAD, .5), D = Math.hypot(6 - street[0], -3 - street[1]), far = (r) => { const s = F.spotOf(r); return Math.hypot(s[0] - street[0], s[1] - street[1]); }, J = seen(street, X); near(far(F.posed(street, im, J, { free: 1.7 })), D, .03 * D, 'not on the ground'); assert.ok(far(F.posed(street, im, J)) > 1.2 * D, 'taken to stand on the ground, they would be too far away');
});
test('how sure: the truth lies within the ranges, though camera, joints, depth and body are all off', () => {
  const g = random(5), hits = { tall: 0, far: 0, turn: 0 }, n = 24; for (let k = 0; k < n; k++) {
    const off = [.1, .1, .04, .2 * RAD, .15 * RAD, .15 * RAD, .004, 0, 0, 0, 0, 0, .02], dots = Array.from({ length: 50 }, () => street.map((v, i) => v + off[i] * g.n())), p = dots.pop(), pose = [{}, WALK, SIT, { arms: [80, 20] }][k % 4], turn = 2 * Math.PI * g.u(), H = 1.7 + .1 * g.n(), e = 4 + 3 * g.u(), m = -9 + 8 * g.u(), P = person(pose).map(q => q.map(v => v * (1 + .03 * g.n()))), X = put(street, P, H, e, m, turn), t = F.spotOf({ X }), J = seen(street, X, { g, px: .012, deep: .07 }), a = { p, dots }, r = F.posed(p, im, J), s = F.sways(a, im, J, r), D = Math.hypot(t[0] - street[0], t[1] - street[1]), within = (v, q) => q[0] <= v && v <= q[2];
    hits.tall += within(H, s.tallR); hits.far += within(D, s.farR); const mid = (s.turnR[0] + s.turnR[2]) / 2; hits.turn += turned(mid, turn) <= (s.turnR[2] - s.turnR[0]) / 2 / RAD; }
  for (const k in hits) assert.ok(hits[k] >= .8 * n, `${k}: ${hits[k]} of ${n}`);
});
test('the body is closed, the right way out, weighs about as much as a person, and stands on the street', async () => {
  const X = put(street, person(), 1.7, 5, -7, 40 * RAD), r = F.posed(street, im, seen(street, X)), { at, tri } = await F.bodyOf(r), sides = new Map(), c = (i) => [at[3 * i], at[3 * i + 1], at[3 * i + 2]]; let full = 0; for (let t = 0; t < tri.length; t += 3) { const [a, b, d] = [c(tri[t]), c(tri[t + 1]), c(tri[t + 2])]; full += dot(a, [b[1] * d[2] - b[2] * d[1], b[2] * d[0] - b[0] * d[2], b[0] * d[1] - b[1] * d[0]]) / 6; for (let k = 0; k < 3; k++) { const e = [tri[t + k], tri[t + (k + 1) % 3]].join(); sides.set(e, (sides.get(e) || 0) + 1); } }
  for (const [k, n] of sides) assert.equal(sides.get(k.split(',').reverse().join()), n, 'every side has a triangle on both sides'); assert.ok(full > .055 && full < .08, `${full} cubic metres`); const z = Array.from({ length: at.length / 3 }, (_, i) => at[3 * i + 2] - floor(street, at[3 * i], at[3 * i + 1]) - street[12]); near(Math.min(...z), 0, .03, 'its lowest spot'); near(Math.max(...z), r.H, .05, 'its highest spot');
});
test('for the page: its edge in the photo goes around the joints, and all of it counts as made up', async () => {
  const X = put(street, person(WALK), 1.8, 5, -7, 120 * RAD), J = seen(street, X), m = await F.figure(street, im, J); for (const i of [0, 3, 4, 9, 10, 11, 12, 13, 14]) assert.ok(inside(m.edge, ...J.at[i]), `${F.JOINTS[i]} lies within the edge`); assert.equal(m.seen.at.length, 0); assert.equal(m.made.at.length, m.made.n.length); assert.ok(m.ring.some(q => Math.hypot(q[0] - 5, q[1] + 7) < 1)); near(m.h, 1.78, .1, 'how high it reaches'); near(turned(m.face, 120 * RAD), 0, 6, 'facing'); assert.equal(m.low, false); assert.equal((await F.figure(street, im, seen(street, put(street, person(SIT), 1.8, 5, -7, 1)))).low, true, 'somebody who sits is low');
});
test('from a photo whose camera is not known: upright people stand, lying ones lie, and whoever is seen from above lies when somebody says so', async () => {
  const I = image(1200, 900), cam = (tilt, E) => [0, 0, E, 0, tilt * RAD, 0, Math.log(1.1 * 1200), 0, 0, 0, 0, 0, 0]; for (const tilt of [-3, -14]) { const p = cam(tilt, 1.6), X = put(p, person(WALK), 1.7, .3, 5, 150 * RAD), r = F.alone(I, seen(p, X, {}, I)), b = F.bearings(r); assert.equal(b.lies, null, `upright, ${tilt}`); near(Math.acos(b.trunk[2]) / RAD, 0, 15, `upright, ${tilt}`); near(r.H, 1.7, 1e-9, 'as tall as people are'); }
  for (const tilt of [-25, -45]) { const p = cam(tilt, 2.4), X = put(p, person({ lie: -90 }), 1.7, .3, 2.4 / Math.tan(-tilt * RAD), 75 * RAD), b = F.bearings(F.alone(I, seen(p, X, {}, I))); assert.equal(b.lies, 'back', `lying, ${tilt}`); }
  const p = cam(-80, 3), X = put(p, person({ lie: -90 }), 1.7, 0, 1.3, 170 * RAD), J = seen(p, X, {}, I); assert.equal(F.bearings(F.alone(I, J)).lies, null, 'straight from above, it looks like standing'); assert.equal(F.bearings(F.alone(I, J, true)).lies, 'back');
  const s = await F.statue(I, seen(cam(-5, 1.6), put(cam(-5, 1.6), person({ arms: [85, 85] }), 1.7, 0, 5, 200 * RAD), {}, I)); let low = Infinity, ahead = 0, back = 0, top = 0; for (let i = 0; i < s.at.length; i += 3) { low = Math.min(low, s.at[i + 2]); top = Math.max(top, s.at[i + 2]); ahead = Math.max(ahead, s.at[i]); back = Math.min(back, s.at[i]); } near(low, 0, 1e-6, 'its foot'); near(top, 1.7, .09, 'its top'); assert.ok(ahead > .45 && back > -.3, `the arms point to where x points: ${back} to ${ahead}`); assert.equal(s.tall, 1.7);
});
