// The letter of the US ambassador in Korea, 26 July 1950: read it, correct it beside the picture, add what was left out, save it.
// The reading happens here and now. What is wrong in it is found by comparing it with the wording below, so the texts stay
// true if the reader reads differently one day. The readings in letter-1950-read.json serve only those who jump to a part.
import { win, $, until, sleep, file, give, drag, put, way, seen, toCase } from '../tool.js';

const READ = await (await fetch('../ocr/samples/letter-1950-read.json')).json(), K = () => win.kitLearn, cur = () => K().cur, FILES = [1, 2].map(n => `samples/letter-1950-page-${n}.png`);
const DATE = 'American Embassy, July 26, 1950', NUMBER = '795.00/7-2650', LETTER = `The refugee problem has developed aspects of a serious
and even critical military nature, aside from the welfare
aspects. Necessarily, decisions are being made by the mili-
tary in regard to it, and in view of the possibility of
repercussions in the United States from the effectuation of
these decisions, I have thought it desirable to inform you
of them.

The enemy has used the refugees to his advantage in
many ways: by forcing them south and so clogging the roads
as to interfere with military movements; by using them as a
channel for infiltration of agents; and most dangerous of
all by disguising their own troops as refugees, who after
passing through our lines proceed, after dark, to produce
hidden weapons, and then attack our units from the rear.
Too often such attacks have been devastatingly successful.
Such infiltrations had a considerable part in the defeat of
the 24th Division at Taejon.

Naturally, the Army is determined to end this threat.
Yesterday evening a meeting was arranged, by 8th Army HQ
request, at the office of the Home Minister at the temporary
Capitol. G-1, G-2, Provost Marshall, CIC, the Embassy, the
Home and Social Affairs Ministries, and the Director [of]
National Police. The following decisions were made:

1. Leaflet drops will be made north of US lines warning
the people not to proceed south, that they risk being fired
upon if they do so. If refugees do appear from north of US
lines they will receive warning shots, and if they then
persist in advancing they will be shot.`, CURFEW = `6. In all cities, towns curfew will be at 9 p.m., with
effective enforcement at 10 p.m. Any unauthorized person on
streets after 10 p.m. is to be arrested, and carefully examined.
This last item is already in effect.`;

// ---------------------------------------------------------------- where things are, and what the reader made of them
const place = ([x, y]) => { const r = $('#cv').getBoundingClientRect(), k = r.width / cur().w; return [r.left + x * k, r.top + y * k]; }; // a spot of the picture on the screen
const words = () => cur().lines.flatMap(l => l.words), unsure = () => words().filter(w => w.c < K().UNSURE).length, plain = (t) => t.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const near = (x, y) => K().places(cur()).filter(q => q.l?.turn === cur().turn).map(q => ({ q, d: Math.hypot(Math.max(q.w.b[0] - x, 0, x - q.w.b[2]), Math.max(q.w.b[1] - y, 0, y - q.w.b[3])) })).sort((a, b) => a.d - b.d)[0].q; // the word at a spot of the picture
const chosen = () => { const t = $('#text'); return K().places(cur()).find(q => q.from === t.selectionStart && q.to === t.selectionEnd); };
const part = (is) => { const l = K().places(cur()).filter(q => q.l && is(q.l)), t = $('#text'); return { from: l[0]?.from ?? t.selectionStart, to: l.at(-1)?.to ?? t.selectionEnd }; }, added = { date: (l) => l.turn === 0 && l.words[0].b[1] < 500, number: (l) => l.turn === 270 }; // what was added, in the text
const curfew = () => { const t = cur().text, from = t.lastIndexOf('\n', near(...HOUR).from) + 1; return { from, to: from + [...t.slice(from).matchAll(/\n|$/g)][3].index }; }; // the four lines of the decision about it
const said = (q) => `“${cur().text.slice(q.from, q.to).replace(/\s+/g, ' ')}”`;
function gaps(a, b) { // in how many places two texts differ
  [a, b] = [a, b].map(t => t.split(/\s+/).filter(Boolean)); const L = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0)); for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  let n = 0, open = false; for (let i = 0, j = 0; i < a.length || j < b.length;) if (a[i] === b[j]) { i++; j++; open = false; } else { if (!open) n++; open = true; if (j >= b.length || i < a.length && L[i + 1][j] >= L[i][j + 1]) i++; else j++; } return n;
}

