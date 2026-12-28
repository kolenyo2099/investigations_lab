// The case page: everything the tools saved, in one place, with what still needs checking.
import { esc, safeUrl, STATUS, parseWhen, parsePlace, toStored, toShown, checkWriteup, findingsCsv, sourcesCsv, geojson, readExif, readSidekick, pointer, report } from './core.js';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
for (let i = 0; i < 100 && !window.KitBar && window.KitCase?.supported !== false; i++) await new Promise(r => setTimeout(r, 50));
const K = window.KitCase, B = window.KitBar;
const VIEWS = { overview: 'Overview', findings: 'Findings', sources: 'Sources', subjects: 'Subjects', time: 'Timeline', map: 'Map', write: 'Write-up' };
const KINDS = ['Person', 'Vehicle', 'Place', 'Organisation', 'Account', 'Flag, logo or marking', 'Weapon or equipment', 'Something else'];
let view = VIEWS[location.hash.slice(1)] ? location.hash.slice(1) : 'overview', filt = { status: '', tool: '', source: '', subject: '', q: '' }, tiles = false, opened = null, dirty = false;
const plural = (n, a, b = a + 's') => `${n.toLocaleString('en-US')} ${n === 1 ? a : b}`;
const say = (t) => { const m = $('#msg'); m.textContent = t; m.hidden = !t; clearTimeout(say.t); say.t = setTimeout(() => { m.hidden = true; }, 7000); };
const run = async (fn) => { try { return await fn(); } catch (e) { console.error(e); say(e.message || 'That did not work.'); } };
const D = () => ({ label: K.current.label, meta: K.meta(), findings: K.all('finding'), sources: K.all('source'), subjects: K.all('subject') });
const WHO = new URLSearchParams(location.search).has('learn') ? 'kit-learn-who' : 'kit-who', who = { get: () => localStorage.getItem(WHO) || '', set: (v) => v ? localStorage.setItem(WHO, v) : localStorage.removeItem(WHO) };
const download = (data, name, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); };
const base = () => K.current.label.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'case';
const opt = (v, t, sel) => `<option value="${esc(v)}"${v === sel ? ' selected' : ''}>${esc(t)}</option>`;
const status = (s) => `<span class="st ${esc(s)}">${esc(STATUS[s])}</span>`;
const fld = (label, inner) => `<label class="fld"><span>${label}</span>${inner}</label>`;

