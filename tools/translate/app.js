import { digits, lacks, letters, UNSURE } from './text.js';
const $ = s => document.querySelector(s);

const PDFJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@6.2.108/build';
const MAMMOTH = 'https://cdn.jsdelivr.net/npm/mammoth@1.12.1/mammoth.browser.min.js';
// The step-by-step example (learn/?translate) keeps its settings apart from the person's own and starts afresh each time.
const LEARN = new URLSearchParams(location.search).has('learn');
const [MODEL_KEY, HISTORY_KEY, HISTORY_ON_KEY] = ['hrc_model', 'hrc_translate_history', 'hrc_translate_history_on'].map(k => LEARN ? `${k}_learn` : k);
if (LEARN) for (const k of [MODEL_KEY, HISTORY_KEY, HISTORY_ON_KEY]) localStorage.removeItem(k);

const MODELS = {
  nllb: { label: 'NLLB-200', defaults: { src: 'fra_Latn', tgt: 'eng_Latn' } },
  gemma: { label: 'TranslateGemma 4B', defaults: { src: 'fr_FR', tgt: 'en' } },
};

// ponytail: rough split. NLLB codes outside this set had well under a million
// training sentence pairs in the NLLB paper; Gemma codes in GEMMA_LOW scored lowest
// in its report. A per-language quality score would be the upgrade.
const NLLB_HIGH = new Set('arb_Arab bul_Cyrl cat_Latn ces_Latn dan_Latn deu_Latn ell_Grek eng_Latn est_Latn fin_Latn fra_Latn heb_Hebr hin_Deva hrv_Latn hun_Latn ind_Latn ita_Latn jpn_Jpan kor_Hang lit_Latn lvs_Latn nld_Latn nob_Latn pes_Arab pol_Latn por_Latn ron_Latn rus_Cyrl slk_Latn slv_Latn spa_Latn srp_Cyrl swe_Latn tur_Latn ukr_Cyrl vie_Latn zho_Hans zho_Hant zsm_Latn'.split(' '));
const GEMMA_LOW = new Set('sw_KE sw_TZ zu_ZA kn_IN ml_IN mr_IN pa_IN gu_IN te_IN ta_IN ur_PK fil_PH is_IS'.split(' '));
const isLow = (model, code) => model === 'nllb' ? !NLLB_HIGH.has(code) : GEMMA_LOW.has(code);

const SCRIPTS = [
  ['Arabic', /[؀-ۿ]/g, 'arb_Arab', 'ar_SA'], ['Cyrillic', /[Ѐ-ӿ]/g, 'rus_Cyrl', 'ru_RU'],
  ['Chinese', /[一-鿿]/g, 'zho_Hans', 'zh_TW'], ['Devanagari', /[ऀ-ॿ]/g, 'hin_Deva', 'hi_IN'],
  ['Bengali', /[ঀ-৿]/g, 'ben_Beng', 'bn_IN'], ['Thai', /[฀-๿]/g, 'tha_Thai', 'th_TH'],
  ['Korean', /[가-힯ᄀ-ᇿ]/g, 'kor_Hang', 'ko_KR'], ['Japanese', /[぀-ヿ]/g, 'jpn_Jpan', 'ja_JP'],
  ['Greek', /[Ͱ-Ͽ]/g, 'ell_Grek', 'el_GR'], ['Hebrew', /[֐-׿]/g, 'heb_Hebr', 'he_IL'],
  ['Tamil', /[஀-௿]/g, 'tam_Taml', 'ta_IN'], ['Telugu', /[ఀ-౿]/g, 'tel_Telu', 'te_IN'],
  ['Georgian', /[Ⴀ-ჿ]/g, 'kat_Geor', null], ['Armenian', /[԰-֏]/g, 'hye_Armn', null],
  ['Ethiopic', /[ሀ-፿]/g, 'amh_Ethi', null], ['Latin', /[a-zA-ZÀ-ɏ]/g, null, null],
  ...[['Myanmar', 'mya_Mymr'], ['Khmer', 'khm_Khmr'], ['Lao', 'lao_Laoo'], ['Sinhala', 'sin_Sinh'], ['Gujarati', 'guj_Gujr', 'gu_IN'], ['Gurmukhi', 'pan_Guru', 'pa_IN'], ['Kannada', 'kan_Knda', 'kn_IN'], ['Malayalam', 'mal_Mlym', 'ml_IN'], ['Oriya', 'ory_Orya'], ['Tibetan', 'bod_Tibt'], ['Tifinagh', 'tzm_Tfng'], ['Ol_Chiki', 'sat_Olck']]
    .map(([s, nllb, gemma]) => [s.replace('_', ' '), new RegExp(`\\p{Script=${s}}`, 'gu'), nllb, gemma]),
];
function detectScript(text) {
  const s = text.slice(0, 1000);
  let best = null, max = 0;
  for (const row of SCRIPTS) { const n = (s.match(row[1]) || []).length; if (n > max) { max = n; best = row; } }
  return best;
}

