// Makes samples/known.json, what the example (../learn/) brings along: what the models made of its photos, its film and its
// words, and where the object detector drew boxes. Everything comes from the real page with the real models, so it needs a
// connection and some minutes. From the tools folder:
//   python3 -m http.server 8790 &  then  node jepajepa/tests/record.cjs
// MODELS=folder takes the models from <folder>/<model id>/ instead of Hugging Face.
const fs = require('fs'), path = require('path'), http = require('http'), { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:8790', DIR = path.join(__dirname, '../samples'), OUT = path.join(DIR, 'known.json');
const PHOTOS = fs.readdirSync(DIR).filter((f) => f.endsWith('.jpg') && f !== 'posted-again.jpg'), FILM = path.join(DIR, '../../same-same/samples/newsreel-1956.mp4'); // as in learn/steps/jepajepa.js
const WORDS = ['yellow vest', 'soldiers'], DETECT = 'yellow vest';
(async () => {
  const srv = http.createServer((q, r) => { // the page asks for parts of the large files
    const f = path.join(process.env.MODELS || '', path.normalize(decodeURIComponent(q.url))), head = { 'access-control-allow-origin': '*', 'access-control-expose-headers': '*', 'access-control-allow-headers': '*', 'cross-origin-resource-policy': 'cross-origin' };
    if (!fs.existsSync(f)) { r.writeHead(q.method === 'OPTIONS' ? 204 : 404, head); return r.end(); } const n = fs.statSync(f).size, m = /^bytes=(\d+)-(\d*)$/.exec(q.headers.range || ''), a = m ? +m[1] : 0, z = m?.[2] ? +m[2] : n - 1;
    r.writeHead(m ? 206 : 200, { ...head, 'content-length': z - a + 1, ...(m && { 'content-range': `bytes ${a}-${z}/${n}` }) }); fs.createReadStream(f, { start: a, end: z }).pipe(r);
  }).listen(0, '127.0.0.1'); await new Promise((ok) => srv.on('listening', ok));
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1360, height: 900 } }), p = await ctx.newPage(); p.setDefaultTimeout(0); p.on('pageerror', (e) => console.log('error', e.message));
  if (process.env.MODELS) await ctx.route('https://huggingface.co/**', (r) => { const m = r.request().url().match(/co\/(.+?)\/resolve\/[^/]+\/([^?]+)/); return r.fulfill({ status: 302, headers: { location: `http://127.0.0.1:${srv.address().port}/${m[1]}/${m[2]}`, 'access-control-allow-origin': '*' } }); });
  await p.route('**/samples/known.json', (r) => r.abort()); // so that nothing is taken from the last time
  await p.goto(`${BASE}/jepajepa/?learn`); await p.waitForFunction(() => window.kitLearn); const t = Date.now(), say = (...a) => console.log(`${Math.round((Date.now() - t) / 1000)} s`, ...a), iv = setInterval(async () => say(await p.textContent('#ws-text').catch(() => '') || await p.textContent('#prog-text').catch(() => '')), 20000);
  await p.setInputFiles('#file', PHOTOS.map((f) => path.join(DIR, f))); await p.waitForSelector('#rev-go'); await p.setInputFiles('#file', FILM); await p.waitForFunction((n) => !document.querySelector('#scr-review').hidden && kitLearn.items.length > n, PHOTOS.length); say(await p.innerText('.checks')); await p.click('#rev-go');
  await p.setInputFiles('#qfile', path.join(DIR, 'posted-again.jpg')); await p.waitForFunction(() => kitLearn.search?.kind === 'image');
  for (const q of WORDS) {
    await p.fill('#tq', q); await p.click('#s-go'); await p.waitForFunction((q) => kitLearn.search?.q === q, q);
    if (q === DETECT) { await p.click('[data-detect]'); await p.waitForFunction(() => kitLearn.search.detected || !document.querySelector('#notice').hidden); const no = await p.textContent('#notice'); if (no) throw new Error(no); }
  }
  clearInterval(iv);
  const got = await p.evaluate(async () => {
    const { vecs, boxes } = await kitLearn.known(), l = [...vecs], dim = l[0][1].length, a = new Float32Array(l.length * dim); l.forEach(([, v], i) => a.set(v, i * dim));
    let s = ''; const u = new Uint8Array(a.buffer); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return { keys: l.map(([k]) => k), vectors: btoa(s), boxes: Object.fromEntries(boxes) };
  });
  const src = fs.readFileSync(path.join(__dirname, '../app.js'), 'utf8'), [m, d] = [/const MODEL = \{ id: '(.+?)', revision: '(.+?)'/, /const DETECTOR = \{ id: '(.+?)', revision: '(.+?)'/].map((r) => src.match(r).slice(1).join(' '));
  fs.writeFileSync(OUT, JSON.stringify({ about: 'Made by tests/record.cjs with the tool itself. keys: the SHA-256 of a photo, or of a film and the number of the frame, or the words of a search. vectors: 768 numbers each, 32 bit, in base64. boxes: what the object detector found in a picture for some words.', model: m, detector: d, made: new Date().toISOString().slice(0, 10), ...got }, null, 1)); say(got.keys.length, 'vectors,', Object.keys(got.boxes).length, 'pictures checked by the detector,', fs.statSync(OUT).size, 'bytes');
  await b.close(); srv.closeAllConnections(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
