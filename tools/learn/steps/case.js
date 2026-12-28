// A whole case about the hospital in Chernihiv that Standpoint shows too: started, filled with two sources and with what
// Standpoint found, checked, written up, merged with a colleague's copy and locked again. It is a real case in the real
// storage, but under a name of its own (?learn=2), and it goes when the example starts again.
import { win, $, all, until, sleep, way, give, type, box, strip } from '../tool.js';

const HERE = '../case/?learn=2', THERE = '../standpoint/?learn=2', NAME = 'Blue folder', PASS = 'river lamp seven clouds', ME = 'AB', OTHER = 'CD';
const QUESTION = 'Where did the photographer stand, and what does the photo show of the damage?';
const J = await (await fetch('../standpoint/samples/hospital.standpoint.json')).json(), FOUND = await (await fetch('../case/samples/hospital-findings.json')).json(); // the photo, and two of the findings that Standpoint hands over
const FROM = 'https://commons.wikimedia.org/wiki/File:Chernihiv_regional_hospital.jpg', HOW = 'Downloaded from Wikimedia Commons, made smaller.', today = new Date().toISOString().slice(0, 10);
const REPORT = 'https://www.pbs.org/wgbh/frontline/interactive/ap-russia-war-crimes-ukraine/event/chernihiv-hospital-hit-by-artillery-fire-at-least-', PAPER = 'Report of the attack, AP and Frontline';
const CHECKED = 'Laid the photo on the satellite picture: kerbs and stripes line up. Looked at all 14 marks again.', HIT = 'Hospital hit by artillery fire', TITLE = 'The regional hospital in Chernihiv';
const ONE = 'The hospital was hit by artillery fire on 3 March 2022', TWO = 'The photo of 11 April 2022 was taken from the southeast, within an area of 7.9 × 3.3 m';

const K = () => win.KitCase, f = (n) => K().all('finding').find(x => x.n === n), s = (n) => K().all('source').find(x => x.n === n), dlg = () => $('#dlg'), here = (q) => () => box()?.querySelector(q), view = (v) => `#nav [data-go="${v}"]`;
const photo = async (w = win) => { const b = await (await fetch(J.photo.data)).blob(); return new w.File([b], J.photo.name, { type: J.photo.type }); };
const again = async () => { const e = $('#one'); e.click = () => {}; try { $('#dlg [data-act=verify]').click(); } finally { delete e.click; } give(e, await photo()); }; // the same photo, without the window that asks for a file
const ready = () => until(() => win.KitCase && win.KitBar, 15000).then(() => K().ready);
async function empty() { await ready(); for (const c of await K().list()) await K().destroy(c.id); win.localStorage.removeItem('kit-learn-who'); }
async function upTo(n) { // the case as it is at the beginning of a part, for people who jump there
  await empty(); const k = K(); win.localStorage.setItem('kit-learn-who', ME); await k.create(NAME, PASS); await k.edit('meta', m => { m.question = QUESTION; m.who = ME; }); if (n < 3) return;
  const file = await photo(), a = await k.source({ file, collector: ME }); await k.keep(a.id, file); await k.edit(a.id, x => { x.url = FROM; x.collected = today; x.how = HOW; }); const b = await k.source({ url: REPORT, name: PAPER, collected: today, collector: ME }); if (n < 4) return;
  const h = await k.add('subject', { name: 'Regional hospital', kind: 'Place', about: '' }); await k.findings(FOUND.map(d => ({ ...d, tool: 'standpoint', source: a.id })), { subjects: [h.id], who: ME }); if (n < 5) return;
  await k.edit(f(1).id, x => { x.when = '2022-04-11'; }); await k.setStatus(f(1).id, 'checked', CHECKED, ME); await k.findings([{ title: HIT, text: '', when: '2022-03-03', source: b.id, subjects: [h.id] }], { who: ME }); if (n < 7) return;
  await k.edit('meta', m => { m.title = TITLE; m.writeup = `${ONE} [F:${f(3).id}].\n\n${TWO} [F:${f(1).id}].`; });
}
const finished = async () => { await until(() => win.kitLearn?.open); await win.kitLearn.open(new win.File([JSON.stringify(J)], 'hospital.standpoint.json')); await until(() => win.kitLearn.A && !win.kitLearn.busy, 30000); };

