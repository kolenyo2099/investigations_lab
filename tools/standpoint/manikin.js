// Ready-made people: a plain body in a pose that somebody picks from little pictures and then bends by dragging hands, feet, knees or the head. Nothing is guessed by a model, and nothing has to be loaded.
import { basis, project, ray, ground, floor, eye } from './solver.js';
import { THICK, BONES, JOINTS, afoot, axes, bearings, edges, hinges, least, posed, tallOf } from './figure.js';
const RAD = Math.PI / 180;

// What a pose is made of, in degrees. arms, fore, legs, shins: where each part points, left and right: [how far it is lifted to the front, from hanging down, how far it is spread to its own side]; lean: how far the trunk leans to the front, twist: the chest is turned to the left against the hips, nod: how far the head leans to the front, feet: how far the toes point down, tip: the whole body is tipped onto its front (90) or its back (-90), roll: onto its right side
const DOWN = [[4, 8], [4, 8]], HANG = [[14, 3], [14, 3]];
export const POSES = {
  stand: ['Standing', { arms: DOWN, fore: HANG, legs: [[2, 3], [-1, 3]], shins: [[0, 2], [-4, 2]] }],
  walk: ['Walking', { lean: 3, twist: -6, arms: [[-20, 6], [18, 6]], fore: [[2, 2], [42, 0]], legs: [[25, 1], [-14, 1]], shins: [[17, 1], [-42, 1]], feet: [-10, 32] }],
  run: ['Running', { lean: 12, twist: -12, arms: [[-48, 10], [34, 8]], fore: [[36, -6], [118, -12]], legs: [[62, 1], [-22, 1]], shins: [[-12, 1], [-62, 1]], feet: [8, 50] }],
  up: ['Hands up', { arms: [[150, 62], [150, 62]], fore: [[174, 8], [174, 8]], legs: [[2, 4], [-1, 4]], shins: [[0, 3], [-3, 3]] }],
  point: ['One arm stretched out', { arms: [[4, 8], [84, 4]], fore: [[14, 3], [88, 2]], legs: [[8, 4], [-8, 4]], shins: [[6, 3], [-12, 3]] }],
  aim: ['Both arms stretched out', { arms: [[80, -16], [80, -16]], fore: [[86, -20], [86, -20]], legs: [[10, 5], [-8, 5]], shins: [[2, 4], [-16, 4]] }],
  hold: ['Hands at the face', { arms: [[38, 14], [38, 14]], fore: [[146, -18], [146, -18]], legs: [[2, 3], [-1, 3]], shins: [[0, 2], [-4, 2]] }],
  bend: ['Bending down', { lean: 72, nod: 88, arms: [[22, 5], [22, 5]], fore: [[16, 2], [16, 2]], legs: [[-6, 4], [-8, 4]], shins: [[-12, 3], [-14, 3]] }],
  sit: ['Sitting', { lean: -4, arms: [[22, 8], [22, 8]], fore: [[74, -8], [74, -8]], legs: [[88, 8], [88, 8]], shins: [[2, 3], [2, 3]] }],
  floor: ['Sitting on the ground', { lean: -12, arms: [[46, 12], [46, 12]], fore: [[78, -10], [78, -10]], legs: [[126, 6], [126, 6]], shins: [[44, 3], [44, 3]] }],
  crouch: ['Crouching', { lean: 32, nod: 12, arms: [[52, 8], [52, 8]], fore: [[78, -10], [78, -10]], legs: [[112, 12], [112, 12]], shins: [[-36, 4], [-36, 4]], feet: [6, 6] }],
  knee: ['On one knee', { lean: 4, arms: [[24, 8], [6, 8]], fore: [[66, -4], [22, 2]], legs: [[86, 4], [-4, 3]], shins: [[2, 2], [-82, 2]], feet: [0, 112] }],
  kneel: ['Kneeling', { arms: DOWN, fore: HANG, legs: [[4, 5], [4, 5]], shins: [[-87, 2], [-87, 2]], feet: [168, 168] }],
  crawl: ['On hands and knees', { lean: 84, nod: 62, arms: [[8, 2], [8, 2]], fore: [[2, 0], [2, 0]], legs: [[2, 5], [2, 5]], shins: [[-88, 2], [-88, 2]], feet: [166, 166] }],
  back: ['Lying on the back', { tip: -90, arms: [[4, 16], [4, 16]], fore: [[8, 8], [8, 8]], legs: [[2, 5], [2, 5]], shins: [[0, 4], [0, 4]], feet: [22, 22] }],
  front: ['Lying on the front', { tip: 90, arms: [[168, 52], [168, 52]], fore: [[176, -24], [176, -24]], legs: [[0, 5], [0, 5]], shins: [[-4, 4], [-4, 4]], feet: [72, 72] }],
  side: ['Lying on the side', { roll: 90, arms: [[64, -4], [74, 4]], fore: [[92, -6], [116, 2]], legs: [[52, -2], [34, 2]], shins: [[-34, 0], [-40, 0]], feet: [20, 20] }]
};
const way = ([a, o], y) => [Math.sin(a * RAD) * Math.cos(o * RAD), y * Math.sin(o * RAD), -Math.cos(a * RAD) * Math.cos(o * RAD)], from = (q, d, l) => q.map((v, i) => v + l * d[i]), over = (a) => [Math.sin(a * RAD), 0, Math.cos(a * RAD)];
export function stance(name) { // the joints of a ready-made pose, for somebody 1 tall: x: to the front, y: to their left, z: up. The lowest part rests on the ground
  const { lean = 0, nod = .6 * lean, twist = 0, arms, fore, legs, shins, feet = [0, 0], tip = 0, roll = 0 } = POSES[name][1], P = [], top = from([0, 0, 0], over(lean), .288), c = Math.cos(twist * RAD), s = Math.sin(twist * RAD), head = from(top, over(nod), .115), f = nod * RAD; P[0] = from(head, [Math.cos(f) * c, Math.cos(f) * s, -Math.sin(f)], .072);
  for (const k of [0, 1]) { const y = k ? -1 : 1, e = (feet[k]) * RAD, t = 8 * y * RAD, along = [Math.cos(e) * Math.cos(t), Math.cos(e) * Math.sin(t), -Math.sin(e)], sole = [-Math.sin(e), 0, -Math.cos(e)]; P[1 + k] = from(head, [-s * y, c * y, 0], .045); P[3 + k] = from(top, [-s * y, c * y, 0], .1); P[5 + k] = from(P[3 + k], way(arms[k], y), .163); P[7 + k] = from(P[5 + k], way(fore[k], y), .143); P[9 + k] = [0, .055 * y, 0]; P[11 + k] = from(P[9 + k], way(legs[k], y), .243); P[13 + k] = from(P[11 + k], way(shins[k], y), .235); P[15 + k] = from(from(P[13 + k], along, -.012), sole, .033); P[17 + k] = from(from(P[13 + k], along, .094), sole, .033); }
  const [a, b, d, g] = [tip, roll].flatMap(v => [Math.sin(v * RAD), Math.cos(v * RAD)]), Q = P.map(([x, y, z]) => [x * b + z * a, y, -x * a + z * b]).map(([x, y, z]) => [x, y * g - z * d, y * d + z * g]), low = Math.min(...Q.map((q, i) => q[2] - THICK[i])); return Q.map(([x, y, z]) => [x, y, z - low]);
}

