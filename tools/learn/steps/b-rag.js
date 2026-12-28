// Six official papers, 1942 to 2022, about the removal of people of Japanese ancestry in the United States: searched by
// meaning and by word, narrowed down, and summed up by a language model. What the two models make of these texts comes with
// the example (b-rag/samples/papers.json, made by b-rag/tests/record.cjs). Everything else is worked out there and then.
import { win, way, $, all, until, sleep, seen, named, put, give, file, toCase } from '../tool.js';

const PAPERS = { '1942-executive-order-9066': '1942 Executive Order 9066', '1944-korematsu-v-united-states': '1944 Korematsu v. United States', '1949-acheson-v-murakami': '1949 Acheson v. Murakami', '1976-proclamation-4417': '1976 Proclamation 4417', '1988-civil-liberties-act': '1988 Civil Liberties Act', '2022-day-of-remembrance': '2022 Day of Remembrance' }; // the file and the name it gets, which shows beside every result
const PAY = 'What did prisoners earn in a month?', PAGA = '¿Cuánto ganaban los presos en un mes?', LOYAL = 'What evidence of disloyalty was there?', SPIES = 'Was there evidence of espionage or sabotage?', LIFE = 'How did people live in the camps?', MANY = 'How many people of Japanese ancestry were removed?';
const K = () => win.kitLearn, papers = () => Promise.all(Object.entries(PAPERS).map(([f, n]) => file(`samples/${f}.txt`, `${n}.txt`, 'text/plain'))), on = (id) => $(id) && !$(id).hidden, open = () => $('#passage').open;
const last = () => K().asked.at(-1), came = (q) => () => !K().S.busy && last()?.q === q, hit = (cid) => all('#sources .res').find(e => $('.cid', e).textContent === cid), how = (cid) => /[\d.]+/.exec($('.res-f .hint', hit(cid))?.textContent)?.[0]; // how relevant a passage is
const fill = async (l) => { await until(K); await K().fill(l); }, begin = (then) => async () => { await fill(await papers()); $('#to-ask').click(); await then?.(); }, find = (w) => { $('#mode [data-m=find]').click(); if (w) { put('#words', w); $('#find-form button').click(); } };
const scroll = (w) => { const e = all('#pg-text p').find(e => e.textContent.includes(w)), t = win.document.createTreeWalker(e, 4), r = win.document.createRange(), box = $('#pg-text'); while (t.nextNode() && !t.currentNode.data.includes(w)); r.setStart(t.currentNode, t.currentNode.data.indexOf(w)); const y = r.getBoundingClientRect().top - box.getBoundingClientRect().top; if (y > box.clientHeight - 60) box.scrollTop += y - 60; }; // on a small screen the words that a step is about may be further down in the passage
const bring = (e) => async () => { e().scrollIntoView({ block: 'center', behavior: way.quick || way.still ? 'auto' : 'smooth' }); if (!way.quick) await sleep(600); }; // goes there first when it is far away, and the ring shows once the page rests
const written = () => came(MANY)() && !!last().text, cited = () => all('#answer .cite');
const count = () => $('.find-h b')?.textContent || '', counted = (w) => () => K().S.found?.q === w && count();

const ask = (q, h = '', then = '') => [
  { t: `Type <b>${q}</b>`, h, at: '#question', text: q },
  { t: 'Click <b>Find passages</b>.', h: then, at: '#findBtn', done: came(q) }
];
const look = (w, h = '', then = '') => [
  { t: `Type <b>${w}</b>.`, h, at: '#words', text: w },
  { t: 'Click <b>Find</b>.', h: then, at: '#find-form button', done: counted(w) }
];
const side = (h = 'On a small screen the settings are behind this button.', want = true) => ({ t: `Click <b>${want ? 'Library' : 'Hide library'} and answer model</b>.`, h, at: '.side-flip', skip: () => !seen($('.side-flip')) || seen($('.side')) === want, done: () => seen($('.side')) === want });

