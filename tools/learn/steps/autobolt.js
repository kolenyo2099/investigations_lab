// Learn AutoBolt: where was this photo of a damaged clinic taken? The model is a download of 167 MB, so what it made of this one photo is recorded.
// The areas, places and countries are worked out from that there and then, and the numbers in the texts are read from the page.
import { all, $, until, seen, named, put, file, give, toCase } from '../tool.js';

const PHOTO = '../jepajepa/samples/chernihiv-dental-1.jpg', TOWN = [51.49, 31.29], LINES = 'Ukraine\nKazakhstan';
const cut = (view, alt) => `<svg viewBox="${view}" role="img" aria-label="${alt}"><image href="${PHOTO}" width="960" height="720"/></svg>`; // a part of the photo, enlarged
const txt = (s, r) => $(s, r)?.textContent.replace(/\s+/g, ' ').trim() || '', idle = () => seen($('.headline')) && !$('.wait') && !$('.stale'), sum = (t) => () => all('.res-side summary').find(s => s.textContent === t), opened = (t) => () => sum(t)()?.parentElement.open;
const countries = () => all('[aria-labelledby=h-countries] .bd-row').map(r => [txt('.t', r), txt('.bd-val', r)]), first = () => countries()[0] || ['', ''], share = (name) => countries().find(c => c[0] === name)?.[1] || 'under 1%';
const fact = (n) => txt(`.facts li:nth-child(${n}) b`), per100 = (id) => /(\d+) of 100/.exec(txt(`[aria-labelledby=${id}] .sub`))?.[1], all3 = () => /: (.*)/.exec(all('.key li').at(-1)?.textContent.replace(/\s+/g, ' '))?.[1].trim();
const far = ([a, b], [c, d]) => { const r = Math.PI / 180, h = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
const near = () => all('.lead .s').map((s, i) => [Math.round(far(/(-?[\d.]+), (-?[\d.]+)$/.exec(s.textContent.trim()).slice(1).map(Number), TOWN) / 10) * 10, i + 1]).sort((a, b) => a[0] - b[0])[0]; // the closest of the five places to the town: how far, and which
const only = () => /^Inside/.test(txt('.headline')) && all('.lead').length && all('.lead').every(l => /Ukraine/.test(l.textContent)) && idle(); // the heading changes at once, the places a moment later
let was = ['', '']; const keep = () => { was = [first().join(' with '), share('Ukraine')]; }; // what stood there before a change
let begun = '', test = []; // the first country before anything was added, and how the test went for photos from Ukraine: number, first country right (table on the first page)

// What the parts before have done, for people who begin later
const open = async () => { await until(() => $('.drop input')); test = all('.about tr').map(r => [...r.cells].map(c => c.textContent)).find(r => r[0] === 'Ukraine')?.slice(1, 3) || []; give('.drop input', await file(PHOTO, 'clinic.jpg', 'image/jpeg')); await until(idle, 30000); begun = first()[0]; };
const read = async () => { await open(); named('Show more countries')()?.click(); await until(() => !named('Show more countries')(), 2000); };
const known = async () => { await read(); put('#only', 'UA'); await until(only, 9000); };

export default [
  // ---------------------------------------------------------------- 1
  { part: 'Open the photo', enter: () => until(() => $('.facts')), t: 'See <b>how often</b> the tool was right.', h: () => `In tests the first country was right for ${fact(2)} of the photos, and for half of them the first place was more than ${fact(3)} off. So the tool says where to begin, not where it was. The whole test is below, under “How it works”.`, at: '.facts', look: true },
  { t: 'Click <b>Choose a photo</b> and open the photo.', h: 'It shows a damaged children’s dental clinic. The example puts the file in. With your own photo the tool downloads its model first, once, 167 MB. What the model made of this photo comes with the example.', at: '.drop .btn.pri', instead: true, run: open, done: idle },

  // ---------------------------------------------------------------- 2
  { part: 'Read the answer', enter: open, t: () => `The tool puts <b>${first()[0]}</b> first.`, h: () => `The model spreads 100% over the world, and ${first()[1]} of it lies there. It goes by how things look. The percentage does not say how sure you can be.`, at: '.headline', look: true },
  { t: 'Search in the <b>blue areas</b>.', h: () => `The darkest one held the true place for 5 of 10 test photos, all three together for 9 of 10. Here all three cover ${all3()}. The larger they are, the less the photo tells the model.`, at: '.amap', look: true },
  { t: 'These are five <b>places to check first</b>.', h: () => `For ${per100('h-places')} of 100 test photos the true place was within 200 km of one of the five. The percentage counts everything within 150 km of a place.`, at: '.leads', look: true },
  { t: 'Click the <b>2</b>.', h: 'The map goes to that place. Go through all five like this.', at: () => all('.lead .n')[1], done: () => all('.lead')[1].classList.contains('on') },
  { t: 'Click <b>Area</b>.', h: 'You see the whole search area again. + and − zoom, and so do the wheel or two fingers.', at: named('Area') },
  { t: 'Click <b>Show more countries</b>.', h: () => `The first country was right for ${per100('h-countries')} of 100 test photos. For the others it stands further down, or it is missing.`, at: named('Show more countries'), skip: () => !named('Show more countries')(), done: () => !named('Show more countries')() },

  // ---------------------------------------------------------------- 3
  { part: 'Look at one part', enter: read, t: 'Click <b>Look at one part of the photo</b>.', h: 'The model saw the square in the middle of the photo. Here you make it look somewhere else.', at: sum('Look at one part of the photo'), done: opened('Look at one part of the photo') },
  { t: 'Click <b>A box</b>.', h: '<b>Three parts</b> is for panoramas. The model then looks at the middle and at both sides.', at: named('A box'), before: keep, done: () => $('.roi-box') && idle() },
  { t: 'Click the part with <b>the sign</b>.', h: 'You can also drag a box across the photo, but these eight parts are quicker.', at: 'button[title="Top"]', done: () => $('.roi-box')?.style.left === '33%' && $('.roi-box').style.top === '0%' && idle() },
  { t: () => `For the sign alone it puts <b>${first()[0]}</b> first, with ${first()[1]}.`, h: () => `For the middle of the photo it was ${was[0]}. Another part can bring another answer. The model goes by how the sign looks. Reading it is your part, and comes next.`, at: '.headline', look: true },
  { t: 'Click <b>The middle</b>.', h: 'The tool was tested with the middle, so “5 of 10” holds for that. <b>Mirror the photo</b> is for copies in which the writing reads backwards.', at: named('The middle'), done: () => !$('.roi-box') && idle() },

  // ---------------------------------------------------------------- 4
  { part: 'Read the signs', enter: read, t: 'Look at the <b>letters</b> on the sign.', h: `${cut('250 100 530 88', 'The sign: ДИТЯЧА СТОМАТПОЛІКЛІНІКА')}There is an І, which Russian does not use, and an И, which Belarusian does not use. Of the national languages only Ukrainian and Kazakh have both.`, at: '.stage', look: true },
  { t: 'Click <b>Compare the photo with your own words</b>.', h: 'So the letters point to two countries. Here you can ask the model about them.', at: sum('Compare the photo with your own words'), done: opened('Compare the photo with your own words') },
  { t: 'Type <b>Ukraine</b> and <b>Kazakhstan</b>, each on a line of its own.', h: 'It takes two lines or more. The model says which one fits best, not whether any of them is right.', at: '.res-side textarea', text: LINES },
  { t: 'Click <b>Compare</b>.', h: 'With your own photo this downloads another 96 MB, once.', at: named('Compare'), done: () => $('.res-side .bd-row') },
  { t: () => `Here <b>${txt('.res-side .bd-row .t')}</b> gets ${txt('.res-side .bd-row .bd-val')}.`, h: () => `Your lines share 100% among them, even if none of them fits. In the list of countries ${LINES.split('\n').map(c => `${c} has ${share(c)}`).join(' and ')}. Nobody has tested how often this way of asking is right.`, at: () => $('.res-side textarea').closest('.stack'), look: true },
  { t: 'Now look at the <b>blue board</b>.', h: `${cut('314 221.5 90 34', 'The board: ЧЕРНІГІВСЬКОЇ МІСЬКОЇ РАДИ')}The last line means “of the Chernihiv city council”. Chernihiv is a city in the north of Ukraine. In this kit, Text Reader and HRC Translate help with such words.`, at: '.stage', look: true },
  { t: 'Click <b>A clue you can see</b>.', h: 'This is for something in the photo that points to a country, when you are not sure of it.', at: sum('A clue you can see'), done: opened('A clue you can see') },
  { t: 'Type <b>Ukraine</b>.', h: 'You can also look up a phone code, a number plate, or the side of the road that people drive on.', at: '.res-side input[type=search]', text: 'Ukraine' },
  { t: 'Click <b>Look up</b>.', h: '', at: named('Look up'), done: () => $('.match .btn') },
  { t: 'Click <b>Use</b>.', h: 'All other countries then count one tenth. They stay in, because a clue can be misread.', at: '.match .btn', before: keep, done: () => $('.ev') && share('Ukraine') !== was[1] && idle() },
  { t: () => `Ukraine has <b>${share('Ukraine')}</b> now.`, h: () => `It had ${was[1]} before the clue. The places and the blue areas have changed too. Without the tick beside the clue everything is as before.`, at: '.headline', look: true },
  { t: 'Choose <b>Ukraine</b> in this list.', h: 'The board names the city, so there is no need to keep the other countries. They are left out now.', at: '#only', pick: 'UA', done: () => only() },
  { t: 'Now all five places are <b>in Ukraine</b>.', h: () => `Chernihiv is ${near()[0]} km from the closest one, place ${near()[1]}. The model gives you a region. The name of the city came from the board.`, at: '.leads', look: true },
  { t: () => begun === 'Ukraine' ? 'The model had <b>Ukraine first</b> from the start.' : `At the start the model had <b>${begun}</b> first.`, h: () => `The first country was right for ${per100('h-countries')}% of all test photos, and for ${test[1]} of the ${test[0]} from Ukraine. The first page has this for every country in crisis, under “How it works”. Look up the one that you get.`, at: '[aria-labelledby=h-countries]', look: true, skip: () => !test[1] },

  // ---------------------------------------------------------------- 5
  { part: 'Check it', enter: known, t: 'Click <b>Data in the file</b>.', h: 'A photo straight from a phone often holds the time, and sometimes the place.', at: sum('Data in the file'), done: opened('Data in the file') },
  { t: 'This file holds <b>no camera data</b>.', h: 'It comes from the web, and websites take the data out. If a file names a place, the tool hides it first, so that you read the result without it. Such a place can be wrong or changed.', at: () => sum('Data in the file')()?.parentElement, look: true },
  { t: '<b>Open in Geolocator</b> goes on from a place.', h: 'There you compare the photo with satellite pictures and shadows. Here you would search for the clinic in Chernihiv. Only that shows where the photo was taken.', at: '.lead .links a', look: true },
  { t: 'Click <b>Model on this device</b>.', h: 'There you can choose a larger model. The text says how both did in the test. You can also remove the model from this browser.', at: sum('Model on this device'), done: opened('Model on this device') },

  // ---------------------------------------------------------------- 6
  { part: 'Save it', enter: known, t: 'Save what you have <b>here</b>.', h: 'The picture sheet shows the photo, the map and the numbers. The text is for your notes, the JSON file for other programs. Each says what you set, and how the tool was tested.', at: '.exp-btns', look: true, free: true },
  ...toCase('It offers the five places, each with its share of the weight. The first three are ticked.')
];

export const end = { t: 'The model gave a region. The board gave the city.', h: 'Try it with a photo whose place you know, and see how far off it is. Then use it for one that you do not know, and look for writing in it first.' };
