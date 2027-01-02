// An object in the photo as a 3D shape: what the model gets to see, the surface it answers with, where that stands, how sure this is, and which parts of it the photo shows. No page needed.
// A model only guesses the shape. Where it stands, how large it is and which way it is turned is worked out from the camera and from the outline that a person drew or checked.
// The shape comes as the model gives it: x towards the viewer, y to the viewer's right, z up, in units of its own, seen from EYE units away with half the picture WIDE for each unit ahead (TripoSR: tsr/utils.py, tsr/system.py)
import { basis, project, ray, ground, floor, pixel, random, range } from './solver.js';
export const EYE = 1.9, WIDE = Math.tan(20 * Math.PI / 180), REACH = .87, FILL = .5; // REACH: the model knows nothing farther than this from the middle, FILL: how much of the picture an object fills. TripoSR's own example uses .85, and then whatever is seen from its end comes out far too short, see the README
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
const ends = (l, i) => [l.reduce((m, q) => Math.min(m, q[i]), Infinity), l.reduce((m, q) => Math.max(m, q[i]), -Infinity)], RAD = Math.PI / 180, apart = (a, b) => Math.abs(((a - b) / Math.PI / 2 % 1 + 1.5) % 1 - .5) * 360; // apart: degrees between two bearings

// ---- outlines
export function fill(line, w, h, k = 4) { // how much of each dot of a picture lies within an outline, 0 to 1
  const out = new Float32Array(w * h);
  for (let j = 0; j < h * k; j++) {
    const y = (j + .5) / k, X = []; for (let i = 0; i < line.length; i++) { const a = line[i], b = line[(i + 1) % line.length]; if (a[1] > y !== b[1] > y) X.push(a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); } X.sort((a, b) => a - b);
    for (let m = 0, o = Math.floor(j / k) * w; m + 1 < X.length; m += 2) { const s = Math.max(0, X[m]), e = Math.min(w, X[m + 1]); for (let i = Math.floor(s); i < e; i++) out[o + i] += (Math.min(e, i + 1) - Math.max(s, i)) / k; }
  }
  return out;
}
export function trace(on, w, h) { // the outline around the largest patch of a picture: on(x, y) says what belongs to it. Runs along the edges of the dots
  const seen = new Uint8Array(w * h); let best = [], most = 0; const is = (x, y) => x >= 0 && y >= 0 && x < w && y < h && on(x, y);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (seen[y * w + x] || !is(x, y)) continue; let n = 0; const todo = [[x, y]]; seen[y * w + x] = 1; // everything that hangs together with this dot
    while (todo.length) { const [a, b] = todo.pop(); n++; for (const [c, d] of [[a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]]) if (is(c, d) && !seen[d * w + c]) { seen[d * w + c] = 1; todo.push([c, d]); } }
    if (n <= most) continue; most = n; best = []; let X = x, Y = y, d = 0; // its first dot from the top: walk along its edge with the patch on the right
    do { best.push([X, Y]); const [l, r] = [[[0, -1], [0, 0]], [[0, 0], [-1, 0]], [[-1, 0], [-1, -1]], [[-1, -1], [0, -1]]][d].map(([a, b]) => is(X + a, Y + b)); d = l ? (d + 3) % 4 : r ? d : (d + 1) % 4; X += [1, 0, -1, 0][d]; Y += [0, 1, 0, -1][d]; } while (X !== x || Y !== y || best.length < 2);
  }
  return best;
}
export function simpler(line, off) { // the same outline with fewer corners, nowhere farther than this from where it was (Douglas and Peucker)
  const far = line.reduce((m, q, i) => { const d = Math.hypot(q[0] - line[0][0], q[1] - line[0][1]); return d > m[0] ? [d, i] : m; }, [0, 0])[1];
  const cut = (i, j) => { const a = line[i], b = line[j % line.length], x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y); let m = off, k = -1; for (let n = i + 1; n < j; n++) { const q = line[n], d = l ? Math.abs((q[0] - a[0]) * y - (q[1] - a[1]) * x) / l : Math.hypot(q[0] - a[0], q[1] - a[1]); if (d > m) { m = d; k = n; } } return k < 0 ? [a] : [...cut(i, k), ...cut(k, j)]; };
  return line.length < 4 ? line : [...cut(0, far), ...cut(far, line.length)];
}
export function field(line, im) { // how far every spot around an outline is from it, in pixels: below 0 within it. Worked out on a grid of `step` pixels
  const [x0, x1] = ends(line, 0), [y0, y1] = ends(line, 1), size = Math.max(x1 - x0, y1 - y0), step = size / 150, pad = .7 * size, at = [x0 - pad, y0 - pad], w = Math.ceil((x1 - x0 + 2 * pad) / step) + 1, h = Math.ceil((y1 - y0 + 2 * pad) / step) + 1, out = new Float32Array(w * h), E = line.map((a, i) => { const b = line[(i + 1) % line.length], x = b[0] - a[0], y = b[1] - a[1]; return [a[0], a[1], x, y, 1 / (x * x + y * y || 1)]; });
  for (let j = 0, o = 0; j < h; j++) for (let i = 0; i < w; i++, o++) {
    const x = at[0] + i * step, y = at[1] + j * step; let m = Infinity, odd = false;
    for (const [a, b, c, d, l] of E) { const X = x - a, Y = y - b, t = Math.max(0, Math.min(1, (X * c + Y * d) * l)), e = X - t * c, f = Y - t * d, r = e * e + f * f; if (r < m) m = r; if (b > y !== b + d > y && x < a + (y - b) / d * c) odd = !odd; }
    out[o] = odd ? -Math.sqrt(m) : Math.sqrt(m);
  }
  const edge = im ? .004 * Math.max(im.w, im.h) : 0, F = { at, step, w, h, d: out, size, box: [x0, y0, x1, y1], cut: im ? [x0 < edge, y0 < edge, x1 > im.w - edge, y1 > im.h - edge].some(Boolean) : false }; // cut: the object goes on beyond the edge of the photo
  F.of = (u, v) => { const x = Math.max(0, Math.min(w - 1.001, (u - at[0]) / step)), y = Math.max(0, Math.min(h - 1.001, (v - at[1]) / step)), i = Math.floor(x), j = Math.floor(y), s = x - i, t = y - j, o = j * w + i; return (out[o] * (1 - s) + out[o + 1] * s) * (1 - t) + (out[o + w] * (1 - s) + out[o + w + 1] * s) * t; }; return F;
}

