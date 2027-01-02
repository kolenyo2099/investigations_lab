// The scene in 3D: the ground from above, the buildings with the photo on them, and where the camera stood. Drawn with WebGL, so nothing has to be loaded for it.
import { basis, floor, ray } from './solver.js';
import { ears } from './model.js';
const RAD = Math.PI / 180, AIR = [.89, .92, .945, 1], RED = [.784, .063, .18, 1], VIOLET = [.76, .69, .9], ORANGE = [.98, .6, .2], WHITE = [1, 1, 1, 1], WIDE = 25 * RAD, FLAT = -1.5, CLOSE = 1.5; // WIDE: half of what the view takes in, FLAT: straight down, CLOSE: as near as it goes, in metres
const VERT = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec2 t; layout(location=2) in vec4 c; uniform mat4 m; uniform float size; out vec2 uv; out vec4 tone;
void main() { gl_Position = m * vec4(p, 1.); gl_PointSize = size; uv = t; tone = c; }`, FRAG = `#version 300 es
precision highp float; in vec2 uv; in vec4 tone; uniform sampler2D pic; uniform float seen; out vec4 o;
void main() { vec4 k = texture(pic, uv) * tone; o = vec4(k.rgb, k.a * seen); }`;
const mix = (a, b, t) => a + (b - a) * t, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], ahead = (a, t) => [Math.sin(a) * Math.cos(t), Math.cos(a) * Math.cos(t), Math.sin(t)], quick = matchMedia('(prefers-reduced-motion: reduce)');

export function scenePane(canvas, drawn) { // drawn(): called after every picture, so that names can follow
  let gl, S = null, parts = [], pics = new Map(), V = { T: [0, 0, 0], d: 50, az: 0, tilt: -.6, roll: 0, k: 0 }, M = null, due = 0, flight = null, mine = false, own = false, ghost = null; // V: the view, turning around T from d metres away; k: 1 with the lens of the camera. own: it is the camera's own view, mine: someone has turned it, ghost: the figure that follows while a joint of it is dragged, in place of the one in the scene: { n: its corners }
  const from = (buffer) => { gl.bindBuffer(gl.ARRAY_BUFFER, buffer); [[3, 0], [2, 12], [4, 20]].forEach(([n, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 36, o); }); }; // where the corners are read from
  const start = () => {
    gl = canvas.getContext('webgl2', { antialias: true, alpha: false, preserveDrawingBuffer: true }); if (!gl) return false; pics = new Map();
    const p = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) { const x = gl.createShader(k); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); } gl.linkProgram(p); gl.useProgram(p); gl.at = Object.fromEntries(['m', 'size', 'seen'].map(k => [k, gl.getUniformLocation(p, k)]));
    gl.main = gl.createBuffer(); gl.side = gl.createBuffer(); ghost = null; from(gl.main);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); return true;
  };
  const picture = (img) => { // a picture as the graphics card wants it; none stands for plain colour
    if (pics.has(img)) return pics.get(img); const t = gl.createTexture(), x = gl.getExtension('EXT_texture_filter_anisotropic'); gl.bindTexture(gl.TEXTURE_2D, t); pics.set(img, t);
    if (!img) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255])); return t; }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); if (x) gl.texParameterf(gl.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, 8); return t;
  };
  // ---- the scene: { p, im: the camera, photo, ground: { img, box: [west, south, east, north] in metres } or null, blocks: [{ rings, h, roof: where its outline lies on the picture of the ground, or null }],
  // pieces: { at, uv } from shown(), objects: [{ seen, made, hand }]: what the photo shows of them and what it does not, hand: they were put there by hand, live: it is the one whose joints can be dragged, tone: how light their parts are, sticks: [{ a, b, color }], ring: [[x, y], ...], dots: cameras, bare: leave out the camera's own mark, spots: everything that belongs in the overview }
  const plain = ({ at, n, tone }, hand, put) => { const t = hand ? ORANGE : VIOLET; for (let i = 0; i < at.length; i += 3) { const w = (.74 + .26 * (-.4 * n[i] - .5 * n[i + 1] + .77 * n[i + 2])) * (tone ? tone[i / 3] : 1); put([at[i], at[i + 1], at[i + 2]], [0, 0], [t[0] * w, t[1] * w, t[2] * w, 1]); } }; // what the photo does not show
  function build() {
    const { p, im, photo, ground, blocks, pieces, objects = [], sticks, ring, dots } = S, out = [], u = S.size / 60, Z = (x, y) => floor(p, x, y), low = Math.min(0, p[12]), NONE = [0, 0]; parts = [];
    const put = (q, t, c) => { out.push(q[0], q[1], q[2], t[0], t[1], c[0], c[1], c[2], c[3]); }, part = (name, img, kind, fill, live) => { const s = out.length / 9; fill(); const n = out.length / 9 - s; if (n) parts.push({ name, img, kind, s, n, live }); };
    const four = (l, t, c) => { for (const i of [0, 1, 2, 0, 2, 3]) put(l[i], t ? t[i] : NONE, c); };
    const stick = (a, b, r, c) => { // a thin beam
      const d = b.map((v, i) => v - a[i]), l = Math.hypot(...d) || 1, s = Math.abs(d[2]) > .7 * l ? [1, 0, 0] : [0, 0, 1], n = [d[1] * s[2] - d[2] * s[1], d[2] * s[0] - d[0] * s[2], d[0] * s[1] - d[1] * s[0]], m = Math.hypot(...n), e = n.map(v => v / m * r), g = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]].map(v => v / l), R = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([i, j]) => (q) => q.map((v, k) => v + i * e[k] + j * g[k]));
      R.forEach((f, i) => { const h = R[(i + 1) % 4], w = [1, .82, .9, .74][i]; four([f(a), h(a), h(b), f(b)], null, [c[0] * w, c[1] * w, c[2] * w, 1]); });
    };
    if (ground) part('ground', ground.img, 'TRIANGLES', () => { const [x0, y0, x1, y1] = ground.box; four([[x0, y1], [x1, y1], [x1, y0], [x0, y0]].map(([x, y]) => [x, y, Z(x, y) + p[12]]), [[0, 0], [1, 0], [1, 1], [0, 1]], WHITE); });
    part('solid', null, 'TRIANGLES', () => { for (const b of blocks) for (const r of b.rings) r.forEach((a, i) => { const c = r[(i + 1) % r.length], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, w = .62 - .07 * ((c[1] - a[1]) * .5 + (c[0] - a[0]) * -.85) / l; four([[...a, Z(...a) + low], [...c, Z(...c) + low], [...c, Z(...c) + b.h], [...a, Z(...a) + b.h]], null, [w, w, w * .985, 1]); }); });
    const top = ground; for (const b of blocks) if (b.rings.length === 1) part('solid', b.roof && top?.img || null, 'TRIANGLES', () => { const r = b.rings[0]; for (const t of ears(r)) for (const i of t) put([...r[i], Z(...r[i]) + b.h], b.roof && top ? [(b.roof[i][0] - top.box[0]) / (top.box[2] - top.box[0]), (top.box[3] - b.roof[i][1]) / (top.box[3] - top.box[1])] : NONE, b.roof && top ? WHITE : [.75, .75, .74, 1]); });
    part('photo', photo, 'TRIANGLES', () => pieces.at.forEach((q, i) => put(q, pieces.uv[i], WHITE)));
    for (const { seen: { at, uv }, made, hand, live } of objects) { part('photo', photo, 'TRIANGLES', () => { for (let i = 0, k = 0; i < at.length; i += 3, k += 2) put([at[i], at[i + 1], at[i + 2]], [uv[k], uv[k + 1]], WHITE); }); part('made', null, 'TRIANGLES', () => plain(made, hand, put), live); }
    part('edge', null, 'LINES', () => { const c = [.06, .09, .125, .55]; for (const b of blocks) for (const r of b.rings) r.forEach((a, i) => { const n = r[(i + 1) % r.length], f = (q, h) => [...q, Z(...q) + h]; for (const [x, y] of [[f(a, b.h), f(n, b.h)], [f(a, 0), f(a, b.h)]]) { put(x, NONE, c); put(y, NONE, c); } }); });
    part('beam', null, 'TRIANGLES', () => { for (const t of sticks) stick(t.a, t.b, .1 * u, t.color); }); const held = objects.some(o => o.here); part('mark', null, 'TRIANGLES', () => { ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length]; stick([...a, Z(...a) + p[12] + .05], [...b, Z(...b) + p[12] + .05], (held ? .025 : .1) * u, RED); }); }); // held: somebody stands where the camera was. It has to be seen from close by then, and nothing may go right through them
    part('own', null, 'POINTS', () => { for (const d of dots) put(d, NONE, [RED[0], RED[1], RED[2], .4]); });
    const C = [p[0], p[1], p[2]], D = Math.min(Math.max(1.5, Math.min(12, S.size * .1)), ...objects.filter(o => !o.here).map(o => .4 * o.far)), B = basis(p), card = [[0, 0], [im.w, 0], [im.w, im.h], [0, im.h]].map(([x, y]) => { const r = ray(p, x, y, im, B), k = D / dot(r, B[2]); return C.map((v, i) => v + r[i] * k); }); S.near = D; // the photo hangs in front of the camera, as far away as it would fill the view, and well before the nearest object
    part('mark', null, 'TRIANGLES', () => { const c = (held ? .08 : .35) * u; if (!held) stick([C[0], C[1], Z(C[0], C[1]) + p[12]], C, .09 * u, RED); stick([C[0], C[1], C[2] - c], [C[0], C[1], C[2] + c], c, RED); }); S.held = held; part('own', null, 'TRIANGLES', () => { card.forEach((q, i) => { stick(C, q, .035 * u, RED); stick(q, card[(i + 1) % 4], .05 * u, RED); }); }); part('own', photo, 'TRIANGLES', () => four(card, [[0, 0], [1, 0], [1, 1], [0, 1]], WHITE));
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.STATIC_DRAW); const now = new Set([null, photo, ground?.img]); for (const [k, t] of pics) if (!now.has(k)) { gl.deleteTexture(t); pics.delete(k); }
  }
  // ---- the view
  const eyeOf = (v) => { const f = ahead(v.az, v.tilt); return v.T.map((c, i) => c - v.d * f[i]); };
  function lens(v = V) { // the view as a matrix for the canvas as large as it is now, and the place it is seen from
    const W = canvas.clientWidth || 1, H = canvas.clientHeight || 1, { p, im } = S, s = Math.min(W / im.w, H / im.h), f = Math.exp(mix(Math.log(Math.max(W, H) / 2 / Math.tan(WIDE)), p[6] + Math.log(s), v.k)), E = eyeOf(v), [R, U, F] = basis([0, 0, 0, v.az, v.tilt, v.roll]), x = 2 * v.k * p[7] * im.hd * s / W, y = -2 * v.k * p[8] * im.hd * s / H;
    const n = Math.max(.1, Math.min(.03 * v.d, .4 * (E[2] - floor(p, E[0], E[1])))), far = 40 * S.size + 4 * v.d, A = (far + n) / (far - n), l = [R.map((c, i) => 2 * f / W * c + x * F[i]), U.map((c, i) => 2 * f / H * c + y * F[i]), F.map(c => c * A), F], o = [0, 0, -2 * far * n / (far - n), 0]; return { E, W, H, f, m: [0, 1, 2, 3].flatMap(j => l.map((r, i) => j < 3 ? r[j] : o[i] - dot(r, E))) };
  }
  const place = (X, L = M) => { if (!L) return null; const [x, y, , w] = [0, 1, 2, 3].map(i => L.m[i] * X[0] + L.m[4 + i] * X[1] + L.m[8 + i] * X[2] + L.m[12 + i]); return w < .05 ? null : [(x / w + 1) / 2 * L.W, (1 - y / w) / 2 * L.H, w]; };
  function paint(k = Math.min(2, devicePixelRatio || 1)) { // k: how many dots a pixel of the page is wide
    due = 0; if (!S || !canvas.clientWidth) return; const w = Math.round(canvas.clientWidth * k), h = Math.round(canvas.clientHeight * k); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } M = lens();
    const own = S.bare ? 0 : Math.max(0, Math.min(1, (Math.hypot(...M.E.map((v, i) => v - S.p[i])) - 1.5 * S.near) / S.near / 2)), seen = (q) => q.name === 'own' ? own : q.name === 'mark' ? S.held && !S.bare ? 1 : own : 1; // from close by, the camera itself would be in the way
    gl.viewport(0, 0, w, h); gl.clearColor(...AIR); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.uniformMatrix4fv(gl.at.m, false, new Float32Array(M.m)); gl.uniform1f(gl.at.size, 2.4 * k);
    for (const q of parts) { if (!seen(q) || q.live && ghost) continue; gl.depthFunc(q.name === 'ground' ? gl.ALWAYS : gl.LEQUAL); if (q.name === 'solid') { gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 1); } else gl.disable(gl.POLYGON_OFFSET_FILL); gl.uniform1f(gl.at.seen, seen(q)); gl.bindTexture(gl.TEXTURE_2D, picture(q.img)); gl.drawArrays(gl[q.kind], q.s, q.n); }
    if (ghost) { from(gl.side); gl.depthFunc(gl.LEQUAL); gl.disable(gl.POLYGON_OFFSET_FILL); gl.uniform1f(gl.at.seen, 1); gl.bindTexture(gl.TEXTURE_2D, picture(null)); gl.drawArrays(gl.TRIANGLES, 0, ghost.n); from(gl.main); } drawn();
  }
  const draw = () => { due ||= requestAnimationFrame(() => paint()); };
  const aim = () => { const { p } = S, d = Math.max(5, S.middle), f = ahead(p[3], p[4]); return { T: [0, 1, 2].map(i => p[i] + d * f[i]), d, az: p[3], tilt: p[4], roll: p[5], k: 1 }; }; // as the camera saw it
  const over = () => { // everything in view, from above and a little to the side of the camera
    const l = S.spots, c = [0, 1].map(i => (Math.min(...l.map(q => q[i])) + Math.max(...l.map(q => q[i]))) / 2), v = { T: [...c, floor(S.p, ...c)], d: 4, az: S.p[3] + .5, tilt: -.6, roll: 0, k: 0 }; for (let i = 0; i < 90; i++) { const L = lens(v); if (l.every(q => { const a = place(q, L); return a && a[0] > 24 && a[0] < L.W - 24 && a[1] > 34 && a[1] < L.H - 74; })) break; v.d *= 1.07; } return v;
  };
  const still = () => { cancelAnimationFrame(flight); flight = null; };
  function fly(to, ms = 1800) { // glide to another view
    still(); const from = { ...V, T: [...V.T] }, turn = ((to.az - from.az) / Math.PI / 2 % 1 + 1.5) % 1 - .5, t0 = performance.now(); if (quick.matches || !ms) { V = to; return paint(); }
    const step = (now) => { const x = Math.min(1, (now - t0) / ms), t = x * x * (3 - 2 * x); V = { T: from.T.map((v, i) => mix(v, to.T[i], t)), d: Math.exp(mix(Math.log(from.d), Math.log(to.d), t)), az: from.az + turn * 2 * Math.PI * t, tilt: mix(from.tilt, to.tilt, t), roll: mix(from.roll, to.roll, t), k: mix(from.k, to.k, t) }; if (x === 1) V = to; paint(); flight = x < 1 ? requestAnimationFrame(step) : null; }; flight = requestAnimationFrame(step);
  }
  const touched = () => { mine = true; own = false; };
  const turn = (a, t) => { V = { ...V, az: V.az + a, tilt: Math.max(FLAT, Math.min(Math.max(-.03, V.tilt), V.tilt + t)), roll: 0 }; touched(); }, zoom = (f) => { V = { ...V, d: Math.max(CLOSE, Math.min(20 * S.size, V.d * f)) }; touched(); };
  const pan = (x, y) => { const s = V.d / M.f, c = Math.cos(V.az), n = Math.sin(V.az), b = y / Math.max(.3, -Math.sin(V.tilt)); const T = [V.T[0] - s * (x * c - b * n), V.T[1] + s * (x * n + b * c)]; V = { ...V, T: [...T, floor(S.p, ...T)] }; touched(); };
  const hands = new Map(); canvas.addEventListener('pointerdown', (e) => { still(); canvas.setPointerCapture(e.pointerId); hands.set(e.pointerId, [e.clientX, e.clientY]); }); for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, (e) => hands.delete(e.pointerId)); canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointermove', (e) => {
    const a = hands.get(e.pointerId), b = [e.clientX, e.clientY]; if (!a || !M) return; hands.set(e.pointerId, b); const x = b[0] - a[0], y = b[1] - a[1], o = [...hands].find(([k]) => k !== e.pointerId)?.[1];
    if (o) { const g = [a, b].map(q => [q[0] - o[0], q[1] - o[1]]), [l, m] = g.map(q => Math.hypot(...q) || 1), [r, s] = g.map(q => Math.atan2(q[1], q[0])); zoom(l / m); turn(-(((s - r) / Math.PI / 2 % 1 + 1.5) % 1 - .5) * 2 * Math.PI, 0); pan(x / 2, y / 2); } else if (e.shiftKey || e.ctrlKey || e.buttons & 2) pan(x, y); else turn(x * .3 * RAD, -y * .3 * RAD); draw();
  });
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); still(); zoom(Math.exp(e.deltaY * (e.deltaMode ? .04 : e.ctrlKey ? .01 : .0014))); draw(); }, { passive: false });
  canvas.addEventListener('keydown', (e) => { const k = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] }[e.key], z = { '+': .8, '=': .8, '-': 1.25 }[e.key]; if (!k && !z || e.ctrlKey || e.metaKey) return; e.preventDefault(); still(); k ? turn(k[0] * RAD, k[1] * RAD) : zoom(z); draw(); });
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault()); canvas.addEventListener('webglcontextrestored', () => { if (start() && S) { build(); draw(); } }); new ResizeObserver(() => { if (S && canvas.clientWidth) { if (!mine && !own && !flight) V = over(); draw(); } }).observe(canvas);
  if (!start()) return null;
  return {
    show(s) { const l = s.spots, c = [0, 1].map(i => l.reduce((a, q) => a + q[i], 0) / l.length); S = { ...s, size: Math.max(12, ...l.map(q => Math.hypot(q[0] - c[0], q[1] - c[1]))) }; build(); draw(); }, // brought up to date; the view stays
    at: (X) => place(X), to(X, [x, y]) { const a = place(X); if (!a) return null; const [R, U] = basis([0, 0, 0, V.az, V.tilt, V.roll]), s = a[2] / M.f; return X.map((v, i) => v + s * ((x - a[0]) * R[i] - (y - a[1]) * U[i])); }, // to: the spot that is seen at x, y and as far away as X
    live(made, hand) { if (!made && !ghost) return; if (made) { const out = []; plain(made, hand, (q, t, c) => out.push(...q, ...t, ...c)); gl.bindBuffer(gl.ARRAY_BUFFER, gl.side); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.DYNAMIC_DRAW); gl.bindBuffer(gl.ARRAY_BUFFER, gl.main); ghost = { n: out.length / 9 }; } else ghost = null; draw(); }, // made: see objects, null: the one in the scene counts again
    over: (ms) => { mine = own = false; fly(over(), ms); }, eye(ms) { mine = false; own = true; fly(aim(), ms); },
    near(X, size, ms, from) { // a closer look at one thing, from where its side in the photo and a part of its back can be seen, and no building stands in between. from: the bearing to look along instead
      const { blocks } = S, side = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), d = Math.max(CLOSE, 3.6 * size), free = (az) => { const E = [X[0] - d * Math.sin(az), X[1] - d * Math.cos(az)]; return !blocks.some(b => b.rings.some(r => r.some((a, i) => { const c = r[(i + 1) % r.length]; return side(X, E, a) * side(X, E, c) < 0 && side(a, c, X) * side(a, c, E) < 0; }))); };
      const free_ = from === undefined, to = free_ ? Math.atan2(X[0] - S.p[0], X[1] - S.p[1]) : from, az = to + ((free_ ? [.75, -.75, .4, -.4, 0] : [0, .4, -.4, .75, -.75]).find(t => free(to + t)) ?? 0); fly({ T: X, d, az, tilt: free_ ? -.36 : -.2, roll: 0, k: 0 }, ms); touched();
    }, get own() { return own; }, get mine() { return mine; }, zoom(f) { fly({ ...V, d: Math.max(CLOSE, V.d * f) }, 250); touched(); }, turn(a) { fly({ ...V, az: V.az + a * RAD, roll: 0, tilt: Math.min(V.tilt, -.03) }, 400); touched(); },
    shot() { paint(2); const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height; c.getContext('2d').drawImage(canvas, 0, 0); paint(); return c; } // the view as a picture, always with fine detail
  };
}
