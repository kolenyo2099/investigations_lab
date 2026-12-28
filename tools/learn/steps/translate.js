// The law from 2010 that the military in Myanmar calls people up with, in Burmese: test the tool in that language first, then
// translate the law, find what the model made up, and save it with what is still open.
// The model is 900 MB, so translate/replay.js sends what it wrote for these two texts, unchanged (samples/recorded.json).
import { win, $, all, until, sleep, file, put, way, seen, toCase } from '../tool.js';

const REC = await (await fetch('../translate/samples/recorded.json')).json(), K = () => win.kitLearn, NAME = 'military-service-law-2010.docx', TERM = 'ပြည်သူ့စစ်မှုထမ်း', AS = 'military service';
const LAW = { council: 'နိုင်ငံတော်', number: '(နိုင်ငံတော်', date: '(၂၀၁၀', title: TERM, ages: '(ခ) စစ်မှုထမ်းရမည့်အသက်', chapter: 'အခန်း', signed: '(ပုံ)', rank: 'ဗိုလ်ချုပ်' }; // how the lines that matter begin
const RIGHT = { council: 'State Peace and Development Council', number: '(State Peace and Development Council Law No. 27/2010)', date: '(4 November 2010)', title: 'People’s Military Service Law', signed: '(Signed) Than Shwe', chapter: `Chapter 2: ${AS} [rest unclear]` };

// ---------------------------------------------------------------- the sentences, and what the tool found odd about them
const out = () => $('#outputText'), of = (key) => K().said.find(s => s.a.startsWith(LAW[key])), nth = (i) => K().said[i], says = (s) => K().text(s), odd = () => K().said.filter(s => K().doubts(s).length), real = () => K().said.filter(s => /\p{L}/u.test(s.a));
const here = () => K().said[Math.max(0, K().said.findLastIndex(s => s.from <= out().selectionStart))]; // the one that the cursor is in
const write = (t, from, to = from) => { out().setRangeText(t, from, to, 'end'); out().dispatchEvent(new win.Event('input', { bubbles: true })); }, fix = (s, right) => { const { from } = s; write(right, from, s.to); out().setSelectionRange(from, from); };
const wrong = () => K().said.filter(s => /civil service/i.test(says(s))), swap = () => { for (const s of wrong()) fix(s, says(s).replace(/Civil Service Act/, RIGHT.title).replace(/civil service/gi, (m) => m[0] === 'C' ? 'Military service' : AS)); }; // only the term
const chips = () => { let at = 0; return [...$('#words').childNodes].map(e => { const t = e.nodeType === 3 ? e.data : e.firstChild.data; at += t.length; return { e, t, from: at - t.length, to: at }; }).filter(c => c.e.dataset); }, first = () => chips()[0], last = () => chips().findLast(c => c.to <= TERM.length); // the words of the source, as this browser splits them

// ---------------------------------------------------------------- steps that come up more than once
const next = (want, t, h) => ({ t, h, at: '#next', many: true, done: () => here() === want() && out().selectionEnd > out().selectionStart, async run() { for (let i = 0; i < 40 && !this.done(); i++) { $('#next').click(); await sleep(way.quick ? 0 : 1200); } } });
const go = (want, t, h) => ({ t, h, at: '#outputText', before() { K().reach(want()); }, spot() { const [x, y] = K().spot(want().from + 4), r = out().getBoundingClientRect(); return [r.left + x, r.top + y - out().scrollTop]; }, run: () => K().select(want()), done: () => here() === want() });
let typed = 0; const correct = (key, ok, t, h) => ({ // the sentence is selected, so that people can type over it. It is done once the right one is there and the person has stopped typing
  t, h, at: '#outputText', get text() { const s = of(key), v = out().value; return v.slice(0, s.from) + RIGHT[key] + v.slice(s.to); }, done: () => ok.test(says(of(key))) && performance.now() - typed > 700, before() { K().select(of(key)); out().addEventListener('input', () => { typed = performance.now(); }); },
  async run() { const s = of(key), r = RIGHT[key]; if (way.quick || way.still) return write(r, s.from, s.to); for (let i = 0, { from, to } = s; i < r.length; i++, to = ++from) { write(r[i], from, to); await sleep(Math.min(60, 1500 / r.length)); } }
});
const panel = (what) => ({ t: 'Click <b>Languages, names and history</b>.', h: '', at: '.side-flip', skip: () => !seen($('.side-flip')) || seen($(what)), before() { $('.side-flip').scrollIntoView({ block: 'center', behavior: 'instant' }); } }); // only on a phone, where the panel is folded
const translate = (h, n) => ({ t: 'Click <b>Translate</b>.', h, at: '#translateBtn', slow: 'The sentences arrive one after the other.', done: () => K().said.length === n && !K().busy });