// ---- what the model gets to see
export function facing(p, im, line, full = FILL) { // the view from the camera straight at the middle of an outline, held level: right, up, ahead, and how wide half the picture is for each metre ahead. full: how much of it the object fills
  const B = basis(p), rays = line.map(q => ray(p, ...q, im, B)); let F = unit(rays.reduce((s, r) => s.map((v, i) => v + r[i]), [0, 0, 0])), R, U, x, y;
  for (let k = 0; k < 8; k++) { R = unit([F[1], -F[0], 0]); U = cross(R, F); const l = rays.map(r => { const z = dot(r, F); return [dot(r, R) / z, dot(r, U) / z]; }); x = ends(l, 0); y = ends(l, 1); if (k < 7) { const a = (x[0] + x[1]) / 2, b = (y[0] + y[1]) / 2; F = unit(F.map((v, i) => v + a * R[i] + b * U[i])); } }
  return { R, U, F, t: Math.max(x[1] - x[0], y[1] - y[0]) / 2 / full };
}
export function viewOf(p, im, V) { // the same view as two spots in the photo: its middle, and the middle of its upper edge. So it can be found again when the camera is worked out anew
  return [0, 1].map(k => project(p, [0, 1, 2].map(i => p[i] + 10 * (V.F[i] + k * V.t * V.U[i])), im).slice(0, 2));
}
export function looking(p, im, [c, t]) { // and back: right, up and ahead of that view, for this camera. bearing: of the side that faces the viewer, up: which way is up, in the axes of the model
  const B = basis(p), F = ray(p, ...c, im, B), r = ray(p, ...t, im, B), k = dot(r, F), U = unit(r.map((v, i) => v - k * F[i])), R = cross(F, U); return { R, U, F, bearing: Math.atan2(-F[0], -F[1]), up: [-F[2], R[2], U[2]] };
}
export const anyCamera = (im) => [0, 0, 0, 0, 0, 0, Math.log(1.1 * Math.max(im.w, im.h)), 0, 0, 0, 0, 0, 0]; // for a photo whose camera is not known: a usual lens, held level
export function cutOut(p, im, photo, line, V, n = 512) { // the object alone, on grey, as the camera would have shown it in the middle of the photo: 3 x n x n, 0 to 1. photo: { data, width, height, box: the part of the photo that these dots are, in its pixels, or nothing for all of it }
  const B = basis(p), [x0, y0, x1, y1] = photo.box || [0, 0, im.w, im.h], fx = photo.width / (x1 - x0), fy = photo.height / (y1 - y0), f = Math.exp(p[6]), out = new Float32Array(3 * n * n).fill(.5), k = Math.max(1, Math.min(4, Math.ceil(f * 2 * V.t / n * fx))), D = photo.data, W = photo.width, H = photo.height, C = [p[0], p[1], p[2]];
  const put = line.flatMap((a, i) => { const b = line[(i + 1) % line.length]; return [0, .25, .5, .75].map(t => { const r = ray(p, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, im, B), z = dot(r, V.F); return [(dot(r, V.R) / z / V.t + 1) / 2 * n, (1 - dot(r, V.U) / z / V.t) / 2 * n]; }); }), on = fill(put, n, n);
  for (let j = 0, o = 0; j < n; j++) for (let i = 0; i < n; i++, o++) {
    if (!on[o]) continue; let r = 0, g = 0, b = 0; // several looks for each dot, so that nothing is lost where the picture gets smaller
    for (let s = 0; s < k * k; s++) { const x = ((i + (s % k + .5) / k) / n * 2 - 1) * V.t, y = (1 - (j + (Math.floor(s / k) + .5) / k) / n * 2) * V.t, a = project(p, [0, 1, 2].map(c => C[c] + 10 * (V.F[c] + x * V.R[c] + y * V.U[c])), im, B), u = Math.max(0, Math.min(W - 1.001, (a[0] - x0) * fx - .5)), v = Math.max(0, Math.min(H - 1.001, (a[1] - y0) * fy - .5)), e = Math.floor(u), m = Math.floor(v), U = u - e, S = v - m, q = (m * W + e) * 4, c = (z) => (D[q + z] * (1 - U) + D[q + 4 + z] * U) * (1 - S) + (D[q + W * 4 + z] * (1 - U) + D[q + W * 4 + 4 + z] * U) * S; r += c(0); g += c(1); b += c(2); }
    const a = Math.min(1, on[o]); [r, g, b].forEach((v, c) => { out[c * n * n + o] = v / k / k / 255 * a + .5 * (1 - a); });
  }
  return out;
}

