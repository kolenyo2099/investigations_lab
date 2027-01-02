// The outline of a shape that stands somewhere on the street, as a careful person would draw it: filled in dot by dot, then followed along its edge. For the tests.
import { raster, seenFrom, simpler, trace } from '../objects.js';
import { floor } from '../solver.js';
export function traced(p, im, { at, tri }, [e, n, turn], { slip = 0, g = null, k = 2 } = {}) { // slip: how far somebody is off, in pixels
  const s = Math.sin(turn), c = Math.cos(turn), z = floor(p, e, n) + p[12], W = new Float64Array(at.length); for (let i = 0; i < at.length; i += 3) { W[i] = e + at[i] * s - at[i + 1] * c; W[i + 1] = n + at[i] * c + at[i + 1] * s; W[i + 2] = z + at[i + 2]; }
  const w = Math.ceil(im.w / k), h = Math.ceil(im.h / k), { id } = raster(seenFrom(p, im, W, { at: [0, 0], step: k }), tri, w, h); return simpler(trace((x, y) => id[y * w + x] >= 0, w, h), .8).map(q => q.map(v => v * k + (slip ? slip * g.n() : 0)));
}
export function backs({ at, tri }, raster, w = 120, h = 90) { // from many sides: the share of what is seen of a shape that is the back of a panel. 0: all of them face outwards
  const n = at.length / 3, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], X = Array.from({ length: n }, (_, i) => [at[3 * i], at[3 * i + 1], at[3 * i + 2]]); let all = 0, bad = 0;
  for (const up of [-.4, .07, .4, 1]) for (let t = .12; t < 6.28; t += 1.05) { const F = [-Math.cos(t) * Math.cos(up), -Math.sin(t) * Math.cos(up), -Math.sin(up)], R = [-Math.sin(t), Math.cos(t), 0], U = cross(R, F), l = X.map(q => [dot(R, q), -dot(U, q), dot(F, q)]), box = [0, 1].map(k => [Math.min(...l.map(q => q[k])), Math.max(...l.map(q => q[k]))]), s = .94 * Math.min(w / (box[0][1] - box[0][0]), h / (box[1][1] - box[1][0])), P = new Float64Array(l.flatMap(([x, y, z]) => [w / 2 + s * (x - (box[0][0] + box[0][1]) / 2), h / 2 + s * (y - (box[1][0] + box[1][1]) / 2), 1e3 + z]));
    for (const o of raster(P, tri, w, h).id) { if (o < 0) continue; const [a, b, c] = [0, 1, 2].map(k => X[tri[3 * o + k]]); all++; if (dot(cross(b.map((v, i) => v - a[i]), c.map((v, i) => v - a[i])), F) > 0) bad++; } }
  return bad / all;
}
