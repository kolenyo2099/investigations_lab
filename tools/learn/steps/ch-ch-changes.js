// Learn Ch-Ch-Changes: when was the detention center near Dabancheng, China, built? From a place and two words to two dates,
// then to the results that are wrong, and to other sources. The search was recorded with the app (ch-ch-changes/samples): the
// pictures, and how well each of them fits some words. The lists are worked out from that there and then. Esri's pictures are live.
import { win, way, all, $, sleep, until, seen, toCase, put } from '../tool.js';

const K = () => win.kitLearn, press = (e) => (typeof e === 'string' ? $(e) : e()).click(), txt = (s) => $(s)?.textContent.trim() || '';
const PLACE = '43.3845, 88.29', VILLAGE = '43.3558, 88.2821', LARGE = 'large buildings appeared', PRISON = 'prison appeared', SOLAR = 'solar farm appeared';
const rows = () => all('#result-list button'), row = (n) => () => rows()[n - 1], number = (q) => rows().findIndex(r => r.textContent.includes(q)) + 1, strength = (n) => $('.fit-score', row(n)()).textContent;

// What there is once a step is done
const there = () => { const v = K().view(), [lat, lon] = PLACE.split(',').map(Number); return Math.abs((v.ymin + v.ymax) / 2 - lat) < .01 && Math.abs((v.xmin + v.xmax) / 2 - lon) < .01 && v.xmax - v.xmin < 1; };
const chosen = () => !!txt('#area-size') && seen($('#scan-workload')), searched = (q) => () => seen($('#results')) && !seen($('#scan-progress')) && txt('#searched-terms') === `Searched for: ${q}.`;
const pictures = () => ['before', 'after'].every(w => $(`#image-${w}`).naturalWidth), opened = (n) => () => seen($('#inspection')) && row(n)().getAttribute('aria-current') === 'true' && (pictures() || esri());
const esri = () => $('#imagery-esri').getAttribute('aria-pressed') === 'true' && (none() || !busy() && pictures()), busy = () => $('#comparison').dataset.busy || '', none = () => /could not|only one/.test(busy()), date = (w) => txt(`#source-${w}`).replace(/\s*↗$/, '');

// What the parts before have done, for people who begin later
const shut = () => { if (seen($('#inspection'))) press('#close-inspection'); };
async function area(years = true) { await until(K, 15000); await K().ready; put('#map-place', PLACE); press('#place-search button'); await until(there, 9000); press('#use-view'); await until(chosen, 5000); if (years) { put('#start', '2017'); put('#end', '2023'); } }
async function search(q, after) { K().quick = true; put('#before', ''); put('#after', after); press('#submit'); await until(searched(q), 20000); K().quick = false; }
const prison = async () => { await area(); await search(PRISON, 'prison'); }, large = async () => { await area(); await search(LARGE, 'large buildings'); put('#threshold', .8); };

// A slider: where its handle is at a value, and how it gets there
const along = (s, v) => { const e = $(s), r = e.getBoundingClientRect(); return [r.left + 8 + (r.width - 16) * ((v ?? +e.value) - e.min) / (e.max - e.min), r.top + r.height / 2]; };
const slider = (s, to) => ({ spot: () => along(s), to: () => along(s, to), run: async () => { const e = $(s), from = +e.value, n = way.quick || way.still ? 1 : 45; for (let i = 1; i <= n; i++) { put(e, from + (to - from) * i / n); way.move(...along(s)); await sleep(16); } } });

