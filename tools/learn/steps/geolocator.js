// Geolocator: a photo taken above the Plaza de Mayo in Buenos Aires. From where, and does the hour in its file name fit the
// shadows? The spots below were read from the photo and from Esri's satellite picture. What the example shows, the tool works
// out from the marks that are made on the way.
import { win, way, sleep, until, seen, all, $, named, toCase, put, file, give, clickAt, drag } from '../tool.js';

const K = () => win.kitLearn, NAME = 'Plaza de Mayo, Buenos Aires 20181103 154644.jpg';
// photo: pixels from the left and the top. map: latitude and longitude, where the thing meets the ground
const MONUMENT = { photo: [399, 397], map: [-34.608407, -58.372174] }, LAMP = { photo: [424.5, 433.5], map: [-34.608568, -58.37286] }, FLAG = { photo: [441, 390], map: [-34.608365, -58.371324] }, BASIN = { photo: [487, 415.5], map: [-34.608597, -58.372577] }, CAMERA = [-34.608687, -58.373559];
const behind = (thing, lng = -58.3737) => [LAMP.map[0] + (LAMP.map[0] - thing.map[0]) * (LAMP.map[1] - lng) / (thing.map[1] - LAMP.map[1]), lng]; // where the line from there through the lamp ends, at the front of the building
const ENDS = [behind(MONUMENT), behind(FLAG)];

const on = (key, p) => key === 'image' ? K().onPhoto(p) : K().onMap(p), sheet = (key) => K().panel(key).stage.content, area = (key) => key === 'image' ? '#imageViewer' : '.map-panel';
const drawn = (key, kind) => [...K().panel(key).shapes].filter(s => s.getAttr('shapeType') === kind), pinned = (key, label) => drawn(key, 'text').find(s => s.getAttr('pin') && s.text() === label), says = (n) => drawn('map-overlay', 'arrow')[n]?._measurementLabel?.text() || '', degrees = (n) => says(n).match(/(\d+)°/)?.[1] || '';
const text = (id) => $(`#${id}`)?.textContent || '', set = (id, v) => { put(`#${id}`, v); $(`#${id}`).dispatchEvent(new win.Event('change', { bubbles: true })); };

// Brings spots of the map into the part of it that no button covers, as large as they fit
function show(spots, most = 19) {
  const { map } = K(), box = map.getSize(), room = box.x > 450 ? [16, 60, 16, 50] : [16, 100, 16, 50], turn = map.getBearing() * Math.PI / 180, c = Math.cos(turn), s = Math.sin(turn), free = [box.x - room[0] - room[2], box.y - room[1] - room[3]];
  for (let z = most; z > 10; z--) {
    const p = spots.map(q => map.project(q, z)).map(q => [q.x * c - q.y * s, q.x * s + q.y * c]), lo = [0, 1].map(i => Math.min(...p.map(q => q[i]))), hi = [0, 1].map(i => Math.max(...p.map(q => q[i]))); if (hi[0] - lo[0] > free[0] || hi[1] - lo[1] > free[1]) continue;
    const x = (lo[0] + hi[0]) / 2 - (room[0] - room[2]) / 2, y = (lo[1] + hi[1]) / 2 - (room[1] - room[3]) / 2; return map.setView(map.unproject([x * c + y * s, y * c - x * s], z), z, { animate: !way.quick && !way.still });
  }
}
const calm = () => until(() => !K().map._animatingZoom && !K().map._panAnim?._inProgress, 1500);