// ---------------------------------------------------------------- steps that come up more than once
const box = (want, t, h) => [
  { t: 'Click <b>Draw a box</b>.', h: 'Now a finger draws on the picture. Otherwise it moves the page.', at: '#box', skip: () => !seen($('#box')) },
  { t, h, at: '#view', spot: () => place(want.slice(0, 2)), to: () => place(want.slice(2)), run() { return drag(this.spot(), this.to); }, after() { cur().part = [...want]; K().render(); },
    done: () => { const b = cur().part, k = $('#cv').getBoundingClientRect().width / cur().w; return b && b !== cur().was && want.every((v, i) => Math.abs(b[i] - v) * k < 24); } }
];
const read = (id, t, h) => ({ t, h, at: id, slow: () => /^Reading failed/.test($('#status').textContent) ? 'The download failed. Check your connection, then click the button again.' : 'The reader is loading. Then it reads, which takes a few seconds.', most: 150000, done: () => !K().busy && !!cur().conf && (id === '#add' ? !cur().part : cur().part && cur().part === cur().was) });
let typed = 0; const correct = (what, right, ok, t, h) => ({ // the wrong words are selected, so that people can type over them. It is done once the right ones are there and the person has stopped typing
  t, h, at: '#text', get text() { const q = what(); return cur().text.slice(0, q.from) + right + cur().text.slice(q.to); }, done: () => ok.test(cur().text) && performance.now() - typed > 600, before() { K().select(what()); $('#text').addEventListener('input', () => { typed = performance.now(); }); },
  async run() { const e = $('#text'), q = what(), [a, z] = [e.value.slice(0, q.from), e.value.slice(q.to)]; for (let i = way.quick || way.still ? right.length : 1; i <= right.length; i++) { put(e, a + right.slice(0, i) + z); e.setSelectionRange(q.from + i, q.from + i); await sleep(Math.min(70, 1300 / right.length)); } }
});
const find = (x, y, t, h) => ({ t, h, at: '#view', spot: () => { const [a, b, c, d] = near(x, y).w.b; return place([(a + c) / 2, (b + d) / 2]); }, run: () => K().select(near(x, y)), done: () => chosen()?.w === near(x, y).w });

async function enter(n) { // brings the freshly opened tool to where part n begins
  await until(() => K()); await K().bring(await Promise.all(FILES.map(f => file(f)))); const [a, b] = K().pages, take = (p, r, more) => { p.turn = r.turn; p.part = [...r.part]; K().take(p, r, more); p.turn = 0; };
  if (n > 2) take(a, READ.body); if (n > 3) a.text = LETTER;
  if (n > 4) { take(a, READ.date, true); a.text = a.text.replace(READ.date.text, DATE); take(a, READ.number, true); a.text = a.text.replace(READ.number.text, NUMBER); }
  if (n > 5) { take(b, READ.second); await K().open(b); const q = curfew(); b.text = b.text.slice(0, q.from) + CURFEW + b.text.slice(q.to); } await K().open(n > 5 ? b : a);
}
let rest = 0; // how many places the example corrected
const swap = (q, right) => { const t = cur().text; rest = gaps(t.slice(q.from, q.to), right); put('#text', t.slice(0, q.from) + right + t.slice(q.to)); K().select({ from: q.from, to: q.from }); }; // the example corrects it
const WARNING = [1592, 1630], FIRED = [1595, 1665], AGENTS = [1030, 1045], HOUR = [1330, 1636]; // where the words are in the pictures