// ---- from what the model knows to a surface
// TripoSR answers with three planes, each with 40 numbers at 64 x 64 places: seen from above, from the side and from the front. What they say about a spot goes to its second, small part
const C = 40, N = 64;
export function planes(D, at, out = new Float32Array(at.length * C)) { // -> 120 numbers for each spot, blended between the places around it
  for (let i = 0, o = 0; i < at.length; i += 3) for (let k = 0; k < 3; k++) {
    const u = (at[i + (k > 1 ? 1 : 0)] / REACH + 1) * N / 2 - .5, v = (at[i + (k ? 2 : 1)] / REACH + 1) * N / 2 - .5, a = Math.floor(u), b = Math.floor(v), s = u - a, t = v - b, l = a >= 0 && a < N, r = a >= -1 && a < N - 1, d = b >= 0 && b < N, e = b >= -1 && b < N - 1; // beyond the edge there is nothing
    const A = l && d ? (1 - s) * (1 - t) : 0, B = r && d ? s * (1 - t) : 0, E = l && e ? (1 - s) * t : 0, F = r && e ? s * t : 0, x = Math.max(0, Math.min(N - 1, a)), X = Math.max(0, Math.min(N - 1, a + 1)), y = N * Math.max(0, Math.min(N - 1, b)), Y = N * Math.max(0, Math.min(N - 1, b + 1)); let q = k * C * N * N; for (let c = 0; c < C; c++, q += N * N) out[o++] = A * D[q + y + x] + B * D[q + y + X] + E * D[q + Y + x] + F * D[q + Y + X];
  } return out;
}
// inner(at): how far within the object each of these spots is, above 0 inside. at: [x, y, z, x, y, z, ...]. First asked on a coarse grid, then closely where the surface runs
export async function surface(inner, n = 128) { // -> { at: corners as [x, y, z, ...], tri: three corners to a triangle, outside first seen anticlockwise }
  const m = n / 4, N = n + 1, M = m + 1, s = 2 * REACH / n, val = new Float32Array(N * N * N).fill(-1), id = (i, j, k) => (i * N + j) * N + k, spot = (l) => { const a = new Float32Array(l.length * 3); l.forEach((o, q) => { a[3 * q] = Math.floor(o / N / N) * s - REACH; a[3 * q + 1] = Math.floor(o / N) % N * s - REACH; a[3 * q + 2] = o % N * s - REACH; }); return a; };
  const wall = (o) => [Math.floor(o / N / N), Math.floor(o / N) % N, o % N].some(v => !v || v === n), ask = async (l) => { const v = await inner(spot(l)); l.forEach((o, q) => { val[o] = wall(o) ? Math.min(v[q], -1e-3) : v[q]; }); }, big = []; // closed where the model knows nothing farther on
  for (let i = 0; i < M; i++) for (let j = 0; j < M; j++) for (let k = 0; k < M; k++) big.push(id(4 * i, 4 * j, 4 * k)); await ask(big);
  const near = new Uint8Array(m * m * m), B = (i, j, k) => (i * m + j) * m + k, todo = new Uint8Array(N * N * N), fine = [];
  for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) for (let k = 0; k < m; k++) { let a = 0; for (let c = 0; c < 8; c++) a += val[id(4 * (i + (c & 1)), 4 * (j + (c >> 1 & 1)), 4 * (k + (c >> 2)))] > 0; if (!a || a === 8) { if (a) for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) for (let z = 0; z < 4; z++) if (x || y || z) val[id(4 * i + x, 4 * j + y, 4 * k + z)] = 1; continue; } for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) if (i + x >= 0 && j + y >= 0 && k + z >= 0 && i + x < m && j + y < m && k + z < m) near[B(i + x, j + y, k + z)] = 1; }
  for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) for (let k = 0; k < m; k++) if (near[B(i, j, k)]) for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) for (let z = 0; z < 5; z++) if (x % 4 || y % 4 || z % 4) { const o = id(4 * i + x, 4 * j + y, 4 * k + z); if (!todo[o]) { todo[o] = 1; fine.push(o); } } await ask(fine);
  const at = [], tri = [], own = new Int32Array(N * N * N).fill(-1), step = [N * N, N, 1]; // one corner in each small cube that the surface runs through, in the middle of where it crosses the edges (surface nets)
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) {
    const o = id(i, j, k); let c = 0, x = 0, y = 0, z = 0; const look = (a, b, X, Y, Z, d) => { const u = val[a], v = val[b]; if (u > 0 === v > 0) return; const t = u / (u - v); c++; x += X + (d === 0 ? t : 0); y += Y + (d === 1 ? t : 0); z += Z + (d === 2 ? t : 0); };
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { const q = o + a * N + b, r = o + a * N * N + b, w = o + a * N * N + b * N; look(q, q + N * N, 0, a, b, 0); look(r, r + N, a, 0, b, 1); look(w, w + 1, a, b, 0, 2); }
    if (c) { own[o] = at.length / 3; at.push((i + x / c) * s - REACH, (j + y / c) * s - REACH, (k + z / c) * s - REACH); }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) { const o = id(i, j, k); for (let d = 0; d < 3; d++) { if (!i && d || !j && d !== 1 || !k && d !== 2) continue; const a = val[o] > 0, b = val[o + step[d]] > 0; if (a === b) continue; const e = step[(d + 1) % 3], f = step[(d + 2) % 3], q = [own[o - e - f], own[o - f], own[o], own[o - e]]; if (q.some(v => v < 0)) continue; a ? tri.push(q[0], q[1], q[2], q[0], q[2], q[3]) : tri.push(q[0], q[2], q[1], q[0], q[3], q[2]); } }
  return { at: Float32Array.from(at), tri: Uint32Array.from(tri) };
}
export function tidy({ at, tri }, share = .03) { // without the crumbs that float around it: pieces with less than this share of the largest one's triangles
  const up = Int32Array.from({ length: at.length / 3 }, (_, i) => i), root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; for (let t = 0; t < tri.length; t += 3) { const a = root(tri[t]); up[root(tri[t + 1])] = a; up[root(tri[t + 2])] = a; }
  const n = new Map(); for (let t = 0; t < tri.length; t += 3) { const r = root(tri[t]); n.set(r, (n.get(r) || 0) + 1); } const most = Math.max(0, ...n.values()), to = new Int32Array(at.length / 3).fill(-1), A = [], T = [];
  for (let t = 0; t < tri.length; t += 3) if (n.get(root(tri[t])) >= share * most) for (let k = 0; k < 3; k++) { const i = tri[t + k]; if (to[i] < 0) { to[i] = A.length / 3; A.push(at[3 * i], at[3 * i + 1], at[3 * i + 2]); } T.push(to[i]); } return { at: Float32Array.from(A), tri: Uint32Array.from(T) };
}
export function lighter({ at, tri }, n = 44) { // the same shape with far fewer corners, for trying out many places quickly: those that lie close together become one. A plain shape stays as it is
  if (tri.length < 27e3) return { at, tri }; const box = [0, 1, 2].map(c => { let a = Infinity, b = -Infinity; for (let i = c; i < at.length; i += 3) { a = Math.min(a, at[i]); b = Math.max(b, at[i]); } return [a, b]; }), s = Math.max(...box.map(([a, b]) => b - a)) / n, to = new Map(), own = new Int32Array(at.length / 3), sum = [], T = [], had = new Set();
  for (let i = 0; i < at.length; i += 3) { const k = [0, 1, 2].reduce((v, c) => v * 1024 + Math.floor((at[i + c] - box[c][0]) / s), 0); let j = to.get(k); if (j === undefined) { to.set(k, j = sum.length); sum.push([0, 0, 0, 0]); } own[i / 3] = j; const q = sum[j]; q[0] += at[i]; q[1] += at[i + 1]; q[2] += at[i + 2]; q[3]++; }
  for (let t = 0; t < tri.length; t += 3) { const [a, b, c] = [own[tri[t]], own[tri[t + 1]], own[tri[t + 2]]]; if (a === b || b === c || a === c) continue; const k = a < b && a < c ? `${a},${b},${c}` : b < c ? `${b},${c},${a}` : `${c},${a},${b}`; if (!had.has(k)) { had.add(k); T.push(a, b, c); } }
  return { at: Float32Array.from(sum.flatMap(q => [q[0] / q[3], q[1] / q[3], q[2] / q[3]])), tri: Uint32Array.from(T) };
}