// A pin: first on the photo, then on the map
const mark = async (key, p) => { clickAt(on(key, p), sheet(key)); await sleep(30); };
const pin = (key, label, p, t, h, more) => ({ t, h, at: area(key), spot: () => on(key, p), run: () => mark(key, p), done: () => pinned(key, label), ...more });
// A line or an arrow from one spot to the other. Drawn by hand it is put exactly on both spots, so that the numbers are the same for everyone
function exact(key, shape, from, to) {
  const panel = K().panel(key); if (key === 'image') { const b = panel.overlay.getBoundingClientRect(); panel.applyShapeGeometry(shape, [from, to].map(p => on(key, p)).map(([x, y]) => { const v = panel.viewportTransform; return { x: (x - b.left - v.translateX) / v.scaleX, y: (y - b.top - v.translateY) / v.scaleY }; })); panel.captureImageLayerReference(shape); }
  else { shape.setAttr('geoGeometry', [from, to]); panel.restoreGeoReference(shape); } panel.layer.batchDraw();
}
const pull = (key, from, to, ms) => drag(on(key, from), () => on(key, to), sheet(key), ms);
const stroke = (key, kind, n, from, to, t, h, more) => ({
  t, h, at: area(key), spot: () => on(key, from), to: () => on(key, to), run: () => pull(key, from, to), after: () => exact(key, drawn(key, kind)[n], from, to),
  done: () => { const s = drawn(key, kind)[n]; if (!s) return false; const b = K().panel(key).overlay.getBoundingClientRect(), e = K().panel(key).getShapeGeometry(s).at(-1), g = on(key, to); if (Math.hypot(b.left + e.x - g[0], b.top + e.y - g[1]) < 40) return true; win.undoLast(); return false; }, ...more // it missed: once more
});
const front = () => ENDS.map(e => { const k = (CAMERA[1] - LAMP.map[1]) / (e[1] - LAMP.map[1]); return [LAMP.map[0] + (e[0] - LAMP.map[0]) * k, CAMERA[1]]; }); // the two lines at the front of the building
const shadowNow = () => +(text('sunReadout').match(/pointed toward (\d+)/)?.[1] || 0), times = () => text('sunCandidates').match(/(\d\d:\d\d) to (\d\d:\d\d), best at (\d\d:\d\d)/)?.slice(1) || [], minutes = (t) => +t.slice(0, 2) * 60 + +t.slice(3), gap = () => Math.abs(minutes(times()[2]) - minutes('15:46'));
const days = () => new Set(win.SunMath.findCandidates({ lat: LAMP.map[0], lng: LAMP.map[1], day: '2018-11-03', offset: -3, shadowBearing: +degrees(1), wholeYear: true }).map(w => w.day)).size;
const whole = (id) => () => $(id).addEventListener('mousedown', (e) => { if (win.document.activeElement !== e.target) { e.preventDefault(); e.target.focus(); } }); // wherever a date or a time is pressed, typing begins with its first part
const tool = (name) => `[data-tool="${name}"]`, next = { t: 'Click <b>Next feature</b>.', h: 'The next pin gets a number and a colour of its own.', at: named('Next feature') };

// For people who start at a later part: what was done before it
async function begin(part) {
  await until(() => K()); await openPhoto(); $('#layersPanel').open = false; if (seen($('#panelToggle'))) win.setSidePanel(false); await sleep(100); win.resetImageZoom(); first = K().zoom;
  const { map } = K(); if (part < 3) return; map.setView(MONUMENT.map, 17, { animate: false }); win.setMapLayer('satellite'); map.setBearing(-90); show([ENDS[0], FLAG.map], 18); if (part < 4) return;
  zoomed(2.25)(); win.setMapMode('draw'); win.selectTool('match'); for (const [i, p] of [MONUMENT, LAMP, FLAG].entries()) { if (i) win.nextMatchFeature(); await mark('image', p.photo); await mark('map-overlay', p.map); } if (part < 5) return;
  win.selectTool('line'); for (const [i, p] of [MONUMENT, FLAG].entries()) { await pull('map-overlay', p.map, ENDS[i], 60); exact('map-overlay', drawn('map-overlay', 'line')[i], p.map, ENDS[i]); }
  win.selectTool('match'); win.setMatchFeature('C', '#101820'); await mark('map-overlay', CAMERA); win.selectTool('arrow'); await pull('map-overlay', CAMERA, MONUMENT.map, 60); exact('map-overlay', drawn('map-overlay', 'arrow')[0], CAMERA, MONUMENT.map); if (part < 6) return;
  show([LAMP.map, BASIN.map]); await pull('map-overlay', LAMP.map, BASIN.map, 60); exact('map-overlay', drawn('map-overlay', 'arrow')[1], LAMP.map, BASIN.map); zoomed(4)(); await pull('image', LAMP.photo, BASIN.photo, 60); exact('image', drawn('image', 'arrow')[0], LAMP.photo, BASIN.photo); win.setMapMode('sun'); win.handleSunClick(win.L.latLng(LAMP.map)); set('sunDate', '2018-11-03'); set('sunTime', '15:46'); set('sunUtcOffset', '-3'); set('shadowBearing', degrees(1)); win.findSunCandidates(); if (part < 7) { win.addExhibit('map'); return; }
  win.GeolocatorReport.set({ claim: CLAIM, conclusion: CONCLUSION, confidence: 'Probable', limits: LIMITS });
}
const openPhoto = async () => { give('#imageUpload', await file('samples/plaza-de-mayo.jpg', NAME, 'image/jpeg')); await until(() => K().photos.length); };
const CLAIM = 'The file name says: Plaza de Mayo, Buenos Aires, 3 November 2018, 15:46:44.', CONCLUSION = 'Taken from an upper floor of the Cabildo, looking east over the square. Only there does the lamp stand between the monument and the flagpole.', LIMITS = 'The date comes from the file name alone. The shadow fits the hour, to about half an hour. The camera may have stood a few metres to the left or right.';
async function write(e, words) { e = $(e); e.focus({ preventScroll: true }); for (let i = way.quick || way.still ? words.length : 1; i <= words.length; i++) { e.textContent = words.slice(0, i); e.dispatchEvent(new win.InputEvent('input', { bubbles: true })); await sleep(12); } } // into a text that can be edited in place
const field = (label) => `#reportPage [aria-label="${label}"]`, wrote = (label) => ({ at: field(label), any: () => $(field(label)).textContent.trim().length > 2 });

