// A speech in the European Parliament on the crackdown in Iran, 18 December 2019: let the smallest model write it down, listen
// where it guessed, take the better model, correct what is left, say who speaks, and save it.
// The smallest model runs here and now. What it writes can differ a little from one computer to the next, so the steps find the
// lines by their time, and what is wrong in them by comparing them with the wording below. The default model is too large for an
// example, so transcribe/samples/recorded.json has what it wrote, unchanged.
import { win, $, until, sleep, file, put, way, seen, toCase } from '../tool.js';

const REC = await (await fetch('../transcribe/samples/recorded.json')).json(), K = () => win.kitLearn, NAME = 'speech-2019-12-18.m4a', SMALL = '#models input[value*="whisper-tiny"]', BEST = '#models input[value*="large-v3-turbo"]';
const SAID = `Mrs Ward. Mr President, Amnesty International has just reported that over 300 people were killed and thousands arrested in a violent crackdown against peaceful protests in Iran. The recent wave of protests has seen over 7,000 activists, journalists, students and protesters arrested, all of whom could now be facing torture whilst being detained. We cannot stand idly by while the Ayatollah blames this on a foreign plot to oust him. It’s quite clear that the Iranian authorities wish to crush all political dissent and opposition. When speaking about Iran, I must mention the ongoing cruel imprisonment of dual national Nazanin Zaghari-Ratcliffe on trumped-up charges, and also the situation of UK permanent resident Aras Amiri, who has carried out extraordinary service as a promoter of Iranian arts and culture but now finds herself behind bars, a bargaining chip in a cynical game of diplomatic chess. Finally, I wish to raise awareness of the ongoing harassment of journalists and their families in Iran, including those working for the BBC Persian Service. If we value media freedom, we must defend it everywhere.`;
const AT = { amnesty: 10, plot: 34, dissent: 40, name: 50 }, FULL = 'Zaghari-Ratcliffe', FIRST = 'Mr President,'; // AT: when it is said, in seconds