/* ─── State ─── */
const hasGPU = 'gpu' in navigator;
let model = localStorage.getItem(MODEL_KEY) === 'gemma' && hasGPU ? 'gemma' : 'nllb';
let langSets = {};
let doc = null;            // { text, name, pages? }
let worker = null, loadState = 'idle', loadedModel = null, loadPct = 0, loadTotal = 0, loadErr = '';
let busy = false, abortId = null, translatedFrom = '';
let said = [], para = 0;   // the translation sentence by sentence: { a: source, b: as the model wrote it, sure: 0 to 100, stuck, lost, para, from, to: its place in the text }

const status = msg => { $('#status').textContent = msg; };
const fmt = n => n.toLocaleString('en-US');
const mb = b => `${fmt(Math.round(b / 1e6))} MB`;
const langName = (m, c) => langSets[m]?.[c] || c;
const byName = (m, name) => Object.entries(langSets[m]).find(([, n]) => n === name)?.[0]; // the code that this model has for a language
const plural = (n, a) => `${fmt(n)} ${a}${n === 1 ? '' : 's'}`;
const segments = (t, granularity) => Intl.Segmenter ? Array.from(new Intl.Segmenter(undefined, { granularity }).segment(t), s => ({ t: s.segment, word: s.isWordLike })) : t.split(/(\s+)/).map(x => ({ t: x, word: !!x.trim() }));
const NO_SPACES = /[\p{Script=Myanmar}\p{Script=Khmer}\p{Script=Thai}\p{Script=Lao}\p{Script=Tibetan}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;
const words = t => NO_SPACES.test(t) ? segments(t, 'word').filter(s => s.word).length : (t.match(/\S+/g) || []).length;

/* ─── Screens ─── */
function show(name) {
  for (const s of ['in', 'check', 'work']) $(`#scr-${s}`).hidden = s !== name;
  $('#nav').hidden = !doc;
  for (const b of $('#nav').querySelectorAll('button')) {
    b.classList.toggle('on', b.dataset.go === name);
    b.disabled = b.dataset.go === 'work' && !translatedFrom && !busy;
  }
  if (name === 'check') renderCheck();
  if (name === 'work') renderWork();
}
$('#nav').addEventListener('click', e => { const b = e.target.closest('button'); if (b) show(b.dataset.go); });
$('#brand').addEventListener('click', () => show('in'));

/* ─── 1. Bring in ─── */
const pasteEl = $('#pasteText');
pasteEl.addEventListener('input', () => { $('#goCheck').disabled = !pasteEl.value.trim(); });
$('#goCheck').addEventListener('click', () => useText(pasteEl.value.trim(), 'Pasted text'));
$('#pick').addEventListener('click', () => $('#file').click());
$('#file').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) readFile(f); });
$('#sample').addEventListener('click', async () => {
  try { const n = 'military-service-law-2010.docx', r = await fetch(`samples/${n}`); if (!r.ok) throw new Error(r.status); readFile(new File([await r.blob()], n)); }
  catch (e) { console.error(e); impError('The law could not be loaded. Check your connection.'); }
});
// A fair test of a language: articles of the Universal Declaration, whose official wording is known in many languages.
let declaration = {};      // { language, as in languages.json: [paragraphs] }
$('#testLang').addEventListener('change', () => { $('#test').disabled = !$('#testLang').value; });
$('#test').addEventListener('click', () => {
  const code = $('#testLang').value, name = langName('nllb', code);
  if (model !== 'nllb' && !byName(model, name)) switchModel('nllb');
  useText(declaration[code].join('\n\n'), `Universal Declaration of Human Rights, ${name}`, { src: byName(model, name), official: true });
});
const official = s => doc?.official && translatedFrom === doc.text ? declaration[byName('nllb', langName(model, tgtSel.value))]?.[s.para] : ''; // the official wording of what a sentence should say

let dragDepth = 0;
addEventListener('dragenter', e => { if (e.dataTransfer?.types.includes('Files')) { dragDepth++; document.body.classList.add('dragging'); } });
addEventListener('dragleave', () => { if (--dragDepth <= 0) { dragDepth = 0; document.body.classList.remove('dragging'); } });
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => {
  e.preventDefault(); dragDepth = 0; document.body.classList.remove('dragging');
  const f = e.dataTransfer?.files[0]; if (f) readFile(f);
});

function impError(msg) { const el = $('#impMsg'); el.textContent = msg; el.hidden = !msg; }

function useText(text, name, extra = {}) {
  impError('');
  doc = { text, name, ...extra };
  translatedFrom = ''; said = [];
  $('#inputText').value = text;
  $('#outputText').value = '';
  $('#dsName').textContent = name;
  const sc = detectScript(text);
  const code = extra.src || sc && sc[model === 'nllb' ? 2 : 3];
  if (code) setLangs(code, $('#tgtLang').value === code ? MODELS[model].defaults.tgt : $('#tgtLang').value);
  doc.script = sc?.[0] || 'unknown';
  doc.scriptCode = extra.src ? null : code;
  startLoad();
  show('check');
}

