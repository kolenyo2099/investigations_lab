// Keepsake's own page: it hands out the button, receives the copy that the button makes, adds what only a person can
// know, seals everything and saves it as one ZIP file. The work itself is in core.js and capture.js.
import { esc, safeUrl, hex, stamp, size, count, bookmark, readPack, zip, unzip, mhtml, CLOCKS, askClock, ownAddress, siteAddresses, owner, facts, viewable, sums, samePage, missing, kept, report, howTo, check } from './core.js';
const $ = (s) => document.querySelector(s), HERE = new URL('./', location.href).href, hash = (b) => window.KitCase.hash(b), MAC = /mac|iphone|ipad/i.test(navigator.userAgentData?.platform || navigator.platform);
let S = null; // the copy on the screen: { info, files: name -> Blob, sums: name -> SHA-256, added, handed, compared, notes, form, saved }
const urls = []; const link = (b) => { const u = URL.createObjectURL(b); urls.push(u); return u; };
const say = (t, bad) => { const p = $('#say'); p.textContent = t || ''; p.classList.toggle('err', !!bad); if (t) p.scrollIntoView({ block: 'nearest' }); };
const show = (id) => { for (const s of ['start', 'copy-of', 'checked']) $(`#${s}`).hidden = s !== id; $('#again').hidden = id === 'start'; $('#main').scrollTop = 0; };
const guard = (fn) => async (...a) => { try { return await fn(...a); } catch (e) { console.warn(e); say(e.message || 'Something went wrong.', true); } };
const LEARN = new URLSearchParams(location.search).has('learn'); // the step-by-step example: nothing is remembered, saved to the disk or asked about on the way out
const remember = (k, v) => { if (LEARN) return ''; try { return v === undefined ? localStorage.getItem(k) || '' : localStorage.setItem(k, v); } catch { return ''; } };
const unsaved = () => S && !S.saved && !LEARN;

// ---------------------------------------------------------------- the start: the button, an address, a file
const code = fetch('./capture.js').then(r => r.text()).then(t => bookmark(t, HERE)); code.then(b => { $('#button').href = b; }).catch(() => say('The button could not be prepared. Please load this page again.', true));
$('#button').onclick = (e) => { e.preventDefault(); say('This button works from your bookmarks bar. Please drag it there, go to the page you want to keep, and press it there.'); };
$('#keys').innerHTML = MAC ? '<kbd>⌘</kbd> <kbd>Shift</kbd> <kbd>B</kbd>' : '<kbd>Ctrl</kbd> <kbd>Shift</kbd> <kbd>B</kbd>';
$('#copy').onclick = guard(async () => { await navigator.clipboard.writeText(await code); say('The button is copied. Paste it as the address of a bookmark.'); });
$('#go').onsubmit = (e) => { e.preventDefault(); let u = $('#url').value.trim(); if (!safeUrl(u)) return say('Please fill in the whole address of the page, starting with https://', true); say(''); window.open(u, '_blank', 'noopener,noreferrer'); };
$('#pick').onclick = () => $('#file').click(); $('#file').onchange = guard(async (e) => { const f = [...e.target.files]; e.target.value = ''; await take(f); });
$('#sample').onclick = guard(async () => { say('Opening the sample.'); await open(await (await fetch('./samples/bridge.keepsake')).blob(), 'file'); });
$('#again').onclick = () => { if (unsaved() && !confirm('This copy is not saved yet. Do you want to leave it behind?')) return; S = null; urls.splice(0).forEach(u => URL.revokeObjectURL(u)); say(''); show('start'); };
addEventListener('beforeunload', (e) => { if (unsaved()) e.preventDefault(); });
let over = 0; addEventListener('dragenter', () => { over++; document.body.classList.add('dragging'); }); addEventListener('dragleave', () => { if (--over <= 0) { over = 0; document.body.classList.remove('dragging'); } });
addEventListener('dragover', (e) => e.preventDefault()); addEventListener('drop', guard(async (e) => { e.preventDefault(); over = 0; document.body.classList.remove('dragging'); const f = [...e.dataTransfer.files]; if (f.length) await take(f); }));

