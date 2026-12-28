// Photos of damaged hospitals in three Ukrainian towns, and a newsreel of 1956: what looks alike, where a gray copy comes
// from, what words find, and what such a search misses. What the models make of these files comes with the example
// (jepajepa/samples/known.json, made by jepajepa/tests/record.cjs). Groups, map and rankings are worked out there and then.
import { win, way, $, all, until, sleep, seen, named, give, file, toCase } from '../tool.js';

const PHOTOS = ['balakliia-1', 'balakliia-2', 'balakliia-3', 'balakliia-4', 'chernihiv-dental-1', 'chernihiv-dental-2', 'chernihiv-heart', 'chernihiv-regional', 'izium-1', 'izium-2', 'izium-3', 'izium-4'].map(n => `${n}.jpg`), FILM = 'newsreel-1956.mp4', COPY = 'posted-again.jpg', VEST = 'yellow vest', SOLDIERS = 'soldiers'; // files and searches as in record.cjs
const [VESTS, CLINIC, BACK, ORIGINAL, CLOTH] = [1, 4, 5, 7, 9].map(i => PHOTOS[i]), NOTE = 'Original of the gray copy';
const K = () => win.kitLearn, on = (id) => $(id) && !$(id).hidden, item = (name) => K().items.find(x => x.name === name), found = () => K().view === 'search' && K().search, sure = (name) => K().search.list.find(r => K().items[r.i] === item(name)).det.boxes[0].score.toFixed(2);
const photo = (n) => file(`samples/${n}`, n, 'image/jpeg'), photos = () => Promise.all(PHOTOS.map(photo)), film = () => file(`../same-same/samples/${FILM}`, FILM, 'video/mp4');
const tiles = () => all('#main .tile').filter(seen), tile = (name, time = '') => tiles().find(e => $('.nm', e).textContent === name && ($('.tm', e)?.textContent || '').startsWith(time)), group = (name, time) => () => tile(name, time)?.closest('.grp'), much = (n) => $('.sc', tiles()[n]).textContent; // the pictures in view, by name and time, and the number under one
const ready = async () => { await until(K, 15000); give('#file', [...await photos(), await film()]); await until(() => on('#scr-review') && $('#rev-go'), 60000); $('#rev-go').click(); await until(() => $('#groups .grp'), 20000); await sleep(300); };
const bring = (e) => async () => { e()?.scrollIntoView({ block: 'center', behavior: way.quick || way.still ? 'auto' : 'smooth' }); if (!way.quick) await sleep(600); }; // goes there first when it is far away, and the ring shows once the page rests

const open = (name, t, h, time) => { const at = () => { const e = tile(name, time); return e && $('.im', e); }; return { t, h, at, before: bring(at), done: () => $('#dlg').open && $('#dlg-t').textContent === name }; }, close = { t: 'Click <b>Close</b>.', at: '#dlg-x', done: () => !$('#dlg').open };
const search = (q, h) => [{ t: `Type <b>${q}</b>.`, h, at: '#tq', text: q, before: bring(() => $('#sform')) }, { t: 'Click <b>Search</b>.', at: '#s-go', done: () => found()?.q === q }], show = (view, name, h = '') => ({ t: `Click <b>${name}</b>.`, h, at: `#views [data-view=${view}]`, before: bring(() => $('#views')), done: () => K().view === view });

