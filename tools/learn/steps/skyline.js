// Skyline Finder: the monument at Manzanar in California, with the mountains behind it. Where did the photographer stand? The
// points on the ridge were read from the photo, one on every top, in every dip and at every bend. The places the example shows
// are what the tool works out from them and from the terrain, there and then. The check is done in Geolocator.
import { win, way, sleep, until, seen, all, $, named, toCase, put, file, give, clickAt, drag } from '../tool.js';

const K = () => win.kitLearn, NAME = 'Manzanar monument.jpg', SITE = [36.727872, -118.155195]; // the middle of the memorial, as OpenStreetMap has it
const RIDGE = [[4, 142], [14, 134], [29, 129], [46, 141], [75, 128], [101, 135], [128, 123], [155, 117], [183, 120], [211, 119], [246, 110], [282, 102], [302, 93], [327, 102], [366, 88], [377, 79], [398, 79], [418, 68], [449, 88], [473, 91], [498, 94], [538, 112], [562, 122], [587, 132], [607, 131], [620, 125], [630, 130], [639, 127], [657, 137], [673, 134], [694, 133], [718, 143], [748, 143], [765, 153], [796, 148]];
const MONUMENT = [36.725347, -118.162773], CAMERA = [36.725478, -118.162479], TOP = [36.656046, -118.311204]; // where they are on the satellite picture and on the map
const text = (id) => $(`#${id}`)?.textContent || '', choose = (id, v) => put(`#${id}`, v), big = () => $('#photoBox').classList.contains('big');

// Points on the photo
const press = (p) => drag(K().onPhoto(p), () => K().onPhoto(p), $('#photo'), 30), has = (n) => () => K().points().length >= n;
const point = (n, t, h) => ({ count: `Point ${n} of ${RIDGE.length}`, t, h, at: '#photo', spot: () => K().onPhoto(RIDGE[FIRST[n - 1]]), run: () => press(RIDGE[FIRST[n - 1]]), done: has(n) });
const FIRST = [0, 2, 3, 4], WRONG = [101, 103], stray = () => { const p = K().points().at(-1); return [p.x, p.y]; }, LEFT = [84, 150], CLOSE = 3.4;
async function rest() { // the others, one after the other, with the photo moving along
  if (!way.quick && !way.still) for (let n = 6; n < RIDGE.length; n++) { K().trace(RIDGE.slice(0, n)); K().look([Math.min(716, Math.max(LEFT[0], RIDGE[n - 1][0])), LEFT[1]], CLOSE); await sleep(80); }
  K().trace(RIDGE); K().look([716, LEFT[1]], CLOSE);
}

// Places
const hit = () => all('#goList button').filter(seen).find(b => /Historic Site/.test(b.textContent));
const best = () => K().tried()[0], px = (r) => r.rms.toFixed(1), near = () => K().leads().filter(r => r.rms <= best().rms * 1.25).length, failed = () => /did not load/.test(text('caveatText'));
const none = () => $('#step3').hidden, over = () => !$('#run').disabled && (!none() || /did not load/.test(text('status'))); // no result yet, or none at all because no height came
const pale = () => K().tried().filter(r => { const p = K().map.latLngToContainerPoint([r.lat, r.lon]), s = K().map.getSize(); return p.x > 60 && p.x < s.x - 60 && p.y > 60 && p.y < s.y - (s.x > 450 ? 60 : 30) && !(p.x < 210 && p.y > s.y - 160); }).at(-1); // the one that fits worst of those that can be pressed
const search = async () => { $('#run').click(); await until(over, 90000); take(); };
const openPhoto = async () => { give('#file', await file('samples/manzanar.jpg', NAME, 'image/jpeg')); await until(() => K().photo()); };
let lost, found = { lat: 36.7245, lon: -118.165, heading: 240, focal: 68, old: true }; // whether the place search was of no use, and the best place. Until there is a new one: what came out when the example was made
const take = () => { if (!none()) found = best(); }, given = (steps) => steps.map(s => ({ ...s, skip: none })); // steps that need a result

// In Geolocator
const pin = () => [found.lat, found.lon], bearing = () => text('losStatus').match(/(\d+)°/)?.[1], verdict = () => text('losVerdict').match(/^(Visible|Blocked)/)?.[1];
const away = (a, b) => { const d = K().map.distance(a, b), deg = Math.atan2((b[1] - a[1]) * Math.cos(a[0] * Math.PI / 180), b[0] - a[0]) * 180 / Math.PI; return `${d < 1000 ? `${Math.round(d / 10) * 10} m` : `${(d / 1000).toFixed(1)} km`} ${['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][Math.round((deg + 360) / 45) % 8]}`; };
function show(spots, most, animate = false) { // into the part of the map that no button covers
  const { map } = K(), low = map.getSize().y < 450; map.fitBounds(spots, { paddingTopLeft: low ? [125, 100] : [45, 110], paddingBottomRight: low ? [40, 95] : [45, 130], maxZoom: most, animate });
}
const sight = (at) => win.handleLOSClick(win.L.latLng(at)); // exactly there: on a map this small one pixel beside the top is 100 m
const angle = () => win.map3D.getVerticalFieldOfView(); let wide; // how much of the scene the 3D view takes in