export default [
  { part: 'Open the letter', t: 'Click <b>Choose files</b> and open both pages of the letter.', h: 'On 26 July 1950 the US ambassador in Korea wrote to Washington what had been decided about refugees. The letter was confidential and became widely known only in 2006. The example puts the two files in for you.', at: '#pick', instead: true, run: async () => give('#file', await Promise.all(FILES.map(f => file(f)))), done: () => K()?.pages.length === 2 && $('#cv').height === cur().h },
  { t: 'This is <b>page 1</b>, a worn copy.', h: 'Typed text, stamps on top of it, notes in the margin, a dark edge. The reader cannot tell them apart. It takes every dark spot for a letter, so you will show it which part to read.', at: '#view', look: true },
  { t: 'The <b>language</b> is right: English.', h: 'The reader has to know which letters and words to expect. With <b>Also in the text</b> you add a second language. Choose only what is there, because a wrong one adds mistakes.', at: '#l1', look: true, free: true },

  ...box(READ.body.part, 'Drag a <b>box</b> around the typed letter, from one corner to the other.', 'From “The refugee problem” to “they will be shot”. Read as a whole, this page gives twice as many words, and more than half of them are doubtful: stamps, notes and the dark edge.').map((s, i) => i ? s : Object.assign(s, { part: 'Read one part', enter: () => enter(2) })),
  read('#read', 'Click <b>Read this part</b>.', 'The first time, the tool downloads its reader and the file for English, about 4 MB together. The browser keeps them. The letter stays on your device.'),
  { t: () => `${words().length} words, and the reader was unsure of <b>${unsure()}</b>.`, h: 'It rates every word from 0 to 100. Below 70, the word is marked in the picture. The number says how sure the reader was. It does not say whether the word is right.', at: '#headline', look: true },

  { ...find(...WARNING, 'Click the marked word <b>under the stamp</b>, at the right edge.', 'It follows “north of US lines”. A click on a word in the picture finds it in the text.'), part: 'Compare and correct', enter: () => enter(3) },
  correct(() => near(...WARNING), 'warning', /lines warning/i, 'Its line stands enlarged above the text. Type what you read there: <b>warning</b>.', () => `The reader made ${said(near(...WARNING))} of it. Two of the letters lie under stamps. The others, and the rest of the sentence, show which word it is.`),
  { t: () => { const q = chosen(); return q ? `“<b>${q.t}</b>” is ${plain(LETTER).includes(plain(q.t)) ? 'right, so leave it' : 'wrong too, but leave it for now'}. Click <b>Next marked word</b> again.` : 'Click <b>Next marked word</b>.'; }, h: 'It leads from one mark to the next, so that you miss none. A mark does not mean that the word is wrong. Compare, and go on if it is right.', at: '#next', many: true, before() { const t = $('#text'), q = near(...WARNING); t.setSelectionRange(q.to, q.to); }, done: () => chosen()?.w === near(...FIRED).w,
    async run() { for (let i = 0; i < 60 && chosen()?.w !== near(...FIRED).w; i++) { $('#next').click(); await sleep(way.quick ? 0 : 1500); } } },
  correct(() => near(...FIRED), 'fired', /being fired/i, 'This one is wrong. Type <b>fired</b>.', () => `The reader made ${said(near(...FIRED))} of it, because the stamp covers the first letter. The sentence goes on with “upon if they do so”, and two lines further down it speaks of “warning shots”.`),
  { ...find(...AGENTS, 'Now a word <b>without a mark</b>. Click it.', 'It is in the second paragraph, after “infiltration of”.'), skip: () => near(...AGENTS).t === 'agents;' },
  Object.assign(correct(() => near(...AGENTS), 'agents;', /infiltration of agents/i, 'Type <b>agents;</b>', () => `The reader made ${said(near(...AGENTS))} of it, and was ${near(...AGENTS).w.c} of 100 sure. Nothing warns you of a mistake like this. Only comparing every line with the picture finds it.`), { skip: () => near(...AGENTS).t === 'agents;' }),
  { t: () => `The other <b>${rest} places</b> are corrected for you now.`, h: 'With a document of your own, go on like this, line by line. What is covered and can only be guessed goes in square brackets, such as “the Director [of] National Police”.', at: '#text', look: true, before() { if (cur().text !== LETTER) swap({ from: 0, to: cur().text.length }, LETTER); } },

  ...box(READ.date.part, 'Drag a box around the <b>place and date</b>, at the top right.', 'The first box left them out, and a letter without its date is hard to use.').map((s, i) => i ? s : Object.assign(s, { part: 'Add what is missing', enter: () => enter(4) })),
  read('#add', 'Click <b>Add this part to the text</b>.', 'It keeps what is there already. “Read only this part” would replace it.'),
  correct(() => part(added.date), DATE, /American Embassy[\s,]+July 26, 1950/i, `Type it as it is in the picture: <b>${DATE}</b>.`, () => `The reader made ${said(part(added.date))} of it. The new part is selected, so what you type replaces it.`),
  { t: 'This page has <b>three dates</b>.', h: 'July 26: the letter was written. Aug 10: stamped by the Bureau of Far Eastern Affairs in Washington. Sep 8, at the right edge: filed. If you quote a date, say which one it is.', at: '#view', look: true },
  { t: () => { const n = Math.max(1, (270 - cur().turn) / 90); return `Click <b>Turn</b> until the number at the right edge is upright: ${n === 1 ? 'once' : `${n} times`} more.`; }, h: 'The number runs down the edge of the page. The reader reads only lines that are upright.', at: '#turn', many: true, done: () => cur().turn === 270 && $('#cv').height === cur().h && $('#cv').width === cur().w,
    async run() { while (cur().turn !== 270) { const o = cur().turn; $('#turn').click(); await until(() => cur().turn !== o && $('#cv').height === cur().h, 5000); await sleep(way.quick ? 0 : 700); } } },
  ...box(READ.number.part, 'Drag a box around the <b>number</b>. It is at the top now.', 'File numbers, stamps and dates often say where a document comes from.'),
  read('#add', 'Click <b>Add this part to the text</b>.', 'The edge is nearly black there. If many words are unsure, the tool reads a cleaned copy of the picture as well, and keeps the better reading.'),
  Object.assign(correct(() => part(added.number), NUMBER, /795\.00\/7-2650/, `Type <b>${NUMBER}</b>.`, () => `The reader made ${said(part(added.number))} of it. 795.00 was the file on politics in Korea, and after the slash comes the date, 7-26-50. It is the date at the top, so one confirms the other.`), { async after() { cur().turn = 0; await K().open(cur()); } }), // page 1 stands upright again

  { part: 'Read a bad copy', enter: () => enter(5), t: 'Click <b>Pages</b>.', h: 'It shows all pages that are open.', at: '.side-flip', skip: () => !seen($('.side-flip')) || seen($('.pg')) },
  { t: 'Click the <b>second page</b> in the list.', h: 'Every page keeps its own text and marks. If there are many, “Read all pages” reads them one after the other.', at: () => win.document.querySelectorAll('.pg')[1], done: () => cur() === K().pages[1] && $('#cv').height === cur().h },
  ...box(READ.second.part, 'Drag a box around decisions <b>4, 5 and 6</b>.', 'This copy is worse than the first page: grey, full of specks, and crooked.'),
  read('#read', 'Click <b>Read this part</b>.', 'Many words will be unsure here. The tool then reads a cleaned copy as well, so it takes about twice as long.'),
  { t: () => `${words().length} words, and unsure of <b>${unsure()}</b>${cur().how === 'clean' ? ', even from the cleaned copy' : ''}.`, h: 'Nearly every second word is doubtful. A text like this helps you to find a passage. Before you quote it, compare that passage with the picture word by word.', at: '#headline', look: true },
  find(...HOUR, 'Click the mark after “<b>curfew will be at</b>”.', 'The last decision on the page sets a curfew in all cities. From what time?'),
  correct(() => near(...HOUR), '9', /curfew will be at 9\b/i, 'Type <b>9</b>.', () => `The reader made ${said(near(...HOUR))} of the 9. One wrong figure can change what a document says, so check every number, name and date.`),
  { t: () => `The other <b>${rest} places</b> in decision 6 are corrected for you.`, h: 'This passage can be quoted now. Decisions 4 and 5 are as the reader wrote them. That is enough to find them with a search.', at: '#text', look: true, before() { if (!cur().text.includes(CURFEW)) swap(curfew(), CURFEW); } },

  { part: 'Save it', enter: () => enter(6), t: 'Choose where the text goes next.', h: '<b>Translate</b> takes it to HRC Translate. <b>Search with B-RAG</b> finds the passages that answer a question. <b>Download</b> puts all pages into one text file. It says which pages a person has corrected.', at: () => $('#save').parentElement, look: true },
  { t: 'Here a <b>passage</b> is selected. Only that goes to the case.', h: 'Before you save, select what matters, here the curfew. If nothing is selected, the text of the whole page is offered.', at: '#text', look: true, before() { const q = curfew(); K().select({ from: q.from, to: q.from }); $('#text').setSelectionRange(q.from, q.to); } }, // as a person would, not the tool
  ...toCase('It offers the first page as a whole, and from the second page the passage that is selected.')
];
export const end = { t: 'That is how the letter was read.', h: 'Now take a photo, a scan or a PDF of your own. Read only the part you need. Look at the marked words first, then at every name, number and date.' };