async function readFile(file) {
  const n = file.name.toLowerCase();
  const isPdf = n.endsWith('.pdf') || file.type === 'application/pdf';
  const isDocx = n.endsWith('.docx') || file.type.includes('wordprocessingml');
  if (!isPdf && !isDocx) return impError(`${file.name} is not a PDF or a .docx Word document, so it cannot be read here. Copy its text into the box below instead.`);
  impError(''); status(`Reading ${file.name}`);
  try {
    const r = isPdf ? await extractPdf(file) : { text: await extractDocx(file) };
    status('');
    if (!r.text) return impError(isPdf
      ? `${file.name} has no text layer, which usually means it is a scan. This tool cannot read images of text; run it through the Text Reader first.`
      : `${file.name} contains no text.`);
    useText(r.text, file.name, { pages: r.pages, kind: isPdf ? 'PDF' : 'Word document', file });
  } catch (err) {
    console.error(err); status('');
    impError(`${file.name} could not be read: ${err.message}`);
  }
}

// A gap much larger than the page's own smallest line gap is a paragraph break;
// anything else is a wrapped line. Multi-column layouts are not reconstructed.
function pdfLinesToText(items) {
  const lines = [];
  let cur = null;
  for (const item of items) {
    if (!cur) cur = { str: '', y: item.transform[5], height: 0 };
    cur.height = Math.max(cur.height, item.height || 0);
    cur.str += item.str;
    if (item.hasEOL) { lines.push(cur); cur = null; } else cur.str += ' ';
  }
  if (cur && cur.str.trim()) lines.push(cur);
  const gaps = [];
  for (let i = 1; i < lines.length; i++) { const g = lines[i - 1].y - lines[i].y; if (g > 0) gaps.push(g); }
  const normalGap = gaps.length ? Math.min(...gaps) : (lines[0]?.height || 12);
  let text = '', prevY = null;
  for (const line of lines) {
    const str = line.str.trim();
    if (!str) continue;
    if (prevY !== null) text += prevY - line.y > normalGap * 1.5 ? '\n\n' : '\n';
    text += str;
    prevY = line.y;
  }
  return text.trim();
}

async function extractPdf(file) {
  const pdfjs = await import(`${PDFJS}/pdf.min.mjs`);
  pdfjs.GlobalWorkerOptions.workerSrc = `${PDFJS}/pdf.worker.min.mjs`;
  const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  const pages = [];
  for (let i = 1; i <= pdf.numPages; i++) pages.push(pdfLinesToText((await (await pdf.getPage(i)).getTextContent()).items));
  return { text: pages.filter(Boolean).join('\n\n').trim(), pages: pdf.numPages };
}

let mammothP;
async function extractDocx(file) {
  mammothP ||= new Promise((ok, fail) => {
    const s = document.createElement('script');
    s.src = MAMMOTH; s.onload = () => ok(window.mammoth); s.onerror = () => fail(new Error('the Word reader did not download'));
    document.head.append(s);
  });
  const { value } = await (await mammothP).extractRawText({ arrayBuffer: await file.arrayBuffer() });
  return value.trim();
}

/* ─── 2. Check ─── */
const srcSel = $('#srcLang'), tgtSel = $('#tgtLang');

function fillSelects() {
  const opts = Object.entries(langSets[model]).sort(([, a], [, b]) => a.localeCompare(b))
    .map(([c, n]) => `<option value="${c}">${n}</option>`).join('');
  srcSel.innerHTML = tgtSel.innerHTML = opts;
}
function setLangs(src, tgt) {
  if (src && langSets[model]?.[src]) srcSel.value = src;
  if (tgt && langSets[model]?.[tgt]) tgtSel.value = tgt;
  renderLowNote();
}
srcSel.addEventListener('change', () => { renderLowNote(); renderCheck(); });
tgtSel.addEventListener('change', renderLowNote);
$('#swapBtn').addEventListener('click', () => setLangs(tgtSel.value, srcSel.value));

function renderLowNote() {
  const low = [srcSel.value, tgtSel.value].filter(c => isLow(model, c)).map(c => langName(model, c));
  const text = low.length ? `Machine translation for ${low.join(' and ')} is often unreliable; check important passages with a speaker.` : '';
  for (const id of ['#lowNote', '#lowNote2']) { $(id).textContent = text; $(id).hidden = !text; }
}

for (const r of document.querySelectorAll('input[name=model]')) r.addEventListener('change', () => switchModel(r.value));
if (!hasGPU) {
  const r = $('input[value=gemma]'); r.disabled = true;
  $('#mode-gemma').classList.add('off');
  $('#mode-gemma').title = 'This browser does not offer WebGPU, which TranslateGemma needs.';
}
function syncModelRadios() {
  for (const r of document.querySelectorAll('input[name=model]')) { r.checked = r.value === model; r.closest('.mode').classList.toggle('on', r.checked); }
}