async function take(list) {
  if (!list.length) return; say('Opening your files.');
  if (!S && list.length === 1) {
    if (/\.keepsake$/i.test(list[0].name)) return open(list[0], 'file');
    if (/\.zip$/i.test(list[0].name)) return look(list[0]);
  }
  if (!S || S.saved && !S.info) S = { info: null, files: new Map(), sums: new Map(), added: [], handed: 'hand', notes: [], form: {} };
  for (const f of list) {
    if (/\.keepsake$/i.test(f.name)) throw new Error('This is a copy of a page. Please finish this archive first, and open that one afterwards.');
    const n = S.added.length + 1, ext = /\.([a-z0-9]{1,8})$/i.exec(f.name)?.[1].toLowerCase(), plain = f.name.replace(/\.[^.]*$/, '').normalize('NFKD').replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50), name = `added/${n}${plain ? `-${plain}` : ''}.${ext && !/^html?$/.test(ext) ? ext : ext ? `${ext}.txt` : 'bin'}`;
    if (S.added.some(a => a.sha256 && a.size === f.size && a.was === f.name)) continue;
    const a = { name, was: f.name, size: f.size, type: f.type, modified: f.lastModified ? new Date(f.lastModified).toISOString() : '', sha256: await hash(f) }; S.files.set(name, f); S.sums.set(name, a.sha256); S.added.push(a);
    if (/\.mht(ml)?$/i.test(f.name)) { // the browser's own copy says what it is a copy of
      const top = await f.slice(0, 4000).text(), h = (k) => new RegExp(`^${k}: *(.+)$`, 'im').exec(top)?.[1].trim() || '', u = safeUrl(h('Snapshot-Content-Location')), t = h('Subject'); a.of = u; if (h('Date')) a.made = new Date(h('Date')).toISOString();
      if (S.info && u && u.split('#')[0] !== S.info.url.split('#')[0]) S.warn = `The file ${f.name} says that it is a copy of ${u}. Please check that you saved the right page.`;
      if (S.info) await fill(a, f);
      if (!S.info) { S.form.url ||= u; let title = t; try { title = t.replace(/=\?utf-8\?Q\?(.*?)\?=\s*/gi, (m, x) => decodeURIComponent(x.replace(/_/g, ' ').replace(/=/g, '%'))); } catch {} S.form.title ||= title; }
    }
  }
  S.saved = null; draw(); say(S.warn || (S.info ? 'Added to this archive.' : ''), !!S.warn); S.warn = null;
}

// Pictures and style sheets that the button was not allowed to read, taken out of the browser's own copy.
async function fill(a, file) {
  const has = await mhtml(file); let n = S.info.list.length; a.gave = 0;
  for (const i of S.info.list) { const b = !i.file && has.get(i.url); if (!b?.size) continue; const ext = { 'image/jpeg': 'jpg', 'image/svg+xml': 'svg', 'text/css': 'css' }[b.type] || /\/([a-z0-9]{2,5})$/.exec(b.type)?.[1] || 'bin', name = (() => { while (S.files.has(`files/${++n}.${ext}`)); return `files/${n}.${ext}`; })(); S.files.set(name, b); S.sums.set(name, await hash(b)); Object.assign(i, { file: name, size: b.size, type: b.type, out: a.name }); a.gave++; }
}

