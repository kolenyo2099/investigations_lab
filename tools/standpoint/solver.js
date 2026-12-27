// Where a camera stood, from spots marked in a photo and on a map or satellite picture. No page and no library needed.
// World: metres east, north and up. Photo: pixels from the top left.
// A camera is 13 numbers: [east, north, up, bearing, tilt, roll, ln(focal length in pixels), centre x, centre y, bend, slope east, slope north, road],
// 2 more for each satellite picture that was marked on: [shift east, shift north], and another 2 when roofs were marked on it: [lean east, lean north],
// and 1 for each set of marks that are level with each other: their height above the ground, measured from HIGH[0]
//   centre: how far the lens axis lies from the middle of the photo, in half diagonals (a cropped photo has it off the middle)
//   bend:   how far the lens pushes a corner of the photo out or in, as a share
//   slope:  rise of the ground per metre; heights below are heights above that ground, at the feet of the buildings
//   road:   how much higher or lower the street is than the feet of the buildings
//   shift:  how far a spot on this picture has to be moved to fit the outlines of the map or, when nothing was marked on the map, the first picture, which then stays where it is
//   lean:   how far a roof lies off its own walls on the satellite picture, in metres for each metre of height, since the satellite did not look straight down
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const image = (w, h) => ({ w, h, hd: Math.hypot(w, h) / 2 });
export const floor = (p, x, y) => p[10] * x + p[11] * y;
const lift = (p, X) => [X[0], X[1], X[2] + floor(p, X[0], X[1])], place = (p, q) => { if (!q.on && !q.up) return q.X; const h = q.X[2] + (q.up ? p[q.up] : 0); return [q.X[0] + (q.on ? p[q.on] : 0) - h * (q.tilt ? p[q.tilt] : 0), q.X[1] + (q.on ? p[q.on + 1] : 0) - h * (q.tilt ? p[q.tilt + 1] : 0), h]; };

export function basis(p) { // right, up and forward of the camera
  const [, , , a, t, r] = p, sa = Math.sin(a), ca = Math.cos(a), st = Math.sin(t), ct = Math.cos(t), sr = Math.sin(r), cr = Math.cos(r);
  const R = [ca, -sa, 0], U = [-sa * st, -ca * st, ct], F = [sa * ct, ca * ct, st];
  return [[R[0] * cr + U[0] * sr, R[1] * cr + U[1] * sr, R[2] * cr + U[2] * sr], [-R[0] * sr + U[0] * cr, -R[1] * sr + U[1] * cr, -R[2] * sr + U[2] * cr], F];
}
export function project(p, X, im, B = basis(p)) { // a spot in the world -> [x, y, distance] in the photo, or null when behind the camera
  const d = [X[0] - p[0], X[1] - p[1], X[2] - p[2]], z = dot(d, B[2]); if (z < .05) return null;
  const f = Math.exp(p[6]), x = f * dot(d, B[0]) / z, y = f * dot(d, B[1]) / z, D = 1 + p[9] * (x * x + y * y) / im.hd / im.hd;
  return [im.w / 2 + p[7] * im.hd + x * D, im.h / 2 + p[8] * im.hd - y * D, z];
}
export function ray(p, u, v, im, B = basis(p)) { // the direction in the world of a spot in the photo
  const f = Math.exp(p[6]), X = u - im.w / 2 - p[7] * im.hd, Y = -(v - im.h / 2 - p[8] * im.hd); let x = X, y = Y;
  for (let i = 0; i < 6; i++) { const D = 1 + p[9] * (x * x + y * y) / im.hd / im.hd; x = X / D; y = Y / D; }
  const d = [0, 1, 2].map(i => x * B[0][i] + y * B[1][i] + f * B[2][i]), n = Math.hypot(...d); return d.map(c => c / n);
}

// ---- measuring in the photo
export function ground(p, u, v, im, h = 0) { // where the line of sight through a spot in the photo meets the street (or a level h above it)
  const r = ray(p, u, v, im), d = r[2] - p[10] * r[0] - p[11] * r[1]; if (d > -1e-4) return null;
  const t = (h + p[12] + floor(p, p[0], p[1]) - p[2]) / d; return t > 0 ? [p[0] + r[0] * t, p[1] + r[1] * t, p[2] + r[2] * t] : null;
}
export function above(p, G, u, v, im) { // height of a spot in the photo that lies straight above G
  const r = ray(p, u, v, im), dx = G[0] - p[0], dy = G[1] - p[1], t = (r[0] * dx + r[1] * dy) / (r[0] * r[0] + r[1] * r[1]); return p[2] + r[2] * t - G[2];
}
export const eye = (p) => p[2] - floor(p, p[0], p[1]) - p[12]; // height of the lens above the street

