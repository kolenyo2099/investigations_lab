// Text Reader: optical character recognition with Tesseract, in the browser. Each page keeps the picture, the
// words the reader was unsure of, and the text as a person corrected it.
const V = '6.0.1', TESS = `https://cdn.jsdelivr.net/npm/tesseract.js@${V}/dist/`, CORE = 'https://cdn.jsdelivr.net/npm/tesseract.js-core@6.0.0', PDFJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@6.2.108/build';
const LANGS = Object.fromEntries('eng English|ara Arabic|fas Persian|heb Hebrew|kur Kurdish (Latin)|ckb Kurdish (Sorani)|pus Pashto|urd Urdu|tur Turkish|rus Russian|ukr Ukrainian|bel Belarusian|spa Spanish|por Portuguese|fra French|deu German|ita Italian|nld Dutch|pol Polish|ron Romanian|ell Greek|hun Hungarian|ces Czech|slk Slovak|srp Serbian (Cyrillic)|srp_latn Serbian (Latin)|hrv Croatian|bos Bosnian|sqi Albanian|bul Bulgarian|mkd Macedonian|aze Azerbaijani|hye Armenian|kat Georgian|kaz Kazakh|uzb Uzbek|uig Uyghur|chi_sim Chinese (simplified)|chi_tra Chinese (traditional)|jpn Japanese|kor Korean|vie Vietnamese|tha Thai|mya Burmese|khm Khmer|lao Lao|ind Indonesian|msa Malay|tgl Tagalog|hin Hindi|ben Bengali|pan Punjabi|guj Gujarati|mar Marathi|nep Nepali|sin Sinhala|tam Tamil|tel Telugu|kan Kannada|mal Malayalam|amh Amharic|tir Tigrinya|swa Swahili|yor Yoruba|afr Afrikaans|hat Haitian Creole|que Quechua|syr Syriac|yid Yiddish|bod Tibetan|swe Swedish|nor Norwegian|dan Danish|fin Finnish|est Estonian|lav Latvian|lit Lithuanian'.split('|').map(x => [x.slice(0, x.indexOf(' ')), x.slice(x.indexOf(' ') + 1)]));
const UNSURE = 70, MAX = 3200, $ = (s) => document.querySelector(s);
let pages = [], cur = null, worker = null, workerFor = '', busy = false, stopped = false, unsaved = false, nextId = 1;
const plural = (n, a, b = a + 's') => `${n.toLocaleString('en-US')} ${n === 1 ? a : b}`;
const status = (t) => { $('#status').textContent = t; }, msg = (t) => { $('#msg').textContent = t; $('#msg').hidden = !t; };
const bar = (f) => { $('#prog').hidden = f == null; $('#prog i').style.width = `${Math.round((f || 0) * 100)}%`; };
const show = (n) => { $('#scr-in').hidden = n !== 'in'; $('#scr-work').hidden = $('#more').hidden = n === 'in'; };
const isPdf = (f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name);