// ---------------------------------------------------------------- the copy arrives
async function open(blob, handed, origin) {
  const { info, files } = await readPack(blob), place = (n) => /^(dom|source|scrolled|frame-\d+)\.html$/.test(n) ? `original/${n}.txt` : n, all = new Map(), prints = new Map(); let same = 0, given = 0;
  for (const [i, f] of info.files.entries()) { if (i % 10 === 0) say(`Comparing file ${i + 1} of ${info.files.length} with the page it came from.`); const b = files.get(f.name), h = await hash(b); if (f.sha256) { given++; if (f.sha256 === h) same++; } all.set(place(f.name), b); prints.set(place(f.name), h); }
  for (const f of info.frames) f.name = place(f.name); if (info.sent?.file) info.sent.file = place(info.sent.file); delete info.files;
  S = { info, files: all, sums: prints, added: [], handed, notes: [], form: {}, compared: given ? `${same.toLocaleString('en-US')} of ${count(given, 'file')} had the fingerprint that was taken on the page` : 'The page could not take fingerprints, so they were taken on arrival', broken: given - same };
  if (origin && new URL(info.url).origin !== origin) S.notes.push(`The copy was handed over by ${origin}, which is not the site it is a copy of.`);
  if (S.broken) S.notes.push(`${count(S.broken, 'file')} did not have the fingerprint that was taken on the page.`);
  draw(); say('');
}
if (location.hash === '#from-page' && window.opener) {
  const from = window.opener; say('The page is handing over its copy.');
  addEventListener('message', guard(async (e) => { if (e.source?.top !== from.top || !(e.data?.keepsake instanceof Blob)) return; from.postMessage('keepsake-got', e.origin); await open(e.data.keepsake, 'page', e.origin); from.postMessage('keepsake-done', e.origin); }));
  from.postMessage('keepsake-ready', '*'); // only says that this tab is open; the page's address is not known yet
} else if (/^#url=/.test(location.hash)) { try { $('#url').value = safeUrl(decodeURIComponent(location.hash.slice(5))); } catch {} }
if (location.hash) history.replaceState(null, '', location.pathname + location.search);

// ---------------------------------------------------------------- the copy on the screen
const ck = (kind, html) => `<li class="ck ${kind}"><span class="ic" aria-hidden="true">${kind === 'ok' ? '✓' : '!'}</span><div>${html}</div></li>`;
const addPicture = () => /firefox/i.test(navigator.userAgent) ? 'Go back to the page, press the right mouse button and choose “Take Screenshot”, then “Save full page”.' : /^((?!chrom).)*safari/i.test(navigator.userAgent) ? 'Go back to the page and choose “Export as PDF” in the File menu.' : 'Go back to the page, open the print window and save the page as a PDF.';
const saveKeys = MAC ? '⌘ S' : 'Ctrl S';
function draw() {
  const i = S.info, shots = i?.shots || [], title = i ? i.title || 'Page without a title' : S.form.title || 'Files that you saved yourself', address = i?.url || '';
  const tapes = i ? [...i.recorded, ...i.list.filter(x => x.at >= 0)].filter(x => S.files.has(x.file)) : [], lost = i ? missing(i) : [], parts = i ? kept(i) : [], answer = i ? [i.loaded, i.sent].find(x => x?.status && samePage(x.url, i.url))?.status : 0;
  $('#copy-of').innerHTML = `<div>
    <p class="eyebrow">${S.saved ? 'This copy is saved.' : 'This copy is only in this tab until you save it.'}</p><h2>${esc(title)}</h2>${address ? `<p class="addr">${esc(address)}</p>` : ''}
    ${shots.length ? `<div class="pic" tabindex="0" role="region" aria-label="Picture of the page">${shots.map((s, n) => `<img data-shot="${n}" alt="The page as it was photographed${shots.length > 1 ? `, part ${n + 1}` : ''}">`).join('')}</div>` : ''}
    ${tapes.map((r, n) => `<video class="tape" controls preload="metadata" data-tape="${n}" aria-label="Video ${n + 1} from the page"></video>`).join('')}
    <h3>What is in the archive</h3><ul class="checks">
      ${i ? `${shots.length ? ck('ok', `A picture of ${i.page.whole === false ? 'the part that was on the screen' : 'the page'}, ${shots.map(s => `${s.width.toLocaleString('en-US')} × ${s.height.toLocaleString('en-US')}`).join(' and ')} pixels, taken on ${stamp(i.photographed.from)}.`) : S.added.some(a => /^image\/|pdf/.test(a.type)) ? '' : ck('warn', `There is no picture of the page yet, and the protocol asks for one. <p class="hint">${addPicture()} Then drop the file here.</p>`)}
      ${answer >= 400 ? ck('warn', `The site answered with error ${esc(answer)} when this page was opened. Please check that this is the page that you wanted, and not a message about an error.`) : ''}
      ${ck(i.sent ? 'ok' : 'warn', i.sent ? 'The code of the page, both as the site sent it and as your browser had it.' : 'The code of the page as your browser had it. The site did not allow a second copy as it sent it.')}
      ${ck('ok', i.gone.length ? `The text of the page, with ${count(i.gone.length, 'part')} from further down that the page had taken out again while it was scrolled.` : 'The text of the page.')}
      ${parts.map(([k, [n, all]]) => ck(n === all || !/^(Pictures|Videos|Sound)/.test(k) || /^Videos/.test(k) && all - n <= i.recorded.length ? 'ok' : 'warn', `${esc(k)}: ${n.toLocaleString('en-US')} of ${all.toLocaleString('en-US')}.`)).join('')}
      ${i.recorded.length ? ck('ok', `${count(i.recorded.length, 'video')} recorded while playing.`) : ''}
      ${lost.length || i.outside.length ? ck('warn', `Not copied: ${[...lost.map(m => `${esc(m.what)} (${esc(m.why)})`), ...(i.outside.length ? [`${count(i.outside.length, 'part')} from another site`] : [])].join(', ')}.${lost.some(m => /video/.test(m.what)) ? '<p class="hint">To keep a video, please open its own post or page, start it there, and press the button again. Keepsake can then copy it, or record it while it plays.</p>' : ''}${S.added.some(a => /\.mht/i.test(a.was)) || !i.outside.length && lost.every(m => /video/.test(m.what)) ? '' : `<p class="hint">You can still keep ${lost.some(m => /video/.test(m.what)) ? 'the rest' : 'these'}. Go back to the page, press ${saveKeys}, choose “Webpage, Single File” as the format, and drop that file here.</p>`}`) : ''}
      ${i.notes.map(n => ck(/^Bars and boxes/.test(n) ? 'ok' : 'warn', esc(n))).join('')}${S.broken ? ck('bad', `${count(S.broken, 'file')} changed on the way here. Please make the copy again.`) : ''}` : ''}
      ${S.added.map((a, n) => ck('ok', `${esc(a.was)}, ${size(a.size)}, added by you. ${a.gave ? `${count(a.gave, 'missing file')} came out of it. ` : ''}${S.saved ? '' : `<button class="lnk" type="button" data-drop="${n}">Take it out</button>`}`)).join('')}
    </ul><p style="margin:16px 0 0"><button class="btn" type="button" id="more">Add a file to this archive</button></p>
  </div>${S.saved ? done() : form()}`;
  $('#copy-of').querySelectorAll('[data-shot]').forEach(img => { img.src = link(S.files.get(shots[+img.dataset.shot].name)); });
  $('#copy-of').querySelectorAll('[data-tape]').forEach(v => { v.src = link(S.files.get(tapes[+v.dataset.tape].file)); });
  $('#more').onclick = () => $('#file').click();
  $('#copy-of').querySelectorAll('[data-drop]').forEach(b => { b.onclick = () => { const [a] = S.added.splice(+b.dataset.drop, 1); for (const x of [a, ...(i?.list || []).filter(x => x.out === a.name).map(x => ({ name: x.file, x }))]) { S.files.delete(x.name); S.sums.delete(x.name); if (x.x) { delete x.x.file; delete x.x.out; } } hold(); draw(); }; });
  if (S.saved) wire(); else { $('#form').onsubmit = guard(async (e) => { e.preventDefault(); await seal(); }); $('#form').oninput = hold; }
  show('copy-of');
}
const hold = () => { const f = $('#form'); if (f) for (const e of f.elements) if (e.name) S.form[e.name] = e.type === 'checkbox' ? e.checked : e.value; };
function form() {
  const f = S.form, v = (k, d = '') => esc(f[k] ?? d), on = (k) => f[k] === false ? '' : 'checked', field = (name, label, hint = '', more = '', area = false) => `<label class="fld"><span>${label}</span>${area ? `<textarea name="${name}" rows="2">${v(name)}</textarea>` : `<input type="text" name="${name}" value="${v(name)}" autocomplete="off" ${more}>`}${hint ? `<span class="hint">${hint}</span>` : ''}</label>`;
  const newest = S.added.map(a => a.made || a.modified).sort().at(-1) || new Date().toISOString(), here = (t) => { const d = new Date(t); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16); };
  if (f.collector == null) f.collector = remember('kit-who'); if (f.investigation == null) f.investigation = window.KitCase?.current?.label || '';
  let host = ''; try { host = new URL(S.info?.url || f.url).hostname; } catch {}
  return `<form class="rev-side" id="form"><h2>Complete the record</h2>
    ${S.info ? '' : `${field('url', 'Address of the page', '', 'required inputmode="url" placeholder="https://"')}${field('title', 'Title of the page')}<label class="fld"><span>When you saved it</span><input type="datetime-local" name="when0" required value="${v('when0', here(newest))}"></label>`}
    ${field('collector', 'Your name', 'Initials or a staff number are fine too, as long as your organisation knows who that is.', 'required maxlength="120"')}
    ${field('investigation', 'Investigation')}
    ${field('why', 'Why you are keeping this page', '', '', true)}
    ${field('account', 'Account you were signed in with', 'Please leave this empty if you were not signed in. The archive shows the account wherever the page does. Its code can also hold keys to your visit, so please sign out of the site before you share the archive, which normally makes them useless.')}
    <details ${f.when || f.where || f.author || f.basis || f.note ? 'open' : ''}><summary>What you know about the content</summary>
      ${field('when', 'When it was made')}${field('where', 'Where')}${field('author', 'Who made it')}${field('basis', 'How you know this', '', '', true)}${field('note', 'Anything else', '', '', true)}</details>
    <fieldset><legend>To ask when you save</legend>
      <label class="tick"><input type="checkbox" name="clock" ${on('clock')}><span>The time, from two independent clocks<span class="hint">They sign the archive’s fingerprint, which proves that it existed at that moment. They never see the page.</span></span></label>
      <label class="tick"><input type="checkbox" name="ip" ${on('ip')}><span>The internet address of this computer<span class="hint">The protocol asks for it. Cloudflare is asked, and the address goes into the archive. Please leave it out if that could put someone in danger.</span></span></label>
      <label class="tick"><input type="checkbox" name="whois" ${on('whois')}><span>Who runs the site<span class="hint">Cloudflare and the public register of names are asked about ${host ? `“${esc(host)}”` : 'the name of the site'}.</span></span></label></fieldset>
    <button class="btn pri lg" id="seal">Seal and save the archive</button>
    <p class="hint">${S.handed === 'hand' ? 'Your files have not left this computer.' : 'So far, nothing has left your computer.'}</p></form>`;
}