let first = 1, lost; // the zoom at which the whole photo fits, and whether the place search left the map where it was
const hits = () => all('.leaflet-control-geocoder-alternatives li').filter(seen), found = () => $('.found-place'), square = () => { const { map } = K(); $('.leaflet-control-geocoder').classList.remove('leaflet-control-geocoder-options-error'); $('.leaflet-control-geocoder-error')?.classList.remove('leaflet-control-geocoder-error'); if (lost = map.distance(map.getCenter(), MONUMENT.map) > 1500) map.setView(MONUMENT.map, 15, { animate: false }); };
const zoomed = (x) => () => { K().frame([x > 3 ? 455 : 445, x > 3 ? 412 : 402], first * x); }; // the middle of the square, this much larger

export default [
  // ---------------------------------------------------------------- 1
  { part: 'Open the photo', enter: () => until(() => K()), t: 'Click <b>Choose photos</b> and open the photo.', h: 'It shows the Plaza de Mayo in Buenos Aires, where mothers of people who were made to disappear have marched since 1977. The example puts the file in for you. It stays on this device.', at: '.no-image .btn', instead: true, run: openPhoto, done: () => K().photos.length },
  { t: 'Look for things that can also be seen from above.', h: 'A white monument with a flagpole behind it, lawns with a round basin, lamps, a pink palace at the far end. Paths, basins and buildings stay where they are for years. Tents and people do not.', at: '#imageViewer', look: true },
  { t: 'Read the name of the file.', h: 'It names the square and ends in 20181103 154644. Phones write 3 November 2018, 15:46:44 like that. Names can be changed, so the place and the time are claims that have to be checked.', at: '#layersPanel', look: true, after: () => { $('#layersPanel').open = false; } }, // folded, so that the photo gets more room
  { t: 'These are the ways to test a place.', h: 'This example uses Draw and Sun. Places, Street level and Road angles ask map servers what is around a spot. Line of sight is for hills. Under Layers you can join several photos into one.', at: '#mapControls', look: true },
  { t: 'Click <b>Hide panel</b>.', h: 'Now there is room for the map and the photo.', at: '#panelToggle', skip: () => !seen($('#panelToggle')), done: () => $('#panelToggle').textContent.trim() !== 'Hide panel' },

  // ---------------------------------------------------------------- 2
  { part: 'Find the place', enter: () => begin(2), t: 'Type <b>Plaza de Mayo, Buenos Aires</b>.', h: 'Only these words go to OpenStreetMap’s place search, not the photo. If you have no name, search for what a shop sign or a road sign says.', at: '.leaflet-control-geocoder-form input', text: 'Plaza de Mayo, Buenos Aires' },
  { t: 'Click the magnifying glass.', h: '', at: '.leaflet-control-geocoder-icon', done: () => hits().length || found() || $('.leaflet-control-geocoder-error'), slow: 'The place search is slow to answer.', most: 16000 },
  { t: 'Click the first result.', h: 'The second one is the underground station with the same name.', at: () => hits()[0], skip: () => !hits().length, run: () => { const r = hits()[0].getBoundingClientRect(); clickAt([r.left + 40, r.top + r.height / 2], hits()[0]); }, done: found },
  { t: 'Click <b>Remove this pin</b>.', h: 'It stands in the middle of the square and covers what you want to see.', at: named('Remove this pin'), skip: () => !found() },
  { t: 'Click <b>Satellite</b>.', h: () => `${lost ? 'The place search did not answer, so the example has moved the map there. ' : ''}The pictures from above are by Esri. How old they are differs from place to place. Google’s are often newer, but Google then sees which area you look at.`, at: '#layerSatellite', before: square },
  { t: 'Click <b>+</b> on the map twice.', h: '', at: '.leaflet-control-zoom-in', many: true, run: async () => { $('.leaflet-control-zoom-in').click(); await calm(); await sleep(300); $('.leaflet-control-zoom-in').click(); }, done: () => K().map.getZoom() >= 17, after: calm },
  { t: 'Compare the map with the photo.', h: 'The monument stands in the middle, as a small white spot. Lawns with a round basin lie on both sides, and the palace is on the right, in the east. In the photo it is at the far end, so the camera looked east.', at: '.map-panel', look: true },
  { t: 'Type <b>90</b> beside <b>Top</b>.', h: '90° is east. With the east at the top, left and right on the map are the same as in the photo.', at: '.compass-val input', text: '90', after: () => show([ENDS[0], FLAG.map], 18) },
  { t: 'Now the map lies like the photo.', h: 'One basin is on the left, the other on the right, and the palace lies further up. So the camera stood at the bottom end of the square.', at: '.map-panel', look: true, free: true },

  // ---------------------------------------------------------------- 3
  { part: 'Match what you see', enter: () => begin(3), t: 'Click <b>Draw</b>.', h: 'Only in this mode does the map take marks. The tools under the photo then work on the photo and on the map.', at: '#drawMode', before: () => show([ENDS[0], FLAG.map], 18) },
  { t: 'Click the circle with the <b>1</b>, the last of the tools.', h: 'It is called Match. It puts the same number on one thing in the photo and on the map.', at: tool('match') },
  { t: 'Click <b>+</b> on the photo twice.', h: 'On a large photo a pin gets closer to its spot.', at: '.photo-zoom .btn', many: true, before: () => { win.resetImageZoom(); first = K().zoom; }, run: async () => { $('.photo-zoom .btn').click(); await sleep(300); $('.photo-zoom .btn').click(); }, done: () => K().zoom > 2 * first, after: zoomed(2.25) },
  pin('image', '1', MONUMENT.photo, 'Click the foot of the white monument.', 'Always mark where a thing meets the ground. Seen from above, the foot is in the right place. The top leans to one side.'),
  pin('map-overlay', '1', MONUMENT.map, 'Click the same monument on the map.', 'It is the white spot in the middle of the round place.'),
  next,
  pin('image', '2', LAMP.photo, 'Click the foot of the lamp to the right of it.', 'It stands at the corner of the right lawn.'),
  pin('map-overlay', '2', LAMP.map, 'Click the same lamp on the map.', 'From above you see a thin line: the shadow of the lamp. The foot is where the shadow begins.'),
  next,
  pin('image', '3', FLAG.photo, 'Click the foot of the flagpole.', 'It stands behind the monument, a little to the right.'),
  pin('map-overlay', '3', FLAG.map, 'Click the flagpole on the map.', 'Look for things that do not fit as well. One thing that cannot be there is enough to rule a place out.'),

  // ---------------------------------------------------------------- 4
  { part: 'Find the camera', enter: () => begin(4), t: 'Look at the three pins in the photo.', h: 'The lamp (2) stands between the monument (1) and the flagpole (3). A few steps to the left or right it would not. That gives away where the camera was.', at: '#imageViewer', look: true, before: zoomed(2.25) },
  { t: 'Click <b>Line</b>.', h: '', at: tool('line') },
  stroke('map-overlay', 'line', 0, MONUMENT.map, ENDS[0], 'Drag from the monument through the lamp and on to the building.', 'From everywhere on this line, the lamp stands right in front of the monument.'),
  stroke('map-overlay', 'line', 1, FLAG.map, ENDS[1], 'Now drag from the flagpole through the lamp.', 'From everywhere on this line, the lamp hides the flagpole.'),
  { t: 'Click <b>Map</b> to see what the building is.', h: 'In the photo the lamp stands between the two. So the camera was between the two lines.', at: '#layerMap', before: () => show([ENDS[0], ENDS[1], LAMP.map], 18) },
  { t: 'Click <b>Satellite</b> again.', h: 'It is the <b>Cabildo</b>, the old town hall. The photo looks down on the square, so the camera was on an upper floor.', at: '#layerSatellite' },
  { t: 'Click the circle with the <b>1</b> again.', h: '', at: tool('match') },
  { t: 'Click <b>Camera</b>.', h: 'This pin is called C. The report and the case take the camera’s position from it.', at: '#matchCamera' },
  pin('map-overlay', 'C', CAMERA, 'Click between the lines, at the front of the building.', () => `The gap is about ${Math.round(K().map.distance(...front()))} m wide there. Always say how exact a spot is.`, { before: () => show([ENDS[0], ENDS[1], LAMP.map]) }),
  { t: 'Click the arrow.', h: 'On the map an arrow measures its length and its direction.', at: tool('arrow') },
  stroke('map-overlay', 'arrow', 0, CAMERA, MONUMENT.map, 'Drag from C to the monument.', '', { before: () => show([CAMERA, FLAG.map], 18) }),
  { t: () => `The camera looked toward ${degrees(0)}°.`, h: () => `The arrow reads ${says(0)}. Stand at C and look up the map: basin, monument, lamp, flagpole, basin. In the photo they come in the same order from left to right.`, at: '.map-panel', look: true },
  { t: 'Click <b>Add map to report</b>.', h: 'The report collects pictures while you work.', at: '.map-report-btn', done: () => win.GeolocatorReport.get().exhibits.length, slow: 'The map is being drawn again, larger.' },

  // ---------------------------------------------------------------- 5
  { part: 'Check the time', enter: () => begin(5), t: 'Look at where the light comes from.', h: 'The front of the palace faces the camera, so it faces west. It is in the sun: it was afternoon. The lamp throws a shadow to the right, a short dark mark on the lawn.', at: '#imageViewer', look: true, before: zoomed(4) },
  stroke('image', 'arrow', 0, LAMP.photo, BASIN.photo, 'Drag from the foot of the lamp through its shadow.', 'The mark on the lawn is the shadow of the lamp’s head. Go on in the same direction: the arrow ends at the left end of the basin.', { before: () => { zoomed(4)(); if (K().tool !== 'arrow') win.selectTool('arrow'); } }),
  stroke('map-overlay', 'arrow', 1, LAMP.map, BASIN.map, 'Draw the same arrow on the map.', 'From the foot of the lamp to the left end of the basin. Do not measure shadows in the satellite picture. It was taken on another day.', { before: () => show([LAMP.map, BASIN.map]) }),
  { t: 'Click <b>Sun</b>.', h: () => `The arrow on the map reads ${says(1)}. So the shadow pointed toward ${degrees(1)}°, a little south of east.`, at: '#sunMode', done: () => K().mode === 'sun' },
  { t: 'Click the foot of the lamp on the map.', h: 'The sun stands differently in every place, so the tool needs a spot.', at: '#map', before: () => show([LAMP.map, BASIN.map]), spot: () => K().onMap(LAMP.map), run: () => clickAt(K().onMap(LAMP.map), $('#map')), done: () => K().sun },
  { t: 'Set the date to <b>3 November 2018</b>.', h: 'This is the date in the file name.', at: '#sunDate', before: whole('#sunDate'), text: '11032018', run: () => set('sunDate', '2018-11-03'), done: () => $('#sunDate').value === '2018-11-03' },
  { t: 'Set the local time to <b>15:46</b>.', h: 'On a 12-hour clock that is 03:46 PM.', at: '#sunTime', before: whole('#sunTime'), text: '0346PM', run: () => set('sunTime', '15:46'), done: () => $('#sunTime').value === '15:46' },
  { t: 'Type <b>-3</b> for the hours.', h: () => 'The tool guesses the hours from the map. Argentina’s clocks are 3 hours behind UTC, all year. Always look this up: one hour too many turns the shadows by 10° or more.', at: '#sunUtcOffset', text: '-3' },
  { t: 'Compare the dark line with your arrow.', h: () => `At 15:46 shadows pointed toward ${shadowNow()}°. Your arrow says ${degrees(1)}°. That is ${Math.abs(shadowNow() - degrees(1))}° apart.`, at: '.map-panel', look: true },
  { t: () => `Type <b>${degrees(1)}</b> as the shadow bearing.`, h: 'Now the other way round: which time does the shadow itself give?', at: '#shadowBearing', get text() { return degrees(1); } },
  { t: 'Click <b>Find times</b>.', h: '', at: named('Find times'), done: () => $('#sunCandidates').childElementCount },
  { t: () => `The shadow says ${times()[2]}, the file name 15:46.`, h: () => `That is ${gap()} minutes apart. In this photo one pixel more or less turns the shadow by about 3°, or 15 minutes. So the hour fits, and the minute cannot be checked. At noon the shadow would point south, in the morning west.`, at: '#sunCandidates', look: true },
  { t: 'A shadow tests a time, not a date.', h: () => `Under <b>More options</b> the whole year can be searched. This shadow fits ${days()} days of 2018, at much the same hour. The date needs other proof: the weather, posters, other photos of that day.`, at: '#sunToolsPanel', look: true, free: true },
  { t: 'Click <b>Add this check to the report</b>.', h: 'The picture takes the numbers with it.', at: named('Add this check to the report'), done: () => win.GeolocatorReport.get().exhibits.some(e => /SunCalc/.test(e.source)), slow: 'The map is being drawn again, larger.' },

  // ---------------------------------------------------------------- 6
  { part: 'Write the report', enter: () => begin(6), t: () => `Click <b>${$('#photoFigureBtn').textContent}</b>.`, h: 'It takes the photo as you see it now, with the pins and the arrow. The fingerprint of the file goes with it.', at: '#photoFigureBtn', before: zoomed(2.25), done: () => win.GeolocatorReport.get().exhibits.some(e => /SHA-256/.test(e.source)) },
  { t: 'Click <b>Report</b>.', h: 'The pictures you added are in it already.', at: named('Report'), done: () => !$('#reportView').hidden },
  { t: 'Write what is being checked.', h: 'Say what is claimed, and by whom or what.', ...wrote('What is being checked: the photo or video, where it came from, and what is claimed about where it was taken'), text: CLAIM, run: () => write(field('What is being checked: the photo or video, where it came from, and what is claimed about where it was taken'), CLAIM) },
  { t: 'Write your conclusion.', h: 'The place first, then the main reason.', ...wrote('Where it was taken, and the main reasons'), text: CONCLUSION, run: () => write(field('Where it was taken, and the main reasons'), CONCLUSION) },
  { t: 'Choose <b>Confidence: probable</b>.', h: 'The place is well matched. Nobody else has checked it yet, and the date rests on the file name alone.', at: '#reportPage .confidence', pick: 'Probable' },
  { t: 'Click <b>Draft from this project</b>.', h: 'It writes down what you compared, and with which maps. Read it, and change what is not right.', at: named('Draft from this project'), done: () => win.GeolocatorReport.get().methodology },
  { t: 'Write down the limits.', h: 'Say what is not proved, and what could change the conclusion. That makes a report easier to trust.', ...wrote('What this does not establish, and what could change the conclusion'), text: LIMITS, run: () => write(field('What this does not establish, and what could change the conclusion'), LIMITS) },
  { t: 'Look through the pictures and the list of matches.', h: 'Say under each picture what it shows, and beside each match why it fits. <b>Print or save as PDF</b>, at the top, makes the finished report.', at: '.report-figures', look: true, free: true },
  { t: 'Click <b>Back to the workbench</b>.', h: '', at: named('Back to the workbench'), done: () => $('#reportView').hidden },

  // ---------------------------------------------------------------- 7
  { part: 'Save it', enter: () => begin(7), t: 'Open the <b>Project</b> menu.', h: '', at: '#projectMenu summary', done: () => $('#projectMenu').open },
  { t: '<b>Save the project to a file</b> keeps everything together.', h: 'The file holds the photo, the pins, the arrows and the report. A colleague can open it and check each step. It contains the photo, so store it as safely as the photo.', at: () => $('#projectMenu > :not(summary)'), look: true, free: true, after: () => { $('#projectMenu').open = false; } },
  ...toCase('The camera’s position comes first, then the middle of the map and the three matches.')
];

export const end = { t: 'That is how the photo was placed and its hour checked.', h: 'Now take a photo of your own. Start with what stands still: buildings, roads, poles, hills. For a photo with hills, look at the example of Skyline Finder.' };