// ---------------------------------------------------------------- bringing in
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });
const small = (c) => { const s = Math.min(1, 320 / Math.max(c.width, c.height)), t = canvas(c.width * s, c.height * s); t.getContext('2d').drawImage(c, 0, 0, t.width, t.height); return t.toDataURL('image/jpeg', .75); };
const add = (file, name, page, draw) => pages.push({ id: nextId++, file, name, page, draw, turn: 0, part: null, text: '', machine: '', words: [], conf: null, langs: '', thumb: null });
async function bring(list) {
  msg(''); const bad = [], before = pages.length;
  for (const f of list) try {
    if (isPdf(f)) {
      const pdfjs = await import(`${PDFJS}/pdf.min.mjs`); pdfjs.GlobalWorkerOptions.workerSrc = `${PDFJS}/pdf.worker.min.mjs`;
      const pdf = await pdfjs.getDocument({ data: await f.arrayBuffer() }).promise;
      // Pages are drawn when they are needed, so a long scan does not fill the memory.
      for (let i = 1; i <= pdf.numPages; i++) add(f, f.name, i, async () => { const p = await pdf.getPage(i), v0 = p.getViewport({ scale: 1 }), v = p.getViewport({ scale: Math.min(3, MAX / Math.max(v0.width, v0.height)) }), c = canvas(v.width, v.height); await p.render({ canvasContext: c.getContext('2d'), viewport: v, canvas: c }).promise; return c; });
    } else {
      (await createImageBitmap(f)).close();
      add(f, f.name, null, async () => { const b = await createImageBitmap(f), s = Math.min(1, MAX / Math.max(b.width, b.height)), c = canvas(b.width * s, b.height * s); c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); b.close(); return c; });
    }
  } catch (e) { console.error(e); bad.push(f.name); }
  if (bad.length) { msg(`${bad.join(', ')} could not be opened. The tool takes images and PDFs.`); status($('#msg').textContent); }
  if (pages.length > before) { show('work'); await open(pages[before]); }
}
async function picture(p) {
  let c = await p.draw();
  if (p.turn) { const side = p.turn % 180, t = canvas(side ? c.height : c.width, side ? c.width : c.height), x = t.getContext('2d'); x.translate(t.width / 2, t.height / 2); x.rotate(p.turn * Math.PI / 180); x.drawImage(c, -c.width / 2, -c.height / 2); c = t; }
  p.w = c.width; p.h = c.height; p.thumb = small(c); return c;
}

// ---------------------------------------------------------------- showing
async function open(p) {
  cur = p; const c = await picture(p); if (cur !== p) return;
  const v = $('#cv'); v.width = c.width; v.height = c.height; v.getContext('2d').drawImage(c, 0, 0);
  render();
}
function render() {
  const p = cur; if (!p) return;
  $('#count').textContent = pages.length;
  $('#pages').replaceChildren(...pages.map(q => { const b = document.createElement('button'); b.type = 'button'; b.className = 'pg'; b.setAttribute('aria-current', q === p); const i = document.createElement(q.thumb ? 'img' : 'span'); if (q.thumb) { i.src = q.thumb; i.alt = ''; } const s = document.createElement('span'), d = document.createElement('small'); s.textContent = q.page ? `${q.name}, page ${q.page}` : q.name; d.textContent = q.conf == null ? 'Not read yet' : `${plural(q.text.split(/\s+/).filter(Boolean).length, 'word')}${q.text !== q.machine ? ', corrected' : ''}`; s.append(d); b.append(i, s); b.onclick = () => { if (!busy) open(q); }; return b; }));
  const o = $('#ov'); o.setAttribute('viewBox', `0 0 ${p.w} ${p.h}`); o.replaceChildren();
  const rect = (x0, y0, x1, y1, cls) => { const r = document.createElementNS('http://www.w3.org/2000/svg', 'rect'); for (const [k, v] of Object.entries({ x: x0, y: y0, width: x1 - x0, height: y1 - y0 })) r.setAttribute(k, v); if (cls) r.setAttribute('class', cls); o.append(r); };
  for (const w of p.words) if (w.c < UNSURE) rect(...w.b); if (p.part) rect(...p.part, 'part');
  $('#whole').hidden = !p.part; const t = $('#text'); if (t.value !== p.text) t.value = p.text; t.readOnly = p.conf == null || busy;
  const un = p.words.filter(w => w.c < UNSURE).length;
  $('#tsub').textContent = p.conf == null ? 'Not read yet.' : p.text ? 'Correct it here while you look at the picture.' : 'No text was found.';
  $('#headline').textContent = p.conf == null ? 'Choose the languages, then read the page.' : !p.machine ? 'No text was found. Try turning the picture, drawing a box around the text, or another language.' : `${plural(p.words.length, 'word')} read in ${p.langs}${un ? `. The reader was unsure of ${un.toLocaleString('en-US')}; they are marked on the picture` : ''}. It can also be sure and wrong, so check every name, number and date.`;
  const any = pages.some(q => q.text); $('#save').disabled = !any; $('#toTr').disabled = !p.text; $('#toRag').disabled = !any;
  $('#read').disabled = $('#readAll').disabled = $('#turn').disabled = busy; $('#stop').hidden = !busy; $('#readAll').hidden = pages.length < 2; $('#read').textContent = p.part ? 'Read this part' : p.conf == null ? 'Read this page' : 'Read this page again';
}

