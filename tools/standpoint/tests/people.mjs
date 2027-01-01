// Made-up people for the tests: joints whose place is known, and how they look in a photo
import { bodyOf } from '../figure.js';
import { floor, project } from '../solver.js';
const RAD = Math.PI / 180;

// ---- a person with ordinary proportions, 1 high: x ahead, y to their left, z up. legs, knees, arms, elbows: how far each is bent, in degrees, left and right; feet: how far the toes are stretched, lie: tipped over onto the back (-90) or the front (90), up: but not lying there, so that hands, knees or feet carry them
export function person({ legs = [0, 0], knees = [0, 0], arms = [5, 5], elbows = [10, 10], feet = 0, lie = 0, up = false } = {}) {
  const P = [], low = (a) => [Math.sin(a * RAD), 0, -Math.cos(a * RAD)], go = (q, d, l) => q.map((v, i) => v + l * d[i]), put = (i, q) => { P[i] = q; }; put(0, [.072, 0, .926]);
  for (const k of [0, 1]) { const y = k ? -1 : 1; put(1 + k, [0, .045 * y, .926]); put(3 + k, [0, .1 * y, .811]); put(5 + k, go(P[3 + k], low(arms[k]), .163)); put(7 + k, go(P[5 + k], low(arms[k] + elbows[k]), .143)); put(9 + k, [0, .055 * y, .523]); put(11 + k, go(P[9 + k], low(legs[k]), .243)); put(13 + k, go(P[11 + k], low(legs[k] - knees[k]), .235)); const a = (legs[k] - knees[k] - feet) * RAD, foot = (x, z) => [P[13 + k][0] + x * Math.cos(a) - z * Math.sin(a), P[13 + k][1], P[13 + k][2] + x * Math.sin(a) + z * Math.cos(a)]; put(15 + k, foot(-.012, -.033)); put(17 + k, foot(.094, -.033)); }
  const s = Math.sin(lie * RAD), c = Math.cos(lie * RAD), Q = P.map(([x, y, z]) => [x * c + z * s, y, -x * s + z * c]), down = lie && !up ? Math.min(...[3, 4, 9, 10].map(i => Q[i][2])) - .06 : Math.min(...Q.map(q => q[2])) - .012; return Q.map(([x, y, z]) => [x, y, z - down]);
}
export const WALK = { legs: [24, -18], knees: [4, 28], arms: [-20, 22], elbows: [14, 30] }, SIT = { legs: [88, 84], knees: [86, 80], arms: [30, 34], elbows: [40, 46] }, CRAWL = { lie: 82, up: true, legs: [86, 78], knees: [90, 84], arms: [84, 78], elbows: [6, 4] };
export const put = (p, P, H, e, n, turn, up = 0) => { const s = Math.sin(turn), c = Math.cos(turn), z = floor(p, e, n) + p[12] + up; return P.map(q => [e + H * (q[0] * s - q[1] * c), n + H * (q[0] * c + q[1] * s), z + H * q[2]]); }; // into the scene, facing this bearing
export async function painted(p, im, X, H) { // somebody as triangles in the photo, [x, y] three times and a colour, those at the back first
  const { at, tri } = await bodyOf({ X, H }, 72), c = (i) => [at[3 * i], at[3 * i + 1], at[3 * i + 2]], sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a) => a.map(v => v / Math.hypot(...a)), SUN = unit([-.5, -.55, .67]), SKIN = [214, 164, 134], SHIRT = [188, 52, 44], LEGS = [46, 62, 104], SHOES = [40, 36, 34], HAIR = [58, 40, 28], out = [];
  const head = X[1].map((v, i) => (v + X[2][i]) / 2), face = unit(sub(X[0], head)), up = unit(sub(head, X[3].map((v, i) => (v + X[4][i]) / 2)));
  for (let t = 0; t < tri.length; t += 3) { const [a, b, d] = [c(tri[t]), c(tri[t + 1]), c(tri[t + 2])], m = a.map((v, i) => (v + b[i] + d[i]) / 3), u = sub(b, a), w = sub(d, a), n = unit([u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]), e = sub(p.slice(0, 3), m); if (dot(n, e) < 0) continue;
    const near = X.map((q, i) => [Math.hypot(...sub(q, m)), i]).sort((a, b) => a[0] - b[0])[0][1], h = sub(m, head), k = near < 3 ? dot(h, face) < .02 * H || dot(h, up) > .045 * H ? HAIR : SKIN : near < 7 ? SHIRT : near < 9 ? SKIN : near < 13 ? LEGS : SHOES, light = .42 + .58 * Math.max(0, dot(n, SUN)); out.push({ far: Math.hypot(...e), at: [a, b, d].map(q => project(p, q, im).slice(0, 2)), rgb: k.map(v => Math.round(v * light)) }); }
  return out.sort((a, b) => b.far - a.far).map(({ at, rgb }) => [...at.flat().map(v => +v.toFixed(1)), `rgb(${rgb})`]);
}