// ---------------------------------------------------------------- drawing
function row(f, d) {
  const s = d.sources.find(x => x.id === f.source);
  return `<button type="button" class="fr" data-f="${esc(f.id)}"><span class="no">F${f.n}</span><span class="im">${f.thumb ? `<img src="${esc(f.thumb)}" alt="" loading="lazy">` : ''}</span><span><b>${esc(f.title)}</b><span class="m">${esc([s ? `S${s.n} ${s.name}` : 'No source', pointer(f), B.NAMES[f.tool]].filter(Boolean).join(' · '))}</span></span>${status(f.status)}</button>`;
}
const pages = {
  overview(d) {
    const by = (s) => d.findings.filter(f => f.status === s).length, m = d.meta, todo = [];
    const leads = by('lead'), noSrc = d.findings.filter(f => !f.source && f.status !== 'dismissed').length, noFrom = d.sources.filter(s => !s.url && !s.how).length, noCopy = d.sources.filter(s => s.sha256 && !s.copy).length, links = d.sources.filter(s => !s.sha256).length;
    const wr = checkWriteup(toShown(m.writeup, d.findings), d.findings);
    if (leads) todo.push([`${plural(leads, 'lead')} nobody has checked`, 'findings', { status: 'lead' }]);
    if (noSrc) todo.push([`${plural(noSrc, 'finding')} without a source`, 'findings', { source: 'none' }]);
    if (noFrom) todo.push([`${plural(noFrom, 'source')} with no note of where ${noFrom === 1 ? 'it' : 'they'} came from`, 'sources']);
    if (links) todo.push([`${plural(links, 'link')} saved without a file; the page behind ${links === 1 ? 'it' : 'them'} may disappear`, 'sources']);
    if (noCopy) todo.push([`${plural(noCopy, 'file')} known only by fingerprint, with no copy in the case`, 'sources']);
    if (wr.length) todo.push([`${plural(wr.length, 'place')} in the write-up to look at`, 'write']);
    return `<p class="headline"><b>${plural(d.findings.length, 'finding')}</b> from ${plural(d.sources.length, 'source')}: ${by('checked')} checked, ${leads} not checked yet and ${by('dismissed')} dismissed.</p>
    <div class="two${d.findings.length ? ' busy' : ''}"><section class="card"><header class="card-h"><h3>The question</h3></header><form class="pad" data-form="meta">
      ${fld('Name of the case', `<input type="text" name="label" maxlength="80" required value="${esc(d.label)}">`)}${fld('What are you trying to find out?', `<textarea name="question" rows="3">${esc(m.question)}</textarea>`)}
      ${fld('Your name or initials, for the record of who checked what', `<input type="text" name="who" maxlength="60" value="${esc(who.get())}">`)}<p class="hint">Your initials are kept in this browser outside the case, unencrypted.</p><div class="acts"><button class="btn pri">Save</button></div></form></section>
    <section class="card"><header class="card-h"><h3>Still to do</h3></header>${todo.length ? `<ul class="todo">${todo.map(([t, v, fl]) => `<li><span>${esc(t)}</span><button type="button" class="lnk" data-go="${v}" data-filter="${esc(JSON.stringify(fl || {}))}">Show</button></li>`).join('')}</ul>` : `<p class="empty">${d.findings.length ? 'Nothing is waiting.' : 'Nothing has been saved yet. Open any tool and use Save to case, or add sources here.'}</p>`}</section></div>
    <section class="card"><header class="card-h"><div><h3>Keep the case safe</h3><p class="sub" id="saved"></p></div></header><div class="pad">
      <p>The case exists only in this browser. Clearing the browser’s data deletes it, so save a copy often. The saved file is encrypted with the same passphrase.</p>
      <div class="acts"><button class="btn pri" type="button" data-act="export">Save the case to a file</button><button class="btn" type="button" data-act="share">Send the case to a colleague</button><button class="btn" type="button" data-act="merge">Merge a colleague’s copy</button></div>
      <p class="hint">A colleague opens the file with the passphrase, which you should give them some other way than the file. “Send the case to a colleague” opens HRC Share, for which you both need a password from the Lab. When you merge their copy back, the newer version of each finding is kept.</p>
      <details><summary>Change the passphrase, or delete the case</summary><form class="acts" data-form="pass" style="margin-top:10px;align-items:flex-end">${fld('Current passphrase', '<input type="password" name="old" required autocomplete="current-password">')}${fld('New passphrase', `<input type="password" name="p" minlength="${K.MIN_PASS}" required autocomplete="new-password">`)}${fld('New passphrase again', '<input type="password" name="q" required autocomplete="new-password">')}<button class="btn">Change</button></form><p class="hint">Files saved earlier still open with the old passphrase.</p><p><button class="btn" type="button" data-act="destroy">Delete this case from this browser</button></p></details></div></section>
    <section class="card"><header class="card-h"><h3>Tools that can add to it</h3></header><div class="pad"><div class="acts">${Object.entries({ queryforge: 'queryforge', kiln: 'kiln', 'ch-ch-changes': 'ch-ch-changes', ...Object.fromEntries(Object.entries(B.TOOLS).filter(([k]) => k !== 'hrcshare').map(([k, v]) => [k, v[0]])) }).map(([k, dir]) => `<a class="btn" href="../${dir}/" target="_blank">${esc(B.NAMES[k])}</a>`).join('')}</div></div></section>`;
  },
  findings(d) {
    const tools = [...new Set(d.findings.map(f => f.tool || ''))], q = filt.q.toLowerCase();
    const list = d.findings.filter(f => (!filt.status || f.status === filt.status) && (!filt.tool || (f.tool || 'hand') === filt.tool) && (!filt.source || (filt.source === 'none' ? !f.source : f.source === filt.source)) && (!filt.subject || f.subjects?.includes(filt.subject)) && (!q || [`F${f.n}`, f.title, f.text, f.note, f.how].join(' ').toLowerCase().includes(q)));
    return `<div class="filters"><button class="btn pri" type="button" data-act="new-finding">Write a finding</button>
      ${fld('Search', `<input type="search" data-filt="q" value="${esc(filt.q)}">`)}${fld('Status', `<select data-filt="status">${opt('', 'Any', filt.status)}${Object.entries(STATUS).map(([k, v]) => opt(k, v, filt.status)).join('')}</select>`)}
      ${fld('Tool', `<select data-filt="tool">${opt('', 'Any', filt.tool)}${tools.map(t => opt(t || 'hand', B.NAMES[t] || 'By hand', filt.tool)).join('')}</select>`)}${fld('Source', `<select data-filt="source">${opt('', 'Any', filt.source)}${opt('none', 'No source', filt.source)}${d.sources.map(s => opt(s.id, `S${s.n} ${s.name}`.slice(0, 60), filt.source)).join('')}</select>`)}
      ${fld('Concerns', `<select data-filt="subject">${opt('', 'Anyone', filt.subject)}${d.subjects.map(s => opt(s.id, s.name, filt.subject)).join('')}</select>`)}</div>
      <section class="card"><header class="card-h"><div><h3>${plural(list.length, 'finding')}</h3><p class="sub">Open one to check it, dismiss it or add to it.</p></div><div class="ctl"><button class="btn sm" type="button" data-act="csv">Save as a spreadsheet (.csv)</button></div></header>${list.map(f => row(f, d)).join('') || '<p class="empty">No findings match.</p>'}</section>`;
  },
  sources(d) {
    return `<div class="acts"><button class="btn pri" type="button" data-act="add-files">Add files</button><button class="btn" type="button" data-act="add-link">Add a link</button>${d.sources.length ? '<button class="btn" type="button" data-act="manifest">Save the list of sources (.csv)</button>' : ''}</div>
      <p class="hint" style="max-width:80ch">Record each source before you work on it. The case works out the SHA-256 of a file, a fingerprint that changes if a single byte does, so you can show later that the file is the one you collected. It cannot fetch web pages: save the page or take a screenshot yourself, then add the file here.</p>
      <section class="card">${d.sources.length ? `<div class="tbl-wrap" style="max-height:none;border:0"><table><thead><tr><th></th><th>Source</th><th>Where it came from</th><th>Collected</th><th>SHA-256</th><th>Copy</th><th class="num">Findings</th></tr></thead><tbody>${d.sources.map(s => `<tr data-s="${esc(s.id)}"><td class="mono">S${s.n}</td><td><button type="button" class="lnk" style="text-align:left">${esc(s.name)}</button></td><td style="overflow-wrap:anywhere">${esc((s.url || s.how || 'Not recorded').slice(0, 90))}</td><td class="nowrap">${esc(s.collected || 'Not recorded')}</td><td class="mono">${s.sha256 ? esc(s.sha256.slice(0, 12)) + '…' : 'No file'}</td><td>${s.copy ? 'Yes' : 'No'}</td><td class="num">${d.findings.filter(f => f.source === s.id).length}</td></tr>`).join('')}</tbody></table></div>` : '<p class="empty">No sources yet. Drop files anywhere on this page, or use Add files.</p>'}</section>`;
  },
  subjects(d) {
    return `<form class="filters" data-form="subject">${fld('Name', '<input type="text" name="name" maxlength="80" required>')}${fld('Kind', `<select name="kind">${KINDS.map(k => opt(k, k)).join('')}</select>`)}<button class="btn pri">Add</button></form>
    <p class="hint" style="max-width:80ch">A subject gathers what every tool found about one person, vehicle, place or thing. Putting findings together is your judgment; no tool confirms that two pictures show the same person.</p>
    ${d.subjects.map(s => { const fs = d.findings.filter(f => f.subjects?.includes(s.id)), src = new Set(fs.map(f => f.source).filter(Boolean)), also = d.subjects.filter(o => o.id !== s.id && d.findings.some(f => f.subjects?.includes(o.id) && (src.has(f.source) || f.subjects.includes(s.id))));
      return `<section class="card"><header class="card-h"><div><h3>${esc(s.name)}</h3><p class="sub">${esc(s.kind)}. ${plural(fs.length, 'finding')} in ${plural(src.size, 'source')}${also.length ? `; in the same source as ${esc(also.map(o => o.name).join(', '))}` : ''}.</p></div><button class="btn sm" type="button" data-subj="${esc(s.id)}">Edit</button></header>${s.about ? `<p class="pad" style="margin:0">${esc(s.about)}</p>` : ''}${fs.map(f => row(f, d)).join('')}</section>`; }).join('') || '<section class="card"><p class="empty">No subjects yet.</p></section>'}`;
  },
  time(d) {
    const all = d.findings.map(f => [parseWhen(f.when), f]), dated = all.filter(([w, f]) => w && f.status !== 'dismissed').sort((a, b) => a[0][0] - b[0][0]), un = all.filter(([w, f]) => !w && f.status !== 'dismissed').length, days = new Map();
    for (const [, f] of dated) { const k = f.when.slice(0, 10); days.set(k, [...(days.get(k) || []), f]); }
    return `<p class="headline"><b>${plural(dated.length, 'finding')}</b> with a date${un ? `; ${un} ${un === 1 ? 'has' : 'have'} none and ${un === 1 ? 'is' : 'are'} left out` : ''}. Dismissed findings are not shown.</p><section class="card">${[...days].map(([k, fs]) => `<div class="day"><time>${esc(k)}</time><div>${fs.map(f => row(f, d)).join('')}</div></div>`).join('') || '<p class="empty">Give a finding a date and it appears here.</p>'}</section>
    ${dated.length ? '<div class="acts"><button class="btn" type="button" data-act="to-events">Open in the Event Data Explorer</button></div>' : ''}`;
  },
  map(d) {
    const fs = d.findings.filter(f => f.place), groups = new Map(); for (const f of fs) groups.set(f.source, [...(groups.get(f.source) || []), f]);
    return `<p class="headline"><b>${plural(fs.length, 'finding')}</b> with a place. ${fs.length ? 'Green is checked, orange is a lead and grey was ruled out.' : ''}</p><section class="card"><header class="card-h"><label class="chk"><input type="checkbox" id="tiles"${tiles ? ' checked' : ''}> Street map background</label><p class="sub">With it on, OpenStreetMap’s server sees which areas you look at. The outline is built in and contacts nobody.</p><button class="btn sm" type="button" data-act="geojson"${fs.length ? '' : ' disabled'}>Save places (.geojson)</button></header><div id="map"></div></section>
    ${[...groups].filter(([, l]) => l.length > 1).map(([sid, l]) => { const s = d.sources.find(x => x.id === sid); return `<section class="card"><header class="card-h"><div><h3>Candidate places for ${esc(s ? `S${s.n} ${s.name}` : 'findings with no source')}</h3><p class="sub">Compare them, and record why each one was ruled out.</p></div></header><div class="tbl-wrap"><table><thead><tr><th></th><th>Place</th><th>Coordinates</th><th>Status</th><th>For and against</th></tr></thead><tbody>${[...l].sort((a, b) => ['checked', 'lead', 'dismissed'].indexOf(a.status) - ['checked', 'lead', 'dismissed'].indexOf(b.status)).map(f => `<tr data-f="${esc(f.id)}"><td class="mono">F${f.n}</td><td><button type="button" class="lnk" style="text-align:left">${esc(f.title)}</button></td><td class="mono nowrap">${f.place.lat.toFixed(5)}, ${f.place.lng.toFixed(5)}</td><td>${status(f.status)}</td><td>${esc([f.how, f.note].filter(Boolean).join(' ') || 'Nothing written yet')}</td></tr>`).join('')}</tbody></table></div></section>`; }).join('')}`;
  },
  write(d) {
    const m = d.meta;
    return `<div class="wr"><section class="card"><header class="card-h"><div><h3>Write-up</h3><p class="sub">Cite findings as [F3]. Leave an empty line between paragraphs, and start a heading with #.</p></div></header><div class="pad">${fld('Title', `<input type="text" id="wtitle" maxlength="160" value="${esc(m.title || '')}">`)}<textarea id="wtext" aria-label="Write-up">${esc(toShown(m.writeup, d.findings))}</textarea><p class="hint" id="wsaved" role="status">Saved in the case as you write.</p></div></section>
    <div style="display:grid;gap:16px"><section class="card"><header class="card-h"><h3>What it rests on</h3></header><ul class="cks" id="cks"></ul></section>
    <section class="card"><header class="card-h"><h3>Cite a finding</h3></header><div class="pickf">${d.findings.filter(f => f.status !== 'dismissed').map(f => `<button type="button" class="fr" style="grid-template-columns:44px minmax(0,1fr) auto" data-cite="${f.n}"><span class="no">F${f.n}</span><b>${esc(f.title)}</b>${status(f.status)}</button>`).join('') || '<p class="empty">No findings yet.</p>'}</div></section>
    <section class="card"><header class="card-h"><h3>Save as a report</h3></header><form class="pad" data-form="report"><label class="chk"><input type="checkbox" name="leads"> List leads nobody has checked</label><label class="chk"><input type="checkbox" name="dismissed" checked> List what was ruled out, and why</label><label class="chk"><input type="checkbox" name="pictures"> Include pictures</label><label class="chk"><input type="checkbox" name="people"> Include who collected and checked</label><p class="hint">The report is one web page that opens in any browser and can be printed to PDF. It is not encrypted. Every claim links to its finding, and every finding to its source.</p><div class="acts"><button class="btn pri">Save the report</button></div></form></section>
    ${m.older?.length ? `<section class="card"><header class="card-h"><h3>Earlier versions</h3></header>${m.older.map((o, i) => `<details class="pad"><summary>${esc(o.at.slice(0, 16).replace('T', ' '))}</summary><p style="white-space:pre-wrap">${esc(toShown(o.text, d.findings))}</p><button class="btn sm" type="button" data-older="${i}">Use this version</button></details>`).join('')}</section>` : ''}</div></div>`;
  }
};
let map = null;
async function drawMap() {
  map?.remove(); map = L.map('map', { worldCopyJump: true }).setView([20, 10], 2); const box = map.getContainer(); box.focus = () => HTMLElement.prototype.focus.call(box, { preventScroll: true }); // the page must not scroll under the first press on the map
  if (tiles) L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap contributors' }).addTo(map);
  const pts = K.all('finding').filter(f => f.place), col = { checked: '#0a7b5e', lead: '#d97a00', dismissed: '#98a2a9' }, here = map;
  const g = L.featureGroup(pts.map(f => L.circleMarker([f.place.lat, f.place.lng], { radius: 8, color: '#0f1720', weight: 1.5, fillColor: col[f.status], fillOpacity: .9 }).bindTooltip(esc(`F${f.n} ${f.title}`)).on('click', () => openFinding(f.id))));
  if (pts.length) map.fitBounds(g.getBounds().pad(.3), { maxZoom: 14 });
  if (!tiles) { const t = await (await fetch('countries.json')).json(); if (map !== here) return; L.geoJSON(topojson.feature(t, t.objects.countries), { interactive: false, style: { fillColor: '#e5e8e3', fillOpacity: 1, color: '#9aa6ae', weight: .8 } }).addTo(map); }
  g.addTo(map).bringToFront();
}
function draw() {
  const v = $('#view'), on = !!K.current;
  $('#nav').hidden = $('#lock').hidden = !on;
  if (!on) { opened = null; if ($('#dlg').open) $('#dlg').close(); $('#dlg').replaceChildren(); v.dataset.view = ''; return gate(); }
  const keep = v.dataset.view === view ? v.scrollTop : 0, act = document.activeElement?.dataset?.filt, pos = document.activeElement?.selectionStart;
  $('#nav').innerHTML = Object.entries(VIEWS).map(([k, t]) => `<button type="button" data-go="${k}" class="${k === view ? 'on' : ''}" aria-pressed="${k === view}">${t}</button>`).join('');
  v.innerHTML = `<div class="page">${pages[view](D())}</div>`; v.dataset.view = view; v.scrollTop = keep;
  if (act) { const e = $(`[data-filt=${act}]`); e?.focus(); if (act === 'q') e.setSelectionRange(pos, pos); }
  if (view === 'map') run(drawMap); else { map?.remove(); map = null; }
  if (view === 'write') writeChecks();
  if (view === 'overview') K.list().then(l => { const c = l.find(x => x.id === K.current?.id), el = $('#saved'); if (el && c) el.textContent = c.saved ? `Last saved to a file on ${c.saved.slice(0, 16).replace('T', ' at ')} UTC.` : 'Never saved to a file yet.'; });
}
const go = (v, f) => { if (view === 'write') flush(); view = v; if (f) filt = { status: '', tool: '', source: '', subject: '', q: '', ...f }; history.replaceState(null, '', '#' + v); draw(); };
async function gate() {
  const cases = await K.list(); if (K.current) return;
  $('#view').innerHTML = `<div class="page"><div class="gate"><h1>One record of everything you find</h1><p class="lede">A case brings the tools together. Whatever you find in a video, a transcript, a map or a set of documents can be saved here with its source, checked, put on a timeline and written up, so that each claim can be traced back to where it came from.</p>
  <div class="acts" style="margin:22px 0"><button class="btn pri lg" type="button" data-act="gate">${cases.length ? 'Open your case' : 'Start a case'}</button><button class="btn lg" type="button" data-act="merge">Open a case file</button></div>
  <a class="sample" href="../learn/?case" target="_top" style="margin-bottom:22px"><span class="badge">1 case · Example</span><strong>The hospital in Chernihiv</strong><span class="muted">Follow a small case from the question to the write-up. It is kept apart from your own cases.</span><span class="go">Learn it step by step</span></a>
  <p class="note">The case is encrypted with your passphrase and stays in this browser; no server receives it. While it is open, anyone using this computer can read it. It locks when you close the kit’s tabs or after ${K.IDLE_MIN} minutes without use. If you forget the passphrase, nobody can open the case.</p></div></div>`;
}