function switchModel(m) {
  if (m === model || busy) return syncModelRadios();
  // Keep the chosen languages when the other model has a language with the same name.
  const src = byName(m, langName(model, srcSel.value)) || MODELS[m].defaults.src, tgt = byName(m, langName(model, tgtSel.value)) || MODELS[m].defaults.tgt;
  model = m;
  localStorage.setItem(MODEL_KEY, m);
  fillSelects(); setLangs(src, tgt); syncModelRadios();
  translatedFrom = '';
  startLoad(); renderCheck();
}

function ck(cls, html) { return `<li class="ck ${cls}"><span class="ic" aria-hidden="true">${cls === 'ok' ? '✓' : cls === 'warn' ? '!' : '×'}</span><span>${html}</span></li>`; }
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const OFFLINE = /fetch|network|failed to load|trying to load/i;
function renderCheck() {
  if (!doc) return;
  const t = doc.text;
  const count = words(t), paras = t.split(/\n[ \t]*\n+/).filter(p => p.trim()).length;
  $('#ckTitle').textContent = doc.name;
  const items = [];
  items.push(ck('ok', `${doc.kind ? `The ${doc.kind}${doc.pages ? ` has ${fmt(doc.pages)} page${doc.pages > 1 ? 's' : ''} and` : ''} gave` : 'The text has'} ${fmt(t.length)} characters, about ${fmt(count)} words in ${fmt(paras)} paragraph${paras > 1 ? 's' : ''}.`));
  if (doc.src) items.push(ck('ok', `The source is set to ${esc(langName(model, srcSel.value))}. The official wording is known, so you can compare it with what comes out.`));
  else if (doc.scriptCode) items.push(ck(srcSel.value === doc.scriptCode ? 'ok' : 'warn',
    `The text is mostly in ${doc.script} script, so the source was set to ${esc(langName(model, doc.scriptCode))}. Other languages use the same script, so change it below if that is wrong.`));
  else items.push(ck('warn', `The text is mostly in ${doc.script} script, which many languages share, so the tool cannot tell which one it is. The source is set to ${esc(langName(model, srcSel.value))}; change it below if that is wrong.`));
  if (count > 5000) items.push(ck('warn', `Long texts translate slowly in a browser; expect several minutes for ${fmt(count)} words.`));
  const name = MODELS[model].label;
  if (loadState === 'ready') items.push(ck('ok', `${name} is loaded and ready.`));
  else if (loadState === 'error') items.push(ck('bad', `${OFFLINE.test(loadErr) ? `${name} could not be downloaded. The first time, huggingface.co and cdn.jsdelivr.net must be reachable. Check the connection, or wait a few minutes.` : `${name} could not be loaded: ${esc(loadErr)}`} <button class="lnk" type="button" id="retry">Try again</button>`));
  else items.push(ck('warn', loadTotal
    ? `${name} is downloading from Hugging Face, ${loadPct}% of ${mb(loadTotal)}. It is kept in this browser for next time.`
    : `${name} is loading. The first time, it downloads from Hugging Face.`));
  $('#checks').innerHTML = items.join('');
  if ($('#retry')) $('#retry').onclick = () => { startLoad(); renderCheck(); };
  $('#preview').textContent = t;
  $('#translateBtn').disabled = loadState !== 'ready' || busy;
  $('#translateBtn').title = loadState === 'ready' ? '' : 'The model is still loading.';
}

/* ─── Worker ─── */
function startLoad() {
  if (loadedModel === model && loadState === 'ready') return;
  if (!worker) { worker = new Worker(LEARN ? 'replay.js' : 'worker.js', { type: 'module' }); worker.onmessage = onWorker; worker.onerror = () => { if (loadState !== 'loading') return; worker = null; onWorker({ data: { status: 'error', data: 'Failed to fetch' } }); }; } // onerror: its library did not load
  loadState = 'loading'; loadPct = 0; loadTotal = 0;
  worker.postMessage({ type: 'load', data: { model } });
  status(`Loading ${MODELS[model].label}`);
}

let lastRender = 0;
function onWorker({ data: msg }) {
  switch (msg.status) {
    case 'progress': {
      loadTotal = msg.data.total; loadPct = Math.floor(msg.data.loaded / msg.data.total * 100);
      status(`Downloading ${MODELS[model].label}, ${loadPct}%`);
      if (Date.now() - lastRender > 500) { lastRender = Date.now(); renderCheck(); }
      break;
    }
    case 'ready':
      loadState = 'ready'; loadedModel = model; status(`${MODELS[model].label} is ready`); renderCheck(); break;
    case 'chunk_progress': {
      const { current, total } = msg.data;
      $('#progFill').style.width = `${(current - 1) / total * 100}%`;
      $('#progText').textContent = `Translating part ${current} of ${total}.`;
      break;
    }
    case 'partial': {
      const o = $('#outputText'), from = o.value.length; o.value += msg.data; o.scrollTop = o.scrollHeight;
      if (msg.said) said.push({ ...msg.said, b: msg.data.trim(), para, from, to: from + msg.data.trimEnd().length }); else if (!msg.data.trim()) para++;
      break;
    }
    case 'chunk_error':
      console.warn('Part could not be translated', msg.data); break;
    case 'complete':
      done('The translation is finished.'); saveHistory(); break;
    case 'aborted':
      done('Stopped. The translation below is incomplete.'); break;
    case 'error':
      if (busy) done(`The translation failed: ${msg.data}`);
      else { loadState = 'error'; loadErr = msg.data; status(''); renderCheck(); }
      break;
  }
}