// ---- how far a camera is from explaining what was marked
// D: { im, pins: [{ u, v, X: [e, n, up], on, tilt, up, hidden, su, sm, sh }], verts: [{ a: [u, v], b: [u, v], s }], sizes: [{ a, b, h, sh, s, sg }], prior: { lnf: [m, s], pp, bend: [m, s], slope, step, more: [[s, tiny step]] }, seat, level }
//   su: error of the click in pixels, sm: error of the map, sh: error of the height, on, tilt, up: where the shift and the lean of its satellite picture and the height it shares with other marks stand in the camera, 0 for none; more: the same for all of these; verts: upright edges; sizes: things of known height on the street
// The error of a pin is its click error plus the map error as this camera would show it in the photo. It is worked out anew for every camera that is
// tried: with weights kept from the last step, the search can run away from the answer when few corners are marked.
function residuals(p, D, out) {
  const { im, pins, verts = [], sizes = [], prior } = D, B = basis(p), f = Math.exp(p[6]), [R, U, F] = B, h2 = im.hd * im.hd; let k = 0, i = rows(D, p);
  const E = B.map(a => a[0] + p[10] * a[2]), N = B.map(a => a[1] + p[11] * a[2]), up = B.map(a => a[2]); // one metre east, north and up, seen from the camera
  for (const q of pins) {
    const [e0, n0, h0] = place(p, q), d = [e0 - p[0], n0 - p[1], h0 + floor(p, e0, n0) - p[2]], z = dot(d, F); if (z < .05) { out[k++] = 1e3; out[k++] = 1e3; if (q.hidden) out[k++] = 0; out[i++] = 0; continue; }
    const x = f * dot(d, R) / z, y = f * dot(d, U) / z, G = 1 + p[9] * (x * x + y * y) / h2, du = q.u - im.w / 2 - p[7] * im.hd - x * G, dv = q.v - im.h / 2 - p[8] * im.hd + y * G, rise = q.tilt ? up.map((v, j) => v - p[q.tilt] * E[j] - p[q.tilt + 1] * N[j]) : up; let c0 = q.su * q.su, c1 = 0, c2 = c0, h = h0;
    for (let j = 0; j < 3; j++) { const w = [E, N, rise][j], a = (f * w[0] - x * w[2]) / z, b = (f * w[1] - y * w[2]) / z, n = 2 * p[9] * (x * a + y * b) / h2, e = j < 2 ? q.sm : q.sh, A = (a * G + x * n) * e, C = -(b * G + y * n) * e; if (j > 1 && !q.up) h += e * (du * A + dv * C) / (A * A + C * C); c0 += A * A; c1 += A * C; c2 += C * C; }
    const l0 = Math.sqrt(c0), l1 = c1 / l0; out[k++] = du / l0; out[k++] = (dv - l1 * du / l0) / Math.sqrt(Math.max(1e-9, c2 - l1 * l1)); if (q.hidden) out[k++] = Math.min(0, 2 * h); out[i++] = Math.sqrt(Math.log(Math.max(1, (c0 * c2 - c1 * c1) / q.su ** 4)) + .01);
  }
  for (const l of verts) {
    const r = ray(p, (l.a[0] + l.b[0]) / 2, (l.a[1] + l.b[1]) / 2, im, B), P = [p[0] + r[0] * 10, p[1] + r[1] * 10, p[2] + r[2] * 10], s = project(p, [P[0], P[1], P[2] + .05], im, B), t = project(p, [P[0], P[1], P[2] - .05], im, B); if (!s || !t) { out[k++] = 1e3; continue; }
    const x = s[0] - t[0], y = s[1] - t[1], n = Math.hypot(x, y) || 1; out[k++] = ((l.b[0] - l.a[0]) / 2 * y - (l.b[1] - l.a[1]) / 2 * x) / n / (l.s / Math.SQRT2);
  }
  for (const z of sizes) {
    const G = ground(p, z.a[0], z.a[1], im, z.g || 0); if (!G) { out[k++] = 1e3; continue; }
    const click = Math.hypot(G[0] - p[0], G[1] - p[1], G[2] - p[2]) / Math.exp(p[6]) * z.s * Math.SQRT2, H = above(p, G, z.b[0], z.b[1], im), G2 = ground(p, z.a[0], z.a[1], im, (z.g || 0) + .02), slope = z.sg && G2 ? (above(p, G2, z.b[0], z.b[1], im) - H) / .02 : 0;
    out[k++] = (H - z.h) / Math.hypot(z.sh, click, slope * (z.sg || 0));
  }
  const c = prior.ppm || [0, 0], m = prior.sm || [0, 0]; out[k++] = (p[6] - prior.lnf[0]) / prior.lnf[1]; out[k++] = (p[7] - c[0]) / prior.pp; out[k++] = (p[8] - c[1]) / prior.pp; out[k++] = (p[9] - prior.bend[0]) / prior.bend[1];
  out[k++] = (p[10] - m[0]) / prior.slope; out[k++] = (p[11] - m[1]) / prior.slope; out[k++] = (p[12] - (prior.stm || 0)) / prior.step; prior.more.forEach(([s], j) => { out[k++] = (p[13 + j] - (prior.mm ? prior.mm[j] : 0)) / s; }); out[k++] = Math.min(0, eye(p) / .3); return i; // the last one: a lens below the street costs, one above it does not
}
const rows = (D, p) => D.pins.length * 2 + (D.verts?.length || 0) + (D.sizes?.length || 0) + (p ? p.length - 5 + D.pins.filter(q => q.hidden).length : 0); // with p: and what is expected of any camera, and of marks that are not on the ground
function solveSym(A, b, n) { // Cholesky; A is overwritten
  for (let j = 0; j < n; j++) { let s = A[j * n + j]; for (let k = 0; k < j; k++) s -= A[j * n + k] ** 2; if (!(s > 0)) return null; const d = A[j * n + j] = Math.sqrt(s); for (let i = j + 1; i < n; i++) { let t = A[i * n + j]; for (let k = 0; k < j; k++) t -= A[i * n + k] * A[j * n + k]; A[i * n + j] = t / d; } }
  const x = new Float64Array(n); for (let i = 0; i < n; i++) { let t = b[i]; for (let k = 0; k < i; k++) t -= A[i * n + k] * x[k]; x[i] = t / A[i * n + i]; } for (let i = n - 1; i >= 0; i--) { let t = x[i]; for (let k = i + 1; k < n; k++) t -= A[k * n + i] * x[k]; x[i] = t / A[i * n + i]; } return x;
}
const lndet = (H) => { const A = Float64Array.from(H), N = Math.sqrt(H.length); solveSym(A, new Float64Array(N), N); let s = 0; for (let i = 0; i < N; i++) s += 2 * Math.log(A[i * N + i]); return Number.isFinite(s) ? s : Infinity; };
const STEP = [.001, .001, .001, 1e-6, 1e-6, 1e-6, 1e-6, 1e-6, 1e-6, 1e-6, 1e-6, 1e-6, 1e-4];
export function fit(p0, D, iters = 40) { // Levenberg-Marquardt from a first guess
  let p = Float64Array.from(p0), lam = 1e-3, c = 0, info = null; const N = p.length, step = [...STEP, ...D.prior.more.map(m => m[1])], M = rows(D, p) + D.pins.length, r = new Float64Array(M), r2 = new Float64Array(M), J = new Float64Array(M * N), m = residuals(p, D, r); for (let i = 0; i < m; i++) c += r[i] * r[i];
  for (let it = 0; it < iters; it++) {
    for (let j = 0; j < N; j++) { const q = Float64Array.from(p); q[j] += step[j]; residuals(q, D, r2); for (let i = 0; i < m; i++) J[i * N + j] = (r2[i] - r[i]) / step[j]; }
    const H = new Float64Array(N * N), g = new Float64Array(N); for (let i = 0; i < m; i++) for (let a = 0; a < N; a++) { g[a] -= J[i * N + a] * r[i]; for (let b = 0; b <= a; b++) H[a * N + b] += J[i * N + a] * J[i * N + b]; } for (let a = 0; a < N; a++) for (let b = a + 1; b < N; b++) H[a * N + b] = H[b * N + a]; info = H;
    let ok = false, gain = 0; for (let t = 0; t < 8; t++) { const A = Float64Array.from(H); for (let a = 0; a < N; a++) A[a * N + a] += lam * (H[a * N + a] + 1e-9); const d = solveSym(A, g, N); if (!d) { lam *= 10; continue; } const q = p.map((v, i) => v + d[i]); residuals(q, D, r2); let e = 0; for (let i = 0; i < m; i++) e += r2[i] * r2[i]; if (e < c) { gain = c - e; p = q; lam = Math.max(1e-9, lam / 8); ok = true; break; } lam *= 6; }
    if (!ok) break; c -= gain; r.set(r2); if (gain < 1e-7 * (1 + c)) break;
  }
  let cost = 0; for (let i = 0; i < rows(D, p); i++) cost += r[i] * r[i]; return { p, cost, score: c, dof: Math.max(1, rows(D) - 7 - D.prior.more.filter(m => m[0] > 1).length), info, get proof() { return c + lndet(info); } }; // info: how firmly each number is held; proof: twice the log of how badly the marks support what D assumes (Laplace)
}