// ---- standing it up
const rest = (at, up) => { let low = Infinity; for (let i = 0; i < at.length; i += 3) low = Math.min(low, at[i] * up[0] + at[i + 1] * up[1] + at[i + 2] * up[2]); return low; };
// The way it would come to rest if it were put on a table: tilted until its middle is as low as it gets. up: which way is up to begin with, as far as the camera tells. Things with a narrow foot are left as they are
export function upright({ at }, up, most = 20) { // -> { up, lean: by how many degrees it had to be tilted, kept: it was left as it was }
  const n = at.length / 3, c = [0, 1, 2].map(k => { let s = 0; for (let i = k; i < at.length; i += 3) s += at[i]; return s / n; }), A = at.map((v, i) => v - c[i % 3]), first = unit(up), e = unit(cross(first, Math.abs(first[0]) < .9 ? [1, 0, 0] : [0, 1, 0])), f = cross(first, e), way = (a, b) => unit(first.map((v, i) => v + a * e[i] + b * f[i])); let a = 0, b = 0, h = -rest(A, first), s = .05;
  while (s > 4e-4) { let on = false; for (const [x, y] of [[s, 0], [-s, 0], [0, s], [0, -s], [s, s], [-s, -s], [s, -s], [-s, s]]) { const v = -rest(A, way(a + x, b + y)); if (v < h - 1e-7) { h = v; a += x; b += y; on = true; break; } } if (!on) s /= 2; }
  const U = way(a, b), lean = Math.acos(Math.min(1, dot(U, first))) / RAD, low = rest(A, U), top = -rest(A, U.map(v => -v)), foot = []; for (let i = 0; i < A.length; i += 3) { const z = A[i] * U[0] + A[i + 1] * U[1] + A[i + 2] * U[2]; if (z < low + .06 * (top - low)) foot.push([dot([A[i], A[i + 1], A[i + 2]], e), dot([A[i], A[i + 1], A[i + 2]], f)]); }
  const [p, q] = [0, 1].map(k => { const [x, y] = ends(foot, k); return y - x; }), slim = Math.min(p, q) < .25 * (top - low); return slim || lean > most ? { up: first, lean, kept: true } : { up: U, lean, kept: false };
}
export function onFeet({ at, tri }, up) { // the shape with z up from its foot and x still towards the viewer, its middle above 0, 0. -> { at, tri, axes: where the new x, y and z lay before, low: what was taken off }
  const z = unit(up), x = unit([1, 0, 0].map((v, i) => v - z[0] * z[i])), y = cross(z, x), out = new Float32Array(at.length); for (let i = 0; i < at.length; i += 3) { const q = [at[i], at[i + 1], at[i + 2]]; out[i] = dot(q, x); out[i + 1] = dot(q, y); out[i + 2] = dot(q, z); }
  const H = Float32Array.from({ length: out.length / 3 }, (_, i) => out[3 * i + 2]).sort(), low = H[Math.floor(.002 * H.length)], [cx, cy] = [0, 1].map(k => { let a = Infinity, b = -Infinity; for (let i = k; i < out.length; i += 3) { a = Math.min(a, out[i]); b = Math.max(b, out[i]); } return (a + b) / 2; }); // the lowest few corners in a thousand may hang down by mistake
  for (let i = 0; i < out.length; i += 3) { out[i] -= cx; out[i + 1] -= cy; out[i + 2] -= low; } return { at: out, tri, axes: [x, y, z], off: [cx, cy, low] };
}

