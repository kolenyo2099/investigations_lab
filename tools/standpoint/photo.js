// The photo: zoom with the wheel or two fingers, drag to move it, click to mark a spot.
import { handles } from './handles.js';
export function photoPane(box, on) { // on: { click(u, v, zoom), start(), moved(h), done(h, went), draw(), waits() }
  const img = box.querySelector('img'), svg = box.querySelector('svg'), glass = box.querySelector('.glass'), V = { k: 1, x: 0, y: 0, w: 1, h: 1, free: false };
  const from = (e) => { const r = box.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, at = (q) => [V.x + q[0] * V.k, V.y + q[1] * V.k], to = (x, y) => [(x - V.x) / V.k, (y - V.y) / V.k];
  const small = () => Math.min(box.clientWidth / V.w, box.clientHeight / V.h) || 1;
  const place = () => { const W = box.clientWidth, H = box.clientHeight, w = V.w * V.k, h = V.h * V.k; V.x = w <= W ? (W - w) / 2 : Math.min(W * .5, Math.max(W * .5 - w, V.x)); V.y = h <= H ? (H - h) / 2 : Math.min(H * .5, Math.max(H * .5 - h, V.y)); img.style.transform = `translate(${V.x}px,${V.y}px) scale(${V.k})`; img.style.imageRendering = V.k > 3 ? 'pixelated' : 'auto'; on.draw(); };
  const zoom = (f, x = box.clientWidth / 2, y = box.clientHeight / 2) => { const q = to(x, y), lo = small(); V.k = Math.min(12, Math.max(lo, V.k * f)); V.free = V.k > lo * 1.001; V.x = x - q[0] * V.k; V.y = y - q[1] * V.k; place(); }, fitIn = () => { V.k = small(); V.free = false; place(); };
  const show = ([u, v], k = Math.max(V.k, small() * 3)) => { V.k = Math.min(12, k); V.free = true; V.x = box.clientWidth / 2 - u * V.k; V.y = box.clientHeight / 2 - v * V.k; place(); };
  const look = (h) => { const q = h && to(...h.at), n = 132; glass.hidden = !h; if (!h) return; const c = glass.getContext('2d'), r = devicePixelRatio || 1, z = Math.max(4, V.k * 2.5); if (glass.width !== n * r) glass.width = glass.height = n * r; c.setTransform(r, 0, 0, r, 0, 0); c.imageSmoothingEnabled = false; c.fillStyle = '#0f1720'; c.fillRect(0, 0, n, n); c.drawImage(img, n / 2 - q[0] * z, n / 2 - q[1] * z, V.w * z, V.h * z); c.strokeStyle = '#0f1720'; c.lineWidth = 3; for (const s of [3, 1]) { c.lineWidth = s; c.strokeStyle = s === 3 ? '#0f1720' : '#ffe26a'; c.beginPath(); c.moveTo(n / 2, 0); c.lineTo(n / 2, n / 2 - 7); c.moveTo(n / 2, n / 2 + 7); c.lineTo(n / 2, n); c.moveTo(0, n / 2); c.lineTo(n / 2 - 7, n / 2); c.moveTo(n / 2 + 7, n / 2); c.lineTo(n, n / 2); c.stroke(); } const left = h.at[0] > box.clientWidth / 2; glass.style.left = left ? '10px' : 'auto'; glass.style.right = left ? 'auto' : '10px'; };
  const tap = (x, y) => { const [u, v] = to(x, y); if (u >= 0 && v >= 0 && u <= V.w && v <= V.h) on.click(u, v, V.k); };
  const H = handles(svg, { from, start: on.start, moved: (h) => { on.moved(h); look(H.now(h.id)); }, done: (h, went) => { look(null); on.done(h, went); }, beside: (x, y) => { look(null); tap(x, y); }, waits: on.waits });
  const fingers = new Map(); let drag = null;
  box.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button,label,input,.seg') || e.button) return; const q = from(e), h = !fingers.size && H.near(...q, e.pointerType === 'mouse' ? 13 : 26); e.preventDefault(); if (h) return H.hold(h, e);
    fingers.set(e.pointerId, q); box.setPointerCapture(e.pointerId); drag = { q, x: V.x, y: V.y, far: fingers.size > 1, k: V.k }; if (document.activeElement?.closest?.('.h')) document.activeElement.blur();
  });
  box.addEventListener('pointermove', (e) => {
    if (!fingers.has(e.pointerId)) return; const q = from(e), was = [...fingers.values()]; fingers.set(e.pointerId, q); const now = [...fingers.values()];
    if (now.length === 2) { const d = (l) => Math.hypot(l[0][0] - l[1][0], l[0][1] - l[1][1]) || 1, m = (l) => [(l[0][0] + l[1][0]) / 2, (l[0][1] + l[1][1]) / 2], a = m(was), b = m(now); V.x += b[0] - a[0]; V.y += b[1] - a[1]; zoom(d(now) / d(was), ...b); drag.far = true; return; }
    if (!drag.far && Math.hypot(q[0] - drag.q[0], q[1] - drag.q[1]) < 4) return; if (!drag.far) { drag.far = true; drag.x = V.x; drag.y = V.y; drag.q = q; } V.x = drag.x + q[0] - drag.q[0]; V.y = drag.y + q[1] - drag.q[1]; place();
  });
  const up = (e) => { if (!fingers.delete(e.pointerId)) return; if (fingers.size) { const [q] = fingers.values(); drag = { q, x: V.x, y: V.y, far: true }; return; } const d = drag; drag = null; if (!d.far && e.type === 'pointerup') tap(...from(e)); };
  box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
  box.addEventListener('wheel', (e) => { e.preventDefault(); zoom(Math.exp(-e.deltaY * (e.deltaMode ? .05 : e.ctrlKey ? .01 : .0018)), ...from(e)); }, { passive: false });
  new ResizeObserver(() => { if (!box.clientWidth) return; V.free ? place() : fitIn(); }).observe(box);
  return { V, at, to, zoom, fit: fitIn, show, svg, img, sync: H.sync, focus: H.focus, open: (url, w, h) => { V.w = w; V.h = h; img.src = url; img.width = w; img.height = h; fitIn(); return img.decode().catch(() => {}); } };
}