// For people who start at a later part: what was done before it
async function begin(part) {
  await until(() => K()); await openPhoto(); if (part < 3) return;
  K().trace(RIDGE); if (part < 4) return;
  choose('radius', '5'); K().setCenter(SITE, true); choose('facing', '270'); choose('tol', '90'); if (part < 5) return;
  await search();
}

export default [
  // ---------------------------------------------------------------- 1
  { part: 'Open the photo', enter: () => until(() => K()), t: 'Click <b>Choose a photo</b> and open the photo.', h: 'Its caption says “Manzanar monument”. At Manzanar in California the United States held people of Japanese ancestry from 1942 to 1945. Was the photo taken there? The example puts the file in for you.', at: '#pick', instead: true, run: openPhoto, done: () => K().photo() },
  { t: 'Look at the line where the mountains meet the sky.', h: 'This line is what the tool compares. It has many tops and dips, and nothing stands in front of it. A flat skyline, or one behind trees and houses, fits too many places.', at: '#photoBox', look: true },

  // ---------------------------------------------------------------- 2
  { part: 'Trace the skyline', enter: () => begin(2), t: 'Click <b>Larger view</b>.', h: 'The photo gets more room, so the points can be set more exactly.', at: '#bigBtn', done: big },
  { t: 'Click <b>+</b> three times.', h: 'The wheel of the mouse does the same, and on a phone two fingers do.', at: '#zIn', many: true, run: async () => { for (let i = 0; i < 3; i++) { $('#zIn').click(); await sleep(250); } }, done: () => K().zoom() > 3 },
  { ...point(1, 'Click the ridge at the left edge of the photo.', 'Click where rock or snow ends and the sky begins. The example moves the photo along for you. In your own photo, drag it.'), before: () => K().look(LEFT, CLOSE) },
  point(2, 'Click the first top.', 'Set a point on every top, in every dip, and wherever the line bends.'),
  point(3, 'Click the dip beside it.', ''),
  point(4, 'Click the next top.', ''),
  { t: 'This point hangs in the sky. Drag it down to the ridge.', h: 'Every point can still be moved, and a double-click on a point removes it.', at: '#photo', before: () => { K().trace([...FIRST.map(i => RIDGE[i]), WRONG]); }, spot: () => K().onPhoto(stray()), to: () => K().onPhoto(RIDGE[5]), run: () => drag(K().onPhoto(stray()), () => K().onPhoto(RIDGE[5]), $('#photo')), done: () => Math.hypot(stray()[0] - RIDGE[5][0], stray()[1] - RIDGE[5][1]) < 7 },
  { t: 'The other points are set for you.', h: 'In your own photo, go on like this to the other end. Trace only what is far away, and leave out what trees, houses or clouds hide.', at: '#photo', look: true, before: rest },
  { t: 'Click <b>Fit</b>.', h: 'It shows the whole photo again.', at: '#zFit' },
  { t: 'Click <b>Back to the map</b>.', h: 'Check the yellow line first. It has to follow the ridge from end to end. The tool needs at least eight points, but a long stretch with many points makes the result surer.', at: '#bigBtn', done: () => !big() },

  // ---------------------------------------------------------------- 3
  { part: 'Say where to look', enter: () => begin(3), t: 'Type <b>Manzanar, California</b>.', h: 'The caption names this place. The mountains will show whether it fits. Only these words go to OpenStreetMap, not the photo. Without a name, begin with the region that you suspect.', at: '#goTo', text: 'Manzanar, California' },
  { t: 'Click <b>Find</b>.', h: '', at: '#goForm button', done: () => !$('#goList').hidden || /shows|knows|did not/.test(text('goNote')), slow: 'The place search is slow to answer.', most: 16000 },
  { t: 'Click <b>Manzanar National Historic Site</b>.', h: 'It is the memorial, on the grounds of the camp. The other place with this name lies 7 km further east.', at: hit, skip: () => !hit(), done: () => K().center() },
  { t: 'The white point is the centre of the search.', h: () => `${lost ? 'The place search did not help, so the example has set it for you. ' : ''}The tool will try places all over the dashed square. A click on the map moves the centre.`, at: '.mapbox', look: true, before: () => { if (lost = !K().center() || K().map.distance(K().center(), SITE) > 1000) K().setCenter(SITE, true); } },
  { t: 'Choose <b>5 km</b>.', h: 'A caption names an area, not the spot. So give the search some room.', at: '#radius', pick: '5' },
  { t: 'Look at the shadows on the ground.', h: 'The posts on the right throw their shadows to the right. So the sun stood on the left.', at: '#photoBox', look: true, before: () => K().look([600, 400], 2.2), after: () => win.fitView() },
  { t: 'Choose <b>West</b>.', h: 'In California the sun goes from the east over the south to the west. With the sun in the south and on your left, you look west.', at: '#facing', pick: '270' },
  { t: 'Choose <b>90°</b>.', h: 'The hour is not known. In the morning the same shadows mean south, in the evening north. So allow this whole half, shown in yellow on the map. Too narrow a direction can rule out the true place.', at: '#tol', pick: '90' },
  { t: 'There are more ways to find the direction.', h: 'This list names them: a road or a summit that you know, the photo’s own data, the person who took it. If nothing helps, choose <b>I don’t know</b>. The search then takes longer.', at: 'details.how', look: true, free: true },
  { t: 'Leave the focal length empty.', h: 'This file does not say which lens was used. The tool then works it out together with the place.', at: '#focal', look: true },
  { t: 'If nothing fits, look under <b>More options</b>.', h: 'There you can try up to 441 places in the square instead of 121. Or only places of one kind that OpenStreetMap knows, such as viewpoints or ruins.', at: () => $('#gridN').closest('details'), look: true, free: true },

  // ---------------------------------------------------------------- 4
  { part: 'Search and read', enter: () => begin(4), t: 'Click <b>Find matching places</b>.', h: 'The tool loads the heights of the ground, works out the skyline for every place, and compares it with yours.', at: '#run', done: over, slow: 'The heights are being loaded and compared. That can take half a minute.', most: 120000, after: take },
  { t: 'The heights did not load.', h: 'Without them there is nothing to compare. Check your connection and choose this part again. If you go on now, you see how a place is checked.', at: '#status', look: true, skip: () => !none() },
  ...given([
  { t: () => failed() ? 'Part of the terrain did not load.' : 'Read the result.', h: () => failed() ? 'So these places may be wrong. Check your connection, then search again. The other steps still show how the tool works.' : `The tool tried ${K().tried().length} places. From the best one, the mountains miss your points by ${px(best())} pixels on average, in a photo 800 pixels wide.`, at: '#headline', look: true },
  { t: 'Read how sure that is.', h: () => near() > 1 ? `${near()} places fit about equally well. So the skyline alone cannot tell them apart, and each of them has to be checked.` : 'This matters more than the pixels. If ten places fitted alike, the skyline alone could not tell them apart.', at: '#caveat', look: true },
  { t: 'The white line is the skyline from that place.', h: () => `It comes from the heights of the ground alone. The yellow points are yours. ${best().rms < 3 ? 'Both follow the same tops and dips.' : 'Where they part, the place does not fit.'}`, at: '#photoBox', look: true, before: () => K().look([300, 120], 2) },
  { t: 'Click a pale point on the map.', h: 'Every point is a place that was tried. Dark ones fit well, pale ones badly.', at: '#map', before: () => { K().map.fitBounds(win.square(), { animate: false }); }, spot: () => { const r = pale(); return r && K().onMap([r.lat, r.lon]); }, run: () => { const r = pale(); clickAt(K().onMap([r.lat, r.lon])); }, done: () => K().place() !== best() },
  { t: 'From there the line does not fit.', h: () => `It misses by ${px(K().place())} pixels on average. Look for tops that are too high, too low or too far to the side.`, at: '#photoBox', look: true, before: () => K().look([300, 120], 2), after: () => win.fitView() },
  { t: 'Click the first place in the list again.', h: 'The list holds the best places, but only one for each area. What lies close together counts as one.', at: '#results button', done: () => K().place() === best() },
  { t: 'Look at where the dark points lie.', h: () => K().tried().every(r => r.rms > 1.6 * best().rms || K().map.distance([r.lat, r.lon], [best().lat, best().lon]) < 2000) ? 'They lie close together, and the places around them fit worse and worse. That is a good sign. Dark points all over the square would be a bad one.' : 'They lie in more than one area. So the skyline alone cannot tell which one is right, and a place in each area has to be checked.', at: '.mapbox', look: true },

  // ---------------------------------------------------------------- 5
  { part: 'Save the leads', enter: () => begin(5), t: 'Look at what you can take with you.', h: '<b>Download the places tried</b> gives a table with every place, how well it fits, and the direction. With it others can see what was tried, and what was ruled out.', at: '#csv', look: true, free: true },
  ...toCase('The place you selected comes first, then the other good ones.'),
  { t: 'Click <b>Open the selected place in Geolocator</b>.', h: 'A skyline that fits is a lead, not proof. In Geolocator you can look at the place from above. It opens in a new tab. In this example it opens here.', at: '#toGeo', instead: true, run: () => {} },
  ]),

  // ---------------------------------------------------------------- 6
  { part: 'Check the place', enter: () => until(() => K()), page: '../geolocator/?learn', before: async () => { await until(() => K()); win.location.replace(new URL(`#${pin().map(v => v.toFixed(5))}`, win.location.href)); }, t: 'Click <b>Choose photos</b> and open the photo again.', h: () => `This is Geolocator. The violet pin marks the best place${found.old ? ', as it came out when this example was made' : ''}.`, at: '.no-image .btn', instead: true, run: async () => { give('#imageUpload', await file('../skyline/samples/manzanar.jpg', NAME, 'image/jpeg')); await until(() => K().photos.length); }, done: () => K().photos.length },
  { t: 'Click <b>Satellite</b>.', h: () => `${K().map.getZoom() > 16 ? 'The map names a monument close to the pin, the Manzanar Cemetery Monument. ' : ''}Now see the place from above.`, at: '#layerSatellite', before: () => { K().map.closePopup(); show([pin(), MONUMENT], 17); } },
  { t: 'Look for the monument.', h: () => `It is the white dot in the middle of the light square, with a fence around it. The pin stands ${away(MONUMENT, pin())} of it. ${K().map.distance(pin(), MONUMENT) < 1000 ? 'So the skyline led close to it, and the satellite picture gives the exact spot.' : 'So the best place was not the right one.'}`, at: '.map-panel', look: true, before: () => show([CAMERA], 18, true) },
  { t: 'Click <b>Line of sight</b>.', h: 'It works out whether one spot can be seen from another, or whether a hill is in the way.', at: '#losMode', done: () => K().mode === 'los' },
  { t: 'Click the ground in front of the monument.', h: 'In the photo the mountains stand behind the monument. So the camera stood on the other side of it.', at: '#map', before: () => show([CAMERA], 18), spot: () => K().onMap(CAMERA), run: () => sight(CAMERA), done: () => /target/.test(text('losStatus')) },
  { t: 'Click the highest top.', h: 'It is Mount Williamson, 4,383 m high. On the map its name appears when you zoom in.', at: '#map', before: () => show([CAMERA, TOP]), spot: () => K().onMap(TOP), run: () => sight(TOP), done: () => K().los },
  { t: 'Compare the direction.', h: () => `From there the top lies toward ${bearing()}°. Skyline Finder found that the camera looked toward ${Math.round(found.heading)}°, and in the photo the top stands close to the middle.`, at: '#losStatus', look: true },
  { t: () => verdict() ? 'Read whether the top can be seen.' : 'The terrain did not load.', h: () => ({ Visible: 'In the drawing, the dashed line runs from the camera to the top. It stays above the ground all the way, so no hill in between hides the top.', Blocked: 'Read the metres. A few metres, close to the target, mean only that the spot was not exactly on the top. A hill that rises far above the line would rule the place out.' })[verdict()] || 'Its server did not answer. In your own work, try again later. The example goes on without it.', at: '#losVerdict', look: true, before: () => until(() => text('losVerdict'), 15000) },
  { t: 'Click <b>See it from the observer</b>.', h: 'The 3D view then stands where the camera stood, at eye height.', at: '#viewEyeBtn', skip: () => !verdict(), done: () => /both/.test(text('viewEyeBtn')) },
  { t: 'Click <b>+</b> on the 3D view twice.', h: () => `Here it works like the lens of a camera. This photo was taken with a longer lens than most phones have, about ${Math.round(found.focal)} mm.`, at: '.maplibregl-ctrl-zoom-in', many: true, skip: () => !verdict(), before: () => { wide = angle(); }, run: async () => { for (let i = 0; i < 2; i++) { $('.maplibregl-ctrl-zoom-in').click(); await sleep(400); } }, done: () => angle() < .6 * wide },
  { t: 'Compare the mountains with the photo.', h: 'Go along the ridge from left to right. The tops and dips should come in the same order. The view is made from heights and a satellite picture, so light and snow differ.', at: '#imageViewer', also: ['#map3DContainer'], skip: () => !verdict(), look: true, free: true, before: () => $('#imageViewer').scrollIntoView({ block: 'end' }) }, // on a phone the 3D view is then right above the photo
];

export const end = { t: 'That is how a skyline leads to a place.', h: 'Now take a photo of your own, with hills or mountains far away. Once a place has passed the check, mark its lead as checked in the Case file, and say how.' };