// ---- where it stands
// A place is five numbers: [east, north, bearing of the side that faced the model's viewer, ln(metres for each unit), ln(stretch along the model's line of sight)]. It stands upright on the street.
// The last one is there because a single photo says little about how far things reach away from the viewer. The model's guess counts, but only as a guess
export function stand(p, q, at, out = new Float64Array(at.length), by = 0) { // the corners of a shape on its feet -> metres east, north, up. by: the street lies this much higher there
  const s = Math.exp(q[3]), d = s * Math.exp(q[4]), a = Math.sin(q[2]), b = Math.cos(q[2]), z = floor(p, q[0], q[1]) + p[12] + by; for (let i = 0; i < at.length; i += 3) { const x = d * at[i], y = s * at[i + 1]; out[i] = q[0] + x * a - y * b; out[i + 1] = q[1] + x * b + y * a; out[i + 2] = z + s * at[i + 2]; } return out;
}
function raster(P, tri, w, h) { // P: x, y and distance of every corner. -> the triangle in front at every dot, or -1, and how near it is
  const id = new Int32Array(w * h).fill(-1), near = new Float32Array(w * h);
  for (let t = 0; t < tri.length; t += 3) {
    const a = 3 * tri[t], b = 3 * tri[t + 1], c = 3 * tri[t + 2], ax = P[a], ay = P[a + 1], bx = P[b], by = P[b + 1], cx = P[c], cy = P[c + 1]; if (!(P[a + 2] > 0 && P[b + 2] > 0 && P[c + 2] > 0)) continue; const S = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); if (!S) continue;
    const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx))), x1 = Math.min(w - 1, Math.floor(Math.max(ax, bx, cx))), y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy))), y1 = Math.min(h - 1, Math.floor(Math.max(ay, by, cy))), ia = 1 / P[a + 2], ib = 1 / P[b + 2], ic = 1 / P[c + 2];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const u = ((bx - x) * (cy - y) - (by - y) * (cx - x)) / S, v = ((cx - x) * (ay - y) - (cy - y) * (ax - x)) / S, r = 1 - u - v; if (u < 0 || v < 0 || r < 0) continue; const k = u * ia + v * ib + r * ic, o = y * w + x; if (k > near[o]) { near[o] = k; id[o] = t / 3; } }
  }
  return { id, near };
}
function seenFrom(p, im, X, F, B = basis(p), out = new Float64Array(X.length)) { // corners in metres -> their dots on the grid of the field, and how far away they are
  const q = [0, 0, 0]; for (let i = 0; i < X.length; i += 3) { q[0] = X[i]; q[1] = X[i + 1]; q[2] = X[i + 2]; const a = project(p, q, im, B); if (a) { out[i] = (a[0] - F.at[0]) / F.step; out[i + 1] = (a[1] - F.at[1]) / F.step; out[i + 2] = a[2]; } else out[i + 2] = -1; } return out;
}
function rim(p, im, q, S, F) { // the outermost spots of the shape as the camera would see it there: corners of its own grid, as many as the edge has dots
  const P = seenFrom(p, im, stand(p, q, S.at), F), { id } = raster(P, S.tri, F.w, F.h), { w, h } = F, out = [], free = new Uint8Array(w * h), todo = []; let n = 0; const go = (o) => { if (!free[o] && id[o] < 0) { free[o] = 1; todo.push(o); } };
  for (let x = 0; x < w; x++) { go(x); go((h - 1) * w + x); } for (let y = 0; y < h; y++) { go(y * w); go(y * w + w - 1); } while (todo.length) { const o = todo.pop(), x = o % w, y = (o - x) / w; if (x) go(o - 1); if (x < w - 1) go(o + 1); if (y) go(o - w); if (y < h - 1) go(o + w); } // what lies around it, so that holes do not count as its edge
  for (let y = 1, o = w + 1; y < h - 1; y++, o += 2) for (let x = 1; x < w - 1; x++, o++) {
    if (id[o] >= 0) n++; if (id[o] < 0 || !(free[o - 1] || free[o + 1] || free[o - w] || free[o + w])) continue; const t = 3 * id[o], [a, b, c] = [3 * S.tri[t], 3 * S.tri[t + 1], 3 * S.tri[t + 2]], A = (P[b] - P[a]) * (P[c + 1] - P[a + 1]) - (P[b + 1] - P[a + 1]) * (P[c] - P[a]), u = ((P[b] - x) * (P[c + 1] - y) - (P[b + 1] - y) * (P[c] - x)) / A, v = ((P[c] - x) * (P[a + 1] - y) - (P[c + 1] - y) * (P[a] - x)) / A, r = 1 - u - v;
    out.push([0, 1, 2].map(k => u * S.at[a + k] + v * S.at[b + k] + r * S.at[c + k])); // the spot of the shape that is seen there
  }
  const k = Math.ceil(out.length / 220); return { at: Float64Array.from((k > 1 ? out.filter((_, i) => i % k === 0) : out).flat()), n, id };
}
export function edgeAt(p, im, X, tri, n = 220) { // the outline over the photo of something whose corners are in metres, as the camera would see it, also where the photo ends. null: it is not in front of the camera
  const B = basis(p), P = new Float64Array(X.length), q = [0, 0, 0], box = [Infinity, Infinity, -Infinity, -Infinity]; for (let i = 0; i < X.length; i += 3) { q[0] = X[i]; q[1] = X[i + 1]; q[2] = X[i + 2]; const a = project(p, q, im, B); if (!a) { P[i + 2] = -1; continue; } P.set(a, i); box[0] = Math.min(box[0], a[0]); box[1] = Math.min(box[1], a[1]); box[2] = Math.max(box[2], a[0]); box[3] = Math.max(box[3], a[1]); }
  const [x0, y0] = [Math.max(box[0], -im.w), Math.max(box[1], -im.h)], [x1, y1] = [Math.min(box[2], 2 * im.w), Math.min(box[3], 2 * im.h)], s = Math.max(x1 - x0, y1 - y0) / n; if (!(s > 0) || !(x1 > x0) || !(y1 > y0)) return null; for (let i = 0; i < P.length; i += 3) { P[i] = (P[i] - x0) / s + 2; P[i + 1] = (P[i + 1] - y0) / s + 2; }
  const w = Math.ceil((x1 - x0) / s) + 5, h = Math.ceil((y1 - y0) / s) + 5, { id } = raster(P, tri, w, h), l = trace((x, y) => id[y * w + x] >= 0, w, h); return l.length < 4 ? null : simpler(l, 1).map(([x, y]) => [x0 + (x - 2.5) * s, y0 + (y - 2.5) * s]);
}
const slack = (im, F) => Math.hypot(pixel(im), .01 * F.size, SHAPE * F.size); // how far the edge of a good shape may be from the outline, in pixels
const ARCS = 16, SHAPE = .02, TURN = 12 * RAD, DEEP = .2, GUESS = .25, SKEW = 8; // the parts of an outline that count as separate evidence; how far, as a share of its size, a good shape misses the outline; how sure the model is of the turn, and of how far things reach away from its viewer. Beyond all that, how wrong a guessed shape still is in its length and width (ln) and in the direction of its length (degrees): so much that the ranges held for 103 real objects of known size, see the README
const solve5 = (H, g, n) => { const A = H.map((r, i) => [...r, g[i]]); for (let i = 0; i < n; i++) { let m = i; for (let j = i + 1; j < n; j++) if (Math.abs(A[j][i]) > Math.abs(A[m][i])) m = j; [A[i], A[m]] = [A[m], A[i]]; if (Math.abs(A[i][i]) < 1e-14) return null; for (let j = 0; j < n; j++) if (j !== i) { const f = A[j][i] / A[i][i]; for (let k = i; k <= n; k++) A[j][k] -= f * A[i][k]; } } return A.map((r, i) => r[n] / r[i]); };
// E: { first: the bearing that the model expects, or null, deep: ln of the stretch it expects, push: how far each part of the outline is moved, in pixels, by: how much higher the street is, free: leave out what is beyond the edge of the photo }
function judge(p, im, q, X, F, E, s, out) { // how far the edge of the shape is from the outline, in units of what can be expected
  const B = E.B || basis(p), n = X.length / 3, W = stand(p, q, X, undefined, E.by), k = Math.sqrt(ARCS / n); let m = 0, all = 0; const [x0, y0, x1, y1] = F.box, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  for (let i = 0; i < n; i++) { const a = project(p, [W[3 * i], W[3 * i + 1], W[3 * i + 2]], im, B); let r = a ? F.of(a[0], a[1]) + .5 * F.step : 3 * F.size; if (a && F.cut && (a[0] < .005 * im.w || a[1] < .005 * im.h || a[0] > .995 * im.w || a[1] > .995 * im.h)) r = 0; if (E.push && a) { const g = (Math.atan2(a[1] - cy, a[0] - cx) / Math.PI / 2 + 1) % 1 * ARCS, j = Math.floor(g), t = g - j; r += E.push[j % ARCS] * (1 - t) + E.push[(j + 1) % ARCS] * t; } r /= s; const c = Math.abs(r), z = c > 2.5 ? Math.sign(r) * Math.sqrt(5 * c - 6.25) : r; out[m++] = z * k; all += z * z; } // parts that are far off count less and less (Huber)
  const turn = E.first === null ? 0 : ((q[2] - E.first) / Math.PI / 2 % 1 + 1.5) % 1 - .5; out[m++] = turn * 2 * Math.PI / TURN; out[m++] = (q[4] - (E.deep || 0)) / DEEP; return m;
}
function polish(p, im, q, S, F, E, s, rounds, tries = 4, fixed = null) { // from a place that is about right to the best one nearby
  let X = fixed, cost = Infinity, lam = 1e-2; const step = [1e-3 * Math.hypot(q[0] - p[0], q[1] - p[1]), 1e-3 * Math.hypot(q[0] - p[0], q[1] - p[1]), 1e-3, 1e-3, 1e-3]; E = { ...E, B: basis(p) };
  for (let r = 0; r < rounds; r++) {
    if (!fixed) { X = rim(p, im, q, S, F).at; if (X.length < 30) return null; } const n = X.length / 3 + 2, a = new Float64Array(n), b = new Float64Array(n), J = new Float64Array(5 * n); let moved = 0; judge(p, im, q, X, F, E, s, a); cost = a.reduce((t, v) => t + v * v, 0);
    for (let k = 0; k < tries; k++) {
      for (let j = 0; j < 5; j++) { const o = [...q]; o[j] += step[j]; judge(p, im, o, X, F, E, s, b); for (let i = 0; i < n; i++) J[5 * i + j] = (b[i] - a[i]) / step[j]; } const H = [0, 1, 2, 3, 4].map(() => [0, 0, 0, 0, 0]), g = [0, 0, 0, 0, 0]; for (let i = 0; i < n; i++) for (let j = 0; j < 5; j++) { g[j] -= J[5 * i + j] * a[i]; for (let l = 0; l < 5; l++) H[j][l] += J[5 * i + j] * J[5 * i + l]; }
      let ok = false; for (let t = 0; t < 6 && !ok; t++) { const d = solve5(H.map((r, i) => r.map((v, j) => i === j ? v * (1 + lam) + 1e-9 : v)), g, 5); if (!d) { lam *= 8; continue; } const o = q.map((v, i) => v + d[i]), D = Math.hypot(o[0] - p[0], o[1] - p[1]); if (!(D > .5) || Math.abs(d[3]) > 1) { lam *= 8; continue; } judge(p, im, o, X, F, E, s, b); const c = b.reduce((t, v) => t + v * v, 0); if (c < cost) { moved = Math.max(moved, ...d.map((v, i) => Math.abs(v) / (step[i] || 1))); ok = cost - c > 1e-5 * cost || t < 1; cost = c; q = o; a.set(b); lam = Math.max(1e-6, lam / 6); } else lam *= 5; } if (!ok) break;
    }
    if (moved < 1) break;
  }
  return { q, cost, X };
}
function firstGuess(p, im, S, F, turn) { // about where a shape stands that is turned like this: its foot where the outline is lowest, and as large as the outline
  const B = basis(p), [x0, y0, x1, y1] = F.box; let G = null; for (let y = y1; y > y0 && !G; y -= .05 * (y1 - y0)) G = ground(p, (x0 + x1) / 2, y, im); G ||= ground(p, (x0 + x1) / 2, y1 + .1 * (y1 - y0), im); if (!G) return null;
  let q = [G[0], G[1], turn, 0, 0]; q[3] = Math.log((y1 - y0) * Math.hypot(G[0] - p[0], G[1] - p[1]) / Math.exp(p[6]) / S.box[2]);
  for (let k = 0; k < 8; k++) { const P = []; const W = stand(p, q, S.at); for (let i = 0; i < W.length; i += 3) { const a = project(p, [W[i], W[i + 1], W[i + 2]], im, B); if (a) P.push(a); } if (P.length < 4) return null; const [a, b] = ends(P, 0), [c, d] = ends(P, 1), D = Math.hypot(q[0] - p[0], q[1] - p[1]), f = Math.exp(p[6]), up = Math.max(.2, p[2] - floor(p, q[0], q[1]) - p[12]);
    const grow = Math.sqrt(Math.max(.1, (x1 - x0) / (b - a)) * Math.max(.1, (y1 - y0) / (d - c))), far = Math.max(.5, Math.min(2, 1 + (d - y1) * D / f / up)), side = ((x0 + x1) / 2 - (a + b) / 2) * D / f, e = (q[0] - p[0]) / D, n = (q[1] - p[1]) / D; q = [p[0] + e * D * far + n * side, p[1] + n * D * far - e * side, turn, q[3] + Math.log(grow * far), 0]; } return q.every(Number.isFinite) ? q : null;
}
export function place(p, im, shape, line, turn = null) { // shape: on its feet. turn: the bearing of the side that faced the model's viewer, from looking(), when the shape was made from this very photo; null: from another one, so any turn is tried
  const F = field(line, im), S = { ...lighter(shape) }, box = [0, 1, 2].map(k => { let a = Infinity, b = -Infinity; for (let i = k; i < S.at.length; i += 3) { a = Math.min(a, S.at[i]); b = Math.max(b, S.at[i]); } return b - a; }), s = slack(im, F); S.box = box; if (!S.tri.length) return null;
  const from = turn === null ? Array.from({ length: 24 }, (_, i) => i * 15 * RAD) : [turn], E = { first: turn }, found = [];
  for (const t of from) { const g = firstGuess(p, im, S, F, t); if (!g) continue; const r = polish(p, im, g, S, F, E, s, turn === null ? 5 : 12); if (r) found.push(r); } if (!found.length) return null;
  found.sort((a, b) => a.cost - b.cost); const top = []; for (const r of found) if (top.length < 3 && !top.some(o => apart(o.q[2], r.q[2]) < 25)) { const o = turn === null ? polish(p, im, r.q, S, F, E, s, 8) : r; if (o && !top.some(t => apart(t.q[2], o.q[2]) < 25)) top.push(o); } top.sort((a, b) => a.cost - b.cost);
  const best = top[0]; return { ...fitOf(p, im, best.q, S, F), q: best.q, cost: best.cost, other: top.slice(1).filter(o => o.cost < best.cost + 9).map(o => o.q), S, F, s }; // other: turned quite differently, it fits about as well
}
function fitOf(p, im, q, S, F) { // how well it covers the outline: the share of both that they have in common, and how far apart the edges are, in pixels: rms, and half: half of the edge is closer than this
  const r = rim(p, im, q, S, F), { w, h } = F; let both = 0, one = 0; for (let y = 0, o = 0; y < h; y++) for (let x = 0; x < w; x++, o++) { const u = F.at[0] + x * F.step, v = F.at[1] + y * F.step; if (F.cut && (u < 0 || v < 0 || u > im.w || v > im.h)) continue; const a = r.id[o] >= 0, b = F.d[o] < 0; if (a && b) both++; if (a || b) one++; }
  const W = stand(p, q, r.at), B = basis(p), l = []; for (let i = 0; i < W.length; i += 3) { const a = project(p, [W[i], W[i + 1], W[i + 2]], im, B); if (a) l.push(F.of(a[0], a[1]) + .5 * F.step); } const rms = Math.sqrt(l.reduce((s, v) => s + v * v, 0) / (l.length || 1)), d = l.map(Math.abs).sort((a, b) => a - b); return { share: both / (one || 1), rms, half: d[d.length >> 1] || 0 };
}
// The same for every camera that is possible, with the outline, the street, the turn and the depth nudged as well. The outline is nudged by as much as the shape misses it; a part that is missing altogether, like a mirror or the gap between two legs, does not count as such a miss. a: an answer of solve(), P: from place()
export function places(a, im, P, turnOf = () => null) { // turnOf(p): the bearing that place() was given, for each of these cameras. -> a place for each of them, or null
  const g = random(23), k = Math.max(P.s, 1.2 * Math.min(P.rms, 2.2 * P.half)), way = (p, q) => Math.atan2(q[0] - p[0], q[1] - p[1]), far = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]), foot = project(a.p, [P.q[0], P.q[1], floor(a.p, P.q[0], P.q[1]) + a.p[12]], im);
  return a.dots.map(p => { const o = turnOf(p), E = { first: o === null ? null : o + TURN * g.n(), deep: DEEP * g.n(), by: .07 * g.n(), push: Array.from({ length: ARCS }, () => k * g.n()) }, G = foot && ground(p, foot[0], foot[1], im, E.by); if (!G) return null; // it starts where this camera sees the same foot on the street, and as large as it looks from there
    const r = polish(p, im, [G[0], G[1], P.q[2] + way(p, G) - way(a.p, P.q), P.q[3] + Math.log(far(p, G) / far(a.p, P.q)), P.q[4]], P.S, P.F, E, k, 3, 3); return r && Number.isFinite(r.cost) ? r.q : null; });
}