const go = (q, h = '') => ({ t: 'Click <b>Search this area</b>.', h, at: '#submit', done: searched(q) }), close = { t: 'Click <b>Close</b>.', at: '#close-inspection', done: () => !seen($('#inspection')) };
const [save, keep, kept] = toCase('The two pictures that are open are offered, with their dates and the place.');
export default [
  // ------------------------------------------------------------------ 1
  { part: 'Choose the area', before: async () => { await until(K, 15000); await K().ready; }, t: `Type <b>${PLACE}</b>.`, h: 'In October 2018 the BBC reported on a huge site behind walls near Dabancheng, a small town in Xinjiang, China. In July 2015 a satellite had seen only sand there. When was it built?', at: '#map-place', text: PLACE },
  { t: 'Click <b>Go</b>.', h: 'You can also type the name of a place. The name then goes to Open-Meteo, which looks it up. The map comes from Esri, so Esri can see which places you look at.', at: '#place-search button', done: there },
  { t: 'South of the pin there are rows of <b>large buildings</b>.', h: 'The map shows the newest sharp picture that Esri has, without a date. It cannot say when the buildings came. For that you need pictures of several years.', at: '#map', look: true, free: true },
  { t: 'Click <b>Use what the map shows</b>.', h: 'The app takes the middle of the map, at most 15 km from side to side. With <b>Draw a box instead</b> you can choose a smaller area. This example always takes the same one, because its search was recorded.', at: '#use-view', done: chosen },

  // ------------------------------------------------------------------ 2
  { part: 'Say what changed', enter: () => area(false), t: 'Click <b>More words to search with</b>.', h: 'What was there before? You can write your own words. If you lack one, this list helps. It comes from ChangeScan, the method behind the app.', at: '.vocabulary summary', skip: () => $('.vocabulary').open, done: () => $('.vocabulary').open },
  { t: 'Type <b>desert</b>.', h: 'The list gets shorter while you type, and the word that fits is chosen in it.', at: '#filter-terms', text: 'desert' },
  { t: 'Click <b>Use this word</b>.', h: 'It goes into the box <b>Before</b>, as <b>Put it in</b> says.', at: '#use-term', done: () => $('#before').value === 'desert' },
  { t: 'Type <b>prison</b>.', h: 'That is your word for what came <b>after</b>. Write in English, because the model has learned from pictures with English captions.', at: '#after', text: 'prison' },
  { t: 'Set <b>From</b> to <b>2017</b>.', h: 'The pictures come from the Sentinel-2 satellites, and the app has them from 2017 on. They are not sharp: a car is smaller than one point in them.', at: '#start', pick: '2017' },
  { t: 'Set <b>To</b> to <b>2023</b>.', h: 'Take years after the change as well. Then the app can see whether it lasted.', at: '#end', pick: '2023' },
  { t: 'Leave the month at <b>Aug</b>.', h: 'The app takes one picture a year, always from this month. So summer and winter do not look like a change. A month with few clouds works best.', at: '#month', look: true },
  { t: 'See what the app is going to do.', h: 'A search of your own takes some minutes, or up to an hour if the browser cannot use a graphics card. The first time, the app also downloads its model, about 150 MB.', at: '#scan-workload', look: true },
  go('desert → prison', 'The model compares every picture with your two words. This search was recorded with the app, so you only wait for a few seconds.'),

  // ------------------------------------------------------------------ 3
  { part: 'Ask a better question', enter: async () => { await area(); K().quick = true; put('#before', 'desert'); put('#after', 'prison'); press('#submit'); await until(searched('desert → prison'), 20000); K().quick = false; }, t: 'Read the <b>warning</b> first.', h: () => `Even the best square fits these words poorly. The app still lists ${rows().length} squares, and the first has strength ${strength(1)}. Strength only compares the squares of one search with each other.`, at: '#weak-note', look: true },
  { t: 'Empty the box <b>Before</b>.', h: 'The first picture is from August 2017. Perhaps the desert was gone by then. A wrong guess can hide a real change, so leave this box empty when you are not sure.', at: '#before', text: '', run: () => put('#before', '') },
  go(PRISON, 'The app keeps the pictures in the browser. A search for other words in the same area takes only seconds then, also in your own work.'),
  { t: 'This time there is <b>no warning</b>.', h: () => `${rows().length} squares are listed. Each line has two pictures, the months between which something may have changed, the middle of the square, and its strength.`, at: '#result-list', look: true },

  // ------------------------------------------------------------------ 4
  { part: 'Compare the pictures', enter: prison, before: shut, t: 'Click the <b>first result</b>.', h: 'The map goes to this square, and its two pictures open.', at: row(1), done: opened(1) },
  { t: 'Drag the line to the <b>left</b>.', h: 'Left of the line you see August 2017, right of it August 2018.', at: '#comparison', ...slider('#swipe', 8), done: () => +$('#swipe').value <= 18 },
  { t: 'In the north there are now <b>rows of buildings</b>.', h: 'The year before, there was bare ground, and a building site at the edge. So the rows were built between these two dates. One picture a year cannot say it more exactly.', at: '#comparison', look: true, free: true },
  { t: 'Set <b>Later</b> to <b>2023-08-26</b>.', h: 'Did it last? You can compare any two of the seven years.', at: '#observation-after', pick: '6' },
  { t: 'Five years on, they are <b>still there</b>.', h: 'A harvested field or the shadow of a cloud is gone again in the next picture. The sentence below the pictures says what the model makes of the two dates that you chose.', at: '#comparison', look: true, free: true },
  close,

  // ------------------------------------------------------------------ 5
  { part: 'Find the false hits', enter: prison, before: shut, t: () => `Click number <b>${number(VILLAGE)}</b>.`, h: () => `Its strength is ${strength(number(VILLAGE))}. What was built here?`, at: () => row(number(VILLAGE))(), done: () => opened(number(VILLAGE))() },
  { t: 'A village and its fields, and <b>nothing new</b>.', h: 'The model’s numbers go up and down a little from picture to picture, even when the ground stays the same. So open every result and look, before you count it.', at: '#comparison', look: true, free: true },
  close,
  { t: 'Type <b>large buildings</b>.', h: 'Is “prison” a good word? A satellite sees shapes, not what a building is for. So describe what can be seen from above.', at: '#after', text: 'large buildings' },
  go(LARGE),
  { t: 'The <b>first four</b> are all parts of the site now.', h: 'With “prison”, the third was the town and the fourth the village. So try several words for the same thing, and compare the lists.', at: '#result-list', look: true },
  { t: 'Click <b>More options</b>.', h: 'You can also change the order here. The one you see follows each square through all the years.', at: '#result-options summary', skip: () => $('#result-options').open, done: () => $('#result-options').open },
  { t: 'Move <b>Lowest strength to show</b> to <b>0.80</b>.', h: 'Then only the clearest squares stay in the list.', at: '#threshold', ...slider('#threshold', .8), done: () => Math.abs($('#threshold').value - .8) < .06 },
  { t: () => `<b>${rows().length} squares</b> are left.`, h: 'A higher limit leaves less to check, but more real changes get lost. If you have the time, look at the weaker ones as well.', at: '#result-list', look: true },
  { t: 'Click <b>New solar farm</b>.', h: 'Now a test. Search for something that you have no reason to expect here.', at: '#presets button', done: () => $('#after').value === 'solar farm' },
  go(SOLAR),
  { t: 'The <b>warning</b> is back.', h: 'Nothing in the list shows solar panels. In 99 searches for things that had not happened, the app warned or found nothing in 70. So a list without a warning can be wrong too.', at: '#weak-note', look: true },

  // ------------------------------------------------------------------ 6
  { part: 'Check with other sources', enter: async () => { await large(); await search(SOLAR, 'solar farm'); }, t: 'Open <b>Saved searches</b>.', h: 'The app keeps your searches in this browser. One that you stopped can be continued here.', at: '#saved summary', skip: () => $('#saved').open, done: () => $('#saved').open },
  { t: 'Click <b>large buildings appeared</b>.', at: () => all('#saved-list .open').find(b => b.textContent.startsWith('large')), done: searched(LARGE) },
  { t: 'Click the <b>first result</b>.', h: 'This square lies southwest of the pin.', at: row(1), done: opened(1) },
  { t: 'A <b>second complex</b>, one year later.', h: 'Drag the line to compare. In August 2018 the ground on the right was empty. In August 2019 rows of buildings stand there.', at: '#comparison', look: true, free: true },
  { t: 'Click <b>Sharper pictures (Esri)</b>.', h: 'They come from other satellites, and the search did not use them. So they are a second source. Esri has a new picture of a place every year or two.', at: '#imagery-esri', slow: 'Esri is looking for its pictures of this place.', most: 60000, done: esri },
  { t: () => none() ? 'Esri did not answer.' : `Compare <b>${date('before')}</b> with <b>${date('after')}</b>.`, h: () => none() ? 'Go on, and try it again later.' : date('after') === '2019-09-29' ? 'In September 2019 there is a wall around the site, and people are still building. In the earlier picture there is nothing.' : 'Drag the line. The wall around the site shows only in sharp pictures.', at: '#comparison', look: true, free: true },
  { t: 'Compare with a <b>report</b> too.', h: 'In July 2021 the Associated Press wrote that a detention center down the road from the large one “went up over 2019”. What a building is for, no satellite picture can say. People can.', at: '.source-dates', look: true },
  { t: 'Click <b>Open in</b>.', h: 'You get the same place in nine other maps.', at: '#open-in summary', done: () => $('#open-in').open },
  { t: 'Go on looking <b>elsewhere</b>.', h: 'Google Earth has older sharp pictures too. Mapillary and other maps may have photos from the road. Each one opens in a new tab.', at: '#open-in-list', look: true, free: true, after: () => { $('#open-in').open = false; } },
  close,

  // ------------------------------------------------------------------ 7
  { part: 'Save what you found', enter: large, before: shut, t: 'Three files, for different uses.', h: '<b>Report</b> has the numbers and both pictures of each result, to read or print. <b>Table</b> is for a spreadsheet. <b>Map file</b> is for QGIS and other map programs.', at: '#save-results', look: true, free: true },
  { t: 'Click the <b>first result</b> again.', h: 'The case takes the two pictures that are open.', at: row(1), done: opened(1) },
  { t: 'Click <b>Searched pictures</b>.', h: 'Then the pictures belong to the dates in the list.', at: '#imagery-sentinel', skip: () => !esri(), done: () => !busy() && $('#imagery-sentinel').getAttribute('aria-pressed') === 'true' && pictures() },
  save, keep, kept
];

export const end = { t: 'Now you know where to look, and between which dates.', h: 'Take an area of your own. Ask with two or three different words, open every result, and find a second source before you write that something was built.' };