// ---------------------------------------------------------------- seal and save
async function seal() {
  hold(); const f = S.form, i = S.info, url = i?.url || safeUrl(f.url.trim()), b = $('#seal'); if (!url) throw new Error('Please fill in the whole address of the page, starting with https://');
  b.disabled = true; const tell = (t) => { b.textContent = t; };
  try {
    remember('kit-who', f.collector.trim());
    const host = new URL(url).hostname, notes = [...S.notes], ask = async (on, what, fn) => { if (!on) return null; try { return await fn(); } catch (e) { notes.push(`${what} ${e.status || /^(gave|answered|has)/.test(e.message) ? e.message : 'did not answer'}.`); return null; } };
    tell('Asking who runs the site'); const [ip, addresses, who] = await Promise.all([ask(f.ip, 'The service for this computer’s internet address', ownAddress), ask(f.whois && host, 'The service for the site’s internet addresses', () => siteAddresses(host)), ask(f.whois && host.includes('.'), 'The register of domain names', () => owner(host))]);
    if (!f.ip) notes.push('The collector chose not to record the internet address of this computer.'); if (!f.whois) notes.push('The collector chose not to ask who runs the site.');
    tell('Making a copy to look at'); const text = async (n) => (await S.files.get(n)?.text()) ?? '', html = i ? await text('original/dom.html.txt') : '', out = new Map(S.files), prints = new Map(S.sums), put = async (n, v, type) => { const x = new Blob([v], { type }); out.set(n, x); prints.set(n, await hash(x)); };
    if (i) try { const info = structuredClone(i); await put('page.html', await viewable({ html, base: i.url, styles: i.styles, info, text }), 'text/html'); } catch (e) { console.warn(e); notes.push('The copy to look at could not be made. The picture and the original files are complete.'); }
    const now = new Date(), moment = i ? null : new Date(f.when0).toISOString(), shots = new Map((i?.shots || []).map(s => [s.name, s])), t = (k) => (f[k] || '').trim();
    const r = {
      format: 'keepsake-record', version: 1, tool: HERE,
      collection: { investigation: t('investigation'), collector: t('collector'), account: t('account'), why: t('why'), ip, started: i?.started || moment, ended: i?.ended || moment, sealed: now.toISOString(), zone: Intl.DateTimeFormat().resolvedOptions().timeZone, handed: S.handed, compared: S.compared || '', notes },
      target: { url, title: i?.title ?? t('title'), addresses: addresses || [], owner: who }, known: { when: t('when'), where: t('where'), author: t('author'), basis: t('basis'), note: t('note') },
      facts: i ? facts(html, url) : [], added: S.added.map(({ name, was, size, type, sha256, modified, of }) => ({ name, was, size, type, sha256, modified, of })), button: i
    };
    const rank = (n) => ['page.html', 'screenshot', 'text.txt', 'original/', 'files/', 'added/'].findIndex(p => n.startsWith(p)), names = [...out.keys()].sort((a, c) => rank(a) - rank(c) || a.localeCompare(c, 'en', { numeric: true }));
    const from = new Map(i ? [...i.list.filter(x => x.file).map(x => [x.file, x.out ? `${x.url}, out of ${x.out}` : x.width ? `${x.url}, ${x.width} × ${x.height} pixels${x.sound ? '' : ', without sound'}` : x.url]), ...i.recorded.map(x => [x.file, `Recorded from ${stamp(x.from)} to ${stamp(x.to)}${x.complete ? '' : ', stopped before the end'}`]), ...i.frames.map(x => [x.name, x.url]), ['original/dom.html.txt', i.url], ...(i.gone.length ? [['original/scrolled.html.txt', i.url]] : []), ...(i.sent ? [[i.sent.file || 'original/source.html.txt', i.sent.url]] : [])] : []);
    r.files = names.map(n => ({ name: n, size: out.get(n).size, sha256: prints.get(n), ...(from.has(n) ? { from: from.get(n) } : {}), ...(shots.has(n) ? { width: shots.get(n).width, height: shots.get(n).height } : {}) }));
    await put('record.json', JSON.stringify(r, null, 1), 'application/json'); r.files.push({ name: 'record.json', size: out.get('record.json').size, sha256: prints.get('record.json') });
    const list = new Blob([sums(r.files)], { type: 'text/plain' }), print = await hash(list), digest = Uint8Array.from(print.match(/../g), x => parseInt(x, 16));
    tell('Asking the time'); const stamps = f.clock ? (await Promise.all(CLOCKS.map(c => ask(true, `The time service ${c.url}`, () => askClock(c, digest))))).filter(Boolean) : []; if (!f.clock) notes.push('The collector chose not to ask for an independent time stamp.');
    tell('Packing'); const name = `${host.replace(/[^a-z0-9.-]/gi, '') || 'page'} ${(r.collection.started).slice(0, 16).replace(/[T:]/g, '-')}`; r.seal = { file: `${name}.zip`, sha256: print, stamps };
    const page = new Blob([report(r, await small(i?.shots?.[0] && S.files.get(i.shots[0].name)))], { type: 'text/html' }), folder = names.concat('record.json').map(n => [n, out.get(n)]);
    const pack = await zip([['report.html', page], ...folder, ['hashes.txt', list], ...stamps.map(s => [`seal/${s.id}.tsr`, s.token]), ['seal/how-to-check.txt', new Blob([howTo(r)])]], now);
    S.saved = { file: new File([pack], `${name}.zip`, { type: 'application/zip' }), page, r, thumb: await small(i?.shots?.[0] && S.files.get(i.shots[0].name), 320, 240) }; if (!LEARN) save(); say(''); draw();
  } finally { if (b.isConnected) { b.disabled = false; tell('Seal and save the archive'); } }
}
// The top of the picture, small enough to stand in the report or in the case.
async function small(blob, w = 900, most = 1500) {
  if (!blob) return ''; try { const m = await createImageBitmap(blob), k = Math.min(1, w / m.width), c = Object.assign(document.createElement('canvas'), { width: Math.round(m.width * k), height: Math.round(Math.min(m.height * k, most)) }), x = c.getContext('2d'); x.drawImage(m, 0, 0, m.width, c.height / k, 0, 0, c.width, c.height); m.close(); return c.toDataURL('image/jpeg', .82); } catch { return ''; }
}
const clock = (st) => { const s = st.map(x => x.behind).sort((a, b) => Math.abs(b) - Math.abs(a))[0]; return Math.abs(s) < 2 ? 'Your computer’s clock agrees with this to within two seconds.' : `Your computer’s clock is ${count(Math.round(Math.abs(s)), 'second')} ${s > 0 ? 'behind' : 'ahead'}. The report says so too.`; };
const save = () => { const a = Object.assign(document.createElement('a'), { href: link(S.saved.file), download: S.saved.file.name }); a.click(); };
function done() {
  const { file, r } = S.saved, c = r.collection, st = r.seal.stamps;
  return `<div class="rev-side" id="done"><h2>The archive is saved</h2><p style="margin:0">${esc(file.name)}, ${size(file.size)}, ${LEARN ? 'would now be' : 'is'} in your downloads folder. Open report.html in it to read everything about this collection.</p>
    <ul class="checks" style="margin:0">
      ${ck('ok', `${count(r.files.length, 'file')}, each with its own fingerprint (SHA-256).`)}
      ${st.length ? ck('ok', `${st.map(s => `${stamp(s.time)}, signed by ${esc(s.by || s.service)}`).join('<br>')}<p class="hint">${clock(st)}</p>`) : ck('warn', c.notes.some(n => /chose not to ask for an independent/.test(n)) ? 'There is no independent time stamp, because you left it out.' : 'The clocks did not answer, so there is no independent time stamp. You can press “Change the record” and save again.')}
      ${c.notes.filter(n => !/chose not to|time service/.test(n)).map(n => ck('warn', esc(n))).join('')}</ul>
    <p style="margin:0">Please keep this file as it is, and work with a copy of it. Three copies in two different places are a good habit.</p>
    <div class="acts"><button class="btn pri" type="button" data-kit-save>Save it to your case</button><button class="btn" type="button" id="read">Read the report</button><button class="btn" type="button" id="resave">Download it again</button><button class="btn" type="button" id="change">Change the record</button></div>
    <p class="hint">Fingerprint of the list of files:</p><p class="print" style="margin:-10px 0 0">${esc(r.seal.sha256)}</p></div>`;
}
function wire() { $('#read').onclick = () => window.open(link(S.saved.page), '_blank', 'noopener'); $('#resave').onclick = save; $('#change').onclick = () => { S.saved = null; draw(); }; }

