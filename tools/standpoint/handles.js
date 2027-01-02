// Spots that can be dragged, or moved with the arrow keys, drawn over the photo and over the map.
const NS = 'http://www.w3.org/2000/svg', REACH = matchMedia('(pointer: coarse)').matches ? 22 : 13, FONT = 'font-family="Public Sans,system-ui,sans-serif" font-weight="800" text-anchor="middle"';
const AIM = [['#0f1720', 5.4], ['#ffe26a', 2.6]].map(([c, w]) => `<g fill="none" stroke="${c}" stroke-width="${w}"><circle r="19"/><path d="M0-19V-9M0 19V9M-19 0H-9M19 0H9"/></g>`).join(''); // the mark that counts now. Its middle stays open, so that the spot can be seen
export const LOOK = {
  pin: (h) => `${h.on ? AIM : `<circle r="6.5" fill="none" stroke="#fff" stroke-width="5"/><circle r="6.5" fill="none" stroke="${h.odd ? '#9a5200' : '#1747a6'}" stroke-width="2.6"/><circle r="1.4" fill="${h.odd ? '#9a5200' : '#1747a6'}"/>`}<g transform="translate(${h.tag || '0 -21'})"><circle r="11" fill="${h.odd ? '#9a5200' : '#1747a6'}" stroke="#fff" stroke-width="1.6"/><text y="4.6" font-size="13" fill="#fff" ${FONT}>${h.text}</text></g>`,
  dot: (h) => `<circle r="4" fill="${h.odd ? '#9a5200' : '#1747a6'}" stroke="#fff" stroke-width="1.8"/>`,
  wait: (h) => `${AIM}<g transform="translate(0 -31)"><circle r="11" fill="#0f1720" stroke="#fff" stroke-width="1.6"/><text y="4.6" font-size="13" fill="#fff" ${FONT}>${h.text}</text></g>`,
  top: () => `<rect x="-6" y="-6" width="12" height="12" fill="#ffe26a" stroke="#0f1720" stroke-width="2"/>`,
  pull: () => `<path d="M0-13 7-3H2.5V8h-5V-3H-7Z" fill="#ffe26a" stroke="#0f1720" stroke-width="1.8" stroke-linejoin="round"/>`,
  end: () => `<circle r="7" fill="#fff" stroke="#c8102e" stroke-width="3"/><circle r="1.4" fill="#c8102e"/>`,
  bend: () => `<rect x="-4" y="-4" width="8" height="8" fill="#fff" stroke="#1747a6" stroke-width="2.2"/>`,
  left: (h) => h.loose ? `<circle r="5.4" fill="#fff" stroke="#1747a6" stroke-width="3"/>` : `<circle r="5.2" fill="#1747a6" stroke="#fff" stroke-width="2"/>`, // loose: a joint of a ready-made pose that nobody put in its place
  right: (h) => h.loose ? `<circle r="6.6" fill="#0f1720"/><circle r="4.4" fill="#fff" stroke="#6fd0ff" stroke-width="3"/>` : `<circle r="5.2" fill="#6fd0ff" stroke="#0f1720" stroke-width="1.6"/>`,
  nose: (h) => h.loose === false && h.made ? `<circle r="5.2" fill="#0f1720" stroke="#fff" stroke-width="2"/>` : `<circle r="5.2" fill="#fff" stroke="#1747a6" stroke-width="2.6"/>`,
  put: () => `<circle r="10" fill="#e8650a" stroke="#fff" stroke-width="2"/><path d="M0-6V6M-6 0H6M-2-4 0-6 2-4M-2 4 0 6 2 4M-4-2-6 0-4 2M4-2 6 0 4 2" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`,
  turn: () => `<circle r="10" fill="#fff" stroke="#e8650a" stroke-width="2.4"/><path d="M4.6-2.4A5 5 0 1 0 5 1.4M5-5.6V-2H1.5" fill="none" stroke="#e8650a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
  more: () => `<circle r="9" fill="#1747a6" stroke="#fff" stroke-width="1.8"/><path d="M-4.5 0H4.5M0-4.5V4.5" stroke="#fff" stroke-width="2.2"/>`,
  less: () => `<circle r="9" fill="#0f1720" stroke="#fff" stroke-width="1.8"/><path d="M-4.5 0H4.5" stroke="#fff" stroke-width="2.2"/>`
};
export function room() { // out of several places for a label, picks the one that covers the least of what is there already
  const used = [], over = (a) => used.reduce((s, b) => s + Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1])), 0);
  return { take(x, y, r) { used.push([x - r, y - r, x + r, y + r]); }, pick(l) { let k = 0, low = Infinity; l.forEach((b, i) => { const s = over(b) + i * .4; if (s < low) { low = s; k = i; } }); used.push(l[k]); return k; } };
}
// on: { from(event) -> [x, y] in the pane, start(), moved(handle), done(handle, went), beside(x, y, event), waits() -> a new mark is expected here }. sync(list) shows the spots:
// { id, look, text, label, at: [x, y], move(x, y), click(), remove(), loose, odd, on, tag, fixed: it has to be picked before it can be dragged, so that nobody moves it while moving the picture }
export function handles(svg, on) {
  const els = new Map(); let list = [], held = null; const layer = document.createElementNS(NS, 'g'); svg.append(layer);
  const make = (id) => {
    const g = document.createElementNS(NS, 'g'); g.setAttribute('class', 'h'); g.setAttribute('tabindex', 0); g.setAttribute('role', 'button'); g.dataset.id = id; layer.append(g); els.set(id, g);
    g.addEventListener('keydown', (e) => {
      const h = list.find(h => h.id === id), d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!h) return;
      if ((e.key === 'Delete' || e.key === 'Backspace') && h.remove) { e.preventDefault(); e.stopPropagation(); return h.remove(); } if ((e.key === 'Enter' || e.key === ' ') && h.click) { e.preventDefault(); e.stopPropagation(); return on.done(h, false); } if (!d || !h.move) return; e.preventDefault(); e.stopPropagation(); if (!e.repeat) on.start(); const s = e.shiftKey ? 8 : 1; h.move(h.at[0] + d[0] * s, h.at[1] + d[1] * s); on.moved(h);
    });
    g.addEventListener('keyup', (e) => { if (/^Arrow/.test(e.key)) on.done(list.find(h => h.id === id), true); }); return g;
  };
  return {
    sync(l) { list = l; for (const [id, g] of els) if (!l.some(h => h.id === id)) { g.remove(); els.delete(id); } for (const h of l) { const g = els.get(h.id) || make(h.id), s = `<circle r="${REACH}" fill="transparent"/>` + LOOK[h.look](h); g.setAttribute('transform', `translate(${h.at[0].toFixed(1)} ${h.at[1].toFixed(1)})`); g.setAttribute('aria-label', h.label); if (g.was !== s) g.innerHTML = g.was = s; g.classList.toggle('fixed', !!h.fixed); } },
    hit: (x, y) => { let k = null, r = 1; for (const h of list) for (const [a, b, s] of [[0, 0, 9], ...(h.look === 'pin' ? [[...(h.tag || '0 -21').split(' ').map(Number), 11.5]] : [])]) { const d = Math.hypot(h.at[0] + a - x, h.at[1] + b - y) / s; if (d < r) { r = d; k = h; } } return k; }, // the spot, or the number of a spot, that was clicked: as large as it is drawn
    near(x, y, r) { let k = null; for (const h of list) { const d = Math.hypot(h.at[0] - x, h.at[1] - y); if (h.move && !h.fixed && d < r) { r = d; k = h; } } return k; }, // the nearest, so that close neighbours stay reachable
    hold(h, e) { // follow the pointer until it is let go
      const s = on.from(e), a = [...h.at], id = e.pointerId; let went = false; held = h.id; els.get(h.id)?.focus({ preventScroll: true });
      const mv = (e) => { if (e.pointerId !== id) return; const q = on.from(e); if (!went && Math.hypot(q[0] - s[0], q[1] - s[1]) < 3) return; if (!went) { went = true; on.start(); } const n = list.find(x => x.id === held); if (n) { n.move(a[0] + q[0] - s[0], a[1] + q[1] - s[1]); on.moved(n); } };
      const up = (e) => { if (e.pointerId !== id) return; removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); const n = list.find(x => x.id === held); held = null; went || !n || !on.waits() && Math.hypot(n.at[0] - s[0], n.at[1] - s[1]) < 12 ? on.done(n, went) : on.beside(...s, e); }; // a tap beside a spot, or while a new mark is expected here, is a new mark
      addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    },
    now: (id) => list.find(h => h.id === id),
    focus: (id) => els.get(id)?.focus({ preventScroll: true })
  };
}