/* ─── 3. Translate ─── */
function translate() {
  const text = $('#inputText').value.trim();
  if (!text || busy || loadState !== 'ready') return;
  busy = true; abortId = Date.now(); translatedFrom = text; said = []; para = 0;
  $('#outputText').value = '';
  $('#progFill').style.width = '0%';
  $('#progText').textContent = 'Starting.';
  status('Translating');
  show('work');
  worker.postMessage({ type: 'translate', abortId, data: { text, src_lang: srcSel.value, tgt_lang: tgtSel.value, model } });
}
function done(msg) {
  busy = false;
  machine = finish($('#outputText').value);
  $('#spk').checked = false; $('#spkWho').hidden = true; $('#spkNote').value = '';
  $('#progFill').style.width = '100%';
  $('#progText').textContent = msg;
  status('');
  renderWork();
}
$('#translateBtn').addEventListener('click', translate);
$('#againBtn').addEventListener('click', translate);
$('#changeBtn').addEventListener('click', () => show('check'));
$('#stopBtn').addEventListener('click', () => worker.postMessage({ type: 'abort' }));
$('#copyBtn').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText($('#outputText').value); status('The translation was copied.'); }
  catch { status('Copying was blocked by the browser; select the text and copy it by hand.'); }
});
$('#inputText').addEventListener('input', renderWork);