// ---------------------------------------------------------------- one finding
let fileUrl = null; const dropUrl = () => { if (fileUrl) URL.revokeObjectURL(fileUrl); fileUrl = null; };
function show(html) { dropUrl(); $('#dlg').innerHTML = html; dirty = false; if (!$('#dlg').open) $('#dlg').showModal(); $('#dlg').scrollTop = 0; }
const head = (t) => `<div class="dlg-h"><h2 id="dlg-t">${esc(t)}</h2><button class="btn" type="button" data-act="close">Close</button></div>`;
function openFinding(id) {
  const f = K.get(id); if (!f) return; const d = D(), s = d.sources.find(x => x.id === f.source); opened = { type: 'finding', id };
  const media = s && /^(video|audio)\//.test(s.mime) || f.at?.t0 != null;
  show(`${head(`F${f.n} ${f.title}`)}<div class="dlg"><div>
    ${f.thumb ? `<img src="${esc(f.thumb)}" alt="Picture saved with the finding">` : ''}<div id="media"></div>
    ${s ? `<div class="acts">${s.copy ? `<button class="btn" type="button" data-act="play">${media ? 'Play this moment' : 'Show the source'}</button>` : s.sha256 ? `<button class="btn" type="button" data-act="play-pick">Choose the file to ${media ? 'play this moment' : 'show it'}</button>` : ''}</div>` : ''}
    <form data-form="finding" class="dlg" style="padding:0;grid-template-columns:minmax(0,1fr);gap:12px">${fld('Finding', `<input type="text" name="title" required maxlength="200" value="${esc(f.title)}">`)}${fld('Details', `<textarea name="text" rows="${Math.min(10, 3 + Math.floor(f.text.length / 90))}">${esc(f.text)}</textarea>`)}${fld('Your note', `<textarea name="note" rows="2">${esc(f.note)}</textarea>`)}
      ${fld('Date of what it shows (2024, 2024-03, 2024-03-05 or 2024-03-05 14:30)', `<input type="text" name="when" value="${esc(f.when)}">`)}${fld('Place (latitude, longitude)', `<input type="text" name="place" value="${f.place ? `${f.place.lat}, ${f.place.lng}` : ''}">`)}
      ${fld('Source', `<select name="source">${opt('', 'None', f.source || '')}${d.sources.map(x => opt(x.id, `S${x.n} ${x.name}`, f.source)).join('')}</select>`)}
      <fieldset style="border:0;padding:0;margin:0"><legend class="hint" style="font-weight:600">Concerns</legend><div class="chips">${d.subjects.map(x => `<label class="chk"><input type="checkbox" name="subj" value="${esc(x.id)}"${f.subjects?.includes(x.id) ? ' checked' : ''}> ${esc(x.name)}</label>`).join('') || '<span class="hint">Add subjects under Subjects first.</span>'}</div></fieldset>
      <div class="acts"><button class="btn pri">Save changes</button><button class="btn" type="button" data-act="del-finding">Delete</button></div></form></div>
  <div><form class="dec" data-form="status"><div>${status(f.status)}</div>${fld('How did you check it, or why do you rule it out?', `<textarea name="how" rows="4" placeholder="For example: compared the minaret, the bend in the road and the water tower with satellite images from March 2024">${esc(f.how)}</textarea>`)}<div class="acts"><button class="btn pri" value="checked">Mark as checked</button><button class="btn" value="dismissed">Dismiss</button>${f.status !== 'lead' ? '<button class="btn" value="lead">Back to a lead</button>' : ''}</div></form>
    <dl class="kv"><dt>Found with</dt><dd>${esc(B.NAMES[f.tool] || 'By hand')}</dd>${f.made?.by ? `<dt>Suggested by</dt><dd>${esc(f.made.by)}</dd>` : ''}${pointer(f) ? `<dt>Where</dt><dd>${esc(pointer(f))}</dd>` : ''}${safeUrl(f.link) ? `<dt>Link</dt><dd><a href="${esc(f.link)}" target="_blank" rel="noopener noreferrer">${esc(f.link)}</a></dd>` : ''}<dt>Saved</dt><dd>${esc(f.created.slice(0, 16).replace('T', ' '))} UTC</dd></dl>
    ${sendTo(f, s)}<div><p class="hint">What was decided</p><ol class="hist">${(f.history || []).map(h => `<li>${esc(h.at.slice(0, 16).replace('T', ' '))}: ${esc(STATUS[h.status])}${h.who ? `, ${esc(h.who)}` : ''}${h.how ? `. ${esc(h.how)}` : ''}</li>`).join('')}</ol></div></div></div>`);
}
function sendTo(f, s) {
  const b = []; if (f?.place) b.push(`<a class="btn sm" href="../geolocator/#${f.place.lat.toFixed(5)},${f.place.lng.toFixed(5)}" target="_blank">Geolocator, at this place</a>`);
  if (f && f.text.length > 1) b.push(...[['translate', 'Translator, with the text']].map(([k, t]) => `<button class="btn sm" type="button" data-sendf="${k}">${t}</button>`));
  if (s?.copy) b.push(...B.targets({ name: s.name, type: s.mime }).map(k => `<button class="btn sm" type="button" data-send="${k}">${esc(B.NAMES[k])}</button>`));
  return b.length ? `<div><p class="hint">Open in another tool</p><div class="acts">${b.join('')}</div></div>` : '';
}
async function media(file, f) {
  dropUrl(); fileUrl = URL.createObjectURL(file); const m = $('#media'), t = file.type; m.replaceChildren();
  if (/^(video|audio)\//.test(t)) { const v = document.createElement(t.startsWith('audio') ? 'audio' : 'video'); v.controls = true; v.src = fileUrl; v.onloadedmetadata = () => { v.currentTime = f?.at?.t0 || 0; v.play().catch(() => {}); }; v.onerror = () => { m.textContent = 'This browser cannot play the file.'; }; m.append(v); }
  else if (t.startsWith('image/')) { const i = new Image(); i.src = fileUrl; i.alt = file.name; m.append(i); }
  else { const a = document.createElement('a'); a.href = fileUrl; a.download = file.name; a.className = 'btn'; a.textContent = `Save ${file.name} to open it`; m.append(a); }
}

// ---------------------------------------------------------------- one source
function openSource(id) {
  const s = K.get(id); if (!s) return; opened = { type: 'source', id }; const u = safeUrl(s.url), e = s.exif;
  show(`${head(`S${s.n} ${s.name}`)}<div class="dlg"><form data-form="source" style="display:grid;gap:12px">${fld('Name', `<input type="text" name="name" required maxlength="300" value="${esc(s.name)}">`)}${fld('Web address it came from', `<input type="url" name="url" value="${esc(s.url)}" placeholder="https://">`)}${fld('When it was collected', `<input type="text" name="collected" value="${esc(s.collected)}" placeholder="2024-03-05 14:30">`)}${fld('Collected by', `<input type="text" name="collector" maxlength="80" value="${esc(s.collector)}">`)}${fld('How it was collected', `<textarea name="how" rows="3" placeholder="For example: downloaded with yt-dlp; full-page screenshot; sent by the person who filmed it">${esc(s.how)}</textarea>`)}${fld('Note', `<textarea name="note" rows="2">${esc(s.note)}</textarea>`)}<div class="acts"><button class="btn pri">Save changes</button><button class="btn" type="button" data-act="del-source">Delete</button></div><div id="media"></div></form>
  <div><dl class="kv">${s.sha256 ? `<dt>SHA-256</dt><dd class="mono">${esc(s.sha256)}</dd><dt>Size</dt><dd>${esc(s.size?.toLocaleString('en-US'))} bytes</dd>` : ''}${s.modified ? `<dt>File date</dt><dd>${esc(s.modified.slice(0, 16).replace('T', ' '))} UTC, as this computer has it</dd>` : ''}${e ? `${e.taken ? `<dt>Camera date</dt><dd>${esc(e.taken)}, as set on the camera</dd>` : ''}${e.camera ? `<dt>Camera</dt><dd>${esc(e.camera)}</dd>` : ''}${e.place ? `<dt>Camera position</dt><dd>${e.place.lat.toFixed(5)}, ${e.place.lng.toFixed(5)}</dd>` : ''}` : ''}<dt>Copy in the case</dt><dd>${s.copy ? 'Yes, encrypted' : 'No'}</dd>${s.verified ? `<dt>Last compared</dt><dd>${esc(s.verified)}</dd>` : ''}</dl>
    ${e?.place || e?.taken ? '<p class="hint">Photo metadata is easy to change and often removed by platforms. <button type="button" class="lnk" data-act="exif">Save it as a lead</button></p>' : ''}
    <div class="acts">${s.sha256 ? '<button class="btn" type="button" data-act="verify">Compare with a file</button>' : '<button class="btn" type="button" data-act="attach">Add the saved page or file</button>'}${s.copy ? '<button class="btn" type="button" data-act="view-copy">Show the copy</button><button class="btn" type="button" data-act="get-copy">Save the copy</button><button class="btn" type="button" data-act="drop-copy">Remove the copy</button>' : s.sha256 ? '<button class="btn" type="button" data-act="keep">Keep a copy in the case</button>' : ''}</div>
    ${u ? `<div><p class="hint">Keep the page before it changes. Keepsake copies it from your own browser, as you see it, and the copy stays with you.</p><div class="acts"><a class="btn sm" target="_blank" rel="noopener noreferrer" href="../keepsake/#url=${encodeURIComponent(u)}">Keep the page with Keepsake</a></div></div><div><p class="hint">You can also ask a public archive. The archive, and possibly the site, then knows that someone is interested in the page, and everybody can open the copy.</p><div class="acts"><a class="btn sm" target="_blank" rel="noopener noreferrer" href="https://web.archive.org/web/*/${esc(u)}">Look for archived copies</a><a class="btn sm" target="_blank" rel="noopener noreferrer" href="https://web.archive.org/save/${esc(u)}">Save to the Internet Archive</a><a class="btn sm" target="_blank" rel="noopener noreferrer" href="https://archive.ph/?run=1&amp;url=${encodeURIComponent(u)}">Save to archive.today</a></div></div>` : ''}
    ${sendTo(null, s)}<div>${K.all('finding').filter(f => f.source === id).map(f => row(f, D())).join('')}</div></div></div>`);
}
const nowText = () => new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
// What Sidekick saved: its files become sources with a copy, its findings leads that point to the text they came from.
async function addSidekick(file) {
  const { sources, findings } = await readSidekick(file), ids = new Map(), before = K.all('source').length;
  for (const s of sources) {
    for (const f of s.files) {
      say(`Adding ${f.file.name}.`);
      const got = await K.source({ file: f.file, sha256: f.sha256, name: f.file.name, url: s.url, collected: f.at, collector: who.get(), how: `${f.what}, saved with Sidekick. ${s.how}`, note: s.title });
      if (!got.copy && f.file.size <= 200e6) await K.keep(got.id, f.file);
      if (!ids.has(s.id)) ids.set(s.id, got.id);
    }
    if (!ids.has(s.id) && s.url) ids.set(s.id, (await K.source({ url: s.url, name: s.title, collected: s.read, collector: who.get(), how: s.how })).id);
  }
  const r = findings.length ? await K.findings(findings.map(({ from, ...f }) => ({ ...f, source: ids.get(from) || null })), { who: who.get() }) : { added: 0, updated: 0 };
  say([`${plural(K.all('source').length - before, 'source')} added`, r.added && `${plural(r.added, 'lead')} added`, r.updated && `${r.updated} already there, updated`].filter(Boolean).join('; ') + '.');
}
async function addFiles(list) {
  const records = list.filter(f => /\.sidekick( ?\(\d+\))?\.zip$/i.test(f.name)); for (const f of records) await run(() => addSidekick(f));
  list = list.filter(f => !records.includes(f)); if (!list.length) return;
  let n = 0, had = 0;
  for (const f of list) await run(async () => {
    const before = K.all('source').length; say(`Reading ${f.name}.`);
    const s = await K.source({ file: f, collector: who.get() }, p => say(`Reading ${f.name}, ${Math.round(p * 100)}%.`));
    K.all('source').length > before ? n++ : had++;
    if (/jpe?g$/i.test(f.type) && !s.exif) { const e = readExif(await f.slice(0, 262144).arrayBuffer()); if (e) await K.edit(s.id, x => { x.exif = e; }); }
    if (f.size <= 200e6 && !s.copy) await K.keep(s.id, f);
    if (list.length === 1) openSource(s.id);
  });
  say(`${plural(n, 'source')} added${had ? `; ${had} already there` : ''}. Files up to 200 MB are copied into the case, encrypted.`);
}
let after = null; const pick = (fn) => { after = fn; $('#one').click(); };

// ---------------------------------------------------------------- write-up
let saveT = null;
function writeChecks() {
  const fs = K.all('finding'), c = checkWriteup($('#wtext').value, fs), has = $('#wtext').value.trim();
  $('#cks').innerHTML = !has ? '<li>Nothing written yet.</li>' : c.length ? c.map(x => `<li><span class="${x.kind}">${x.kind === 'bad' ? 'Problem' : 'Look at'}</span>: “${esc(x.open)}” ${esc(x.message)}.</li>`).join('') : '<li class="ok-t">Every paragraph rests on checked findings with a source.</li>';
}
async function flush() {
  clearTimeout(saveT); if (!saveT || !$('#wtext')) return; saveT = null;
  const text = toStored($('#wtext').value, K.all('finding')), title = $('#wtitle').value.trim();
  await run(async () => { await K.edit('meta', m => { m.writeup = text; m.title = title; }); const s = $('#wsaved'); if (s) s.textContent = `Saved at ${new Date().toLocaleTimeString()}.`; });
}

// ---------------------------------------------------------------- actions
const acts = {
  gate: () => B.openGate(), close: () => $('#dlg').close(),
  export: () => run(async () => { say('Preparing the case file.'); const f = await K.exportFile(); download(f, f.name); draw(); say(`Saved as ${f.name}.`); }),
  share: () => run(async () => B.send('hrcshare', await K.exportFile())),
  merge: () => $('#open').click(),
  destroy: () => { if (confirm(`Delete “${K.current.label}” from this browser, with its findings, sources and copies? This cannot be undone. A case file you saved elsewhere is not affected.`)) run(() => K.destroy(K.current.id)); },
  csv: () => download(findingsCsv(D(), B.NAMES), `${base()}-findings.csv`, 'text/csv'), manifest: () => download(sourcesCsv(K.all('source')), `${base()}-sources.csv`, 'text/csv'), geojson: () => download(geojson(K.all('finding')), `${base()}-places.geojson`, 'application/geo+json'),
  'to-events': () => { const d = D(); B.send('events', new File([findingsCsv({ ...d, findings: d.findings.filter(f => parseWhen(f.when) && f.place && f.status !== 'dismissed') }, B.NAMES)], `${base()}-timeline.csv`, { type: 'text/csv' })); },
  'new-finding': () => run(async () => { const r = await K.findings([{ title: 'New finding' }], { who: who.get() }); openFinding(r.ids[0]); $('#dlg [name=title]').select(); }),
  'del-finding': () => { if (confirm('Delete this finding? To keep a record that you considered it, dismiss it instead.')) run(async () => { const id = opened.id; $('#dlg').close(); await K.remove(id); }); },
  'del-source': () => { if (confirm('Delete this source and its copy? Its findings stay, without a source.')) run(async () => { const id = opened.id; $('#dlg').close(); await K.remove(id); }); },
  'add-files': () => $('#add').click(),
  'add-link': () => run(async () => { const u = prompt('Web address of the source:'); if (!u) return; if (!safeUrl(u.trim())) return say('A link starts with http:// or https://.'); const s = await K.source({ url: u.trim(), collected: nowText(), collector: who.get() }); openSource(s.id); }),
  play: () => run(async () => { const f = K.get(opened.id); await media(await K.file(K.get(f.source)), f); }),
  'play-pick': () => pick(async (file) => { const f = K.get(opened.id), s = K.get(f.source); say('Comparing the file with the one recorded.'); if (await K.hash(file) !== s.sha256) return say('This is a different file: its SHA-256 does not match the source.'); say('The file matches.'); await media(file, f); }),
  verify: () => pick(async (file) => { const id = opened.id, same = await K.hash(file) === K.get(id).sha256; if (same) { await K.edit(id, s => { s.verified = `${nowText()}, identical`; }); openSource(id); } say(same ? 'Identical: the file has not changed since it was recorded.' : 'Different: this is not the file that was recorded, or it has changed.'); }),
  attach: () => pick(async (file) => { const id = opened.id, sha = await K.hash(file), other = K.all('source').find(x => x.sha256 === sha); if (other) return say(`This file is already here as S${other.n}.`); await K.edit(id, s => { s.sha256 = sha; s.size = file.size; s.mime = file.type; s.kind = 'file'; s.modified = new Date(file.lastModified).toISOString(); }); await K.keep(id, file); openSource(id); }),
  keep: () => pick(async (file) => { const id = opened.id; await K.keep(id, file, p => say(`Keeping an encrypted copy, ${Math.round(p * 100)}%.`)); openSource(id); say('The copy is in the case.'); }),
  'view-copy': () => run(async () => media(await K.file(K.get(opened.id)))), 'get-copy': () => run(async () => { const f = await K.file(K.get(opened.id)); download(f, f.name); }),
  'drop-copy': () => { if (confirm('Remove the copy from the case? The name and SHA-256 stay, but if this is your only copy the file is gone.')) run(async () => { const id = opened.id; await K.drop(id); openSource(id); }); },
  exif: () => run(async () => { const s = K.get(opened.id), e = s.exif; await K.findings([{ key: `exif:${s.id}`, title: `Metadata in ${s.name}`, text: [e.taken && `Camera date ${e.taken}, with no time zone.`, e.camera && `Camera: ${e.camera}.`, e.place && 'The file carries a position.'].filter(Boolean).join(' '), kind: 'place', place: e.place, when: e.taken?.slice(0, 16), tool: 'case', source: s.id, made: { by: 'the photo’s EXIF metadata' } }], { who: who.get() }); say('Saved as a lead.'); }),
  'del-subject': () => { if (confirm('Delete this subject? Its findings stay.')) run(async () => { const id = opened.id; $('#dlg').close(); await K.remove(id); }); }
};
function openSubject(id) {
  const s = K.get(id); if (!s) return; opened = { type: 'subject', id };
  show(`${head(s.name)}<form class="pad" data-form="subject-edit">${fld('Name', `<input type="text" name="name" required maxlength="80" value="${esc(s.name)}">`)}${fld('Kind', `<select name="kind">${KINDS.map(k => opt(k, k, s.kind)).join('')}</select>`)}${fld('What is known, and how the findings were matched', `<textarea name="about" rows="5">${esc(s.about)}</textarea>`)}<div class="acts"><button class="btn pri">Save changes</button><button class="btn" type="button" data-act="del-subject">Delete</button></div></form>`);
}
const forms = {
  meta: async (f) => { who.set(f.who.value.trim()); await K.edit('meta', m => { m.question = f.question.value.trim(); m.who = f.who.value.trim(); }); if (f.label.value.trim() !== K.current.label) await K.rename(f.label.value); say('Saved.'); },
  pass: async (f) => { if (f.p.value !== f.q.value) throw new Error('The two new passphrases are different.'); await K.changePass(f.old.value, f.p.value); draw(); say('The passphrase was changed. Save a new case file, because older ones keep the old passphrase.'); },
  subject: async (f) => { await K.add('subject', { name: f.name.value.trim(), kind: f.kind.value, about: '' }); },
  'subject-edit': async (f) => { await K.edit(opened.id, s => { s.name = f.name.value.trim(); s.kind = f.kind.value; s.about = f.about.value.trim(); }); $('#dlg').close(); },
  finding: async (f) => {
    const when = f.when.value.trim(), place = f.place.value.trim(), p = place ? parsePlace(place) : null;
    if (when && !parseWhen(when)) throw new Error('Write the date as 2024, 2024-03, 2024-03-05 or 2024-03-05 14:30.'); if (place && !p) throw new Error('Write the place as latitude, longitude, for example 31.5010, 34.4660.');
    const subs = [...f.subj ? [f.subj].flat() : []].flatMap(x => x instanceof RadioNodeList ? [...x] : [x]).filter(x => x.checked).map(x => x.value);
    await K.edit(opened.id, r => { const t = f.title.value.trim(), x = f.text.value.trim(); if (t !== r.title || x !== r.text) r.edited = true; Object.assign(r, { title: t, text: x, note: f.note.value.trim(), when: when || null, place: p, source: f.source.value || null, subjects: subs }); }); openFinding(opened.id); say('Saved.');
  },
  status: async (f, btn) => { const how = f.how.value.trim(), st = btn.value; if (st !== 'lead' && !how) { f.how.focus(); throw new Error(st === 'checked' ? 'Write how you checked it first. A mark without a reason cannot be defended later.' : 'Write why you rule it out first.'); } if (dirty && !confirm('You changed the finding without saving. Go on and lose those changes?')) return; await K.setStatus(opened.id, st, how, who.get()); openFinding(opened.id); },
  source: async (f) => { if (f.url.value && !safeUrl(f.url.value)) throw new Error('A web address starts with http:// or https://.'); await K.edit(opened.id, s => { for (const k of ['name', 'url', 'collected', 'collector', 'how', 'note']) s[k] = f[k].value.trim(); }); openSource(opened.id); say('Saved.'); },
  report: async (f) => { await flush(); const o = Object.fromEntries(['leads', 'dismissed', 'pictures', 'people'].map(k => [k, f[k].checked])); download(report(D(), o, B.NAMES), `${base()}-report.html`, 'text/html'); say('The report was saved. It is not encrypted.'); }
};

if (!K?.supported) $('#view').innerHTML = '<div class="page"><div class="gate"><h1>This browser cannot keep a case</h1><p class="lede">The case needs encryption and storage that this browser, or this address, does not offer. Use a current browser and open the page over https.</p></div></div>';
else {
  await K.ready; K.on(() => { // another tab may have added something; never redraw under someone who is typing
    if (K.current && view === 'write' && $('#view').dataset.view === 'write') return writeChecks();
    if (K.current && document.activeElement?.closest?.('#view form')) return;
    draw();
  });
  draw();
  $('#lock').onclick = async () => { await flush(); K.lock(); };
  document.addEventListener('click', (e) => {
    const t = (sel) => e.target.closest(sel); let x;
    if (x = t('[data-act]')) acts[x.dataset.act]?.();
    else if (x = t('[data-go]')) go(x.dataset.go, x.dataset.filter && JSON.parse(x.dataset.filter));
    else if (x = t('[data-f]')) openFinding(x.dataset.f);
    else if (x = t('[data-s]')) openSource(x.dataset.s);
    else if (x = t('[data-subj]')) openSubject(x.dataset.subj);
    else if (x = t('[data-cite]')) { const w = $('#wtext'); w.setRangeText(`${/\S$/.test(w.value.slice(0, w.selectionStart)) ? ' ' : ''}[F${x.dataset.cite}]`, w.selectionStart, w.selectionEnd, 'end'); w.focus(); w.dispatchEvent(new Event('input', { bubbles: true })); }
    else if (x = t('[data-older]')) run(async () => { const i = +x.dataset.older; await flush(); await K.edit('meta', m => { const o = m.older.splice(i, 1)[0]; if (m.writeup) m.older.push({ at: new Date().toISOString(), text: m.writeup }); m.writeup = o.text; }); draw(); });
    else if (x = t('[data-send]')) B.send(x.dataset.send, { source: opened.type === 'source' ? opened.id : K.get(opened.id).source });
    else if (x = t('[data-sendf]')) B.send(x.dataset.sendf, { finding: opened.id });
  });
  document.addEventListener('submit', (e) => { const f = e.target.dataset.form; if (!f) return; e.preventDefault(); const b = e.submitter; document.activeElement?.blur(); run(async () => { await forms[f](e.target.elements, b); if (['meta', 'subject'].includes(f)) draw(); }); });
  document.addEventListener('input', (e) => {
    if (e.target.dataset.filt) { filt[e.target.dataset.filt] = e.target.value; draw(); }
    else if (e.target.id === 'wtext' || e.target.id === 'wtitle') { writeChecks(); $('#wsaved').textContent = 'Not saved yet.'; clearTimeout(saveT); saveT = setTimeout(flush, 700); }
    else if (e.target.id === 'tiles') { tiles = e.target.checked; run(drawMap); }
    else if (e.target.closest('[data-form=finding]')) dirty = true;
  });
  $('#dlg').addEventListener('close', () => { opened = null; dropUrl(); $('#media')?.replaceChildren(); });
  $('#add').onchange = (e) => { const l = [...e.target.files]; e.target.value = ''; addFiles(l); };
  $('#one').onchange = (e) => { const f = e.target.files[0]; e.target.value = ''; if (f && after) run(() => after(f)); };
  $('#open').onchange = (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) openCaseFile(f); };
  addEventListener('dragover', e => e.preventDefault());
  addEventListener('drop', (e) => { e.preventDefault(); const l = [...e.dataTransfer.files]; if (l.length === 1 && /\.kitcase$/i.test(l[0].name)) openCaseFile(l[0]); else if (!l.length) return; else if (K.current) addFiles(l); else say('Open a case first, then drop the files again.'); });
  addEventListener('beforeunload', (e) => { if (saveT) { flush(); e.preventDefault(); } });
}
async function openCaseFile(file) {
  await run(async () => {
    const h = await K.peek(file);
    show(`${head('Open a case file')}<form class="pad" id="openf"><p><b>${esc(h.label)}</b>, saved ${esc(String(h.exported).slice(0, 16).replace('T', ' '))} UTC.${(await K.list()).some(c => c.id === h.id) ? ' This case is already in this browser, so the two will be merged.' : ''}</p>${fld('Passphrase of this case', '<input type="password" name="p" required autocomplete="current-password">')}<div class="acts"><button class="btn pri">Open</button></div></form>`);
    $('#openf').onsubmit = (e) => { e.preventDefault(); run(async () => {
      const r = await K.importFile(file, e.target.elements.p.value); $('#dlg').close(); go('overview');
      say(r.merged ? `Merged: ${plural(r.added, 'record')} added and ${r.updated} updated.${r.renumbered.length ? ` ${r.renumbered.map(([t, a, b]) => `${t[0].toUpperCase()}${a} is now ${t[0].toUpperCase()}${b}`).join(', ')}, because the number was taken.` : ''}` : 'The case is open.');
    }); };
  });
}