let copy = null;
async function colleague() { // the other person: a second browser store in a hidden frame, which opens the case, works on it and sends it back
  const mine = await K().exportFile(), e = document.createElement('iframe'); e.hidden = true; e.src = '../case/?learn=3'; document.body.append(e); await new Promise(ok => { e.onload = ok; }); const w = e.contentWindow;
  try {
    await until(() => w.KitCase, 15000); const k = w.KitCase; await k.ready; for (const c of await k.list()) await k.destroy(c.id); await k.importFile(new w.File([await mine.arrayBuffer()], mine.name), PASS);
    await k.setStatus(k.all('finding').find(x => x.n === 2).id, 'checked', 'Three storeys and an attic on a raised basement. The height fits.', OTHER);
    await k.findings([{ title: 'Windows broken on every floor', text: 'Seen in the photo, on the front of the main building.', kind: 'note', source: k.all('source')[0].id, subjects: k.all('subject').map(x => x.id) }], { who: OTHER });
    const back = await k.exportFile(); copy = new win.File([await back.arrayBuffer()], back.name.replace(/\.kitcase$/, `-${OTHER}.kitcase`)); await k.destroy(k.current.id);
  } finally { e.remove(); }
}
const close = { t: 'Click <b>Close</b>.', at: '#dlg [data-act=close]', done: () => !dlg().open }, save = (h) => ({ t: 'Click <b>Save changes</b>.', h, at: '#dlg form:not([data-form=status]) .btn.pri' });
const cite = (n, h) => ({ t: `Click <b>F${n}</b> under “Cite a finding”.`, h, at: `[data-cite="${n}"]`, done: () => $('#wtext').value.includes(`[F${n}]`) });