export function seated(p, from, D) { // the camera p, found for the marks of from, for the marks of D: what is known of a picture or a height stays with it
  const q = [...p.slice(0, 13), ...D.prior.more.map(() => 0)]; for (const [k, s] of Object.entries(D.seat)) for (const t of ['on', 'tilt']) if (s[t] && from.seat[k]?.[t]) for (const i of [0, 1]) q[s[t] + i] = p[from.seat[k][t] + i];
  for (const k in D.level) if (from.level[k]) q[D.level[k]] = p[from.level[k]]; return q;
}
const likeliest = (l) => l.reduce((a, b) => b.score < a.score ? b : a);

// ---- the first guess
function turn(a, b) { // the turn that best brings directions a onto directions b (Horn 1987)
  const S = [0, 0, 0, 0, 0, 0, 0, 0, 0]; for (let i = 0; i < a.length; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) S[j * 3 + k] += a[i][j] * b[i][k]; const [xx, xy, xz, yx, yy, yz, zx, zy, zz] = S;
  const M = [xx + yy + zz, yz - zy, zx - xz, xy - yx, yz - zy, xx - yy - zz, xy + yx, zx + xz, zx - xz, xy + yx, yy - xx - zz, yz + zy, xy - yx, zx + xz, yz + zy, zz - xx - yy]; for (let i = 0; i < 16; i += 5) M[i] += 2 * a.length;
  for (let k = 0; k < 4; k++) { const Q = new Array(16); let big = 0; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = M[i * 4] * M[j] + M[i * 4 + 1] * M[4 + j] + M[i * 4 + 2] * M[8 + j] + M[i * 4 + 3] * M[12 + j]; Q[i * 4 + j] = v; if (v > big) big = v; } for (let i = 0; i < 16; i++) M[i] = Q[i] / big; }
  let s = .5, x = .5, y = .5, z = .5; for (let k = 0; k < 2; k++) { const e = M[0] * s + M[1] * x + M[2] * y + M[3] * z, f = M[4] * s + M[5] * x + M[6] * y + M[7] * z, g = M[8] * s + M[9] * x + M[10] * y + M[11] * z, h = M[12] * s + M[13] * x + M[14] * y + M[15] * z, l = Math.sqrt(e * e + f * f + g * g + h * h) || 1; s = e / l; x = f / l; y = g / l; z = h / l; }
  return [[1 - 2 * (y * y + z * z), 2 * (x * y - s * z), 2 * (x * z + s * y)], [2 * (x * y + s * z), 1 - 2 * (x * x + z * z), 2 * (y * z - s * x)], [2 * (x * z - s * y), 2 * (y * z + s * x), 1 - 2 * (x * x + y * y)]];
}
const LENSES = [.45, .6, .8, 1, 1.3, 1.7, 2.3, 3.2, 4.5, 6.5]; // focal length / longer side: from a very wide lens to a strong zoom
// Try spots all around the pins, near and far, with every lens, then polish the best few. Returns distinct cameras, best first.
// Cameras that would hang upside down are left out: a mirrored photo fits such a camera below the street perfectly.
export function search(D, ups = [1.6, 8, 25]) { const a = tries(D, ups, 1.28, 28, 5); return a.length && a[0].cost / a[0].dof < 2 ? a : distinct([...a, ...tries(D, ups, 1.13, 44, 1)]); } // nothing fits well: look closer
const distinct = (l) => l.sort((a, b) => a.score - b.score).filter((s, i) => !l.slice(0, i).some(o => Math.hypot(o.p[0] - s.p[0], o.p[1] - s.p[1]) < 1 && Math.abs(o.p[6] - s.p[6]) < .05)).slice(0, 8);
function tries(D, ups, ratio, ring, skip) {
  const { im, pins } = D, c = [0, 1].map(j => pins.reduce((s, q) => s + q.X[j], 0) / pins.length), spread = Math.max(5, ...pins.map(q => Math.hypot(q.X[0] - c[0], q.X[1] - c[1]))), top = [], spots = [[0, 0]];
  for (let r = spread * .3, k = 0; r < spread * 15; r *= ratio, k++) for (let i = 0; i < ring; i++) { const a = (i + (k & 1) / 2) / ring * 2 * Math.PI; spots.push([r * Math.sin(a), r * Math.cos(a)]); }
  const foc = LENSES.map(k => Math.log(k * Math.max(im.w, im.h))), rays = foc.map(l => pins.map(q => { const x = q.u - im.w / 2, y = im.h / 2 - q.v, f = Math.exp(l), n = Math.hypot(x, y, f); return [x / n, y / n, -f / n]; })); // right, up, back: a right-handed set of axes
  for (const up of ups) for (const [e, n] of spots) {
    const C = [c[0] + e, c[1] + n, up], b = pins.map(q => { const d = [q.X[0] - C[0], q.X[1] - C[1], q.X[2] - C[2]], l = Math.hypot(...d) || 1; return d.map(v => v / l); });
    foc.forEach((lf, i) => { const R = turn(rays[i], b); if (R[2][1] < -.2) return; let s = 0; for (let k = 0; k < b.length; k++) { const a = rays[i][k]; for (let j = 0; j < 3; j++) s += (R[j][0] * a[0] + R[j][1] * a[1] + R[j][2] * a[2] - b[k][j]) ** 2; } s *= Math.exp(2 * lf); if (top.length < 60 || s < top[top.length - 1][0]) { top.push([s, C, R, lf]); top.sort((x, y) => x[0] - y[0]); if (top.length > 60) top.pop(); } });
  }
  const out = []; for (const [, C, R, lf] of top.filter((_, i) => i % skip === 0 || i < 4)) {
    const X = [R[0][0], R[1][0], R[2][0]], F = [-R[0][2], -R[1][2], -R[2][2]], t = Math.asin(Math.max(-1, Math.min(1, F[2]))), a = Math.atan2(F[0], F[1]), r = Math.atan2(dot(X, [-Math.sin(a) * Math.sin(t), -Math.cos(a) * Math.sin(t), Math.cos(t)]), dot(X, [Math.cos(a), -Math.sin(a), 0]));
    const s = fit([...C, a, t, r, lf, 0, 0, 0, 0, 0, 0, ...D.prior.more.map(() => 0)], D); if (!Number.isFinite(s.cost) || Math.cos(s.p[4]) * Math.cos(s.p[5]) < -.2) continue; const B = basis(s.p); if (pins.every(q => project(s.p, lift(s.p, place(s.p, q)), im, B))) out.push(s);
  }
  return distinct(out);
}

