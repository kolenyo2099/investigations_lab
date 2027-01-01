// The photo: zoom with the wheel or two fingers, drag to move it or to draw a box, click to mark a spot.
import { handles } from './handles.js';
export function photoPane(box, on) { // on: { click(u, v, zoom), start(), moved(h), done(h, went), draw(), waits(), boxes?: () -> dragging draws a box now, box?(a, b, done): from one corner to the other, or nothing when it came to nothing }
  const img = box.querySelector('img'), svg = box.querySelector('svg'), glass = box.querySelector('.glass'), V = { k: 1, x: 0, y: 0, w: 1, h: 1, free: false };
  const from = (e) => { const r = box.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, at = (q) => [V.x + q[0] * V.k, V.y + q[1] * V.k], to = (x, y) => [(x - V.x) / V.k, (y - V.y) / V.k];
  const small = () => Math.min(box.clientWidth / V.w, box.clientHeight / V.h) || 1;
  const inside = () => { const W = box.clientWidth, H = box.clientHeight, w = V.w * V.k, h = V.h * V.k; V.x = w <= W ? (W - w) / 2 : Math.min(W * .5, Math.max(W * .5 - w, V.x)); V.y = h <= H ? (H - h) / 2 : Math.min(H * .5, Math.max(H * .5 - h, V.y)); }, paint = () => { img.style.transform = `translate(${V.x}px,${V.y}px) scale(${V.k})`; img.style.imageRendering = V.k > 3 ? 'pixelated' : 'auto'; on.draw(); };
  let goal = null, run = 0; const place = () => { goal = null; run++; inside(); paint(); };
  const glide = (set) => { // to another view, so slowly that everyone sees where the photo goes. set: puts the new view into V
    const W = box.clientWidth / 2, H = box.clientHeight / 2, k = V.k, a = to(W, H); set(); inside(); const end = { ...V }, b = to(W, H); if (!W || matchMedia('(prefers-reduced-motion: reduce)').matches || Math.hypot(b[0] - a[0], b[1] - a[1]) * k < 1 && Math.abs(end.k / k - 1) < .01) return place();
    const me = ++run, t0 = performance.now(), step = (t) => { if (me !== run) return; const s = Math.min(1, Math.max(0, t - t0) / 450), e = s * s * (3 - 2 * s); if (s === 1) { Object.assign(V, end); goal = null; return paint(); } V.k = k * (end.k / k) ** e; const f = Math.abs(end.k / k - 1) < .01 ? e : (1 / k - 1 / V.k) / (1 / k - 1 / end.k); V.x = W - (a[0] + (b[0] - a[0]) * f) * V.k; V.y = H - (a[1] + (b[1] - a[1]) * f) * V.k; paint(); requestAnimationFrame(step); }; goal = set; step(t0);
  }, halt = () => { if (goal) { goal = null; run++; V.free = V.k > small() * 1.001; } }; // whoever touches the photo on the way takes over
  const zoom = (f, x = box.clientWidth / 2, y = box.clientHeight / 2) => { const q = to(x, y), lo = small(); V.k = Math.min(Math.max(6, lo), Math.max(lo, V.k * f)); V.free = V.k > lo * 1.001; V.x = x - q[0] * V.k; V.y = y - q[1] * V.k; place(); }, fitIn = () => { V.k = small(); V.free = false; place(); };
  const show = ([u, v], k = Math.max(V.k, small() * 3)) => glide(() => { V.k = Math.min(Math.max(6, small()), k); V.free = true; V.x = box.clientWidth / 2 - u * V.k; V.y = box.clientHeight / 2 - v * V.k; });
  const cut = (canvas, q, n, z, sharp) => { // the photo around a spot, n wide, with a cross on the spot, or a ring
    const c = canvas.getContext('2d'), r = devicePixelRatio || 1; const N = Math.round(n * r); if (canvas.width !== N || canvas.height !== N) canvas.width = canvas.height = N; c.setTransform(r, 0, 0, r, 0, 0); c.imageSmoothingEnabled = !sharp; c.imageSmoothingQuality = 'high'; c.fillStyle = '#0f1720'; c.fillRect(0, 0, n, n); c.drawImage(img, n / 2 - q[0] * z, n / 2 - q[1] * z, V.w * z, V.h * z);
    for (const s of sharp ? [3, 1] : [5, 2.4]) { c.lineWidth = s; c.strokeStyle = s > 2.5 ? '#0f1720' : '#ffe26a'; c.beginPath(); if (!sharp) { c.arc(n / 2, n / 2, 11, 0, 7); c.stroke(); continue; } c.moveTo(n / 2, 0); c.lineTo(n / 2, n / 2 - 7); c.moveTo(n / 2, n / 2 + 7); c.lineTo(n / 2, n); c.moveTo(0, n / 2); c.lineTo(n / 2 - 7, n / 2); c.moveTo(n / 2 + 7, n / 2); c.lineTo(n, n / 2); c.stroke(); }
  };
  const look = (h) => { glass.hidden = !h; if (!h) return; cut(glass, to(...h.at), 132, Math.max(4, V.k * 2.5), true); const left = h.at[0] > box.clientWidth / 2; glass.style.left = left ? '10px' : 'auto'; glass.style.right = left ? 'auto' : '10px'; };
  const full = () => { // of 3 x 3 parts of the photo, how much of each has something in it: next to nothing in a clear sky or a plain wall
    const w = 180, h = Math.max(24, Math.round(w * V.h / V.w)), c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); c.width = w; c.height = h; x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data, at = (i) => .3 * d[i] + .59 * d[i + 1] + .11 * d[i + 2], all = Array(9).fill(0), some = Array(9).fill(0);
    for (let y = 0; y + 7 <= h; y += 6) for (let x = 0; x + 7 <= w; x += 6) { let most = 0; for (let b = y; b < y + 6; b++) for (let a = x; a < x + 6; a++) { const i = 4 * (b * w + a), v = at(i); most = Math.max(most, Math.hypot(at(i + 4) - v, at(i + 4 * w) - v)); } const k = 3 * Math.floor(3 * (y + 3) / h) + Math.floor(3 * (x + 3) / w); all[k]++; if (most > 14) some[k]++; } return some.map((s, i) => s / (all[i] || 1));
  };
  const tap = (x, y) => { const h = !on.waits() && H.hit(x, y), [u, v] = to(x, y); if (h) return on.done(h, false); if (u >= 0 && v >= 0 && u <= V.w && v <= V.h) on.click(u, v, V.k); };
  const H = handles(svg, { from, start: on.start, moved: (h) => { on.moved(h); look(H.now(h.id)); }, done: (h, went) => { look(null); on.done(h, went); }, beside: (x, y) => { look(null); tap(x, y); }, waits: on.waits });
  const fingers = new Map(); let drag = null;
  box.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button,label,input,.seg') || e.button) return; const q = from(e), h = !fingers.size && H.near(...q, e.pointerType === 'mouse' ? 13 : 26); e.preventDefault(); halt(); if (h) return H.hold(h, e);
    fingers.set(e.pointerId, q); box.setPointerCapture(e.pointerId); if (drag?.box && drag.far) on.box(); drag = { q, x: V.x, y: V.y, far: fingers.size > 1, k: V.k, box: fingers.size === 1 && !!on.boxes?.() }; if (document.activeElement?.closest?.('.h')) document.activeElement.blur();
  });
  box.addEventListener('pointermove', (e) => {
    if (!fingers.has(e.pointerId)) return; const q = from(e), was = [...fingers.values()]; fingers.set(e.pointerId, q); const now = [...fingers.values()];
    if (now.length === 2) { const d = (l) => Math.hypot(l[0][0] - l[1][0], l[0][1] - l[1][1]) || 1, m = (l) => [(l[0][0] + l[1][0]) / 2, (l[0][1] + l[1][1]) / 2], a = m(was), b = m(now); V.x += b[0] - a[0]; V.y += b[1] - a[1]; zoom(d(now) / d(was), ...b); drag.far = true; return; }
    if (!drag.far && Math.hypot(q[0] - drag.q[0], q[1] - drag.q[1]) < 4) return; if (drag.box) { drag.far = true; return on.box(to(...drag.q), to(...q)); } if (!drag.far) { drag.far = true; drag.x = V.x; drag.y = V.y; drag.q = q; } V.x = drag.x + q[0] - drag.q[0]; V.y = drag.y + q[1] - drag.q[1]; place();
  });
  const up = (e) => { if (!fingers.delete(e.pointerId)) return; if (fingers.size) { const [q] = fingers.values(); drag = { q, x: V.x, y: V.y, far: true }; return; } const d = drag; drag = null; if (d.box && d.far) return e.type === 'pointerup' ? on.box(to(...d.q), to(...from(e)), true) : on.box(); if (!d.far && e.type === 'pointerup') tap(...from(e)); };
  box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
  box.addEventListener('touchend', (e) => { if (e.cancelable && !e.target.closest('button,label,input')) e.preventDefault(); }); // a tap makes the panes change their size. Without this, the click that follows it would land on whatever lies there by then
  box.addEventListener('wheel', (e) => { e.preventDefault(); zoom(Math.exp(-e.deltaY * (e.deltaMode ? .05 : e.ctrlKey ? .01 : .0018)), ...from(e)); }, { passive: false });
  new ResizeObserver(() => { if (!box.clientWidth) return; if (goal) goal(); V.free ? place() : fitIn(); }).observe(box);
  return { V, at, to, zoom, mine: () => V.free ? [to(box.clientWidth / 2, box.clientHeight / 2), V.k] : null, fit: () => glide(() => { V.k = small(); V.free = false; }), show, full, detail: (c, q) => cut(c, q, c.clientWidth || 150, 5 * (c.clientWidth || 150) / Math.max(V.w, V.h)), svg, img, sync: H.sync, focus: H.focus, open: (url, w, h) => { V.w = w; V.h = h; img.src = url; img.width = w; img.height = h; fitIn(); return img.decode().catch(() => {}); } };
}