// ---- over a photo
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a) => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); }, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], mid2 = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
export const BEYOND = { 0: [1, 2], 3: [5, 7], 4: [6, 8], 5: [7], 6: [8], 11: [13, 15, 17], 12: [14, 16, 18], 13: [15, 17], 14: [16, 18] }; // what goes along when a joint is dragged
const spun = (X, by, c) => { const s = Math.sin(by), k = Math.cos(by); return X.map(q => [c[0] + (q[0] - c[0]) * k + (q[1] - c[1]) * s, c[1] - (q[0] - c[0]) * s + (q[1] - c[1]) * k, q[2]]); }; // turned to the right, seen from above
function seen(p, im, J, X) { // the pose as posed() takes it: how the joints look in the photo, and how far each reaches towards the camera. Those that somebody put in place stay there
  const at = X.map((q, i) => J.hand?.[i] ? J.at[i] : project(p, q, im)?.slice(0, 2)); if (at.some(q => !q)) return null; const [R, U, F] = axes(p, im, at), c = mid(X[9], X[10]); return { ...J, at, space: X.map(q => { const d = sub(q, c); return [dot(d, R), -dot(d, U), dot(d, F)]; }) };
}
const resting = (X, H) => { const c = mid(X[9], X[10]); return X.map(q => sub(q, c).map(v => v / H)); };
function solved(p, im, J, free) { const P = posed(p, im, J, { free }); return P && { J: seen(p, im, J, P.X), P }; }
export function placed(p, im, X, turn, box, free) { // a pose, for somebody 1 tall, in a box that somebody drew: facing this bearing, and standing on the street where they fill the box -> { J, P }, or null
  const size = Math.max(box[2] - box[0], box[3] - box[1]), c = Math.cos(turn), s = Math.sin(turn), at = ([e, n, l]) => { const H = Math.exp(l), z = floor(p, e, n) + p[12]; return X.map(q => [e + H * (q[0] * s - q[1] * c), n + H * (q[0] * c + q[1] * s), z + H * q[2]]); }, r = ray(p, (box[0] + box[2]) / 2, box[3], im), foot = ground(p, (box[0] + box[2]) / 2, box[3], im), far = foot && Math.hypot(foot[0] - p[0], foot[1] - p[1]), d = far > 0 && far < 300 ? far : Math.exp(p[6]) * TALL / size, k = d / (Math.hypot(r[0], r[1]) || 1);
  const f = (x) => { const b = edges(p, im, at(x), Math.exp(x[2])); return b && [...b.map(([v], i) => (v - box[i]) / size / .02), (x[2] - Math.log(TALL)) / .3]; }, out = least(new Float64Array([p[0] + k * r[0], p[1] + k * r[1], Math.log(TALL)]), (x, row, put) => { const v = f(x); if (!v) return false; const e = put && [1e-3 * d, 1e-3 * d, 1e-4].map((h, i) => { const y = [...x]; y[i] += h; const w = f(y); return w ? w.map((q, j) => (q - v[j]) / h) : v.map(() => 0); }); v.forEach((q, j) => { if (put) e.forEach((l, i) => put(i, l[j])); row(q); }); }, 40); if (!out) return null;
  const Y = at(out.x), J = seen(p, im, { made: true, rest: resting(Y, Math.exp(out.x[2])), box, v: JOINTS.map(() => 1), hand: JOINTS.map(() => false), deep: JOINTS.map(() => false) }, Y); return J && solved(p, im, J, free);
}
export function pulled(p, im, J, i, q, free) { // a joint is dragged to another spot in the photo. Those beyond it go along, unless somebody put them in place, and the rest of the body follows as far as it has to
  const d = [q[0] - J.at[i][0], q[1] - J.at[i][1]], at = [...J.at], hand = [...J.hand], space = [...J.space], far = (l) => { const c = mid2(l[9], l[10]); return l.reduce((s, v) => s + Math.hypot(v[0] - c[0], v[1] - c[1]), 0); }, k = far(J.space) / (far(J.at) || 1), goes = (i) => { at[i] = [at[i][0] + d[0], at[i][1] + d[1]]; const [x, y, z] = space[i]; space[i] = [x + k * d[0], y + k * d[1], z]; }; goes(i); hand[i] = true; for (const k of BEYOND[i] || []) if (!hand[k]) goes(k);
  return solved(p, im, { ...J, at, hand, space }, free); // k: metres for each pixel. The search starts from there, so that an arm can swing over
}
export function turned(p, im, J, X, by, free) { // the whole body is turned, to the right as seen from above, in radians. What somebody put in place stays there in the photo
  const K = seen(p, im, J, spun(X, by, mid(X[9], X[10]))); return K && solved(p, im, { ...K, rest: spun(J.rest, by, [0, 0]) }, free);
}
export function reached(p, im, J, { X, H }, i, q, free) { // a joint is dragged to another spot in 3D. In the photo it stays on its line of sight, if somebody put it in place there, or a model found it there
  if (!J.made) { const [, , F] = axes(p, im, J.at), c = mid(X[9], X[10]), d = dot(sub(q, X[i]), F), w = J.space, root = (w[9][2] + w[10][2]) / 2, deep = JOINTS.map((_, k) => !!J.deep?.[k]), goes = (k) => k === i || !deep[k] && BEYOND[i]?.includes(k), space = w.map((s, k) => goes(k) ? [s[0], s[1], root + tallOf(w) / H * (dot(sub(X[k], c), F) + d)] : s); deep[i] = true; const K = { ...J, space, deep }, P = posed(p, im, K, { free }); return P && { J: K, P }; } // only how near it is, or how far
  const z = Math.min(...X.map((v, k) => v[2] - THICK[k] * H)), own = ([x, y, h], s) => [x, y, h + s * z], r = bent({ X: X.map(v => own(v, -1)), H }, i, own(q, -1)), Y = r ? r.X.map(v => own(v, 1)) : X, deep = [...J.deep], hand = [...J.hand]; deep[i] = true; const K = seen(p, im, { ...J, deep, rest: resting(Y, H) }, Y); if (!K) return null; hand[i] = true; return solved(p, im, { ...K, hand }, free); // the same as for a figure that stands by itself, and then the photo has its say
}
const TALL = 1.7;
export function faced(p, im, J, X, turn, free) { // the same, so that the chest, or the head of somebody who lies, points that way
  return turned(p, im, J, X, turn - bearings({ X }).turn, free);
}
export const mirrored = (X) => X.map((_, i) => X[i ? i % 2 ? i + 1 : i - 1 : 0]).map(([x, y, z]) => [x, -y, z]); // left and right the other way round, for a figure that stands by itself: the same with the other leg in front
export const ready = (name, flip = false) => afoot({ X: (flip ? mirrored(stance(name)) : stance(name)).map(q => q.map(v => v * TALL)), H: TALL }); // a ready-made pose as a shape of its own, as tall as people are