// ---------------------------------------------------------------- the lines, and what is wrong in them
const lines = () => K().S.chunks, at = (t) => Math.max(0, lines().findLastIndex(c => c.timestamp[0] <= t)), now = () => K().S.cur, row = (i) => $('#tx').children[i], text = (i) => row(i)?.lastChild, time = (i) => row(i)?.querySelector('.t'), who = (i) => row(i)?.querySelector('.spk'), doubts = (i) => K().doubts(lines()[i]), clean = (t) => t.replace(/\s+/g, ' ').trim();
const tokens = (t) => clean(t).replace(/-/g, '- ').split(' ').map(w => ({ w, k: w.toLowerCase().replace(/’/g, "'").replace(/[^\p{L}\p{N}']/gu, '') })).filter(x => x.k), join = (l) => l.map(x => x.w).join(' ').replace(/- /g, '-').replace(/[.,]$/, '');
function wrong(i) { // where a line differs from what is said: [[what it says, what it should say], …]. A single word comes with its neighbors
  const a = lines().flatMap((c, n) => tokens(c.text).map(x => ({ ...x, n }))), b = tokens(SAID), L = Array.from({ length: a.length + 1 }, () => new Int16Array(b.length + 1)), same = (x, y) => a[x] && b[y] && a[x].k === b[y].k, out = [];
  for (let x = a.length - 1; x >= 0; x--) for (let y = b.length - 1; y >= 0; y--) L[x][y] = same(x, y) ? L[x + 1][y + 1] + 1 : Math.max(L[x + 1][y], L[x][y + 1]);
  for (let x = 0, y = 0; x < a.length || y < b.length;) {
    if (same(x, y)) { x++; y++; continue; } const p = x, q = y; while ((x < a.length || y < b.length) && !same(x, y)) if (y >= b.length || x < a.length && L[x + 1][y] >= L[x][y + 1]) x++; else y++;
    if ((a[p] || a.at(-1)).n !== i) continue; const few = Math.min(x - p, y - q) < 2, l = +(few && a[p - 1]?.n === i), r = +(few && a[x]?.n === i); out.push([a.slice(p - l, x + r), b.slice(q - l, y + r)].map(join));
  } return out;
}
const list = (l) => l.map(t => `“${t}”`).join(' and '), wrote = (i) => list(wrong(i).map(w => w[0])), should = (i) => list(wrong(i).map(w => w[1]));

// ---------------------------------------------------------------- steps that come up more than once
const played = (end = () => Infinity) => async () => { const m = K().media; if (!way.quick) await until(() => m.paused || m.currentTime > end(), 25000); m.pause(); }; // the next step comes once it was heard
const next = (t, h) => ({ t, h, at: '#next', after: played() }), listen = (i, t, h, end, more) => ({ t, h, at: () => time(i()), async after() { const n = i(); await played(() => end || lines()[n].timestamp[1])(); K().mark(n); }, ...more });
const answer = (i, t, h, more) => ({ t, h, at: () => row(i()), look: true, free: true, also: ['#play', '#slow'], ...more });
const check = (t, h, more) => [next(t, h), // to the next line with a mark, what is wrong in it, and, the first time that one is right, what to do then
  answer(now, () => wrong(now()).length ? `The speech has <b>${should(now())}</b>.` : 'This line is <b>right</b>.', () => { const i = now(), w = wrong(i); return !w.length ? `“${doubts(i)[0]?.w}” is marked, and it is what the speaker says. A mark does not tell you that a word is wrong. It tells you to listen.` : `The model wrote ${wrote(i)}. ${i === at(AT.amnesty) ? 'So the draft does not say who counted the dead. ' : ''}${i === at(AT.plot) && w.length === 2 ? 'The first mistake looks odd. The second is a common word, and it changes the meaning.' : more}`; }),
  { t: 'So click <b>This line is right</b>.', h: 'Its mark goes, and there is one line less to check. The download says how many lines a person has confirmed.', at: '#right', skip: () => wrong(now()).length || lines().some(c => c.right), done: () => lines()[now()].right }];
const middle = (r) => { const b = r.getClientRects()[0]; return [b.left + b.width / 2, b.top + b.height / 2]; }, sel = () => win.getSelection(), cursor = (i, k) => { text(i).focus({ preventScroll: true }); sel().collapse(text(i).firstChild, k); };
let typed = 0; const write = (i, what, right, ok, t, h) => ({ // only the place that is chosen has to be typed. Whoever types the whole line gets there as well
  t, h, at: () => text(i()), get text() { return right(clean(text(i()).textContent)); }, done: () => ok.test(clean(text(i()).textContent)) && performance.now() - typed > 700, before() { text(i()).addEventListener('input', () => { typed = performance.now(); }); },
  async run() { const r = sel().getRangeAt(0).cloneRange(); text(i()).focus({ preventScroll: true }); sel().removeAllRanges(); sel().addRange(r); for (const c of way.quick || way.still ? [what] : what) { win.document.execCommand('insertText', false, c); await sleep(Math.min(70, 1300 / what.length)); } }
});

const say = (i, t) => { text(i).textContent = t; text(i).dispatchEvent(new win.Event('input', { bubbles: true })); }, withName = (t) => t.replace(/Zagarai Ratcliffe/, FULL), withStart = (t) => `${FIRST} ${t}`;
let brought = ''; // what to say when the text does not come from the model here and now
async function show(model, rec) { brought = 'This is what the model wrote when the example was made. '; $(model).click(); K().setupWork(); K().reach('scr-work'); K().show('scr-work'); await K().replay(rec, 0); } // what one of the models wrote
async function enter(n) { // brings the freshly opened tool to where part n begins
  await until(() => K()); K().pickFile(await file(`samples/${NAME}`)); await until(() => !$('#go').disabled, 10000); $('#more').open = true;
  await (n < 4 ? show(SMALL, REC.tiny) : show(BEST, REC.best)); if (n > 4) for (const [i, f] of [[at(AT.name), withName], [1, withStart]]) say(i, f(lines()[i].text));
  if (n > 5) for (const [i, t] of [[0, 'Chair'], [1, 'Mrs Ward']]) { put(who(i), t); who(i).dispatchEvent(new win.Event('change', { bubbles: true })); }
}

export default [
  { part: 'Open the recording', t: 'Click <b>Choose a file</b> and open the recording.', h: 'It is a speech in the European Parliament about the crackdown on protests in Iran, from 18 December 2019, 84 seconds long. The example puts the file in for you. Turn your sound on.', at: '#pick', instead: true, run: async () => K().pickFile(await file(`samples/${NAME}`)), done: () => seen($('#rv-checks li')) && !$('#go').disabled },
  { t: 'The tool says <b>what it has read</b>.', h: 'The recording stays on your device. Only the model is downloaded. That is the program that writes down what it hears.', at: '#rv-checks', look: true },
  { t: 'The <b>language</b> is right: English.', h: 'The model does not find out by itself which language it hears. If the wrong one is chosen here, it writes nonsense or a rough translation.', at: '#lang', look: true, free: true },
  { t: 'Click <b>More options</b>.', h: 'There are four models. The larger they are, the fewer mistakes they make, and the longer they take. Here you can also ask for the time of every single word, and choose whether long silences are cut out.', at: '#more summary', done: () => $('#more').open },
  { t: 'Choose <b>Whisper tiny</b>, the smallest.', h: 'Begin with it to see how a transcript goes wrong. You will take the best one later.', at: () => $(SMALL).closest('label'), done: () => $(SMALL).checked },
  { t: 'Click <b>Transcribe</b>.', h: 'The tool downloads this model, 40 MB, once. Then it listens, which takes about half a minute on most computers.', at: '#go', before() { brought = ''; }, slow: 'The model is downloaded first. Then it writes line by line.', most: 90000, done: () => !K().S.busy && (lines().length > 0 || seen($('#headline')) && /could not|ran out|stopped/.test($('#headline').textContent)) },

  { part: 'Read the draft', enter: () => enter(2), t: 'It reads well. Is it <b>right</b>?', h: () => `${brought}Check ${lines().filter((c, i) => doubts(i).length).length} of ${lines().length} lines first, says the tool. In these lines the model was unsure of a word. Such words are marked.`, at: '#headline', look: true, async before() { if (lines().length) return; await show(SMALL, REC.tiny); brought = 'The model did not load, so this is what it wrote when the example was made. '; } }, // without a connection
  ...check('Click <b>Next to check</b> and listen.', 'It plays the first line with a mark. Compare what you hear with what is written.', 'Listen again with “Play this line”. “Slower” helps with names.'),
  ...check('Click <b>Next to check</b> again.', 'Read along while it plays.', 'Some mistakes look odd. Others are common words that seem to fit. Those are easy to miss.'),
  ...check('Click <b>Next to check</b> once more.', 'Listen to the end of the line.', 'Some mistakes look odd. Others are common words that seem to fit. Those are easy to miss.'),
  listen(() => at(AT.dissent), () => `Now a line <b>without a mark</b>. Click its time, ${time(at(AT.dissent)).textContent}.`, 'A click on a time plays the recording from there.', 0, { skip: () => !wrong(at(AT.dissent)).length || doubts(at(AT.dissent)).length }),
  answer(() => at(AT.dissent), () => `The speech has <b>${should(at(AT.dissent))}</b>.`, () => `The model wrote ${wrote(at(AT.dissent))} and was sure of it. No mark warns you of such a mistake. Only listening finds it.`, { skip: () => !wrong(at(AT.dissent)).length || doubts(at(AT.dissent)).length }),
  listen(() => at(AT.name), () => `Click the time <b>${time(at(AT.name)).textContent}</b>.`, 'The speaker names a woman who was in prison in Iran at that time, and says on what grounds.'),
  answer(() => at(AT.name), 'It is <b>Nazanin Zaghari-Ratcliffe</b>, “on trumped-up charges”.', () => `The model wrote ${wrote(at(AT.name))}. Names are what these models get wrong most often, and what an investigation depends on.`),

  { part: 'Take a better model', enter: () => enter(3), t: 'Click <b>Check</b>.', h: 'It leads back to the settings. The recording is still open.', at: '#nav [data-s=scr-review]' },
  { t: 'Choose <b>Whisper large-v3-turbo</b>.', h: 'It is the best of the four, and the one the tool takes if you do not choose.', at: () => $(BEST).closest('label'), done: () => $(BEST).checked },
  { t: 'This model is <b>865 MB</b>.', h: () => `The tool now downloads it, once. The example brings along what it wrote for this speech, so nothing is downloaded here. On a computer without a fast graphics processor it needed ${Math.round(REC.best.secs / 60)} minutes for it.`, at: () => $('#rv-checks').lastChild, look: true },
  { t: 'Click <b>Transcribe</b>.', h: 'With a long recording of your own, let the tool work overnight, or try the model with a short piece first.', at: '#go', before() { brought = ''; }, done: () => lines().length === REC.best.lines.length && !K().S.busy },
  { t: 'Look at the <b>same places</b> now.', h: '“Amnesty International”, “to oust him”, “dissent and opposition” and “trumped-up charges” are right. If you can wait, take the best model.', at: '#tx', look: true, free: true, also: ['#play', '#slow'] },

  { ...next('Click <b>Next to check</b> and listen.', () => `${brought}The best model was unsure in only ${lines().filter((c, i) => doubts(i).length).length === 1 ? 'one line' : 'a few lines'}.`), part: 'Correct it', enter: () => enter(4) },
  { t: () => `Click the marked name, <b>${doubts(at(AT.name))[0]?.w || ''}</b>.`, h: 'A click on a marked place selects it, so that you can type over it.', at: () => text(at(AT.name)), spot: () => middle(doubts(at(AT.name))[0].r), run() { const c = lines()[at(AT.name)], { r } = K().doubts(c)[0]; cursor(at(AT.name), r.startOffset + 1); K().pick(c); }, done: () => doubts(at(AT.name))[0]?.w === String(sel()) },
  write(() => at(AT.name), FULL, withName, /zaghari[- ]ratcliffe/i, `Type <b>${FULL}</b>.`, 'You cannot hear how a name is written. Look it up in a second source, such as news reports or court papers.'),
  listen(() => 0, 'Click the first time, <b>00:00</b>, and read along.', 'The marks show only words that the model wrote. They do not show what it left out.', 9),
  answer(() => 1, 'The speech begins with “<b>Mr President</b>”.', 'It is said after a pause, and the model left it out. When you read along, the line that plays is marked. Do that with every passage that you want to quote.'),
  { t: 'Click <b>before “Amnesty”</b>.', h: '', at: () => text(1), spot: () => { const r = win.document.createRange(); r.setStart(text(1).firstChild, 0); r.setEnd(text(1).firstChild, 1); const b = r.getClientRects()[0]; return [b.left + 2, b.top + b.height / 2]; }, run: () => cursor(1, 0), done: () => text(1).contains(sel().anchorNode) && sel().isCollapsed && sel().anchorOffset === 0 },
  write(() => 1, `${FIRST} `, withStart, /^mr\.? president,? ?amnesty/i, `Type <b>${FIRST}</b>`, 'Write what is said, word for word. If you cannot make out a word, write [unclear].'),
  { t: 'It says <b>over 300 dead</b> and <b>over 7,000 arrests</b>.', h: 'That was said. Whether it is true is another question. Amnesty International counted at least 304 dead by 16 December 2019, and the UN at least 7,000 arrests by 6 December.', at: () => row(1), look: true },

  { part: 'Say who speaks', enter: () => enter(5), t: 'In the first line, type <b>Chair</b> under “Speaker”.', h: 'The first voice is someone else: the person who leads the sitting and calls the next speaker.', at: () => who(0), text: 'Chair', any: true },
  { t: 'In the second line, type <b>Mrs Ward</b>.', h: 'That is the name the chair has called. The lines below belong to the same speaker until you name another one.', at: () => who(1), text: 'Mrs Ward', any: true },
  { t: 'The recording gives only the <b>last name</b>.', h: 'Who it is has to come from another source. The Parliament publishes a record of every sitting, with full names. Write down what you know, and where from.', at: () => row(1), look: true },

  { part: 'Save it', enter: () => enter(6), t: 'Click <b>File and downloads</b>.', h: '', at: '.side-flip', skip: () => !seen($('.side-flip')) || seen($('#exports')), before() { $('.side-flip').scrollIntoView({ block: 'center', behavior: 'instant' }); } }, // only on a phone, where the panel is folded
  { t: 'Choose what you <b>need</b>.', h: 'The text is for reading and quoting, with the times. Subtitles go with a video. Each one says which model wrote it, when, from which file, and how many lines a person has corrected.', at: '#exports', look: true, free: true },
  ...toCase('It offers the whole transcript, and every line as a quote with its time.')
];
export const end = { t: 'That is how the speech was written down.', h: 'Now take a recording of your own, in any language of the list. Listen at the marks first. Then listen to every passage that you want to quote.' };
