// Makes samples/declaration.json, what the example (../learn/) brings along: what the model made of its table, its recording
// and its searches. Everything comes from the real page with the real model, so it needs a connection and some minutes. From
// the tools folder:
//   python3 -m http.server 8790 &  then  node embedscape/tests/record.cjs
// MODELS=folder takes the model from <folder>/<model id>/ instead of Hugging Face.
const fs = require('fs'), path = require('path'), http = require('http'), { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:8790', DIR = path.join(__dirname, '../samples'), OUT = path.join(DIR, 'declaration.json');
const FILES = ['declaration.csv', 'declaration-spanish.mp3'], SEARCHES = ['who may marry', 'football match', 'the police read my letters', 'privacy of letters and calls']; // as in learn/steps/embedscape.js
(async () => {
  const srv = http.createServer((q, r) => { // the page asks for parts of the large files
    const f = path.join(process.env.MODELS || '', path.normalize(decodeURIComponent(q.url))), head = { 'access-control-allow-origin': '*', 'access-control-expose-headers': '*', 'access-control-allow-headers': '*', 'cross-origin-resource-policy': 'cross-origin' };
    if (!fs.existsSync(f)) { r.writeHead(q.method === 'OPTIONS' ? 204 : 404, head); return r.end(); } const n = fs.statSync(f).size, m = /^bytes=(\d+)-(\d*)$/.exec(q.headers.range || ''), a = m ? +m[1] : 0, z = m?.[2] ? +m[2] : n - 1;
    r.writeHead(m ? 206 : 200, { ...head, 'content-length': z - a + 1, ...(m && { 'content-range': `bytes ${a}-${z}/${n}` }) }); fs.createReadStream(f, { start: a, end: z }).pipe(r);
  }).listen(0, '127.0.0.1'); await new Promise((ok) => srv.on('listening', ok));
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1360, height: 900 } }), p = await ctx.newPage(); p.setDefaultTimeout(0); p.on('pageerror', (e) => console.log('error', e.message));
  if (process.env.MODELS) await ctx.route('https://huggingface.co/**', (r) => { const m = r.request().url().match(/co\/(.+?)\/resolve\/[^/]+\/([^?]+)/); return r.fulfill({ status: 302, headers: { location: `http://127.0.0.1:${srv.address().port}/${m[1]}/${m[2]}`, 'access-control-allow-origin': '*' } }); });
  await p.route('**/samples/declaration.json', (r) => r.abort()); // so that nothing is taken from the last time
  await p.goto(`${BASE}/embedscape/?learn`); await p.waitForFunction(() => window.kitLearn); const t = Date.now(), iv = setInterval(async () => console.log(`${Math.round((Date.now() - t) / 1000)} s`, await p.textContent('#progText').catch(() => '')), 20000);
  await p.evaluate(async (names) => { const l = []; for (const n of names) l.push(new File([await (await fetch(`./samples/${n}`)).blob()], n)); await kitLearn.fill(l); }, FILES); clearInterval(iv); console.log(await p.textContent('#headline')); if (await p.isHidden('#scr-work')) throw new Error(await p.textContent('#progText'));
  for (const q of SEARCHES) { await p.fill('#q', q); await p.click('#qForm button'); await p.waitForFunction((q) => kitLearn.S.qtext === q, q); }
  const got = await p.evaluate(async () => {
    const l = [...await kitLearn.brought()].filter(([k]) => typeof k === 'string'), dim = l[0][1].length, a = new Float32Array(l.length * dim); l.forEach(([, v], i) => a.set(v, i * dim));
    let s = ''; const u = new Uint8Array(a.buffer); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return { dim, keys: l.map(([k]) => k), vectors: btoa(s) };
  });
  const { MODEL, REVISION } = await import('../model.js');
  fs.writeFileSync(OUT, JSON.stringify({ about: 'Made by tests/record.cjs with the tool itself. keys: the first 16 digits of the SHA-256 of a text, or the SHA-256 of a recording and the second where its part begins. vectors: 32-bit numbers in base64.', model: MODEL, revision: REVISION, made: new Date().toISOString().slice(0, 10), ...got }, null, 1)); console.log(got.keys.length, 'vectors,', fs.statSync(OUT).size, 'bytes');
  await b.close(); srv.closeAllConnections(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