export const url = HERE;
export default [
  { part: 'Start a case', enter: empty, t: 'Click <b>Start a case</b>.', h: 'A case holds everything about one investigation: sources, findings, and what you write. This one is about the hospital in Chernihiv, Ukraine. It is kept apart from your own cases.', at: '#view [data-act=gate]', done: () => box()?.open },
  { t: `Name the case: <b>${NAME}</b>.`, h: 'The name can be read by anyone who uses this browser. So choose one that says nothing about the case.', at: here('input[name=n]'), text: NAME },
  { t: `Type a passphrase: <b>${PASS}</b>.`, h: 'A few random words are hard to guess and easy to remember. Nobody can recover them for you.', at: here('input[name=p]'), text: PASS },
  { t: 'Type it <b>again</b>.', h: 'So that no slip of the finger locks you out.', at: here('input[name=q]'), text: PASS },
  { t: 'Click <b>Start the case</b>.', h: 'Everything in it is encrypted with these words and stays in this browser.', at: here('form .pri'), slow: 'Turning the words into a key. This is slow on purpose, so that guessing is slow too.', done: () => K().current?.label === NAME && !box()?.open },
  { t: 'Write down <b>what you want to find out</b>.', h: 'Do it before you collect anything. It keeps you from looking only for what fits.', at: '[data-form=meta] [name=question]', text: QUESTION, any: true },
  { t: `Type your initials: <b>${ME}</b>.`, h: 'Every decision is recorded with them and with the time.', at: '[data-form=meta] [name=who]', text: ME },
  { t: 'Click <b>Save</b>.', at: '[data-form=meta] .btn.pri', done: () => !!K().meta().question },

  { part: 'Record the sources', enter: () => upTo(2), t: 'Click <b>Sources</b>.', h: 'First the material, then the work on it.', at: view('sources') },
  { t: 'Click <b>Add files</b> and choose the photo.', h: 'It shows the damaged hospital on 11 April 2022. The example puts the file in for you.', at: '#view [data-act=add-files]', instead: true, async run() { give($('#add'), await photo()); }, done: () => dlg().open && s(1)?.copy },
  { t: 'This is the <b>fingerprint</b> of the file.', h: 'If a single byte of the file changes, these 64 characters change. So you can show later that it is still the file you collected. An encrypted copy is in the case.', at: '#dlg .kv', look: true },
  { t: 'Type <b>where it came from</b>.', h: 'The page, not only the picture. The example types the address.', at: '#dlg [name=url]', text: FROM },
  { t: `Type <b>when</b> you collected it: <b>${today}</b>.`, h: 'Things on the internet change and disappear.', at: '#dlg [name=collected]', text: today },
  { t: 'Type <b>how</b> you got it.', h: 'So that someone else could do the same and compare.', at: '#dlg [name=how]', text: HOW, any: true },
  { ...save('From now on everybody can see where the photo comes from.'), done: () => !!s(1).how },
  { t: 'Click <b>Compare with a file</b>.', h: 'Weeks later somebody gives you “the same” photo. Is it really the same? The example gives the file once more.', at: '#dlg [data-act=verify]', instead: true, run: again, done: () => !!s(1).verified },
  { t: '<b>Identical</b>: not one byte has changed.', h: 'The time of the comparison is noted here. The buttons below show, save or remove the copy in the case, or open the photo in other tools of the kit.', at: '#dlg .kv', look: true },
  { ...close },
  { t: 'Click <b>Add a link</b>.', h: 'The page asks for an address. The example gives the report of the attack by the news agency AP and Frontline.', at: '#view [data-act=add-link]', instead: true, run() { win.prompt = () => REPORT; $('#view [data-act=add-link]').click(); }, done: () => dlg().open && !!s(2) },
  { t: 'Give it a <b>name</b> that says what it is.', at: '#dlg [name=name]', text: PAPER, any: true },
  { t: 'A link can break. <b>Keep</b> the page.', h: 'Keepsake copies the page from your own browser, and the copy stays with you. The buttons below it ask a public archive instead. The archive then knows that someone is interested in the page.', at: () => $('#dlg a[href*="keepsake"]')?.parentElement.parentElement, look: true },
  { ...save(), done: () => s(2).name !== REPORT },
  { ...close },
  { t: 'Two sources: a <b>file</b> and a <b>link</b>.', h: 'Of the photo there is a fingerprint and a copy. Of the link there is only the address, until someone saves the page. <b>Save the list of sources (.csv)</b> makes a table of them.', at: '#view .card', look: true },

  { part: 'Save from a tool', page: THERE, async enter() { await upTo(3); await finished(); }, async before() { if (!win.kitLearn?.A) await finished(); strip().dataset.shown = 1; strip().style.display = 'flex'; }, t: 'Now <b>Standpoint</b>, with the hospital finished.', h: 'Every tool of the kit has this line at the top. It shows which case is open.', at: strip, look: true },
  { t: 'Click <b>Save to case</b>.', at: () => all('.kit-context button').find(b => b.textContent === 'Save to case'), done: () => box()?.open },
  { t: 'Click <b>Tick none</b>.', h: 'Standpoint offers everything that it found. Take only what you need for your question.', at: () => [...box().querySelectorAll('.lnk')].find(b => b.textContent === 'Tick none'), done: () => ![...box().querySelectorAll('.list input')].some(i => i.checked) },
  { t: 'Tick the first: <b>where the camera stood</b>.', at: () => box().querySelectorAll('.list .row')[0], done: () => box().querySelectorAll('.list input')[0].checked },
  { t: 'Tick the second: <b>how high the main building is</b>.', at: () => box().querySelectorAll('.list .row')[1], done: () => box().querySelectorAll('.list input')[1].checked },
  { t: 'Click <b>Who or what it concerns</b>.', at: () => [...box().querySelectorAll('summary')].find(x => /concerns/.test(x.textContent)), done: () => [...box().querySelectorAll('details')].some(d => d.open && /concerns/.test(d.textContent)) },
  { t: 'Type <b>Regional hospital</b>.', h: 'The case then gathers everything about the hospital in one place, whichever tool found it.', at: () => box().querySelector('input[placeholder*="pickup"]'), text: 'Regional hospital' },
  { t: 'Click <b>Save 2 findings</b>.', h: 'You don’t have to say which source they belong to. The case knows the photo by its fingerprint.', at: here('footer .pri'), slow: 'Working out the fingerprint of the photo.', done: () => K().all('finding').length === 2 && !box().open },

  { part: 'Check the findings', page: HERE, enter: () => upTo(4), t: 'Click <b>Show</b> beside the leads that nobody has checked.', h: 'Back in the case. “Still to do” lists what is missing. Whatever a tool finds is a lead until a person has checked it.', at: '.todo [data-go=findings]' },
  { t: 'Open <b>F1</b>, where the camera stood.', at: () => $(`.fr[data-f="${f(1)?.id}"]`), done: () => dlg().open },
  { t: 'Here is what Standpoint worked out, with its <b>range</b>.', h: 'It also says which tool found it, and from what. You can correct the text, the date and the place.', at: '#dlg [name=text]', look: true },
  { t: 'Add the <b>date</b> of what it shows: <b>2022-04-11</b>.', h: 'The day the photo was taken. It puts the finding on the timeline.', at: '#dlg [name=when]', text: '2022-04-11' },
  { ...save(), done: () => f(1).when === '2022-04-11' },
  { t: 'Write <b>how you checked it</b>.', h: 'These are the two checks of Standpoint. Someone who doubts the finding has to be able to repeat them.', at: '#dlg [name=how]', text: CHECKED, any: true },
  { t: 'Click <b>Mark as checked</b>.', h: 'Without a reason the case refuses. “Dismiss” rules a finding out, also with a reason. It stays in the case, so nobody has to look into it twice.', at: '#dlg [value=checked]', done: () => f(1).status === 'checked' },
  { t: '<b>What was decided</b>, by whom and when.', h: 'Nothing is overwritten. A later decision is added below.', at: '#dlg .hist', look: true },
  { ...close },
  { t: 'Click <b>Write a finding</b>.', h: 'Not everything comes from a tool. The report says when the hospital was hit.', at: '#view [data-act=new-finding]', done: () => dlg().open && !!f(3) },
  { t: `Type <b>${HIT}</b>.`, h: 'One finding, one fact. Then each can be checked on its own.', at: '#dlg [name=title]', text: HIT, any: true },
  { t: 'Type the date: <b>2022-03-03</b>.', at: '#dlg [name=when]', text: '2022-03-03' },
  { t: 'Choose the source: <b>the report</b>.', h: 'A finding without a source cannot be checked. The case lists those under “Still to do”.', at: '#dlg [name=source]', get pick() { return s(2)?.id; } },
  { t: 'Tick <b>Regional hospital</b>.', at: () => $('#dlg [name=subj]')?.closest('label'), done: () => $('#dlg [name=subj]').checked },
  { ...save('It stays a lead for now. A report by others is a lead too, until you have checked it.'), done: () => f(3).source === s(2).id },
  { ...close },
  { t: 'A long list can be <b>searched</b> and filtered.', h: 'By status, tool, source, or whom it concerns. <b>Save as a spreadsheet (.csv)</b>, below, writes all findings into a table.', at: '#view .filters', look: true, free: true },

  { part: 'See it together', enter: () => upTo(5), t: 'Click <b>Subjects</b>.', at: view('subjects') },
  { t: 'Everything about the <b>hospital</b>, from two sources.', h: 'Useful for a person or a vehicle that turns up in several videos. That it is the same one is your judgment. No tool decides it.', at: '#view .card', look: true },
  { t: 'Click <b>Timeline</b>.', at: view('time') },
  { t: 'The attack, and <b>39 days later</b> the photo.', h: 'Only findings with a date appear here. The photo shows the building on 11 April, not on the day of the attack. <b>Open in the Event Data Explorer</b> puts those that also have a place on a map timeline.', at: '#view .card', look: true },
  { t: 'Click <b>Map</b>.', at: view('map') },
  { t: 'Tick <b>Street map background</b>.', h: 'Without it nobody is contacted. With it, OpenStreetMap’s server sees which area you look at. For some cases that is already too much.', at: () => $('#tiles')?.closest('label'), done: () => $('#tiles').checked },
  { t: 'Green: this place is <b>checked</b>.', h: 'Orange is a lead, grey was ruled out. If several places are possible for one photo, a table below lists what speaks for and against each. <b>Save places (.geojson)</b> is for map programs.', at: '#map', look: true, free: true },

  { part: 'Write it up', enter: () => upTo(6), t: 'Click <b>Write-up</b>.', at: view('write') },
  { t: 'Type a <b>title</b>.', at: '#wtitle', text: TITLE, any: true },
  { t: `Write one sentence: <b>${ONE}</b>`, at: '#wtext', text: ONE, any: true },
  cite(3, 'The sentence now points to the finding, and the finding points to its source.'),
  { t: 'The case says what the text <b>rests on</b>.', h: 'It noticed that nobody has checked F3. It also notices paragraphs without a finding, and findings that were dismissed.', at: () => $('#cks')?.closest('.card'), look: true, before: () => sleep(way.quick ? 0 : 200) },
  { t: `In a new paragraph: <b>${TWO}</b>`, h: 'With the range, not only the best spot.', at: '#wtext', text: `${ONE} [F3]\n\n${TWO}`, run: () => type('#wtext', `${$('#wtext').value.trim()}\n\n${TWO}`), any: () => /\[F3\][^\n]*\n\s*\S.{8,}/.test($('#wtext').value) },
  cite(1, 'F1 has been checked, so nothing is said about it.'),
  { t: '<b>Save the report</b> when it is ready.', h: 'It is one web page that opens in every browser. Each claim links to its finding, each finding to its source. You choose whether it shows leads, pictures and names. It is not encrypted.', at: '[data-form=report]', look: true, free: true, after: () => sleep(way.quick ? 750 : 300) },

  { part: 'Share it and lock it', enter: () => upTo(7), t: 'Click <b>Overview</b>.', at: view('overview') },
  { t: '<b>Save the case to a file</b>, often.', h: 'The case exists only in this browser. The file is encrypted with the same words. A colleague can open it: send the file one way and the words another way.', at: () => $('#saved')?.closest('.card'), look: true },
  { t: 'Click <b>Merge a colleague’s copy</b>.', h: 'A colleague, played by the example, has worked on a copy and sent it back.', at: '#view [data-act=merge]', instead: true, async before() { copy = null; await colleague(); }, run: () => give($('#open'), copy), slow: 'Opening the file.', done: () => dlg().open && !!$('#openf') },
  { t: 'Type the <b>passphrase</b> of the case.', at: '#openf [name=p]', text: PASS },
  { t: 'Click <b>Open</b>.', at: '#openf .btn.pri', slow: 'Working out the key.', done: () => !dlg().open && K().all('finding').length === 4 },
  { t: 'Both work on <b>one case</b> now.', h: `The colleague added a finding and checked the height of the building. The newer version of each finding counts, and it shows that ${OTHER} decided.`, at: '#view .headline', look: true },
  { t: 'Click <b>Lock the case</b>.', h: 'Do it whenever you leave the computer. It also locks when you close the tab, and after 30 minutes without use.', at: '#lock', done: () => !K().current },
  { t: 'Click <b>Open your case</b>.', at: '#view [data-act=gate]', done: () => box()?.open },
  { t: 'Type the <b>passphrase</b>.', at: here('input[name=p]'), text: PASS },
  { t: 'Click <b>Open</b>.', at: here('form .pri'), slow: 'Working out the key.', done: () => !!K().current && !box().open }
];
export const end = { t: 'That is a whole case, from the question to the write-up.', h: 'Start your own with the question. In every tool, “Save to case” brings what you found here. Save the case to a file at the end of each day.' };
