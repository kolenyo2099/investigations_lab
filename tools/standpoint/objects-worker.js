// Beside the page: where an object or a person stands and how sure that is, and reading 3D files
import { match, spreading, put, onFeet } from './objects.js';
import { fitted, making } from './fit.js';
import { lighter } from './surface.js';
import { figure, figurine, swaying, statue } from './figure.js';
import { readGlb } from './glb.js';
function file({ buffer }) { // a 3D file as a shape on its feet, as large as the shapes that the model gives. size: what the file says, front to back, side to side, and height
  let m = readGlb(buffer); if (m.tri.length > 3e5) m = lighter(m, 110); const box = [0, 1, 2].map(c => { let a = Infinity, b = -Infinity; for (let i = c; i < m.at.length; i += 3) { a = Math.min(a, m.at[i]); b = Math.max(b, m.at[i]); } return b - a; }), k = 1.2 / Math.max(...box); if (!(k < Infinity)) throw new Error('There is no shape in this file.');
  let full = 0; const { at: P, tri: T } = m; for (let i = 0; i < T.length; i += 3) { const [a, b, c] = [3 * T[i], 3 * T[i + 1], 3 * T[i + 2]]; full += P[a] * (P[b + 1] * P[c + 2] - P[b + 2] * P[c + 1]) + P[a + 1] * (P[b + 2] * P[c] - P[b] * P[c + 2]) + P[a + 2] * (P[b] * P[c + 1] - P[b + 1] * P[c]); } if (full < 0) for (let i = 0; i < T.length; i += 3) [T[i + 1], T[i + 2]] = [T[i + 2], T[i + 1]]; // inside out
  const { at, tri } = onFeet({ at: m.at.map(v => v * k), tri: m.tri }, [0, 0, 1]); return { at, tri, size: box };
}
const DO = { match: (o) => match(o.a, o.im, o.shape, o.line, o.view, o.way), put: (o) => put(o.a.p, o.im, o.shape, o.q), ready: (o) => fitted(o.a, o.im, o.kind, o.line, o.given, o.way), figure: (o) => figure(o.a.p, o.im, o.pose, o.free), statue: (o) => statue(o.im, o.pose, o.lies), body: (o) => figurine(o), file };
const SLOW = { spread: (o) => spreading(o.a, o.im, o.shape, o.line, o.view, o.q, o.known), sure: (o) => making(o.a, o.im, o.kind, o.line, o.given, o.m), sways: (o) => swaying(o.a, o.im, o.pose, o.m, o.free) }; // for every camera that is possible, which takes seconds: everything else goes first, and what nobody needs any more stops
const gone = new Set(), pause = () => new Promise(ok => setTimeout(ok)), slowly = async (n, steps) => { let t = performance.now(); for (;;) { if (gone.delete(n)) return null; const s = steps.next(); if (s.done) return s.value; if (performance.now() - t > 30) { await pause(); t = performance.now(); } } };
let turn = Promise.resolve(), late = turn; onmessage = ({ data: { n, what, of, drop } }) => { if (drop) return gone.add(drop); const go = async () => { try { postMessage({ n, out: await (SLOW[what] ? slowly(n, SLOW[what](of)) : DO[what](of)) }); } catch (e) { postMessage({ n, error: e.message }); } }; if (SLOW[what]) late = late.then(go); else turn = turn.then(go); };