// ---- a figure that stands by itself, x: to the front, y: to their left, z: up, on the ground at 0
const STAYS = .05, PLANTED = .008, WITH = { ...BEYOND, 3: [5, 7], 4: [6, 8], 9: [0, 1, 2, 3, 4, 5, 6, 7, 8, 10], 10: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] }; // WITH: with the hips goes everything above them, while the feet stay where they stand
export function bent(o, i, q) { // one joint is dragged to another spot -> the pose that follows. Every part keeps its length, feet and whatever else rests on the ground stay there, and the rest moves as little as it can. What is out of reach is reached for
  const r = pull(o, i, q); return r && Math.hypot(...sub(r.X[i], q)) > .01 * o.H && pull(o, i, r.X[i]) || r;
}
function pull({ X, H }, i, q) {
  const d = sub(q, X[i]), to = X.map((v, k) => k === i || WITH[i]?.includes(k) ? v.map((c, a) => c + d[a]) : v), held = X.map((v, k) => k !== i && !WITH[i]?.includes(k) && v[2] - THICK[k] * H < .03 * H), legs = i === 9 || i === 10, most = .003 * Math.max(.7 * Math.min(4, held.filter(Boolean).length) / PLANTED, 9 / STAYS), from_ = (l) => { const x = new Float64Array(3 * l.length); l.forEach((v, k) => x.set(v, 3 * k)); return x; };
  const long = BONES.map(([a, b]) => Math.hypot(...sub(X[a], X[b]))), miss = (x, row, put) => {
    BONES.forEach(([a, b], j) => { const e = [0, 1, 2].map(k => x[3 * a + k] - x[3 * b + k]), l = Math.hypot(...e) || 1e-9, w = (j > 9 && j < 14 ? .03 : .006) * long[j]; if (put) for (let k = 0; k < 3; k++) { put(3 * a + k, e[k] / l / w); put(3 * b + k, -e[k] / l / w); } row((l - long[j]) / w); });
    to.forEach((v, k) => { const s = (k === i ? .003 : held[k] ? PLANTED : legs && (k === 11 || k === 12) ? 4 * STAYS : STAYS) * H, e = [0, 1, 2].map(c => (x[3 * k + c] - v[c]) / s), n = Math.hypot(...e), m = k === i ? most : 1, g = n < m ? 1 : Math.sqrt(2 * m * n - m * m) / n, f = n < m ? 0 : (m / n / g - g) / n / n; e.forEach((c, a) => { if (put) for (let b = 0; b < 3; b++) put(3 * k + b, ((a === b ? g : 0) + f * c * e[b]) / s); row(c * g); }); const low = x[3 * k + 2] / H - THICK[k]; if (low < 0) { if (put) put(3 * k + 2, 1 / H / .004); row(low / .004); } }); // what moves at all may move far: one arm rather than the whole body a little. most: nobody can pull so hard that the feet slide
    hinges(x, row, put);
  }, r = [to, X].map(l => least(from_(l), miss, 40)).filter(Boolean).sort((a, b) => a.cost - b.cost)[0]; if (!r) return null; // the search starts from where it is dragged to, and from where it was: what is out of reach needs the second
  const Y = X.map((_, k) => [...r.x.slice(3 * k, 3 * k + 3)]), low = Math.min(...Y.map((v, k) => v[2] - THICK[k] * H)); return { X: Y.map(v => [v[0], v[1], v[2] - low]), H };
}