// ---- its size
const hull = (l) => { const s = [...l].sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = (l) => { const o = []; for (const q of l) { while (o.length > 1 && (o.at(-1)[0] - o.at(-2)[0]) * (q[1] - o.at(-2)[1]) - (o.at(-1)[1] - o.at(-2)[1]) * (q[0] - o.at(-2)[0]) <= 0) o.pop(); o.push(q); } o.pop(); return o; }; return [...half(s), ...half(s.reverse())]; };
export function footprint(at) { // the outline of a shape on its feet as seen from above, in its own units
  const l = []; for (let i = 0; i < at.length; i += 3) l.push([at[i], at[i + 1]]); return hull(l);
}
export function sizes(p, q, print, high, near = null) { // print: from footprint(), high: how high it is in its own units. near: the direction of its long side in an earlier answer, so that the same side is meant. -> length, width, height in metres, the bearing of its length from 0 to 180, its outline on the map, and how far its nearest spot is from the camera
  const s = Math.exp(q[3]), d = s * Math.exp(q[4]), a = Math.sin(q[2]), b = Math.cos(q[2]), ring = print.map(([x, y]) => [q[0] + d * x * a - s * y * b, q[1] + d * x * b + s * y * a]); let best = null;
  for (let t = 0; t < 180; t += 1) { if (near !== null && Math.abs(((t - near) / 180 % 1 + 1.5) % 1 - .5) * 180 > 30) continue; const x = Math.sin(t * RAD), y = Math.cos(t * RAD), [l, w] = [ends(ring.map(q => [q[0] * x + q[1] * y]), 0), ends(ring.map(q => [q[0] * y - q[1] * x]), 0)].map(([a, b]) => b - a); if (near === null && w > l) continue; if (!best || l * w < best.l * best.w) best = { l, w, turn: t }; }
  const far = Math.min(...ring.map((a, i) => { const b = ring[(i + 1) % ring.length], x = b[0] - a[0], y = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1))); return Math.hypot(a[0] + t * x - p[0], a[1] + t * y - p[1]); })); return { ...best, h: s * high, ring, far };
}
export function measured(a, im, shape, P, all, known = false) { // all: from places(). known: the shape is not a model's guess
  const g = random(31), by = known ? 0 : 1, print = footprint(shape.at), high = top(shape), v = sizes(a.p, P.q, print, high), l = all.map((q, i) => q && sizes(a.dots[i], q, print, high, v.turn)).filter(Boolean), of = (f, more = 0) => range(l.map(o => f(o) * Math.exp(by * more * g.n()))), turn = l.map(o => ((o.turn - v.turn) / 180 % 1 + 1.5) % 1 - .5).map(t => v.turn + 180 * t);
  return { ...v, tries: l.length, hR: of(o => o.h), lR: of(o => o.l, GUESS), wR: of(o => o.w, GUESS), farR: of(o => o.far), turnR: range(turn.map(t => t + by * SKEW * g.n())), spots: all.filter(Boolean).map(q => [q[0], q[1]]) };
}