/* ─── What to check: above the translation stands the source of the sentence that the cursor is in, and what is odd about it ─── */
let machine = '';          // the translation as the model wrote it
let was = '', shown = null, picked = null; // the text before the last change, the sentence above it, and the words chosen in that: [first, last]
const has = (t, x) => t.normalize().toLowerCase().includes(x.normalize().toLowerCase()), and = l => l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0], english = c => /^en/.test(c);
const text = s => $('#outputText').value.slice(s.from, s.to).trim(), same = s => text(s) === s.b, weak = s => same(s) && (s.lost || s.stuck || s.sure < UNSURE);
const terms = () => $('#gloss').value.split('\n').map(l => l.split('=').map(x => x.trim())).filter(([a, b]) => a && b);
const cut = x => [...x.matchAll(/\S[^]*?(?=\s*\n\s*\n|\s*$)/g)].map(m => ({ t: m[0], from: m.index, to: m.index + m[0].length })); // its paragraphs
function finish(t) { // the translation is there, from the model or from the history. Returns it
  const o = $('#outputText');
  o.value = was = t = t.trim(); o.setSelectionRange(0, 0); o.scrollTop = 0; shown = picked = null;
  if (!said.length && t) { // nothing is known about the sentences: paragraph by paragraph then, if there are as many on both sides
    const a = cut(translatedFrom), b = cut(t); said = a.length === b.length ? b.map((x, i) => ({ a: a[i].t, b: x.t, from: x.from, to: x.to, para: i })) : [{ a: translatedFrom, b: t, from: 0, to: t.length, para: 0 }];
  }
  return t;
}
function moved() { // the sentences keep their places while a person corrects the text
  const now = $('#outputText').value, d = now.length - was.length, caret = $('#outputText').selectionEnd; let a = 0, z = was.length, y = now.length;
  while (a < z && a < y && was[a] === now[a]) a++; if (caret >= d && caret - d <= a) { a = z = caret - d; y = caret; } // typed where the same letter stood already: only the cursor tells the place
  else while (z > a && y > a && was[z - 1] === now[y - 1]) { z--; y--; }
  said.forEach((s, i) => { const apart = s.to < a && (/\S|\n/.test(was.slice(s.to, a)) || said[i + 1]?.from === a); s.from = s.from <= a ? s.from : s.from >= z ? s.from + d : a; s.to = apart ? s.to : s.to >= z ? s.to + d : y; }); was = now;
  const p = cut(now); if (said.some((s, i) => i && s.from < said[i - 1].to) && p.length === said.at(-1).para + 1) { // all of it was replaced, such as with a text corrected elsewhere: paragraph by paragraph then
    said.forEach((s, i) => { const q = p[s.para], o = said[i - 1]?.para === s.para ? said[i - 1] : null, k = o ? now.indexOf(s.b, o.from + 1) : q.from; s.from = k >= 0 && k < q.to ? k : Math.min(q.to, o.from + o.b.length + 1); });
    said.forEach((s, i) => { s.to = said[i + 1]?.para === s.para ? said[i + 1].from : p[s.para].to; while (s.to > s.from && /\s/.test(now[s.to - 1])) s.to--; });
  }
}
function doubts(s) { // what is odd about a sentence, in words
  const t = text(s), out = [], gone = lacks(s.a, t, english(tgtSel.value)), more = lacks(t, s.a, english(srcSel.value));
  if (weak(s)) out.push(s.lost ? 'This part could not be translated.' : s.stuck ? 'The model got stuck here and repeated itself.' : `The model was unsure here: ${s.sure} of 100.`);
  if (gone.length) out.push(`The source has ${and(gone)}, the translation does not.`);
  if (more.length) out.push(`The translation has ${and(more)}, the source does not.`);
  for (const [a, b] of terms()) if (has(s.a, a) && !has(t, b)) out.push(`“${a}” should be “${b}” here.`);
  return out;
}
function strip() {
  const o = $('#outputText'), s = !busy && o.value ? said[Math.max(0, said.findLastIndex(q => q.from <= o.selectionStart))] : null, odd = said.filter(q => doubts(q).length), n = odd.indexOf(s);
  $('#strip').hidden = !s; if (!s) return; if (s !== shown) { shown = s; picked = null; }
  $('#next').hidden = !odd.length; $('#where').textContent = n >= 0 ? `${n + 1} of ${odd.length} to check` : odd.length ? `${odd.length} to check` : 'Nothing stands out';
  $('#why').textContent = n >= 0 ? doubts(s).join(' ') : !same(s) ? 'Corrected by a person.' : s.sure == null ? '' : `Nothing stands out here. The model was ${s.sure} of 100 sure.`;
  const k = official(s), l = segments(s.a, 'word'); $('#known').hidden = !k; $('#known').textContent = k ? `Official wording: ${k}` : '';
  $('#words').replaceChildren(...l.map(({ t, word }, i) => { // numbers in other digits have the usual ones above them
    if (!word) return t; const num = /\p{Nd}/u.test(t), e = document.createElement(num ? 'ruby' : 'span'); e.textContent = t; e.dataset.i = i; e.classList.toggle('num', num); e.classList.toggle('on', !!picked && i >= picked[0] && i <= picked[1]);
    if (num && digits(t) !== t) e.append(Object.assign(document.createElement('rt'), { textContent: digits(t) })); return e;
  }));
  $('#term').hidden = !picked; if (picked) $('#termSrc').textContent = l.slice(picked[0], picked[1] + 1).map(x => x.t).join('');
}
function spot(i) { // where a letter of the translation stands in its field: [x, y]
  const o = $('#outputText'), c = getComputedStyle(o), d = Object.assign(document.createElement('div'), { textContent: o.value.slice(0, i) }), end = Object.assign(document.createElement('i'), { textContent: o.value[i] || ' ' }); d.append(end, o.value.slice(i + 1, i + 40));
  d.style.cssText = `position:absolute;visibility:hidden;white-space:pre-wrap;overflow-wrap:break-word;box-sizing:border-box;width:${o.clientWidth}px;padding:${c.padding};font:${c.font}`; document.body.append(d); const at = [end.offsetLeft + end.offsetWidth / 2, end.offsetTop + end.offsetHeight / 2]; d.remove(); return at;
}
const reach = s => { const o = $('#outputText'), y = spot(s.from)[1]; o.scrollTop = y - o.clientHeight / 4; const at = o.getBoundingClientRect().top + y - o.scrollTop; if (at < 60 || at > innerHeight - 60) $('#strip').scrollIntoView(); }; // scrolls to a sentence, and on a small screen the page as well
function select(s) { const o = $('#outputText'); o.focus({ preventScroll: true }); o.setSelectionRange(s.from, s.to); strip(); reach(s); }
$('#next').addEventListener('click', () => { const l = said.filter(s => doubts(s).length), at = $('#outputText').selectionEnd; if (l.length) select(l.find(s => s.from >= at) || l[0]); });
for (const e of ['keyup', 'pointerup', 'focus', 'select']) $('#outputText').addEventListener(e, () => setTimeout(strip));
// Words chosen in the source go to the names and terms, for scripts that one cannot type. A second one takes along what is in between.
$('#words').addEventListener('click', e => { const w = e.target.closest('[data-i]'), i = +w?.dataset.i; if (!w) return; picked = !picked ? [i, i] : i < picked[0] ? [i, picked[1]] : i > picked[1] ? [picked[0], i] : null; strip(); });
$('#term').addEventListener('submit', e => {
  e.preventDefault(); const to = $('#termTo').value.trim(), g = $('#gloss'); if (!to) return $('#termTo').focus();
  g.value = `${g.value.trimEnd()}\n${$('#termSrc').textContent} = ${to}`.trimStart(); $('#termTo').value = ''; picked = null; g.dispatchEvent(new Event('input')); renderWork();
});

