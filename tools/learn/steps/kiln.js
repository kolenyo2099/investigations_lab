// Learn Kiln: where did the people settle who fled from Myanmar to Bangladesh in 2017? From two months of satellite data to a list of places, and to a fair test in an area that Kiln has not seen.
import { win, all, $, sleep, until, seen, named, box, toCase, put, clickAt } from '../tool.js';

const K = () => win.kitLearn, map = () => K().map, view = () => K().view(), press = (e) => (typeof e === 'string' ? $(e) : e()).click(), txt = (s) => $(s)?.textContent.trim() || '';
const HILLS = [21.17, 92.17], SOUTH = [20.91, 92.24], CAMP = [21.208, 92.146], JAMTOLI = [21.162, 92.142], BROWN = [21.196, 92.115], SEA = [21.104, 92.095];
const YES = [CAMP, [21.196, 92.152], [21.185, 92.146], [21.185, 92.158], JAMTOLI], NO = [BROWN, [21.231, 92.125], [21.150, 92.198], SEA, [21.219, 92.239], [21.254, 92.174]];
const picture = (name, alt) => `<img src="../kiln/samples/${name}.jpg" alt="${alt}">`;

// The squares: where one is in the window, which one a line of the list is about, and at which place it stands
const spot = (q) => () => { const r = map().getCanvas().getBoundingClientRect(), p = map().project([q[1], q[0]]); return [r.left + p.x, r.top + p.y]; };
const is = (i, q) => { const b = K().store.chipMetas[i].bbox; return b.xmin < q[1] && q[1] < b.xmax && b.ymin < q[0] && q[0] < b.ymax; };
const place = (q) => view().ranked.findIndex(r => is(r.chipIndex, q)) + 1, score = (n) => { const v = view(); return v.format(v.ranked[n - 1].score); }, over = () => view().ranked.filter(r => r.score >= view().cutoff).length;
const row = (n) => () => all('#results-list .result-row')[n - 1], opened = (n) => () => seen($('.detail .modal-card')) && $('#results-list .result-row.selected') === row(n)() && !map().isMoving(), shut = () => $('.detail .modal-close')?.click();
const ready = (q) => () => !map().isMoving() && K().store.chipMetas.some((_, i) => is(i, q));
const small = () => map().getContainer().clientHeight < 400, near = (q) => { const { clientWidth: w, clientHeight: h } = map().getContainer(), { x, y } = map().project([q[1], q[0]]); return x > 48 && x < w - 48 && y > 48 && y < h - 48; };
const close = (q) => async () => { if (small() || !near(q)) map().easeTo({ center: [q[1], q[0]], ...(small() && { zoom: 11.6 }), duration: 500 }); await until(ready(q), 9000); }; // on a phone the squares are tiny until one goes closer, and on a narrow map some lie outside
const marked = () => (txt('#probe-counts').match(/\d+/g) || [0, 0]).map(Number), loaded = (name) => all('.region-row').find(r => r.textContent.includes(name));