export default [
  { part: 'Add the documents', enter: () => fill([]), t: 'Click <b>Choose files</b> and open the six papers.', h: 'In 1942 the United States took some 120,000 people of Japanese ancestry from their homes and held them in camps. These are papers of the government, the courts and Congress about it. The example puts them in for you.', at: '#pick', instead: true, run: async () => give('#file', await papers()), done: () => on('#scr-review') },
  { t: 'The tool has read the papers and cut them into <b>133 passages</b>.', h: 'A search model works out what each passage is about. The tool downloads that model once, 165 MB. The example brings the result for these papers along, so nothing is downloaded here.', at: '#rev-h', look: true },
  { t: 'Look here whether <b>every file</b> was read.', h: 'Scanned pages without text would be named here too. The Text Reader, another tool of the kit, turns those into text first.', at: '#rev-checks', look: true },
  { t: 'Click <b>Documents and passages</b>.', h: 'See for yourself what the tool has read. There you can also change how long a passage is, before you add more files.', at: '#scr-review .mapping summary', done: () => $('#scr-review .mapping').open },
  { t: 'Click <b>Show passages</b> beside the order of 1942.', at: '#doc-list .doc button', done: () => all('#doc-list .doc ol')[0].children.length > 0 },
  { t: 'Click the <b>first passage</b>.', h: 'D1-C1 means document 1, passage 1. You will see these numbers beside every result.', at: '#doc-list .doc .lnk', done: open },
  { t: 'This is how the tool has read the <b>order of 1942</b>.', h: 'Compare a few passages with the original. A word that was read wrongly can’t be found later. The gray text is what comes next in the document.', at: '#passage', look: true, free: true },
  { t: 'Click <b>Close</b>.', at: '#pg-close', done: () => !open() },
  { t: 'Click <b>Search them</b>.', at: '#to-ask', done: () => on('#scr-ask') },

  { part: 'Ask in your own words', enter: begin(), t: `Type <b>${PAY}</b>`, h: 'Ask as you would ask a person.', at: '#question', text: PAY },
  { t: 'Click <b>Find passages</b>.', h: 'The button beside it writes an answer as well. That comes later.', at: '#findBtn', done: came(PAY) },
  { t: 'It found <b>one passage</b>: $12 a month, or $16 for the skilled.', h: 'The word “earn” is nowhere in it. The tool compares what the question and the passage are about, and also the words they share. Those are marked.', at: () => hit('D3-C8'), look: true },
  { t: () => `<b>Relevance ${how('D3-C8')}</b> says how close question and passage are, from 0 to 1.`, h: () => `Below ${$('#minScore').value} a passage counts as not relevant. The number says nothing about whether the passage is true.`, at: () => $('.res-f', hit('D3-C8')), look: true },
  { t: 'Click <b>Read in context</b>.', h: 'What comes before and after can change what a sentence means. Read it every time.', at: () => $('.res-f button', hit('D3-C8')), done: open },
  { t: 'It is from a <b>judgment of 1949</b>, about the camp at Tule Lake.', h: 'The text before and after the passage is gray. Free workers who built the same houses got $12 to $20 a day, the judge writes.', at: '#passage', look: true, free: true },
  { t: 'Click <b>Close</b>.', at: '#pg-close', done: () => !open() },
  ...ask(PAGA, 'The same question in Spanish. You can ask in another language than the documents. The model knows about 100.'),
  { t: () => `The <b>same passage</b> again, with relevance ${how('D3-C8')}.`, h: 'Between two languages the numbers are lower, and more passages are missed. If you can, ask in the language of the documents as well.', at: () => hit('D3-C8'), look: true },
  ...ask(LOYAL, 'The army said that some of these people were disloyal to the United States. What do the papers say about that?'),
  { t: () => `<b>${$('#sources-h').textContent}</b>. All are from the judgment of 1944.`, h: 'Fred Korematsu had stayed in his home town although the army had ordered him out. The Supreme Court decided against him. Read all the passages before you go on.', at: '#sources-card', look: true, free: true },
  { t: 'This one says: “There was <b>evidence of disloyalty</b> on the part of some”.', h: 'Another says that “no reliable evidence is cited”. How can one judgment say both?', at: () => hit('D2-C21'), look: true },
  { t: 'Look at <b>who is speaking</b>.', h: 'The heading in quotation marks tells. “Opinion of the Court” is what the judges decided, by six to three. “Dissenting” is what a judge wrote who disagreed. Always say whom you quote.', at: () => $('.res-h', hit('D2-C21')), look: true },

  { part: 'Find every mention', enter: begin(), t: 'Click <b>Find every mention</b>.', h: 'A question brings the best passages, never all of them. For a name, a number or a word you want every place.', at: '#mode [data-m=find]', before: bring(() => $('#mode')), done: () => on('#find') },
  ...look('DeWitt', 'General DeWitt gave the orders on the West Coast.'),
  { t: () => `<b>${count()}</b>, all in the judgment of 1944.`, h: 'The table counts them for each document. A zero can mean that the name isn’t there, or that it is written in another way.', at: '.tbl', look: true },
  ...look('DeWitt, De Witt', 'The judgment of 1949 writes the name in two words. Capitals, accents and hyphens make no difference to the tool, but a space does.'),
  { t: () => `Now there are <b>${count()}</b>, in two documents.`, h: 'Think of every way a name can be written: other spellings, short forms, typing errors, other alphabets. Click a line to read it in its passage.', at: '#find-out', look: true, free: true },
  { t: 'Type <b>concentration camp</b>.', h: 'What did the papers call these places?', at: '#words', text: 'concentration camp' },
  { t: 'Take the tick off <b>Whole words only</b>.', h: 'Then “concentration camps” counts as well. Always do this for Arabic and other languages that attach words to each other.', at: '.chk', done: () => !$('#whole').checked },
  { t: 'Click <b>Find</b>.', at: '#find-form button', done: counted('concentration camp') },
  { t: () => `<b>${count()}</b>, and only in the judgment of 1944.`, h: 'The Court calls the word “unjustifiable”. Justice Roberts, who disagreed, calls “Relocation Centers” a “euphemism for concentration camps”. Words can be a finding too.', at: '#find-out .sources', look: true, free: true },
  ...look('000, thousand', 'How many people were taken away? This finds every number in thousands, in figures or in words.'),
  { t: 'The papers give <b>four numbers</b> for these people.', h: '112,000 in 1944, 110,000 in 1949, over one hundred thousand in 1976, some 120,000 in 2022. The tool can’t tell which is right. Note who gave it, when, and who is counted.', at: '#find-out .sources', look: true, free: true },
  { t: '<b>Download as a spreadsheet</b> keeps this list.', h: 'It has every place, with the document, the page and the words around it.', at: named('Download as a spreadsheet'), look: true, free: true },

  { part: 'Choose the documents', enter: begin(() => find()), t: 'Click <b>Ask a question</b>.', h: 'The passages about disloyalty all came from one paper. What do the others say?', at: '#mode [data-m=ask]', before: bring(() => $('#mode')), done: () => !on('#find') },
  side(),
  { t: 'Click <b>Searching all documents</b>.', at: '#scope-n', done: () => $('#scope').open },
  { t: 'Take the tick off <b>1944 Korematsu v. United States.txt</b>.', h: 'You can also leave all of them out with one click, and then tick only those that you want.', at: () => all('#scope-list label')[1], done: () => K().S.skip.size === 1 },
  side('This closes the settings again.', false),
  ...ask(SPIES),
  { t: 'One passage, from the <b>Act of 1988</b>.', h: () => `Congress writes that there were no “acts of espionage or sabotage documented by the Commission”. The relevance is only ${how('D5-C4')}. The passage is shown because it has the rare words of your question.`, at: '#sources-card', look: true },
  side('Now bring back the document that you left out.'),
  { t: 'Put the <b>tick back</b>.', h: 'Your choice stays until you change it. If something is not found, look here first.', at: () => all('#scope-list label')[1], done: () => !K().S.skip.size },
  side('This closes the settings again.', false),

  { part: 'When nothing is found', enter: begin(), t: `Type <b>${LIFE}</b>`, at: '#question', text: LIFE },
  { t: 'Click <b>Find passages</b>.', at: '#findBtn', done: came(LIFE) },
  { t: '<b>No relevant passage found.</b> That doesn’t mean there is nothing.', h: () => `No passage reached the minimum of ${$('#minScore').value}. So the tool shows the closest ones.`, at: '#sources-card .card-h', look: true },
  { t: () => `Read the <b>closest one</b>, with relevance ${how('D3-C9')}.`, h: '“Apartments 20 by 25 feet were assigned to a group of 6 members.” It answers the question, although its number is a little too low. Look at the others as well.', at: () => hit('D3-C9'), look: true },
  side(),
  { t: 'Click <b>More options</b>.', h: 'There you also set how many passages a question brings. The model for written answers is chosen above.', at: '.side details.fsec summary', done: () => $('.side details.fsec').open },
  { t: 'Set the <b>Minimum relevance score</b> to <b>0.35</b>.', h: 'Lower it if passages are missed.', at: '#minScore', text: '0.35' },
  side('This closes the settings again.', false),
  { t: 'Click <b>Find passages</b>.', at: '#findBtn', done: () => !K().S.busy && !!last()?.passages.length },
  { t: () => `Now it is <b>${$('#sources-h').textContent}</b>.`, h: 'A lower minimum finds more, and more of it won’t fit. It is a filter against noise, no measure of truth. You can also ask in other words, or search for a word.', at: '#sources-card', look: true, free: true },

  { part: 'A written answer', enter: begin(), t: `Type <b>${MANY}</b>`, h: 'You know from the search for numbers that the papers give four.', at: '#question', text: MANY },
  { t: 'Click <b>Find and write an answer</b>.', h: 'A small language model writes it from the passages found, on your device. It is a download of 1.8 GB, once. The example brings along what the model wrote from these passages, so nothing is downloaded here.', at: '#askBtn', done: written },
  { t: 'This is the <b>answer</b> that the model wrote.', h: 'One sentence, with the passage that it cites. The line below it says which model wrote it, and when.', at: '#answer', look: true },
  { t: () => `Click <b>${cited()[0]?.textContent}</b>.`, h: 'Read every passage that is cited. The model can be wrong even where it cites one.', at: () => cited()[0], done: open },
  { t: 'The answer is nearly <b>word for word</b> what this proclamation says.', h: 'So the citation is right. But it is what one president said in 1976, 34 years later. Is it all that the papers say?', at: '#passage', look: true, free: true },
  { t: 'Click <b>Close</b>.', at: '#pg-close', done: () => !open() },
  { t: 'The tool looks whether the <b>names, numbers and quotes</b> are in the passages cited.', h: 'What it can’t find is listed here. It compares words only. Whether a sentence means what its passage says is for you to judge.', at: '#check', look: true },
  { t: 'Now look for what it <b>leaves out</b>. Click <b>Read in context</b> at the paper of 2022.', h: 'The model was given five passages, and this is one of them.', at: () => $('.res-f button', hit('D6-C1')), before: bring(() => hit('D6-C1')), done: open },
  { t: 'Here it says <b>some 120,000</b>.', h: 'The model had this passage and didn’t mention the number. 112,000 and 110,000 were not even among the five. To count or to list, use Find every mention.', at: '#passage', before: () => scroll('120,000'), look: true, free: true },
  { t: 'Click <b>Close</b>.', at: '#pg-close', done: () => !open() },

  { part: 'Save it', enter: begin(async () => { put('#question', MANY); $('#askBtn').click(); await until(written, 8000); }), t: '<b>Copy with source</b> copies a passage together with the name of its document.', h: 'For a PDF, the page is added. In a report, quote the passage and not the written answer.', at: () => $('#sources .res-f'), look: true, free: true },
  { t: '<b>Download every search of this visit</b> keeps a record of your work.', h: 'It has every question, when you asked it, the documents searched, the passages found and the answer. Get it before you close the page, because the tool doesn’t keep the list.', at: '#logBtn', look: true, free: true },
  ...toCase('The passages that the answer cites are ticked. The answer is offered too, but not ticked, because it is no evidence.')
];
export const end = { t: 'That is how the six papers were searched.', h: 'Now take documents of your own. Look first at how they were read. Ask in several ways, search for every spelling, and open each passage before you quote it.' };
