// The Universal Declaration of Human Rights in the six official languages of the United Nations, and a reading in Spanish:
// which texts belong together, where that goes wrong, what is said in the recording, and a search by meaning. What the model
// makes of these files comes with the example (embedscape/samples/declaration.json, made by embedscape/tests/record.cjs).
// The links, the groups, the map and the results are worked out there and then.
import { win, way, $, all, until, sleep, seen, give, file, toCase } from '../tool.js';

const SOUND = 'declaration-spanish.mp3', MARRY = 'who may marry', BALL = 'football match', LETTERS = 'the police read my letters', PRIVACY = 'privacy of letters and calls'; // the searches, as in record.cjs
const ASYLUM = 'Article 14, Chinese', TORTURE = 'Article 5, Chinese', NATION = 'Article 15, Arabic', MARRIAGE = `${SOUND} 6:30`, WRONG = `${SOUND} 3:00`; // what is opened on the map
const K = () => win.kitLearn, S = () => K().S, on = (id) => $(id) && !$(id).hidden, table = () => file('samples/declaration.csv', 'declaration.csv', 'text/csv'), voice = () => file(`samples/${SOUND}`, SOUND, 'audio/mpeg');
const item = (name) => S().items.findIndex(x => x.label === name), open = () => $('#detail').open, shows = (name) => () => open() && $('#dTitle').textContent === name, group = (name) => S().net.group[item(name)], button = (name) => () => $('#clList').children[group(name)];
const lines = (box) => all(`${box} .hit`).map(e => ({ e, name: S().items[e.dataset.i].label, much: /(\d\.\d+)(?=, held|$)/.exec(e.textContent)?.[1] })), line = (box, name) => lines(box).find(l => l.name === name), much = (box, n) => (+lines(box)[n]?.much).toFixed(2); // the lines of a list, and how alike each is
const began = (then) => async () => { await until(K); await K().fill([await table(), await voice()]); await until(() => on('#scr-work') && $('#deck canvas'), 20000); await sleep(400); await then?.(); };
const bring = (e) => async () => { e().scrollIntoView({ block: 'center', behavior: way.quick || way.still ? 'auto' : 'smooth' }); if (!way.quick) await sleep(600); }; // goes there first when it is far away, and the ring shows once the page rests

const point = (name, h) => ({ t: 'Click the <b>point</b> in the ring.', h, at: '#deck', before: bring(() => $('#deck')), spot: () => K().spot(item(name)), run: () => K().open(item(name)), done: shows(name) }); // a point on the map
const close = { t: 'Click <b>Close</b>.', at: '.d-x button', done: () => !open() };
const whole = (h) => ({ t: 'Click <b>Show the whole map</b>.', h, at: '#fitBtn', before: bring(() => $('#deck')), skip: () => !on('#fitBtn'), done: () => !on('#fitBtn') });
const clear = (h) => ({ t: 'Click <b>Clear the list</b>.', h, at: '#clearQ', done: () => !S().listed.length }), alike = (name, h) => ({ t: 'Click <b>Find similar items</b>.', h, at: '#dSimilar', done: () => !open() && S().qi === item(name) });
const side = (h = 'On a small screen the groups, tags and saving are behind this button.', want = true) => ({ t: `Click <b>${want ? 'Groups' : 'Hide groups'}, tags and saving</b>.`, h, at: '.side-flip', before: bring(() => $('.side-flip')), skip: () => !seen($('.side-flip')) || seen($('.side')) === want, done: () => seen($('.side')) === want }), back = side('', false);
const choose = (name, h) => [side(), { t: () => `Click <b>Group ${group(name) + 1}</b>.`, h, at: button(name), before: bring(button(name)), done: () => S().group === group(name) }, back];
const search = (q, h = '') => [{ t: `Type <b>${q}</b>.`, h, at: '#q', text: q, before: bring(() => $('#qForm')) }, { t: 'Click <b>Search</b>.', at: '#qForm button', done: () => S().qtext === q }];