export default [
  { part: 'Bring it in', t: 'Click <b>What gets downloaded, and what is kept</b>.', h: 'Read this first if nobody else may see your pictures.', at: named(/^What gets downloaded/, 'summary'), done: () => $('.fmt-d').open },
  { t: 'The tool needs an <b>image model</b> of 95 MB, once.', h: 'The example brings along what the model made of its files, so the model is not downloaded here. Copies of your pictures stay in this browser until you delete the collection.', at: '.fmt-d', look: true },
  { t: 'Click <b>Choose files</b> and open the photos.', h: '12 photos of damaged hospitals in three towns in Ukraine: Chernihiv, Balakliia and Izium. This page names the people who took them, under “Who made these pictures”. “Choose a folder” takes everything in a folder.', at: '#pick', instead: true, run: async () => give('#file', await photos()), done: () => on('#scr-review') },
  { t: '<b>12 images</b> were added.', h: 'Look here first. Files that can’t be read, and files that are in the collection already, are named here.', at: '#rev .ck', look: true },
  { t: 'To the model each picture is a <b>list of numbers</b>.', h: 'Similar numbers mean that two pictures look alike to it. It knows no places, names or dates.', at: '#rev .note', look: true },
  { t: 'Click <b>Add more files</b> and open the film.', h: 'A newsreel from 1956 about the war in Algeria. It has nothing to do with the hospitals. Will the tool keep it apart?', at: '#rev-add', instead: true, run: async () => give('#file', await film()), done: () => on('#scr-review') && K().items.length > PHOTOS.length, slow: 'The film is being read.' },
  { t: 'The film has become <b>21 pictures</b>, one a second.', h: 'What lasts less than a second can be missed. On the start page, under “How video is read”, you can have more pictures taken.', at: () => all('#rev .ck').find(e => e.textContent.includes(FILM)), look: true },
  { t: 'Click <b>Open the collection</b>.', at: '#rev-go', done: () => !!$('#groups .grp') },

  { part: 'Look at the groups', enter: ready, t: () => `The tool has made <b>${K().k} groups</b> of pictures that look alike.`, h: 'Nobody told it what belongs together. The largest group comes first.', at: '#cl-head', look: true },
  { t: 'Click <b>Show all</b>.', h: 'A group shows one row until you open it.', at: '#groups [data-more]', done: () => $('#groups [data-more]')?.getAttribute('aria-expanded') === 'true' },
  { t: 'All <b>12 photos</b> are in this group, and nothing else.', h: 'The film is in the three other groups, although nobody told the tool that it is one.', at: '#groups .grp', look: true },
  { t: 'This group holds <b>soldiers</b> from two scenes of the film.', h: 'So the tool brings scenes together that are far apart in a film. “3 alike” is a stack: three pictures in a row that hardly differ.', at: group(FILM, '0:16'), before: bring(group(FILM, '0:16')), look: true },
  { t: 'Click <b>+</b> until there are <b>6 groups</b>.', h: 'The number of groups is your choice. No number is the right one.', at: '#k-more', many: true, before: bring(() => $('#k-more')), run: async () => { while (K().k < 6) { $('#k-more').click(); await sleep(500); } }, done: () => K().k === 6 && !!$('#groups .grp') },
  { t: 'Now the four photos of <b>Balakliia</b> have a group of their own.', h: 'Bricks and light are alike in them. Another group mixes Chernihiv and Izium. The tool sorts by look, not by place. A group is no finding.', at: group(VESTS), before: bring(group(VESTS)), look: true },
  { ...show('map', 'Map'), done: () => K().view === 'map' && !!K().spot(0) },
  { t: 'What looks alike lies <b>close together</b>.', h: 'The color of a frame is its group. The distances are rough. Use the map for an overview, then open the pictures.', at: '.mapbox', look: true, free: true },

  { part: 'Where is it from?', enter: ready, t: 'Click <b>Search with a picture</b> and open the gray copy.', h: 'This is how a picture may reach you: small, gray and cut. Do you have the original? The copy was made for this example from one of the photos.', at: '#qpick', before: bring(() => $('#sform')), instead: true, run: async () => give('#qfile', await photo(COPY)), done: () => found()?.kind === 'image' },
  { t: 'The <b>original</b> comes first, but the next one is close.', h: () => `It has ${much(0)}. The next one shows another hospital and has ${much(1)}. The number says how alike two pictures look. It doesn’t say that they show the same thing.`, at: () => tiles()[0], look: true },
  open(ORIGINAL, 'Click the <b>first picture</b>.', ''),
  { t: 'Compare the <b>details</b> yourself.', h: 'Here you have both, the photo and the copy. Look at the windows, the lamp post and the ramp. The photo also shows what the copy leaves out: the street and the other half of the building.', at: '#dlg-q', look: true },
  close,
  open(CLINIC, 'Click the photo of the <b>dental clinic</b>.', 'The sign says “children’s dental clinic”. Another photo shows this building from the other side.'),
  { t: 'Click <b>Find all pictures like this</b>.', at: '#dlg-sim', done: () => !$('#dlg').open && found()?.q === CLINIC },
  { t: () => `The other side of the building is only <b>number ${tiles().indexOf(tile(BACK)) + 1}</b>.`, h: 'The file details of both photos name the same place, 76 seconds apart. But the tool compares looks, and the two sides have little in common.', at: () => tile(BACK), before: bring(() => tile(BACK)), look: true },
  { t: 'Click <b>What this can miss</b>.', at: '[data-limits]', before: bring(() => $('[data-limits]')), done: () => K().search.limits },
  { t: 'Read this before you write that <b>something is not there</b>.', h: 'To show that two photos are of one place, compare maps, signs and file details. Geolocator and Standpoint, other tools of the kit, help with that.', at: '#res-search .note', look: true },

  { ...search(VEST, 'Say what there is to see. For words the tool downloads a second model once, 318 MB. The example brings its result along.')[0], part: 'Search with words', enter: ready },
  search(VEST)[1],
  { t: 'The two photos with a <b>yellow vest</b> come first.', h: () => `The third is from the film, with ${much(2)} against ${much(1)}. It is black and white, so there is no yellow. There is always a next one, even if nothing fits.`, at: '#res-search .grid', look: true },
  { t: () => `Click <b>${$('[data-detect]').textContent}</b>.`, h: 'It looks for the vest in each picture and draws a box around it. This is a third model, 205 MB. The example brings its boxes along.', at: '[data-detect]', done: () => !!K().search.detected },
  { t: () => `It drew a box in <b>${K().search.list.filter(r => r.det?.boxes.length).length} of ${K().search.detected.length}</b> pictures.`, h: 'Can that be? Under each picture you see what its box is for. Open them and look.', at: '#res-search .note', look: true },
  open(VESTS, 'Click the <b>second picture</b>.', 'Count the yellow vests before you read on.'),
  { t: 'There are <b>two</b>: one in the doorway, one at the left with a wheelbarrow.', h: 'Things this small are easy to miss. This is what the detector is good for.', at: '#dlg-view', look: true },
  close,
  open(CLOTH, 'Click the photo with the <b>yellow cloth</b>.', 'It has a box too.'),
  { t: 'The detector took a <b>cloth</b> for a vest.', h: () => `It gave the cloth ${sure(CLOTH)} of 1, and the vest in the doorway ${sure(VESTS)}. The number does not tell right from wrong. Open every box before you count it. Where there is no box, there can still be something.`, at: '#dlg-view .bx', look: true },
  close,

  { ...search(SOLDIERS, 'Words find moments in a film too.')[0], part: 'Find a moment', enter: ready },
  search(SOLDIERS)[1],
  { t: 'Two scenes with <b>soldiers</b> come first, then the title.', h: 'The title shows no soldiers, only words about a war. What is written in a picture counts as well.', at: '#res-search .grid', look: true },
  { t: 'Under <b>Order</b>, choose <b>By video, in time order</b>.', at: '[data-order]', pick: 'v', done: () => K().search.byVideo },
  { t: 'Click <b>Stack repeated frames</b>.', h: 'A stack shows only one of its pictures. Without the tick you see them all.', at: () => $('#stacked').closest('label'), before: bring(() => $('#stacked').closest('label')), done: () => !$('#stacked').checked },
  { t: 'Now the film runs from <b>start to end</b>.', h: 'At 0:10 there is fire. The stack from 0:08 to 0:10 showed only a field.', at: () => tile(FILM, '0:10'), before: bring(() => tile(FILM, '0:10')), look: true },
  open(FILM, 'Click the picture from <b>0:16</b>.', '', '0:16'),
  { t: 'See what came <b>before and after</b>.', h: 'Smoke, then soldiers, then debris. One picture alone tells you less. Click any of them to go there.', at: '#dlg-same', look: true, free: true },
  { t: 'Click <b>Watch from here</b>.', h: 'The film starts one second earlier. The browser keeps only the pictures. To watch it another day, add the film again.', at: '#dlg-watch', done: () => !$('#dlg-vid').hidden },
  { t: 'This is the moment in the <b>film itself</b>.', h: 'A picture that a search has found is a hint. Watch the scene before you write about it.', at: '#dlg-vid', look: true, free: true },
  close,

  { ...show('all', 'All pictures', 'It shows everything in the order in which it was added.'), part: 'Keep and save', enter: ready },
  open(ORIGINAL, 'Click the photo of the <b>regional hospital</b>.', 'It is the original of the gray copy.'),
  { t: 'Click <b>Keep</b>.', h: `This puts it on your shortlist. The star on each picture does the same${matchMedia('(pointer: coarse)').matches ? '' : ', and so does the K key'}.`, at: '#dlg-keep', done: () => item(ORIGINAL).pick },
  { t: `Type <b>${NOTE}</b> as your note.`, h: 'Say why you keep it. Later you will not remember.', at: '#dlg-note', text: NOTE, any: true },
  close,
  show('list', 'Shortlist'),
  { t: 'The <b>shortlist</b> keeps pictures and notes together.', h: '“Download as a page” makes a file that opens in any browser. It holds small pictures only, so keep the original files too.', at: '#res-list', look: true, free: true },
  { t: 'Click <b>Collection</b>.', at: '#menu summary', before: bring(() => $('#menu')), done: () => $('#menu').open },
  { t: 'This is for the <b>whole collection</b>.', h: 'Download it to go on with it on another computer, or as a page with the groups. It stays in this browser until you delete it. Do that if others use this computer.', at: '.menu', look: true, after: () => { $('#menu').open = false; } },
  ...toCase('Your shortlist is offered, with your notes.')
];
export const end = { t: 'That is how you find your way through a pile of pictures.', h: 'Now take pictures of your own. Skim the groups, search in more than one way, and open every picture that you want to rely on.' };