// ---- how sure
// How exact the map is here, and whether one corner is on the wrong spot, is not known. So every such case is worked out, and counts as much as the marks support it.
const MAPS = [[1, .5], [2, .35], [4, .15]], WRONG = [8, .08]; // the errors of the map times this, and how often that is expected; how far off a wrong corner is in metres, and how often one is expected
export const suppose = (D, k = 1, odd = -1) => ({ ...D, pins: D.pins.map((q, i) => ({ ...q, sm: Math.hypot(q.sm * k, i === odd ? WRONG[0] : 0) })) });
function weigh(all, D) { // -> [{ k, odd, D, fit, share }], the most likely first
  const out = [], best = (l) => l.reduce((a, b) => b.proof < a.proof ? b : a);
  for (let odd = -1; odd < (D.pins.length > 5 ? D.pins.length : 0); odd++) { let from = all.map(t => t.p); for (const [k, often] of MAPS) { const E = suppose(D, k, odd), f = best(from.map(p => fit(p, E, 30))); from = [f.p, ...from.slice(0, 2)]; out.push({ k, odd, D: E, fit: f, e: f.proof - 2 * Math.log(often * (odd < 0 ? 1 : WRONG[1])) }); } }
  out.sort((a, b) => a.e - b.e); let sum = 0; for (const h of out) sum += h.share = Math.exp((out[0].e - h.e) / 2); for (const h of out) h.share /= sum; return out;
}
export function random(seed) { let s = seed * 48271 % 2147483647 || 1, g = null; const u = () => (s = s * 48271 % 2147483647) / 2147483647; return { u, n: () => { if (g !== null) { const v = g; g = null; return v; } const r = Math.sqrt(-2 * Math.log(u())), a = 2 * Math.PI * u(); g = r * Math.sin(a); return r * Math.cos(a); } }; }
function cloud(all, cases, count, seed = 3) { // nudge everything within its error, leave one corner out in case it is the wrong one, and solve again, many times
  const top = cases[0], best = top.fit, other = all.map(t => fit(t.p, top.D, 30)).filter(s => s.score < best.score + 14 && Math.hypot(s.p[0] - best.p[0], s.p[1] - best.p[1]) > 1).slice(0, 2), { n } = random(seed), k = Math.sqrt(Math.max(1, best.cost / best.dof)), out = []; // other cameras that are nearly as likely take part; marks that fit worse than their stated error had too small an error: widen it
  const jog = (q, s) => q.map(v => v + n() * s * k); let c = 0, sum = top.share;
  for (let i = 0; i < count; i++) {
    while ((i + .5) / count > sum && c < cases.length - 1) sum += cases[++c].share; const { D, odd, fit: own } = cases[c], P = D.prior, gone = odd < 0 && D.pins.length > 4 ? i % D.pins.length : -1; // every case gets its share of the tries
    const E = { im: D.im, pins: D.pins.map((q, j) => { const m = (j === odd ? 0 : q.sm) * k; return { ...q, u: q.u + n() * q.su * k, v: q.v + n() * q.su * k, X: [q.X[0] + n() * m, q.X[1] + n() * m, q.X[2] + n() * q.sh * k] }; }).filter((_, j) => j !== gone), verts: (D.verts || []).map(l => ({ ...l, a: jog(l.a, l.s), b: jog(l.b, l.s) })),
      sizes: (D.sizes || []).map(z => ({ ...z, a: jog(z.a, z.s), b: jog(z.b, z.s), h: z.h + n() * z.sh * k, g: n() * (z.sg || 0) * k })), prior: { ...P, ppm: [n() * P.pp, n() * P.pp], bend: [P.bend[0] + n() * P.bend[1], P.bend[1]], sm: [n() * P.slope, n() * P.slope], stm: n() * P.step, mm: P.more.map(m => n() * m[0]) } };
    const s = likeliest([own, ...other].map(t => fit(t.p, E, 15))); if (Number.isFinite(s.cost)) out.push(s.p);
  }
  return out;
}
export const range = (l, share = .95) => { const s = l.filter(Number.isFinite).sort((a, b) => a - b), q = (f) => { const x = f * (s.length - 1), i = Math.floor(x); return s[i] + (s[Math.min(s.length - 1, i + 1)] - s[i]) * (x - i); }; return s.length ? [q((1 - share) / 2), q(.5), q((1 + share) / 2)] : [NaN, NaN, NaN]; };
export function area(dots) { // the ellipse that holds 95% of the spots
  const c = [0, 1].map(j => dots.reduce((s, p) => s + p[j], 0) / dots.length); let a = 0, b = 0, d = 0; for (const p of dots) { const x = p[0] - c[0], y = p[1] - c[1]; a += x * x; b += x * y; d += y * y; } a /= dots.length; b /= dots.length; d /= dots.length;
  const h = (a + d) / 2, r = Math.hypot((a - d) / 2, b); return { c, long: Math.sqrt(5.99 * (h + r)), short: Math.sqrt(5.99 * Math.max(0, h - r)), turn: .5 * Math.atan2(2 * b, a - d) };
}
const chance = (n) => n * (1 - 2 / 9 / n + 3.09 * Math.sqrt(2 / 9 / n)) ** 3; // chi-squared: a misfit this large comes up once in a thousand times when every pin is right
// ---- what a person marked -> the answer
// marks: { im, pins: [{ u, v, e, n, exact, pic, hidden, level, su, sm }], edges: [{ a, b }], sizes: [{ a, b, h }] }; exact: a building corner of the map, pic: a name for the satellite picture it was set on, or false, hidden: not on the ground, but at an unknown height above it, level: the same number for marks that share this height
const LEAN = .25, HIGH = [8, 16]; // a mark that is not on the ground is expected this many metres above it, give or take, but never below it: from a step to a tower block
export const pixel = (im) => 2 * Math.max(1, im.hd / 1101); // error of a careful click: 2 pixels in a 1920 x 1080 picture
export function problem({ im, pins, edges = [], sizes = [], pics = [] }) { // pics: the pictures, the most exact one first
  const s = pixel(im), used = [...new Set([...pics, ...pins.map(q => q.pic)])].filter(k => k && pins.some(q => q.pic === k)), more = [], seat = {}, put = (...m) => 13 + more.push(m, m) - 2;
  for (const k of used) seat[k] = { on: pins.some(q => !q.pic) ? put(4, .001) : more.length ? put(5.7, .001) : put(.001, .001), tilt: pins.some(q => q.pic === k && q.hidden) ? put(LEAN, 1e-5) : 0 }; if (!used.length) put(.001, .001);
  const level = {}; for (const q of pins) if (q.hidden && q.level && pins.some(o => o !== q && o.hidden && o.level === q.level)) level[q.level] ??= 12 + more.push([HIGH[1], .001]);
  return { im, pins: pins.map(q => ({ u: q.u, v: q.v, X: [q.e, q.n, q.hidden ? HIGH[0] : 0], ...(seat[q.pic] || { on: 0, tilt: 0 }), up: q.hidden && level[q.level] || 0, hidden: !!q.hidden, su: q.su || s, sm: q.exact ? .5 : q.sm || .75, sh: q.hidden && !level[q.level] ? HIGH[1] : .15 })), verts: edges.map(l => ({ a: l.a, b: l.b, s: s / 2 })), sizes: sizes.map(z => ({ a: z.a, b: z.b, h: z.h, sh: .03, s: s * .75, sg: .05 })),
    prior: { lnf: [Math.log(1.1 * Math.max(im.w, im.h)), .9], pp: .1, bend: [0, .03], slope: .06, step: .3, more }, seat, level };
}
// Sizes with their range: worked out for the best camera and for every try, with the clicks nudged as well. a: an answer of solve()
const jog = (g, q, s) => [q[0] + s * g.n(), q[1] + s * g.n()];
export function footOf(p, { at, on, tilt, up, hidden, spot }, im) { // the spot on the ground below a mark. at: where it was marked, in metres, on, tilt: from the seat of its picture, up: from the level it shares, spot: in the photo. A roof on a satellite picture is moved back over its walls, by its height
  const G = (h) => { const e = at[0] + (on ? p[on] : 0) - (h ? h * p[tilt] : 0), n = at[1] + (on ? p[on + 1] : 0) - (h ? h * p[tilt + 1] : 0); return [e, n, floor(p, e, n)]; }; if (!tilt || !hidden) return G(0); if (up) return G(HIGH[0] + p[up]);
  const [a, b] = [0, 1].map(h => above(p, G(h), spot[0], spot[1], im)); return G(a / (1 + a - b));
}
export function missOf(p, m, im) { // how far a camera misses a mark, in metres at its distance. One that is not on the ground can be at any height, so it is only missed sideways, unless it shares its height with others
  const [e, n, z] = footOf(p, m, im), a = project(p, [e, n, z + (!m.hidden ? 0 : m.up ? HIGH[0] + p[m.up] : above(p, [e, n, z], ...m.spot, im))], im); return a ? Math.hypot(a[0] - m.spot[0], a[1] - m.spot[1]) * a[2] / Math.exp(p[6]) : NaN;
}
export function wallOf(a, { at, exact, on, tilt, up, hidden, spot, top, sm = .75 }, im) { // height of the wall above a mark
  const s = pixel(im), g = random(11), m = .6 * (exact ? .5 : sm) * a.k, f = (p, t, d) => above(p, footOf(p, { at: [at[0] + d[0], at[1] + d[1]], on, tilt, up, hidden, spot }, im), t[0], t[1], im);
  return { v: f(a.p, top, [0, 0]), r: range(a.dots.map(p => f(p, jog(g, top, s), [m * g.n(), m * g.n()]))) };
}
export function heightOf(a, m, im) { // how high above the ground a mark is
  const h = m.up ? { v: HIGH[0] + a.p[m.up], r: range(a.dots.map(p => HIGH[0] + p[m.up])) } : wallOf(a, { ...m, top: m.spot }, im); return { v: Math.max(0, h.v), r: h.r.map(v => Math.max(0, v)) };
}
// A building: its corners as they were clicked from above, and one spot on its top edge in the photo. On a satellite picture it is the roof that was clicked, which lies beside its own walls, so they stand where the roof would be without its height
export function raise(p, { ring, on, lean = [0, 0], spot, tops, stiff = 1 }, im) { // -> { h: its height above the ground there, ring: where its walls stand, far: how far away it is, move: how far the outline was moved }, or null when the line of sight through the spot misses it. tops: { corner of the ring: its top in the photo }; these count in place of the spot
  const see = (q) => { const r = ray(p, ...q, im), l = Math.hypot(r[0], r[1]); return [r[0] / l, r[1] / l, r[2] / l]; }, rise = ([s, c, z], t) => p[2] + z * t - floor(p, p[0] + s * t, p[1] + c * t), by = on ? [p[on], p[on + 1]] : [0, 0], held = Object.entries(tops || {}).map(([i, q]) => ({ i: +i, to: see(q) })), to = see(spot), [s, c] = to; let h = 0, H, R, move = 0, beside = 0; // beside: by how much the line passes the building
  for (let k = 0; k < 40; k++) {
    R = ring.map(q => [q[0] + by[0] - h * lean[0], q[1] + by[1] - h * lean[1]]);
    if (held.length) { // the outline as a whole goes to where its corners are seen: sideways after one of them, also nearer or farther after two. stiff: how much it resists. Then those corners go the rest of the way
      let a = stiff, b = 0, d = stiff, e = 0, f = 0; for (const { i, to: [s, c] } of held) { const o = (R[i][0] - p[0]) * c - (R[i][1] - p[1]) * s; a += c * c; b -= s * c; d += s * s; e -= o * c; f += o * s; }
      const x = (e * d - b * f) / (a * d - b * b), y = (a * f - b * e) / (a * d - b * b); R = R.map(q => [q[0] + x, q[1] + y]); move = Math.hypot(x, y); const l = held.map(({ i, to }) => { const [s, c] = to, X = R[i][0] - p[0], Y = R[i][1] - p[1], t = X * s + Y * c; move = Math.max(move, Math.abs(X * c - Y * s)); R[i] = [p[0] + s * t, p[1] + c * t]; return t; }); if (l.some(t => t < .5)) return null; H = l.reduce((s, t, k) => s + rise(held[k].to, t), 0) / l.length;
    } else {
      let t = Infinity; beside = 0; R.forEach((a, i) => { const b = R[(i + 1) % R.length], x = b[0] - a[0], y = b[1] - a[1], X = a[0] - p[0], Y = a[1] - p[1], d = s * y - c * x, f = (X * y - Y * x) / d, u = (X * c - Y * s) / d; if (Math.abs(d) > 1e-9 && f > .5 && u >= 0 && u <= 1 && f < t) t = f; }); // the nearest wall
      if (t === Infinity) { beside = Infinity; for (const a of R) { const X = a[0] - p[0], Y = a[1] - p[1], f = X * s + Y * c, off = Math.abs(X * c - Y * s) / f; if (f > .5 && off < beside) { beside = off; t = f; } } } // the nearest corner. A high roof is shifted so far that the line may only meet the walls once their height is about right
      if (t === Infinity) return null; H = rise(to, t);
    }
    if (Math.abs(H - h) < .002) break; h = H;
  }
  const far = Math.min(...R.map((a, i) => { const b = R[(i + 1) % R.length], x = b[0] - a[0], y = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1))); return Math.hypot(a[0] + t * x - p[0], a[1] + t * y - p[1]); })); // its nearest point
  return beside > (stiff < 1 ? .15 : .05) ? null : { h, ring: R, far, move }; // just beside a corner counts as the corner, and further beside it where nothing tells how far roofs are shifted
}
export function raised(a, { ring, on, tilt, roof, spot, tops, sm = .75 }, im) { // the same with ranges. roof: it was clicked on a satellite picture. How far roofs are shifted there is unknown until marks higher up were set on it
  const s = pixel(im), g = random(17), m = .6 * sm * a.k, lean = (p) => roof && tilt ? [p[tilt], p[tilt + 1]] : [0, 0], put = Object.entries(tops || {}), loose = roof && !tilt, stiff = loose ? .1 : 1, b = raise(a.p, { ring, on, lean: lean(a.p), spot, tops, stiff }, im); if (!b || b.move > 3 + .05 * b.far + (loose ? 3 * LEAN * b.h : 0)) return null; // moved so far that it is hardly the same building
  const all = a.dots.map(p => { const d = [m * g.n(), m * g.n()], l = loose ? [LEAN * g.n(), LEAN * g.n()] : lean(p), own = () => put.length ? m * g.n() : 0; return raise(p, { ring: ring.map(q => [q[0] + d[0] + own(), q[1] + d[1] + own()]), on, lean: l, spot: jog(g, spot, s), tops: Object.fromEntries(put.map(([i, q]) => [i, jog(g, q, s)])), stiff }, im); }); return { ...b, r: range(all.map(q => q ? q.h : NaN)), farR: range(all.map(q => q ? q.far : NaN)) };
}
export function sizeOf(a, t, im) { // t: { kind: 'height' | 'distance', a: [u, v], b: [u, v] } of something on the street -> its size v and range r, and how far it is from the camera
  const s = pixel(im), g = random(5), far = (p, G) => Math.hypot(G[0] - p[0], G[1] - p[1]), f = (p, u, v, x, y) => { const G = ground(p, u[0], u[1], im, x), H = t.kind === 'distance' ? ground(p, v[0], v[1], im, y) : null; return !G || t.kind === 'distance' && !H ? [NaN, NaN, null, null] : [H ? far(G, H) : above(p, G, v[0], v[1], im), far(p, G), G, H]; };
  const [v, d, G, H] = f(a.p, t.a, t.b, 0, 0), all = a.dots.map(p => f(p, jog(g, t.a, s), jog(g, t.b, s), .07 * g.n(), .07 * g.n())); return { v, d, G, H, r: range(all.map(x => x[0])), dr: range(all.map(x => x[1])) };
}
// How long the area would be if one more mark were set at a spot [u, v] of the photo, as a share of what it is now. It says in which part of the photo to look for one, not where it should be
export function helps(p, D, im, spots) {
  const N = p.length, q = D.pins.at(-1), at = q.on ? [p[q.on], p[q.on + 1]] : [0, 0], lean = q.tilt ? [p[q.tilt], p[q.tilt + 1]] : [0, 0], off = D.pins.map(q => Math.hypot(q.X[0] - p[0], q.X[1] - p[1])).sort((a, b) => a - b), mid = off[off.length >> 1], far = 1.5 * off.at(-1);
  const long = (E) => { const H = fit(p, E, 1).info, [a, b] = [0, 1].map(i => { const e = new Float64Array(N); e[i] = 1; return solveSym(Float64Array.from(H), e, N); }); return a && b ? Math.sqrt((a[0] + b[1]) / 2 + Math.hypot((a[0] - b[1]) / 2, a[1])) : Infinity; }, now = long(D);
  return spots.map(([u, v]) => { // a spot on the ground or, where none can be seen or it is too far away, one higher up
    const G = ground(p, u, v, im), low = G && Math.hypot(G[0] - p[0], G[1] - p[1]) < far, r = ray(p, u, v, im), l = Math.hypot(r[0], r[1]), h = low ? 0 : HIGH[0], [e, n] = low ? G : [p[0] + r[0] / l * mid, p[1] + r[1] / l * mid];
    return long({ ...D, pins: [...D.pins, { ...q, u, v, X: [e - at[0] + h * lean[0], n - at[1] + h * lean[1], h], up: 0, hidden: !low, sh: low ? .15 : HIGH[1] }] }) / now; });
}
const apart = (best, D) => D.pins.map((q, i) => D.pins.length < 5 ? NaN : missOf(fit(best.p, { ...D, pins: D.pins.filter((_, j) => j !== i) }, 15).p, { ...q, at: q.X, spot: [q.u, q.v] }, D.im)); // how far each mark is missed, in metres, by the camera that the others give without it
export function solve(D, count = 300) { // -> the camera p, where the shifts and leans of each picture and the shared heights stand in it (seat, level), how well the others find each mark (apart), how it was found (k, left: the most likely case), the tries, their area, and the marks that may be wrong
  if (D.pins.length < 4) return null; const all = search(suppose(D, 2)); if (!all.length) return null;
  const cases = weigh(all, D), { fit: best, k, odd } = cases[0], dots = cloud(all, cases, count), [a, b] = D.pins.map((_, i) => [i, cases.reduce((s, h) => s + (h.odd === i ? h.share : 0), 0)]).sort((x, y) => y[1] - x[1]);
  return { p: [...best.p], seat: D.seat, level: D.level, apart: apart(best, cases[0].D), k, left: odd, misfit: best.cost / best.dof, clash: best.cost > chance(best.dof), dots: dots.map(p => [...p]), area: area(dots), odd: a[1] > .6 ? [a[0]] : a[1] + b[1] > .6 ? [a[0], b[0]] : [] };
}