export default [
  { part: 'Bring it in', t: 'Click <b>Choose files</b> and open the table.', h: 'It holds the Universal Declaration of Human Rights in the six official languages of the United Nations: 30 articles, 180 rows. Here everyone can check what belongs together, and so see how far to trust the tool.', at: '#pick', instead: true, run: async () => give('#file', await table()), done: () => on('#scr-check') },
  { t: 'The tool has read <b>180 rows</b>.', h: 'Look here first. Rows without text, texts that repeat word for word and files that can’t be read are named here.', at: () => $('#checks .ck'), look: true },
  { t: 'It guesses the <b>languages</b> from the letters and from common words.', h: 'What the texts of one language have in common is taken out before they are compared. Otherwise Arabic would be linked with Arabic only because it is Arabic.', at: () => all('#checks .ck').at(-1), look: true },
  { t: 'Click <b>Columns (detected automatically)</b>.', at: '#colsBox summary', done: () => $('#colsBox').open },
  { t: 'Only the column under <b>Text</b> is compared.', h: 'The names, such as “Article 5, Spanish”, are for you. The tool doesn’t use them. If it has picked the wrong column, choose another here.', at: '#colsList', look: true },
  { t: 'Click <b>Add more files</b> and open the recording.', h: 'A volunteer reads the Declaration aloud in Spanish. No list says which article is read when.', at: '#moreBtn', instead: true, run: async () => K().add([await voice()]), done: () => S()?.clips.length > 0 && on('#scr-check') },
  { t: 'The recording counts as <b>about 16 points</b>, one for every 30 seconds.', h: 'One part can hold the end of one subject and the beginning of the next.', at: () => all('#checks .ck').find(e => e.textContent.includes('recording')), look: true },
  { t: 'Click <b>Build the map</b>.', h: 'The tool downloads its model once, 396 MB for text and sound. The example brings along what the model made of these two files, so nothing is downloaded here. The links are worked out now.', at: '#buildBtn', done: () => on('#scr-work') && !!$('#deck canvas') },

  { part: 'Read the map', enter: began(), t: () => `The tool has drawn <b>${$('#headline b').textContent} links</b>. Chance alone would give ${/give (.+?)\. /.exec($('#headline').textContent)[1]}.`, h: 'So about one link in ten may be chance, and nobody can see which. Check a link before you rely on it.', at: '#headline', look: true },
  { t: 'Click <b>How the links were counted</b>.', at: '.rule summary', done: () => $('.rule').open },
  { t: 'Only pairs above the <b>similarity needed</b> are linked.', h: () => `Below it, items that have nothing to do with each other reach the same numbers. The drawing keeps only ${/\d+%/.exec($('#ruleNote').textContent)[0]} of the closest neighbors together, so trust the lines more than the distances.`, at: '.rule', look: true, after: () => { $('.rule').open = false; } },
  ...choose(ASYLUM, 'Each group shows one of its texts. “Held 100%” means: the tool looked for groups 20 times, each time without a fifth of the items, and these stayed together every time.'),
  { t: 'It is <b>Article 14</b> in all six languages, and a part of the recording.', h: 'The tool had only the texts and the sound to go by.', at: '#results', look: true },
  point(ASYLUM, 'The points of this group are bright now, the others pale.'),
  { t: 'It is linked to <b>Article 14</b> in the five other languages.', h: () => `So you learn what a text is about without reading its language. The number says how alike two items are, here from ${much('#dNear', 0)} down to ${much('#dNear', 4)}.`, at: '#dNear', look: true },
  { t: 'Click <b>Article 14, English</b>.', at: () => line('#dNear', 'Article 14, English')?.e, done: shows('Article 14, English') },
  { t: 'So the Chinese text is about <b>asylum</b>.', h: '“Open the original” leads to the source, if your table has links. Before you quote a text, have a person translate it who knows the language.', at: '#detail', look: true },
  close, whole('Following a link has moved the map closer.'),

  { part: 'Where it goes wrong', enter: began(), t: () => `There are 30 articles, but only <b>${all('#headline b')[1].textContent} groups</b>.`, h: 'So some groups must hold more than one article. Count like this whenever you know roughly what to expect.', at: '#headline', look: true },
  ...choose(TORTURE, 'One article in six languages makes six texts. This group has 18, and a part of the recording.'),
  { t: 'These are <b>three articles</b>: 4, 5 and 9.', h: 'They are about slavery, torture and arbitrary arrest. All three say what must not be done to anybody. The tool puts together what is alike, not only what is the same.', at: '#results', look: true },
  point(TORTURE, 'This is the article on torture, in Chinese.'),
  { t: 'Its translations are <b>not always first</b>.', h: () => `The article on arrest, in Chinese, has ${line('#dNear', 'Article 9, Chinese').much}. The article on torture, in French, has only ${line('#dNear', 'Article 5, French').much}. There is no number from which on two texts say the same.`, at: '#dNear', look: true },
  close, clear('Then all points are bright again.'),
  point(NATION, 'It is pale and small. Such points are in no group.'),
  { t: '<b>Nothing is linked</b> to it.', h: 'It is Article 15 in Arabic, about nationality. All its translations are in the table. A missing link doesn’t mean that there is nothing.', at: '#dNear', look: true },
  alike(NATION, 'This lists the closest items, even if they don’t pass the limit.'),
  { t: () => `${['None', 'One', 'Two', 'Three', 'Four', 'All five'][lines('#results').filter(l => /^Article 15,/.test(l.name)).length]} of its five translations are <b>among the ten closest</b>.`, h: 'Do this whenever something stands alone. These numbers are counted in another way than those of the links. Compare them only within one list.', at: '#results', look: true },
  clear(),

  { part: 'What the recording says', enter: began(), t: 'The <b>recording</b> is on this map too, as 16 points.', h: 'No list says what is read when. The links show what a part may be about.', at: '#deck', before: bring(() => $('#deck')), look: true },
  side(),
  { t: 'Click <b>Medium</b>.', h: 'The colors then show which points are texts and which are parts of the recording.', at: '[data-color=medium]', done: () => S().colorBy === 'medium' },
  back,
  point(MARRIAGE, 'It is the recording from 6:30 to 7:00.'),
  { t: 'It is linked to <b>Article 16</b> in all six languages.', h: 'The tool has compared the sound itself with the texts. Article 16 is about marriage.', at: '#dNear', look: true },
  { t: 'Press <b>play</b> and check it.', h: 'Listen for “casarse y fundar una familia”: to marry and to found a family. For every word that is said, use HRC Transcribe, another tool of the kit.', at: '#dMedia', look: true, free: true },
  close,
  point(WRONG, 'It is the recording from 3:00 to 3:30.'),
  { t: () => `It has <b>one link</b>, to Article 13 in Russian, with ${much('#dNear', 0)}.`, h: () => `Sound and text need ${S().net.rule['sound|text'].at.toFixed(2)} to be linked, so it barely passes. Article 13 is about moving within a country and leaving it.`, at: '#dNear', look: true },
  { t: 'Press <b>play</b> and check this one too.', h: 'Listen for “país” and “territorio”: country and territory. Is it really Article 13?', at: '#dMedia', look: true, free: true },
  alike(WRONG),
  { t: 'Now <b>Article 2</b> comes first.', h: 'It says that nobody may be treated differently because of the country or territory they belong to. That is what is being read. So the link was wrong.', at: '#results', look: true },
  clear(),

  { part: 'Search by meaning', enter: began(), ...search(MARRY)[0], h: 'Say it in your own words and in any language. The tool compares meanings.' },
  search(MARRY)[1],
  { t: '<b>Article 16</b> comes first in all six languages.', h: () => `After it the numbers drop from ${much('#results', 5)} to ${much('#results', 6)}. A step like this shows about where the fitting ones end. Compare numbers only within one search.`, at: '#results', look: true },
  { t: 'The recording has a <b>list of its own</b>, and 6:30 is first.', h: 'That is where Article 16 is read. You can look for a place in a long recording in this way.', at: () => line('#results', MARRIAGE).e, look: true },
  ...search(BALL, 'Now something that these texts don’t say.'),
  { t: 'There is <b>always a closest item</b>.', h: () => `No article is about football. The numbers lie close together, from ${much('#results', 0)} to ${much('#results', 9)}, without a step. The tool can’t tell you that nothing fits. You have to read.`, at: '#results', look: true },
  ...search(LETTERS, 'Article 12 protects letters. Will it come first?'),
  { t: () => `No. <b>Article 12</b> comes only as number ${lines('#results').findIndex(l => /^Article 12,/.test(l.name)) + 1}.`, h: 'The word “police” brings texts about arrest and about being a person before the law. Again there is no step. Read down the list, and try other words.', at: '#results', look: true },
  ...search(PRIVACY),
  { t: 'Now <b>Article 12</b> is first in all six languages.', h: 'Ask for the same thing in several ways, as you would ask a person. What no search brings can still be there. With <b>Show the closest</b> above the list you see up to 50 items.', at: '#results', look: true },

  { part: 'Tag and save', enter: began(), ...choose(MARRIAGE)[0] },
  ...choose(MARRIAGE, 'It holds Article 16 and the part of the recording where it is read. Give them a name of your own.').slice(1),
  { t: 'Click <b>Select these for tagging</b>.', h: 'You can also open single items and click “Select for tagging” there.', at: '#selRes', before: bring(() => $('#selRes')), done: () => S().sel.size > 0 },
  side('The name goes in here.'),
  { t: 'Type <b>marriage</b> as the name of the tag.', at: '#tagInput', before: bring(() => $('#tagInput')), text: 'marriage', any: true },
  { t: 'Click <b>Add</b>.', at: '#tagForm button', done: () => S().tags.size > 0 },
  { t: 'A <b>tag</b> is your own word for what you have read.', h: 'Tick it to see only its items. Groups come from the tool and can change when you add files. Your tags stay with their items.', at: '#tagList', look: true, free: true },
  { t: 'There are <b>three ways</b> to keep the work.', h: '“Save this map” makes a file that this tool opens again. It holds the full texts. The two spreadsheets list the items with their groups and tags, and every link with its number.', at: '.saves', look: true, free: true },
  back,
  ...toCase('The tagged items are offered. For the recording, the time is kept as well.')
];
export const end = { t: 'That is how texts and a recording come together on one map.', h: 'Now take material of your own: posts, documents, photos, recordings. Look first at what was read. Then open every link that you want to rely on.' };