// ---------------------------------------------------------------- reading
async function reader() {
  const langs = [...new Set([$('#l1').value, $('#l2').value].filter(Boolean))], id = langs.join('+');
  if (worker && workerFor === id) return worker;
  await worker?.terminate(); worker = null; status('Loading the reader. A new language is downloaded once and then kept in this browser.');
  const T = (await import(TESS + 'tesseract.esm.min.js')).default; let failed = null;
  worker = await Promise.race([T.createWorker(langs, 1, { workerPath: TESS + 'worker.min.js', corePath: CORE, logger: (m) => { if (m.status === 'recognizing text') bar(m.progress); }, errorHandler: (e) => { failed?.(new Error(String(e?.message || e))); } }), new Promise((_, no) => { failed = no; })]);
  workerFor = id; return worker;
}
async function read(list) {
  if (busy) return; busy = true; stopped = false; render(); let n = 0;
  try {
    for (const p of list) {
      if (stopped) break;
      if (p.conf != null && p.text !== p.machine && !confirm(`You corrected the text of ${p.page ? `page ${p.page}` : p.name}. Read it again and lose the corrections?`)) continue;
      const w = await reader(); if (cur !== p) await open(p); status(list.length > 1 ? `Reading ${n + 1} of ${list.length}.` : 'Reading.'); bar(0);
      const c = await picture(p), b = p.part, opt = b ? { rectangle: { left: Math.round(b[0]), top: Math.round(b[1]), width: Math.round(b[2] - b[0]), height: Math.round(b[3] - b[1]) } } : {};
      const { data } = await w.recognize(c, opt, { text: true, blocks: true });
      p.words = (data.blocks || []).flatMap(k => k.paragraphs).flatMap(k => k.lines).flatMap(k => k.words).map(k => ({ c: k.confidence, b: [k.bbox.x0, k.bbox.y0, k.bbox.x1, k.bbox.y1] }));
      p.text = p.machine = (data.text || '').replace(/[ \t]+\n/g, '\n').trim(); p.conf = data.confidence; p.langs = workerFor.split('+').map(l => LANGS[l]).join(' and '); n++; unsaved = false; render();
    }
    status(stopped ? 'Stopped.' : 'Finished.');
  } catch (e) { console.error(e); worker = null; workerFor = ''; status(stopped ? 'Stopped.' : `Reading failed: ${/fetch|network|load/i.test(e.message) ? 'the reader or the language could not be downloaded. Check that cdn.jsdelivr.net can be reached.' : e.message}`); }
  busy = false; bar(null); render();
}

// ---------------------------------------------------------------- using the text
const line = (p) => p.text !== p.machine ? 'Corrected by a person.' : 'Machine reading; check it against the picture.';
const whole = () => pages.filter(p => p.text).map(p => `[${p.page ? `${p.name}, page ${p.page}` : p.name}. ${line(p)}]\n${p.text}`).join('\n\n');
const base = () => (cur?.name || 'text').replace(/\.[^.]+$/, '');
$('#save').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([`Text read from pictures with the Investigations Lab Text Reader (Tesseract), ${new Date().toISOString().slice(0, 10)}.\n\n${whole()}\n`], { type: 'text/plain;charset=utf-8' })); a.download = `${base()}.txt`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); unsaved = false; };
const pass = (to, text) => window.KitBar ? KitBar.send(to, new File([text], `${base()}.txt`, { type: 'text/plain' })) : status('This browser cannot pass text between tools. Download it instead.');
$('#toTr').onclick = () => pass('translate', cur.text); $('#toRag').onclick = () => pass('b-rag', whole());
window.kitCase = {
  offer: () => { unsaved = false; return pages.filter(p => p.text).map(p => { const s = $('#text'), sel = p === cur && document.activeElement !== document.body ? s.value.slice(s.selectionStart, s.selectionEnd).trim() : '', t = sel || p.text; return { key: sel ? null : `ocr:${p.name}:${p.file.size}:${p.page || 1}`, title: `“${t.replace(/\s+/g, ' ')}”`.slice(0, 180), text: `${t}\n\n${line(p)}`, kind: 'passage', at: p.page ? { page: p.page } : null, thumb: p.thumb, source: { file: p.file }, made: { by: 'Text Reader (Tesseract)' }, pick: p === cur || pages.length < 10 }; }); },
  file: () => cur?.file || null
};