// ---- what of it the photo shows
function finer({ at, tri }, most) { // the same surface without a side longer than this, so that every small part of it is either seen or not
  const A = Array.from(at), T = Array.from(tri), out = [], mid = new Map(), long = (a, b) => Math.hypot(A[3 * a] - A[3 * b], A[3 * a + 1] - A[3 * b + 1], A[3 * a + 2] - A[3 * b + 2]);
  while (T.length) {
    let c = T.pop(), b = T.pop(), a = T.pop(); const l = [long(a, b), long(b, c), long(c, a)], m = Math.max(...l); if (m <= most || out.length > 9e5) { out.push(a, b, c); continue; } if (l[1] === m) [a, b, c] = [b, c, a]; else if (l[2] === m) [a, b, c] = [c, a, b]; // its longest side is cut in half, at the same spot for the triangle on the other side of it
    const k = a < b ? a * 2 ** 26 + b : b * 2 ** 26 + a; let h = mid.get(k); if (h === undefined) { h = A.length / 3; for (let i = 0; i < 3; i++) A.push((A[3 * a + i] + A[3 * b + i]) / 2); mid.set(k, h); } T.push(a, h, c, h, b, c);
  }
  return { at: Float32Array.from(A), tri: Uint32Array.from(out) };
}
const lists = (o) => Object.fromEntries(Object.entries(o).map(([k, l]) => [k, Float32Array.from(l)])), top = ({ at }) => { let h = 0; for (let i = 2; i < at.length; i += 3) h = Math.max(h, at[i]); return h; }; // top: how high a shape on its feet is
export function parts(p, im, shape, P) { // -> seen: { at, n, uv } the triangles that the photo shows, made: { at, n } those that it does not show, which are made up. at: their corners in metres, one after the other, n: which way the surface faces there, uv: where it is in the photo, from 0 to 1
  const F = P.F, W = stand(p, P.q, shape.at), G = { at: [F.box[0] - .1 * F.size, F.box[1] - .1 * F.size], step: F.size / 420 }; G.w = Math.ceil((F.box[2] - F.box[0] + .2 * F.size) / G.step); G.h = Math.ceil((F.box[3] - F.box[1] + .2 * F.size) / G.step);
  const B = basis(p), S = seenFrom(p, im, W, G, B), { near } = raster(S, shape.tri, G.w, G.h), { tri } = shape, seen = { at: [], n: [], uv: [] }, made = { at: [], n: [] }, deep = .03 * Math.exp(P.q[3]), at = (i) => [W[3 * i], W[3 * i + 1], W[3 * i + 2]], N = new Float64Array(W.length);
  const open = new Uint8Array(W.length / 3); for (let i = 0; i < open.length; i++) { const x = Math.round(S[3 * i]), y = Math.round(S[3 * i + 1]), z = S[3 * i + 2]; if (!(z > 0) || x < 1 || y < 1 || x >= G.w - 1 || y >= G.h - 1) continue; const u = G.at[0] + S[3 * i] * G.step, v = G.at[1] + S[3 * i + 1] * G.step; if (u < 0 || v < 0 || u > im.w || v > im.h || F.of(u, v) > .01 * F.size) continue; let n = 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) n = Math.max(n, near[(y + a) * G.w + x + b]); open[i] = z < 1 / n + deep ? 1 : 0; } // not behind another part of it, and not beyond its outline
  const face = []; for (let t = 0; t < tri.length; t += 3) { const [a, b, c] = [at(tri[t]), at(tri[t + 1]), at(tri[t + 2])], n = cross(b.map((v, i) => v - a[i]), c.map((v, i) => v - a[i])), to = [p[0] - a[0], p[1] - a[1], p[2] - a[2]]; face.push(dot(n, to) / (Math.hypot(...n) * Math.hypot(...to) || 1)); for (let k = 0; k < 3; k++) for (let j = 0; j < 3; j++) N[3 * tri[t + k] + j] += n[j]; }
  const ahead = (i) => unit([N[3 * i], N[3 * i + 1], N[3 * i + 2]]);
  for (let t = 0; t < tri.length; t += 3) { const l = [tri[t], tri[t + 1], tri[t + 2]], ok = face[t / 3] > .08 && l.every(i => open[i]), to = ok ? seen : made; for (const i of l) { to.at.push(...at(i)); to.n.push(...ahead(i)); if (ok) to.uv.push((G.at[0] + S[3 * i] * G.step) / im.w, (G.at[1] + S[3 * i + 1] * G.step) / im.h); } }
  return { seen: lists(seen), made: lists(made) };
}
export function solid(W, tri) { // the same for something that the photo does not show, or that nobody knows the looks of: all of it is made up. W: its corners in metres
  const N = new Float64Array(W.length), at = new Float32Array(3 * tri.length), n = new Float32Array(3 * tri.length), c = (i) => [W[3 * i], W[3 * i + 1], W[3 * i + 2]]; for (let t = 0; t < tri.length; t += 3) { const [a, b, d] = [c(tri[t]), c(tri[t + 1]), c(tri[t + 2])], m = cross(b.map((v, i) => v - a[i]), d.map((v, i) => v - a[i])); for (let k = 0; k < 3; k++) for (let j = 0; j < 3; j++) N[3 * tri[t + k] + j] += m[j]; }
  tri.forEach((i, t) => { at.set(c(i), 3 * t); n.set(unit([N[3 * i], N[3 * i + 1], N[3 * i + 2]]), 3 * t); }); return { seen: { at: new Float32Array(0), n: new Float32Array(0), uv: new Float32Array(0) }, made: { at, n } };
}
export function edgeOf(p, im, shape, P) { // its edge as the camera would see it, as an outline over the photo
  const F = P.F, { id } = rim(p, im, P.q, P.S || shape, F); return simpler(trace((x, y) => id[y * F.w + x] >= 0, F.w, F.h), 1).map(([x, y]) => [F.at[0] + (x - .5) * F.step, F.at[1] + (y - .5) * F.step]);
}