async function enter(n) { // brings the freshly opened tool to where part n begins
  await until(() => K() && $('#testLang option:nth-child(3)'));
  if (n < 4) { put('#testLang', 'mya_Mymr'); $('#test').click(); } else K().useText(REC[1].text, NAME, { kind: 'Word document', file: await file(`samples/${NAME}`) });
  await until(() => K().ready, 10000); K().translate(); await until(() => !K().busy, 15000);
  if (n > 4) for (const k of ['council', 'number', 'date']) fix(of(k), RIGHT[k]); if (n > 5) { put($('#gloss'), `${TERM} = ${AS}`); fix(of('title'), RIGHT.title); swap(); fix(of('signed'), RIGHT.signed); } if (n > 6) fix(of('chapter'), RIGHT.chapter); out().setSelectionRange(0, 0);
}
let more = 0; // in how many more sentences the example corrects the term

export default [
  { part: 'Test the language', t: 'Under “How good is it in your language?”, choose <b>Burmese</b>.', h: 'In 2024 the military in Myanmar began to call people up with a law from 2010. The law is in Burmese. Before you translate it, test how well the tool does in that language.', at: '#testLang', pick: 'mya_Mymr' },
  { t: 'Click <b>Test it</b>.', h: 'It brings in five articles of the Universal Declaration of Human Rights in Burmese. Their official English wording is known, so you can compare it with what comes out.', at: '#test', done: () => seen($('#translateBtn')) && K().ready },
  { t: 'The tool says <b>what it has read</b>.', h: 'It now downloads its model, 900 MB, once. The example brings along what the model wrote for these texts, so nothing is downloaded here. The text stays on your device.', at: '#checks', look: true },
  translate('The model takes one sentence after the other, some seconds for each. Here the recorded result runs faster.', 8),

  { part: 'Read the result', enter: () => enter(2), t: () => `Check <b>${odd().length} of ${real().length}</b> sentences first, says the tool.`, h: 'It rates how sure the model was of each sentence, from 0 to 100, and compares the numbers in both texts. When this was tried, nearly every sentence below 50 had something wrong in it.', at: '#headline', look: true },
  next(() => nth(0), 'Click <b>Next to check</b>.', 'It leads from one doubtful sentence to the next, so that you miss none.'),
  { t: 'Compare it with the <b>official wording</b>.', h: 'Above the translation stand the Burmese sentence, what is odd about it, and here also how it should read. The main point came through. “Cruel, inhuman or degrading” has become “insult”.', at: '#strip', look: true },
  next(() => nth(5), 'Click <b>Next to check</b> again.', 'Read the sentence as if you did not know the official wording. Would you notice that it is wrong?'),
  { t: 'The article protects people from <b>losing</b> their property.', h: 'The translation says that they may not give it up. It is good English and it says something else. Most mistakes of a translation model look like that.', at: '#strip', look: true },
  next(() => nth(7), 'Click <b>Next to check</b> once more.', 'It is the last doubtful sentence of this text.'),
  { t: 'A <b>right</b> has become a piece of news.', h: () => `Nobody may be forced to join an association, says the article. The translation reports that people are not being forced. The model was ${nth(7).sure} of 100 sure.`, at: '#strip', look: true },
  go(() => nth(6), 'Now click the sentence <b>before it</b>. It was not on the list.', 'You can click into any sentence. Its source then stands above the translation.'),
  { t: 'This one is right, <b>word for word</b>.', h: 'So in Burmese the tool shows what a text is about. What you want to quote has to be checked by someone who reads Burmese. Test your own language the same way.', at: '#strip', look: true },

  { part: 'Open the law', enter: () => enter(3), t: 'Click <b>Bring in</b>.', h: 'The tool works on one text at a time. Save what you need before you open the next. A short text can also be pasted there.', at: '#nav [data-go=in]', done: () => seen($('#pick')) },
  { t: 'Click <b>Choose a file</b> and open the law.', h: 'It is the People’s Military Service Law of 4 November 2010, as a Word document. Where it has “…”, sections were left out for the example. The example puts the file in for you.', at: '#pick', instead: true, slow: 'The tool loads its reader for Word documents.', run: async () => K().readFile(await file(`samples/${NAME}`)), done: () => seen($('#translateBtn')) && K().ready && !!K().doc.kind },
  { t: 'The tool guessed the language from the <b>letters</b>.', h: 'Other languages are written with the same letters, such as Shan. If the guess is wrong, choose the right language under “From”. Under “To” you can choose another one than English.', at: '#checks', look: true },
  { t: 'Click <b>Text as it will be sent to the model</b>.', h: 'Look whether everything came in: the title, the sections, the signature. PDFs often lose parts, or mix their columns.', at: '.mapping summary', done: () => $('.mapping').open },
  { t: 'Under <b>More options</b> there is a second model.', h: 'It is usually better in the 50 languages that it knows, but Burmese is not one of them. It needs a newer browser and a download of 3.1 GB.', at: '#moreOpts', look: true, free: true },
  translate('The signature at the end and the title at the top get translated like everything else. That is where most goes wrong.', REC[1].messages.filter(m => m.said).length),

  { part: 'Compare the numbers', enter: () => enter(4), t: () => `Check <b>${odd().length} of ${real().length}</b> sentences first.`, h: 'A law is full of numbers: dates, ages, years. They have to be the same in both texts. So numbers are what you can check without knowing the language.', at: '#headline', look: true },
  next(() => of('council'), 'Click <b>Next to check</b>.', 'It is the second line of the law.'),
  { t: 'A low number does not say that it is <b>wrong</b>.', h: 'This is nearly right. The military government of that time called itself “State Peace and Development Council” in English. The example corrects it for you in the next step.', at: '#strip', look: true, after: () => fix(of('council'), RIGHT.council) },
  next(() => of('number'), 'Click <b>Next to check</b>.', 'Then compare the numbers. In the Burmese sentence, the small figures are the same numbers in digits that you know.'),
  correct('number', /development council law no\.? ?27.?2010/i, `Type <b>${RIGHT.number}</b>.`, 'The model made up a sentence about India. The source has 27/2010, the number of the law, and before it the same name as above. The sentence is selected, so what you type replaces it.'),
  next(() => of('date'), 'Click <b>Next to check</b>.', 'Which numbers does this line have in Burmese?'),
  correct('date', /4 november 2010|november 4,? 2010/i, `Type <b>${RIGHT.date}</b>.`, 'The model wrote about the Bible. The line has 2010 and 4, and between them နိုဝင်ဘာ, the word for November. It is the date of the law.'),
  go(() => of('ages'), 'Click the long sentence with the <b>ages</b>.', 'It is not on the list. Compare its numbers all the same, one after the other.'),
  { t: 'Men from 18 to 35, women from 18 to 27: the numbers <b>agree</b>.', h: 'For skilled people it goes up to 45 and 35. News reports from 2024 give the same ages. A second source that does not depend on the model is the better check.', at: '#strip', look: true },

  { ...go(() => of('title'), 'Click <b>The Civil Service Act</b>, the title of the law.', () => `The model was ${of('title').sure} of 100 sure, so it is not on the list. But this law is about people who have to go to the military. That is not civil service.`), part: 'Fix names and terms', enter: () => enter(5) },
  { t: () => `In the Burmese title above the translation, click <b>${first()?.t}</b>.`, h: 'This word and the next ones mean military service. A dictionary, a speaker, or a report in both languages tells you such things. A click saves you from typing them.', at: () => first()?.e, done: () => !$('#term').hidden },
  { t: () => `Now click <b>${last()?.t}</b>.`, h: 'The second click takes along what is in between.', at: () => last()?.e, skip: () => $('#termSrc').textContent === TERM, done: () => $('#termSrc').textContent === TERM },
  { t: `Type how it should be translated: <b>${AS}</b>.`, h: '', at: '#termTo', text: AS },
  { t: 'Click <b>Add to names and terms</b>.', h: 'You cannot tell the model to use your words. But the tool looks for the term in every sentence, and says where the translation does not have it.', at: '#term button', done: () => $('#gloss').value.includes(AS) },
  { t: () => `Now <b>${odd().length}</b> sentences are on the list.`, h: () => `The source has the term in ${K().said.filter(s => s.a.includes(TERM)).length} sentences, and the translation of none of them says “${AS}”. A model makes the same mistake again and again, and is quite sure of it.`, at: '#headline', look: true },
  correct('title', /people.?s military service law/i, `Type <b>${RIGHT.title}</b>.`, 'The UN and news agencies call the law by this name. Use the usual name of a law, an office or a group, so that others can find it.'),
  { t: () => `“Civil service” is corrected in <b>${more} more sentences</b> for you now.`, h: 'Only the term is changed. Everything else stands as the model wrote it.', at: '#outputText', look: true, before() { more ||= wrong().length; swap(); K().select(of('title')); out().scrollTop = 0; } },
  go(() => of('signed'), 'Click <b>Millions of gold</b>, near the end.', () => `This is where the law is signed. The model was ${of('signed').sure} of 100 sure.`),
  correct('signed', /than shwe/i, `Type <b>${RIGHT.signed}</b>.`, 'သန်း means million and ရွှေ means gold. Here they are a name: General Than Shwe, who led the military government until 2011. Models translate names word by word, and nothing warns you.'),

  { ...next(() => of('chapter'), 'Click <b>Next to check</b>.', 'A few sentences are left.'), part: 'Mark what stays open', enter: () => enter(6), before() { out().setSelectionRange(0, 0); } },
  correct('chapter', /chapter 2.*military service.*\[/i, `Type <b>${RIGHT.chapter}</b>.`, 'The source has no Bible verse. It has the number 2, အခန်း, which means chapter, and the term that you know. Write openly what is unclear. A gap that everyone can see is better than a guess.'),
  next(() => of('rank'), 'Click <b>Next to check</b>.', 'It goes to the lines under the signature.'),
  { t: 'Leave these two lines <b>as they are</b>.', h: 'They give the rank and the office of the person who signed. You do not have to solve everything. The tool counts what stays open, and the download marks it for the person who checks it.', at: '#strip', look: true },
  panel('#spk'),
  { t: 'Tick this only when it is <b>true</b>.', h: 'A speaker of the language would see what you and the tool missed: the first line should say “Union of Myanmar”. Once someone has checked the text, tick this and write down who it was. If you change the text later, the tick goes away.', at: () => $('#spk').closest('label'), look: true },

  { part: 'Save it', enter: () => enter(7), t: 'Choose how to keep the translation.', h: '<b>Copy</b> takes the text. <b>Download both side by side</b> has the source, the translation and what is still to check, sentence by sentence. It also says that no speaker has checked it.', at: () => $('#pairBtn').parentElement, look: true, free: true },
  panel('#histSec'),
  { t: 'The <b>history</b> is off.', h: 'Turned on, it keeps your translations in this browser, and anyone who uses this computer can read them. A case keeps them encrypted.', at: '#histSec', look: true },
  ...toCase('It offers the translation with its source, and says how it was made and who checked it.')
];
export const end = { t: 'That is how the law was translated.', h: 'Now test your own language, then open a text of your own. Look at numbers and names first, and let someone who speaks the language check what you want to use.' };