// ---------------------------------------------------------------- wiring
for (const [id, none] of [['#l1', ''], ['#l2', 'No second language']]) $(id).append(...(none ? [new Option(none, '')] : []), ...Object.entries(LANGS).sort((a, b) => a[1].localeCompare(b[1])).map(([k, v]) => new Option(v, k)));
$('#l1').value = 'eng';
$('#pick').onclick = $('#more').onclick = () => $('#file').click(); $('#brand').onclick = () => { if (!busy) show('in'); };
$('#file').onchange = (e) => { const l = [...e.target.files]; e.target.value = ''; if (l.length && !busy) bring(l); };
$('#read').onclick = () => read([cur]); $('#readAll').onclick = () => read(pages);
$('#stop').onclick = async () => { stopped = true; status('Stopping after this page.'); };
$('#turn').onclick = () => { cur.turn = (cur.turn + 90) % 360; cur.part = null; cur.words = []; open(cur); };
$('#whole').onclick = () => { cur.part = null; render(); };
$('#text').oninput = () => { cur.text = $('#text').value; unsaved = true; }; $('#text').onchange = render;
$('#view').addEventListener('pointerdown', (e) => {
  if (busy || !cur) return; const r = $('#cv').getBoundingClientRect(), at = (q) => [Math.min(1, Math.max(0, (q.clientX - r.left) / r.width)) * cur.w, Math.min(1, Math.max(0, (q.clientY - r.top) / r.height)) * cur.h], [x, y] = at(e), old = cur.part;
  e.preventDefault(); $('#view').setPointerCapture(e.pointerId);
  const move = (q) => { const [a, b] = at(q); cur.part = [Math.min(x, a), Math.min(y, b), Math.max(x, a), Math.max(y, b)]; render(); };
  const up = () => { $('#view').removeEventListener('pointermove', move); if (cur.part !== old && (cur.part[2] - cur.part[0] < 12 || cur.part[3] - cur.part[1] < 12)) cur.part = old; render(); };
  $('#view').addEventListener('pointermove', move); $('#view').addEventListener('pointerup', up, { once: true }); $('#view').addEventListener('pointercancel', up, { once: true });
});
$('#sample').onclick = () => { const c = canvas(1000, 520), x = c.getContext('2d'); x.fillStyle = '#f7f4ec'; x.fillRect(0, 0, 1000, 520); x.fillStyle = '#1b1b1b'; ['NOTICE No. 214', 'The road between the bridge and the market', 'will be closed from 5 March 2024, 06:00,', 'until further notice.', 'Residents must carry their permits.'].forEach((t, i) => { x.font = i ? '34px Georgia, serif' : 'bold 44px Georgia, serif'; x.fillText(t, 60, 100 + i * 80); }); c.toBlob(b => bring([new File([b], 'sample-notice.png', { type: 'image/png' })])); };
let drags = 0;
addEventListener('dragenter', () => { if (++drags === 1) document.body.classList.add('dragging'); }); addEventListener('dragleave', () => { if (--drags <= 0) { drags = 0; document.body.classList.remove('dragging'); } });
addEventListener('dragover', e => e.preventDefault()); addEventListener('drop', e => { e.preventDefault(); drags = 0; document.body.classList.remove('dragging'); const l = [...e.dataTransfer.files]; if (l.length && !busy) bring(l); });
addEventListener('paste', e => { if (e.target.closest?.('textarea')) return; const l = [...e.clipboardData.files]; if (l.length && !busy) bring(l); });
addEventListener('beforeunload', e => { if (unsaved && pages.some(p => p.text !== p.machine)) e.preventDefault(); });