/* ─── A person's part: corrections, a speaker's check, names and terms ─── */
const edited = () => !!machine && $('#outputText').value.trim() !== machine;
const checkedBy = () => $('#spk').checked ? $('#spkNote').value.trim() || 'someone who speaks the language' : '';
function renderTerms() {
  const n = $('#glossNote'), miss = busy ? [] : terms().map(([a, b]) => [a, b, said.filter(s => has(s.a, a) && !has(text(s), b)).length]).filter(x => x[2]);
  n.hidden = !miss.length;
  n.textContent = miss.length ? `The source has ${miss.map(([a, b, k]) => `“${a}”, but the translation does not have “${b}”${k > 1 ? ` in ${k} places` : ''}`).join('; ')}.` : '';
}
$('#outputText').addEventListener('input', () => { moved(); $('#spk').checked = false; $('#spkWho').hidden = true; renderWork(); });
$('#spk').addEventListener('change', e => { $('#spkWho').hidden = !e.target.checked; if (e.target.checked) $('#spkNote').focus(); });
// The list is kept in the open case, encrypted, or else only until the tab closes.
let glossT = 0, glossCase = null;
$('#gloss').addEventListener('input', () => { renderWork(); clearTimeout(glossT); glossT = setTimeout(() => { if (window.KitCase?.current) KitCase.edit('meta', m => { m.glossary = $('#gloss').value; }); }, 600); });
addEventListener('kit-case', () => {
  const id = KitCase.current?.id || null;
  if (id && id !== glossCase && !$('#gloss').value) $('#gloss').value = KitCase.meta().glossary || '';
  glossCase = id; $('#glossKept').textContent = id ? 'Kept in the open case.' : 'Open a case to keep this list; without one it is gone when you close the tab.';
  renderTerms();
});
const verdict = () => { const n = edited() && said.filter(weak).length; return [edited() ? 'Corrected by a person.' : 'As the model wrote it.', n && `${plural(n, 'sentence')} that the model was unsure of ${n > 1 ? 'are' : 'is'} as it wrote ${n > 1 ? 'them' : 'it'}.`, checkedBy() ? `Checked by ${checkedBy()}.` : 'Not checked by a speaker of the language.'].filter(Boolean).join(' '); };
$('#pairBtn').addEventListener('click', () => {
  const o = $('#outputText').value, rows = said.map((s, i) => [s.a, o.slice(i ? said[i - 1].to : 0, i < said.length - 1 ? s.to : undefined).trim(), doubts(s).join(' ')]), odd = rows.some(r => r[2]), whole = said.length === 1 && /\n\s*\n/.test(said[0].a);
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Translation of ${esc(doc?.name || 'text')}</title><style>body{font:15px/1.55 system-ui,sans-serif;margin:24px;color:#0f1720}table{border-collapse:collapse;width:100%}td,th{width:${odd ? 40 : 50}%;text-align:start;vertical-align:top;padding:8px 12px;border-top:1px solid #cdd3db;white-space:pre-wrap;overflow-wrap:anywhere}td+td+td,th+th+th{width:20%;color:#9a5200;font-size:13.5px}</style></head><body><h1>${esc(doc?.name || 'Translation')}</h1><p>${esc(langName(model, srcSel.value))} to ${esc(langName(model, tgtSel.value))}, by ${esc(MODELS[model].label)}, ${new Date().toISOString().slice(0, 10)}. ${esc(verdict())}</p>${whole ? '<p>The two texts have a different number of paragraphs, so they are shown whole. A paragraph may be missing or split.</p>' : ''}${odd ? '<p>To check: what the tool noticed. The rest can be wrong too.</p>' : ''}<table><tr><th>Source</th><th>Translation</th>${odd ? '<th>To check</th>' : ''}</tr>${rows.map(r => `<tr>${r.slice(0, odd ? 3 : 2).map((x, i) => `<td${i < 2 ? ' dir="auto"' : ''}>${esc(x)}</td>`).join('')}</tr>`).join('')}</table></body></html>`;
  const l = document.createElement('a'); l.href = URL.createObjectURL(new Blob([html], { type: 'text/html' })); l.download = 'translation.html'; l.click(); setTimeout(() => URL.revokeObjectURL(l.href), 5000);
});
// What the kit's "Save to case" button offers, and how it takes a text or file from another tool.
window.kitCase = {
  offer() {
    const out = $('#outputText').value.trim(), src = $('#inputText').value.trim(); if (!out || busy) return [];
    return [{ title: `Translation: “${out.replace(/\s+/g, ' ').replace(/^(.{100,160}) .*$/, '$1 …')}”`, text: `${out}\n\nOriginal (${langName(model, srcSel.value)}):\n${src}\n\n${verdict()}`, kind: 'translation', source: doc?.file ? { file: doc.file } : null, made: { by: `Translator (${MODELS[model].label})` } }];
  },
  file: () => doc?.file || null,
  async receive(f) { if (/\.txt$/i.test(f.name)) return useText(await f.text(), f.name); const dt = new DataTransfer(); dt.items.add(f); $('#file').files = dt.files; $('#file').dispatchEvent(new Event('change', { bubbles: true })); }
};
document.addEventListener('keydown', e => {
  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && doc) { e.preventDefault(); translate(); }
});