// What the parts before have done, for people who begin later
async function go(q) { put('#coord-input', q.join(', ')); press('#coord-go'); await until(there(q), 20000); press('#area-view-btn'); await sleep(300); await until(chosen, 20000); }
const there = ([lat, lon]) => () => { const c = map().getCenter(); return Math.abs(c.lat - lat) < .01 && Math.abs(c.lng - lon) < .01 && !map().isMoving(); }, chosen = () => !map().isMoving() && (seen($('#change-baseline-select')) ? $('#change-baseline-select').options.length > 1 : $('#period-select').options.length > 1 && seen($('#period-select')));
const compared = () => view()?.kind === 'change' && seen(row(1)()) && !map().isMoving(), costs = () => /^Download/.test(txt('#change-compute-btn')) && !$('#change-compute-btn').disabled;
async function compare() { await until(K); press('#mode-change-btn'); await go(HILLS); put('#change-baseline-select', '2017/01'); put('#change-compare-select', '2018/01'); press('#change-compute-btn'); await until(costs, 20000); press('#change-compute-btn'); await until(compared, 20000); }
async function chose() { await compare(); press(row(1)); await until(opened(1), 20000); }
async function one() { await compare(); press('#mode-similarity-btn'); press(() => loaded('January 2017').querySelector('button')); await until(() => !loaded('January 2017'), 20000); }
async function taught() { await one(); press('#mode-probe-btn'); for (const q of YES) { await until(ready(q), 20000); clickAt(spot(q)()); } press('#probe-negative-btn'); for (const q of NO) { await until(ready(q), 20000); clickAt(spot(q)()); } press('#probe-train-btn'); await until(() => view()?.kind === 'concept', 20000); }
async function tested() { await taught(); await go(SOUTH); put('#period-select', '2018/01'); press('#load-btn'); await until(() => loaded('Area 2') && !$('#probe-train-btn').disabled, 20000); press('#probe-train-btn'); await until(() => view()?.kind === 'concept', 20000); if (!$('#probe-exclude-training-chk').checked) press('#probe-exclude-training-chk'); await until(() => seen(row(1)()), 20000); }

const label = (q, i, l, yes, t, h) => ({ count: `${yes ? 'Camp' : 'Something else'} ${i + 1} of ${l.length}`, t, h, at: '#map', spot: spot(q), run: () => clickAt(spot(q)()), before: close(q), done: () => marked()[yes ? 0 : 1] > i });