// ---- all of it, for the page. a: { p, dots }, an answer of solve(), shape: on its feet, line: its outline in the photo, view: from viewOf() when the shape was made from this very photo, else null, way: the bearing that someone chose out of several, or null
const within = (r, x, y) => r.every((a, i) => { const b = r[(i + 1) % r.length]; return (b[0] - a[0]) * (y - a[1]) >= (b[1] - a[1]) * (x - a[0]); }); // in an outline that bends outwards everywhere, as footprint() gives it
export function put(p, im, shape, q) { // a shape that somebody put there by hand. q: see stand(). -> the same as from match(), without a word on how well it fits: nothing in the photo says so. It has no edge there if the camera does not see it, or stood in it or within a metre of it, such as the person who took the photo: no camera is known so well that its edge would mean anything then
  const W = stand(p, q, shape.at), s = sizes(p, q, footprint(shape.at), top(shape)), at = s.far < 1 || within(s.ring, p[0], p[1]); return { q, ...s, edge: !at && edgeAt(p, im, W, shape.tri) || [], ...solid(W, shape.tri) };
}
export function own(shape) { // what a shape measures in its own units: dims: length, width and height, long: the direction of its length, seen from above, print and high: see sizes(), ext: how far it reaches front to back, side to side and up
  const print = footprint(shape.at), high = top(shape), r = sizes([0, 0, 0], [0, 0, 0, 0, 0], print, high); return { dims: [r.l, r.w, r.h], long: -r.turn * RAD, print, high, ext: [...[0, 1].map(i => print.reduce((m, q) => Math.max(m, q[i]), -Infinity) - print.reduce((m, q) => Math.min(m, q[i]), Infinity)), high] };
}
export function stretched({ at, tri }, { dims, long }, [l, w, h]) { // the same shape in metres, this long, wide and high. dims, long: from own()
  const c = Math.cos(long), s = Math.sin(long), a = l / dims[0], b = w / dims[1], d = h / dims[2], out = new Float32Array(at.length); for (let i = 0; i < at.length; i += 3) { const x = a * (at[i] * c + at[i + 1] * s), y = b * (at[i + 1] * c - at[i] * s); out[i] = x * c - y * s; out[i + 1] = x * s + y * c; out[i + 2] = d * at[i + 2]; } return { at: out, tri };
}
const turns = (view, im) => (p) => view && looking(p, im, view).bearing;
export function match(a, im, shape, line, view = null, way = null) { // where it stands, how well that fits, and what of it the photo shows. others: the bearings of other ways to turn it that fit about as well
  const P = place(a.p, im, shape, line, turns(view, im)(a.p)); if (!P) return null; const all = [P.q, ...P.other], q = way === null ? P.q : all.reduce((m, o) => apart(o[2], way) < apart(m[2], way) ? o : m), M = q === P.q ? P : { ...P, ...fitOf(a.p, im, q, P.S, P.F), q };
  return { q, ...sizes(a.p, q, footprint(shape.at), top(shape)), share: M.share, half: M.half, cut: P.F.cut, others: all.filter(o => o !== q).map(o => o[2]), edge: edgeOf(a.p, im, shape, M), ...parts(a.p, im, finer(shape, .036), M) };
}
export function spread(a, im, shape, line, view, q, known) { // how sure its place and its size are. q: from match(), known: see measured()
  const F = field(line, im), S = lighter(shape), P = { q, S, F, s: slack(im, F) }; Object.assign(P, fitOf(a.p, im, q, S, F)); return measured(a, im, shape, P, places(a, im, P, turns(view, im)), known);
}

// ---- for the project file: corners as whole numbers from 0 to 65535 within its box
const text = (b) => { const u = new Uint8Array(b.buffer, b.byteOffset, b.byteLength); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); }, bytes = (t) => Uint8Array.from(atob(t), c => c.charCodeAt(0)).buffer;
export function pack({ at, tri }) { let a = Infinity, b = -Infinity; for (const v of at) { a = Math.min(a, v); b = Math.max(b, v); } const k = 65535 / (b - a || 1); return { low: a, high: b, at: text(Uint16Array.from(at, v => Math.round((v - a) * k))), tri: text(Uint32Array.from(tri)) }; }
export function unpack({ low, high, at, tri }) { // null when it does not hold together
  const A = new Uint16Array(bytes(at)), T = new Uint32Array(bytes(tri)), n = A.length / 3; if (!Number.isFinite(low) || !(high > low) || !n || n % 1 || !T.length || T.length % 3 || T.some(i => i >= n)) return null; return { at: Float32Array.from(A, v => low + v / 65535 * (high - low)), tri: T };
}