function renderWork() {
  const src = langName(model, srcSel.value), tgt = langName(model, tgtSel.value);
  $('#pairText').textContent = `From ${src} to ${tgt}, with ${MODELS[model].label}.`;
  const out = $('#outputText').value, inp = $('#inputText').value;
  const odd = busy ? 0 : said.filter(s => doubts(s).length).length, unit = said.some(s => s.sure != null) ? 'sentence' : 'part';
  $('#srcSub').textContent = `${src}, ${fmt(words(inp))} words. You can edit it and translate again.`;
  $('#outSub').textContent = out ? `${tgt}, ${fmt(words(out))} words.${busy ? '' : ' Correct it here. Above it is the source of the sentence that you are in.'}` : tgt;
  $('#headline').innerHTML = busy
    ? `Translating <b>${fmt(words(translatedFrom))}</b> words from ${esc(src)} into ${esc(tgt)}.`
    : out ? `<b>${fmt(words(translatedFrom))}</b> words of ${esc(src)} became <b>${fmt(words(out))}</b> words of ${esc(tgt)}. ${odd ? `Check <b>${odd}</b> of ${plural(said.filter(s => letters(s.a)).length, unit)} first: “Next to check” leads you through them. ` : ''}The model can also be sure and wrong, so look for sentences that are missing or shorter than the source.`
    : 'Nothing has been translated yet.';
  $('#stopBtn').hidden = !busy;
  $('#againBtn').hidden = busy;
  $('#againBtn').disabled = loadState !== 'ready' || inp.trim() === translatedFrom;
  $('#copyBtn').disabled = $('#pairBtn').disabled = busy || !out;
  $('#outputText').readOnly = busy || !out;
  strip(); renderTerms();
  renderHistory();
}

/* ─── History: off unless the user turns it on ─── */
const histOn = () => localStorage.getItem(HISTORY_ON_KEY) === '1';
function getHistory() { try { return JSON.parse(localStorage.getItem(HISTORY_KEY)) || []; } catch { return []; } }
function clearHistory() { localStorage.removeItem(HISTORY_KEY); renderHistory(); }
function saveHistory() {
  if (!histOn()) return;
  const src = translatedFrom, tgt = $('#outputText').value.trim();
  if (!src || !tgt) return;
  const h = getHistory();
  h.unshift({ ts: Date.now(), sl: srcSel.value, tl: tgtSel.value, src, tgt, model, machine: edited() ? machine : undefined, said: said.map(s => ({ ...s, b: same(s) ? undefined : s.b })) });
  h.length = Math.min(h.length, 50);
  while (h.length) try { localStorage.setItem(HISTORY_KEY, JSON.stringify(h)); break; } catch { h.pop(); } // the browser's store is full: without the oldest then
  renderHistory();
}
$('#histOn').addEventListener('change', e => {
  if (e.target.checked) { localStorage.setItem(HISTORY_ON_KEY, '1'); if (!busy) saveHistory(); }
  else { localStorage.removeItem(HISTORY_ON_KEY); clearHistory(); }
  renderHistory();
});
$('#histClear').addEventListener('click', clearHistory);

function renderHistory() {
  const h = getHistory(), on = histOn();
  $('#histOn').checked = on;
  $('#histCnt').textContent = on ? `${h.length} saved` : (h.length ? `off, ${h.length} saved earlier` : 'off');
  $('#histClear').hidden = !h.length;
  $('#histList').innerHTML = h.map((it, i) => `<button type="button" data-i="${i}">
    <span>${esc(langName(it.model || 'nllb', it.sl))} to ${esc(langName(it.model || 'nllb', it.tl))}, ${new Date(it.ts).toLocaleString()}</span>
    <span class="t">${esc(it.src.slice(0, 120))}</span></button>`).join('');
}
$('#histList').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || busy) return;
  const it = getHistory()[+b.dataset.i];
  if ((it.model || 'nllb') !== model && (it.model !== 'gemma' || hasGPU)) switchModel(it.model || 'nllb');
  doc = { text: it.src, name: 'From history', script: detectScript(it.src)?.[0] || 'unknown' };
  setLangs(it.sl, it.tl);
  translatedFrom = it.src; said = (it.said || []).map(s => ({ ...s, b: s.b ?? it.tgt.slice(s.from, s.to).trim() }));
  $('#inputText').value = it.src; finish(it.tgt); machine = it.machine ?? it.tgt; $('#spk').checked = false; $('#spkWho').hidden = true;
  $('#dsName').textContent = doc.name;
  show('work');
});

/* ─── Start ─── */
(async () => {
  const [a, b, c] = await Promise.all([...['./languages.json', './gemma-languages.json'].map(u => fetch(u).then(r => r.json())), fetch('./samples/udhr.json').then(r => r.json()).catch(() => ({}))]);
  langSets = { nllb: a, gemma: b }; declaration = c;
  $('#testLang').append(new Option('Choose a language', ''), ...Object.keys(c).sort((x, y) => a[x].localeCompare(a[y])).map(k => new Option(a[k], k)));
  fillSelects();
  setLangs(MODELS[model].defaults.src, MODELS[model].defaults.tgt);
  syncModelRadios();
  renderHistory();
  show('in');
})();
if (LEARN) window.kitLearn = { get said() { return said; }, get busy() { return busy; }, get doc() { return doc; }, get ready() { return loadState === 'ready'; }, useText, readFile, setLangs, show, translate, select, reach, spot, doubts, text }; // for the step-by-step example (learn/steps/translate.js)