const [save, keep, kept] = toCase();
export default [
  // ------------------------------------------------------------------ 1
  { part: 'See what changed', t: 'Click <b>See what changed</b>.', h: 'The question: where did the people settle who fled from Myanmar to Bangladesh in 2017? UNHCR counts more than 742,000 since 25 August of that year. Kiln compares the same ground before and after.', at: '#mode-change-btn', before: () => until(K), done: () => seen($('#change-section')) },
  { t: 'Type <b>21.17, 92.17</b>.', h: 'These hills in the district of Cox’s Bazar are near the border. You can also type the name of a place. The name then goes to OpenStreetMap, which looks it up. Coordinates stay here.', at: '#coord-input', text: '21.17, 92.17' },
  { t: 'Click <b>Go</b>.', h: 'The map shows newer pictures without a date. They help you to find your way. What Kiln compares comes from the Sentinel-2 satellites.', at: '#coord-go', done: there(HILLS) },
  { t: 'Click <b>Use what the map shows</b>.', h: 'Kiln works with squares of 1.28 km. It takes all that you see now, at most 40 km from side to side. With <b>Draw a box instead</b> you can choose a smaller area.', at: '#area-view-btn', done: chosen },
  { t: 'Set <b>Before</b> to <b>January 2017</b>.', h: 'That is seven months before the exodus began. This example brings along ten months. For your own area Kiln lists all that there are, in most places from 2017 on.', at: '#change-baseline-select', pick: '2017/01' },
  { t: 'Set <b>After</b> to <b>January 2018</b>.', h: 'Take the same month in both years. Otherwise you would see the seasons too: harvested fields, dry rivers, fallen leaves.', at: '#change-compare-select', pick: '2018/01' },
  { t: 'Click <b>Compare</b>.', h: 'Kiln first says how much it would have to download.', at: '#change-compute-btn', done: costs },
  { t: () => `Click <b>${txt('#change-compute-btn')}</b>.`, h: 'The example needs only a small part of the data. One month for an area of your own usually takes 15 to 130 MB.', at: '#change-compute-btn', slow: 'Loading the squares of both months.', done: compared },
  { t: 'Look at the map.', h: () => `Each colored square changed at least ${txt('#change-threshold-value').replace('×', '')} times as much as is usual here. The red one changed most. Most of the colored squares lie together, in one group.`, at: '#map', look: true },

  // ------------------------------------------------------------------ 2
  { part: 'Check the list', enter: compare, before: shut, t: 'See how many squares were compared.', h: 'If there are data for an even earlier year, Kiln compares with that one too. Then one cloudy picture does not pass for a change. Here the data begin in 2017, so you have to look all the more closely.', at: '#change-status', look: true },
  { t: 'Read the first line.', h: () => `${score(1)} means: this square changed ${score(1).replace('×', '')} times as much as the middle one of all ${view().ranked.length}. That says how much changed, not what. So open the squares and look.`, at: row(1), look: true },
  { t: 'Click number <b>1</b>.', h: 'The map goes there, and a small window opens.', at: row(1), done: opened(1) },
  { t: 'Compare before and after.', h: `${picture('camp', 'The square on 9 January 2017, forest, and on 19 January 2018, covered with shelters')}In January 2017 there is forest, a year later there are shelters and paths. In the tool, <b>See before</b> and <b>See after</b> open such pictures in the Copernicus Browser, for every square.`, at: '.detail .actions', look: true, free: true },
  { t: 'Click number <b>8</b>.', h: () => `Its number, ${score(8)}, is high too.`, at: row(8), done: opened(8) },
  { t: 'A change, but no camp.', h: `${picture('forest', 'The square on 9 January 2017, green forest, and on 19 January 2018, forest that is partly brown')}The forest is partly brown now, and no shelters can be seen. In January 2018 Mongabay reported that people cut the forests around the camps for firewood. Whether that happened here, this picture cannot say.`, at: '.detail .modal-rows', look: true },
  { t: 'Click number <b>9</b>.', h: 'It lies alone, at the edge of the map.', at: row(9), done: opened(9) },
  { t: 'Nothing happened here.', h: `${picture('sea', 'The square on 9 January 2017 and on 19 January 2018, open sea both times')}This is the sea. Its color is never quite the same, and Kiln takes that for a change. Every list has such false hits. That is why you look at each square before you count it.`, at: '.detail .modal-rows', look: true, after: shut },

  // ------------------------------------------------------------------ 3
  { part: 'Find the same kind of change', enter: compare, before: shut, t: 'Click number <b>1</b> again.', h: 'You know what happened there: forest became a camp. Kiln can look for other squares that changed in the same way.', at: row(1), done: opened(1), after: shut },
  { t: 'Click <b>More options</b>.', h: 'You also find a slider there that says how much a square has to change to be shown.', at: '#change-analog-block summary', skip: () => $('#change-analog-block details').open, done: () => $('#change-analog-block details').open },
  { t: 'Click <b>Find the same kind of change</b>.', h: 'Now it no longer matters how much a square changed, but in which direction.', at: '#change-analog-btn', done: () => seen($('#change-analog-back-btn')) && seen(row(1)()) },
  { t: 'The list has a new order.', h: () => `100% is your example. The first five are camps. The sea fell from place 9 to place ${place(SEA)}, and the brown forest from place 8 to place ${place(BROWN)}.`, at: '#results-list', look: true },
  { t: 'Click number <b>3</b>.', h: 'It lies apart from the large group.', at: row(3), done: opened(3) },
  { t: 'Compare with another source.', h: 'On OpenStreetMap this place is called Camp 15, or Jamtoli. It lies 5 km south of your example. A second source that does not depend on the first makes a finding stronger.', at: '.detail .modal-rows', look: true, free: true, after: shut },

  // ------------------------------------------------------------------ 4
  { part: 'Find similar places', enter: chose, before: shut, t: 'Click <b>Find similar places</b>.', h: 'You know now what a camp looks like from above. Where else does the ground look like that? For this question one month is enough.', at: '#mode-similarity-btn', done: () => seen($('#similarity-panel')) },
  { t: 'Click <b>Remove</b> beside <b>January 2017</b>.', h: 'Both months are still loaded, and Kiln would search both. You want to know where camps were in January 2018.', at: () => loaded('January 2017')?.querySelector('button'), skip: () => !loaded('January 2017'), done: () => !loaded('January 2017') },
  { t: 'Click the square of the camp.', h: 'It is the one that was number 1 before. Kiln turns every square into 256 numbers that describe what the ground looks like, and compares these numbers.', at: '#map', spot: spot(CAMP), before: close(CAMP), run: () => clickAt(spot(CAMP)()), done: () => view()?.kind === 'similarity' && seen(row(1)()) },
  { t: 'Read the list.', h: () => `The first six are camps. Number 1 is Jamtoli again. The percentages are only good for the order: ${score(1)} does not mean that Kiln is ${score(1)} sure.`, at: '#results-list', look: true },
  { t: 'Go down to number <b>14</b>.', h: () => `Still ${score(14)}, but this is a village with fields. From number 7 on, a camp fills only a part of the square, or there is none. No number tells you where to stop. Go on until most squares show something else.`, at: row(14), look: true, free: true, after: shut },
  { t: 'Click <b>More options</b>.', h: 'When did the camp appear? Kiln can compare your square with itself, in every month.', at: '#similarity-section summary', skip: () => $('#similarity-section details').open, done: () => $('#similarity-section details').open },
  { t: () => `Click <b>${txt('#probe-all-periods-btn')}</b>.`, h: 'The example has ten months. An area of your own has a hundred or more, and that can be several GB. A click on one point of the line loads only that month.', at: '#probe-all-periods-btn', slow: 'Loading one month after the other.', done: () => /^All/.test(txt('#temporal-status')) },
  { t: 'See when it came.', h: `${picture('years', 'The square on 28 July 2017 under clouds, on 26 September 2017 with the first shelters, and on 10 November 2017 covered with shelters')}The higher the point, the more the square looked like January 2018. In July 2017 it falls below zero, because of clouds. So find out why a line jumps before you write about it.`, at: () => $(small() ? '#timeline-chart-container' : '#temporal-section'), look: true },
  { t: 'Click number <b>1</b>.', h: 'One example is little. Give Kiln a second one.', at: row(1), done: opened(1) },
  { t: 'Click <b>More like this too</b>.', h: 'Kiln then looks for what both squares have in common. In a test with golf courses, half of the 20 best matches were right with one example, and 78% with five.', at: named('More like this too', '.detail button'), done: () => /examples have in common/.test(txt('#reference-info')) && seen(row(1)()) },

  // ------------------------------------------------------------------ 5
  { part: 'Teach Kiln with labels', enter: one, before: shut, t: 'Click <b>Teach Kiln with labels</b>.', h: 'Examples say what you are looking for. With labels you can also say what you are not looking for. That helps when other things look alike.', at: '#mode-probe-btn', done: () => seen($('#probe-section')) },
  label(YES[0], 0, YES, true, 'Click the first camp.', '<b>Shows it</b> is chosen already, so each square that you click now counts as a camp.'),
  label(YES[1], 1, YES, true, 'Click the next camp.', 'Shelters from one edge to the other.'),
  label(YES[2], 2, YES, true, 'Click the next one.', 'Choose squares that differ a little. Kiln then learns what they have in common.'),
  label(YES[3], 3, YES, true, 'Click the square to the right of it.', 'Here the camp covers only the left half. Such squares belong to the camps as well.'),
  label(YES[4], 4, YES, true, 'Click Jamtoli, farther south.', 'You found it in the list before.'),
  { t: 'Click <b>Does not</b>.', h: 'Now show Kiln what is no camp. Choose what it could mix up, and what there is much of here.', at: '#probe-negative-btn', done: () => $('#probe-negative-btn').classList.contains('active') },
  label(NO[0], 0, NO, false, 'Click the forest that turned brown.', 'It was high in the first list, and it is no camp.'),
  label(NO[1], 1, NO, false, 'Click a village.', 'Houses, paths and fields look a little like a camp.'),
  label(NO[2], 2, NO, false, 'Click the river.', 'Water and bare banks.'),
  label(NO[3], 3, NO, false, 'Click the sea.', 'This was the false hit in the first list.'),
  label(NO[4], 4, NO, false, 'Click the hills in the east.', 'Forest without any houses.'),
  label(NO[5], 5, NO, false, 'Click fields in the north.', 'Kiln advises about ten squares of each kind. For this example eleven in all are enough.'),
  { t: 'Click <b>Learn and search</b>.', h: 'This takes a moment and happens in your browser.', at: '#probe-train-btn', done: () => view()?.kind === 'concept' && seen(row(1)()) },
  { t: 'See what Kiln learned.', h: () => `${over()} more squares reach 50%. They lie in and around the camps. But you asked about the same hills from which Kiln learned, and that is too easy.`, at: '#map', look: true, before: () => map().fitBounds([[92.09, 21.10], [92.25, 21.26]], { padding: 16, duration: 500 }) },
  { count: 'A fair test', t: 'Type <b>20.91, 92.24</b>.', h: 'Take an area that Kiln has not seen, 30 km farther south.', at: '#coord-input', text: '20.91, 92.24' },
  { count: 'A fair test', t: 'Click <b>Go</b>.', at: '#coord-go', done: there(SOUTH) },
  { count: 'A fair test', t: 'Click <b>Use what the map shows</b>.', at: '#area-view-btn', after: async () => { await sleep(300); await until(chosen, 9000); } },
  { count: 'A fair test', t: 'Set <b>Month</b> to <b>January 2018</b>.', h: 'Take the month from which Kiln learned.', at: '#period-select', pick: '2018/01' },
  { count: 'A fair test', t: 'Click <b>Load</b>.', at: '#load-btn', slow: 'Loading the squares.', done: () => loaded('Area 2') && !$('#probe-train-btn').disabled && !seen($('#progress-wrap')) },
  { count: 'A fair test', t: 'Click <b>Learn and search</b> again.', h: 'Your labels are still there. Kiln now rates the squares of both areas.', at: '#probe-train-btn', done: () => view()?.kind === 'concept' && seen(row(1)()) },
  { count: 'A fair test', t: 'Click <b>More options</b>.', at: '#probe-section details.more summary', skip: () => $('#probe-section details.more').open, done: () => $('#probe-section details.more').open },
  { count: 'A fair test', t: 'Tick <b>Only show areas I did not label in, which is a fairer test</b>.', at: () => $('#probe-exclude-training-chk').closest('.check-row'), run: () => press('#probe-exclude-training-chk'), done: () => $('#probe-exclude-training-chk').checked && !view().ranked.some(r => is(r.chipIndex, JAMTOLI)) },
  { t: () => `${over()} squares of ${view().ranked.length} reach 50%.`, h: 'A camp touches the first five. They are at Nayapara and Leda, where OpenStreetMap shows camps too. Number 6 is a false hit. So this works here, for large camps. In other countries test it again.', at: '#results-list', look: true, free: true },

  // ------------------------------------------------------------------ 6
  { part: 'Save what you found', enter: tested, before: shut, t: 'Click <b>Report</b>.', h: 'You get a page with the list, the pictures, and how it was made, for reading and printing. <b>Table</b> is for a spreadsheet.', at: '#export-report-btn' },
  { t: 'Click <b>Map file (GeoJSON)</b>.', h: 'Google Earth and QGIS can open it, and the case takes its places from it.', at: '#export-geojson-btn' },
  { t: 'Click <b>More options</b>.', at: '#export-section summary', skip: () => $('#export-section details').open, done: () => $('#export-section details').open },
  { t: 'Keep the search as well.', h: '<b>Save this search</b> writes down the area, the month and your labels. With <b>Open a saved search</b> you go on later, or a colleague checks what you did.', at: () => $('#export-session-btn').closest('.actions'), look: true, free: true },
  save, { t: 'Take the tick off <b>number 6</b>.', h: 'The places from your list are offered. Number 6 is the town of Teknaf and no camp. Only keep what you have looked at yourself.', at: () => all('input[type=checkbox]', box())[5]?.closest('label'), done: () => !all('input[type=checkbox]', box())[5].checked },
  keep, kept
];
export const end = { t: 'You found where people settled, and checked it.', h: 'With your own area: compare the same month of two years, look at each of the first results, and find a second source before you write. A square is 1.28 km wide, so a small site does not stand out.' };
