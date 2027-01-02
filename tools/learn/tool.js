// The tool in the frame: how the guide and the examples find things in it, and use it in a person's place.
export const frame = document.querySelector('iframe'), win = frame.contentWindow, way = { quick: false, alone: false, still: matchMedia('(prefers-reduced-motion: reduce)').matches, move() {}, async point() {} }; // quick: get there fast. alone: no step is going on, the person looks around. move: takes the pointer along, point: lets it go somewhere and press

export const sleep = (ms) => new Promise(ok => setTimeout(ok, ms));
export async function until(fn, ms = 1e9) { // waits until fn() is true. false: it never was within that time
  for (const t = performance.now(); ;) { try { if (await fn()) return true; } catch { /* not yet */ } if (performance.now() - t > ms) return false; await sleep(50); }
}
export const seen = (e) => !!e?.isConnected && e.getClientRects().length > 0;
export const all = (s, r = win.document) => [...r.querySelectorAll(s)];
export const $ = (s, r = win.document) => r.querySelector(s);
export const find = (s) => typeof s === 'function' ? s() : typeof s === 'string' ? all(s).find(seen) || null : s || null; // the first one that can be seen
export const named = (text, s = 'button,a,summary,label') => () => all(s).find(b => seen(b) && (text instanceof RegExp ? text.test(b.textContent.trim()) : b.textContent.trim() === text)) || null; // a button by what is written on it

// Saving what the tool found to a case. The practice case is kept apart from people's own (shared/case-core.js)
export const strip = () => $('.kit-context'); export const box = () => all('body>div').map(d => d.shadowRoot?.querySelector('dialog')).find(Boolean); // its dialog
export async function practice() { // opens the practice case
  await until(() => win.KitBar, 10000); const K = win.KitCase, word = 'this is only for practice'; await K.ready; if (!K.current) { const l = (await K.list()).find(c => c.label === 'Practice case'); await (l ? K.unlock(l.id, word) : K.create('Practice case', word)); }
  strip().dataset.shown = 1; strip().style.display = 'flex';
}
export const toCase = (h = '', more = {}) => [ // the steps for it, for the end of an example. h: what is offered there
  { t: 'Click <b>Save to case</b>.', h: 'A case keeps what every tool found in one place, encrypted, in this browser. A practice case is open here. Your own cases are not touched.', at: () => all('.kit-context button').find(b => b.textContent === 'Save to case'), before: practice, done: () => box()?.open, ...more },
  { t: 'Choose what to keep, then click <b>Save</b>.', h: `${h} Below you can add who or what it concerns, and a note.`.trim(), at: () => box()?.querySelector('footer .pri'), also: [() => box()?.querySelector('.b')], slow: 'Working out the fingerprint of the file.', done: () => !box()?.open },
  { t: 'It is in the case now, as a <b>lead</b>.', h: 'In the Case file you mark a lead as checked once you have checked it, and say how. The Case file has an example of its own.', at: strip, look: true }
];

// Using it. What the page hears is what it would hear from a person.
export function put(e, v) {
  e = find(e); const own = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e), 'value'); own?.set ? own.set.call(e, v) : e.value = v;
  e.dispatchEvent(new win.Event('input', { bubbles: true })); if (e.tagName === 'SELECT' || e.type === 'range') e.dispatchEvent(new win.Event('change', { bubbles: true }));
}
export async function type(e, text) { // letter by letter, so that everyone can follow, and several at once where the tool takes long over each
  e = find(e); e.focus({ preventScroll: true }); const t = performance.now(), ms = Math.min(40, 1300 / text.length);
  if (way.quick || way.still) put(e, text); else for (let i = 0; i < text.length; await sleep(ms)) { i = Math.min(text.length, Math.max(i + 1, Math.floor((performance.now() - t) / ms))); put(e, text.slice(0, i)); } e.dispatchEvent(new win.Event('change', { bubbles: true }));
}
export async function file(url, name, kind) { const r = await fetch(new URL(url, win.location.href)); if (!r.ok) throw new Error(`${url} could not be loaded`); const b = await r.blob(); return new win.File([b], name || url.split('/').pop(), { type: kind || b.type }); }
export function give(input, files) { const d = new win.DataTransfer(), e = find(input) || $(input); for (const f of [files].flat()) d.items.add(f); e.files = d.files; e.dispatchEvent(new win.Event('input', { bubbles: true })); e.dispatchEvent(new win.Event('change', { bubbles: true })); } // files, as if a person had chosen them
export function drop(e, files) { const d = new win.DataTransfer(); for (const f of [files].flat()) d.items.add(f); for (const k of ['dragenter', 'dragover', 'drop']) find(e).dispatchEvent(new win.DragEvent(k, { bubbles: true, cancelable: true, dataTransfer: d })); }
export function mouse(e, kind, x, y, more) { e.dispatchEvent(new win[/^pointer/.test(kind) ? 'PointerEvent' : 'MouseEvent'](kind, { bubbles: true, cancelable: true, composed: true, view: win, clientX: x, clientY: y, button: 0, buttons: /down$|move$/.test(kind) ? 1 : 0, detail: 1, pointerId: 1, pointerType: 'mouse', isPrimary: true, ...more })); }
export function clickAt([x, y], e = win.document.elementFromPoint(x, y)) { for (const k of ['pointermove', 'mousemove']) mouse(e, k, x, y, { buttons: 0 }); for (const k of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) mouse(e, k, x, y); }
export async function drag([x0, y0], to, e = win.document.elementFromPoint(x0, y0), ms = 900) { // slowly from one spot to the other. to: [x, y], or a function that returns it, as the page may shift on the way
  const both = (kind, x, y) => { mouse(e, `pointer${kind}`, x, y); mouse(e, `mouse${kind}`, x, y); }, goal = () => typeof to === 'function' ? to() : to, n = way.quick || way.still ? 4 : Math.round(ms / 16), all = win.Element.prototype, hold = all.setPointerCapture; all.setPointerCapture = () => {}; // there is no real pointer that could be held
  try {
    both('down', x0, y0); for (let i = 1; i <= n + 1; i++) { const t = Math.min(1, i / n), s = t * t * (3 - 2 * t), [x1, y1] = goal(), x = x0 + (x1 - x0) * s, y = y0 + (y1 - y0) * s; both('move', x, y); way.move(x, y); await new Promise(requestAnimationFrame); } both('up', ...goal());
  } finally { all.setPointerCapture = hold; }
}