// ---------------------------------------------------------------- checking an archive
async function look(file) {
  say('Comparing every file with its fingerprint.'); const c = await check(await unzip(file), hash), bad = c.rows.filter(r => r.state !== 'same'), r = c.record, row = (k, v) => v ? `<tr><th scope="row">${esc(k)}</th><td>${v}</td></tr>` : '', fine = !bad.length && !c.extra.length && c.rows.length, dated = c.stamps.some(s => s.fits);
  $('#checked').innerHTML = `<div><p class="eyebrow">${esc(file.name)}</p><h2>${!fine ? 'This archive is not the way it was sealed' : dated ? 'Nothing has changed since this archive was sealed' : 'The files fit the list in this archive'}</h2>
    <ul class="checks">${ck(bad.length ? 'bad' : 'ok', `${(c.rows.length - bad.length).toLocaleString('en-US')} of ${count(c.rows.length, 'file')} ${c.rows.length === 1 ? 'has' : 'have'} the fingerprint in the list.`)}
      ${bad.map(x => ck('bad', `${esc(x.name)} ${x.state === 'missing' ? 'is missing' : 'was changed'}.`)).join('')}${c.extra.map(n => ck('bad', `${esc(n)} is not in the list. Someone added it later.`)).join('')}
      ${c.stamps.map(s => s.time ? ck(s.fits ? 'ok' : 'bad', s.fits ? `The list of fingerprints existed on ${stamp(s.time)}, according to ${esc(s.by || s.name)}.` : `${esc(s.name)} is a time stamp for another list of files.`) : ck('warn', `${esc(s.name)} could not be read.`)).join('') || ck('warn', 'The archive has no independent time stamp, so it does not prove when it was made.')}</ul>
    ${r ? `<h3>What the record says</h3><table class="t"><tbody>${row('Web address', esc(r.target?.url))}${row('Title', esc(r.target?.title))}${row('Collected', r.collection?.started ? stamp(r.collection.started) : '')}${row('Sealed', r.collection?.sealed ? stamp(r.collection.sealed) : '')}${row('Collector', esc(r.collection?.collector))}${row('Investigation', esc(r.collection?.investigation))}</tbody></table>` : ''}</div>
    <div class="rev-side"><h2>What this check means</h2><p style="margin:0">${c.stamps.length ? 'Someone who changes a file has to change the list too, and then the time stamps no longer fit. So the times on the left are the ones to look at.</p><p style="margin:0">This page reads the time stamps, and it does not check their signatures. The file how-to-check.txt in the archive has the command for that.' : 'Without a time stamp, someone could have changed a file and the list together. If you wrote down the fingerprint below when the archive was made, you can still compare it.'}</p>
    <p style="margin:0">The report is not in the list, because it shows the list’s own fingerprint, so please compare it with the record on the left.</p><p class="hint">Fingerprint of the list of files:</p><p class="print" style="margin:-10px 0 0">${esc(c.print)}</p></div>`;
  show('checked'); say('');
}

// ---------------------------------------------------------------- the case file
window.kitCase = {
  file: () => S?.saved?.file || null, receive: guard((f) => take([f])),
  offer: () => { if (!S?.saved) return []; const { file, r, thumb } = S.saved, c = r.collection; return [{ key: `keepsake:${r.seal.sha256}`, kind: 'image', title: `Web page kept: ${r.target.title || r.target.url}`.slice(0, 200), text: `${r.target.url}, collected on ${stamp(c.started)} by ${c.collector}. ${count(r.files.length, 'file')}, fingerprint of the list ${r.seal.sha256}. ${r.seal.stamps.map(s => `Time stamp ${stamp(s.time)}, signed by ${s.by || s.service}.`).join(' ')}`.trim(), when: c.started.slice(0, 10), link: r.target.url, thumb: thumb || null, made: { by: 'Keepsake' }, source: { file, name: r.target.title || r.target.url, url: r.target.url, collected: c.started, collector: c.collector, how: 'Kept with Keepsake from the browser of the collector. The archive holds the report.' } }]; }
};
