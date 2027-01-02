// The hospital in Chernihiv: from the photo to the camera's spot, on to the four buildings in 3D, and to a car and a person in
// front of them. Every mark, every corner and both of these are those of the finished example
// (standpoint/samples/hospital.standpoint.json), so it ends with the same numbers. What the models say about the two other
// pictures comes along (standpoint/samples/answers.json, made by standpoint/tests/record.cjs).
import { win, $, until, sleep, named, drag, give, file, way, toCase } from '../tool.js';
import { unpack } from '../../standpoint/objects.js';

const J = await (await fetch('../standpoint/samples/hospital.standpoint.json')).json(), SAID = await (await fetch('../standpoint/samples/answers.json')).json(), K = () => win.kitLearn, PIC = { id: '16062', date: '2018-08-23', fine: .31, within: 10.3, by: 'Maxar' };
const open = async (change) => { await until(() => K()?.open); await K().open(new win.File([JSON.stringify({ ...J, ...change })], 'hospital.standpoint.json')); await until(() => !K().busy && K().map, 15000); };
const from = (id, q) => { const r = $(id).getBoundingClientRect(); return [r.left + q[0], r.top + q[1]]; }, inPhoto = (p) => from('#pp', K().photo.at(p)), fromAbove = (m) => from('#mp', K().map.at(m)); // where a spot is on the screen
const button = (d) => () => $(`#does [data-do="${d}"]`), idle = () => until(() => !K().busy, 20000), ring = () => { const a = K().A?.area; return a ? `${(2 * a.long).toFixed(1)} × ${(2 * a.short).toFixed(1)} m` : ''; };
const clear = (m) => { const p = fromAbove(m), on = (e, d) => { const b = e?.getBoundingClientRect(); return !!b?.width && p[0] > b.left - d && p[0] < b.right + d && p[1] > b.top - d && p[1] < b.bottom + d; }; return on($('#mp'), -26) && !['.tl', '.br', '#cut'].some(q => on($(`#mp ${q}`), 14)); }; // whether a spot on the map can be pressed
const reach = async (m) => { if (way.quick) return; const rest = () => until(() => !K().map.map.isMoving(), 3000); await rest(); if (!clear(m)) { K().map.fit([...K().S.pins.filter(q => q.m).map(q => q.m), m], false, undefined, 1.2, K().map.view().z); await sleep(100); await rest(); } }; // in a large window the tool goes so close that the next spot can lie outside
const place = async () => { await until(() => K().map, 15000); if (K().S.sky !== PIC.id || K().S.base !== 'satellite') K().setBase('satellite', PIC); };
const sure = (v) => J.pins.map(q => ({ ...q, sure: v }));

// ---------------------------------------------------------------- the marks: [in the photo, why there, from above, what to look for, why on the ground or higher up]
const MARKS = [
  ['the bend of the kerb beside the driveway, at the right edge', 'A kerb lies on the ground and can be seen from above. That makes it a good start.', 'the same bend of the kerb', 'The small picture in the corner shows what you marked. Afterwards both pictures come closer, so that you can check it.', 'A kerb lies on the ground. The tool asks because satellites look down at an angle: whatever is high up is shifted in their pictures.'],
  ['the right end of the farthest stripe of the crossing that is still whole', 'Road markings are the best spots of all: flat, sharp, and easy to see from above.', 'the same end of the same stripe', 'In a row of equal things, count from one end. A mark on the wrong stripe can go unnoticed.', 'Paint on the road is on the ground.'],
  ['the left end of the same stripe', 'Below the third concrete flower box.', 'the left end of that stripe', 'Seen from the photographer, left is towards the bottom left of the satellite picture here.', 'Again the ground.'],
  ['the right end of the stripe that runs over the manhole cover', 'It is close to the camera, the others are far off. Marks near and far tell more than marks side by side.', 'the twelfth stripe, counted from the one before', 'It lies in the shade of the trees, but it can still be made out.', 'On the ground.'],
  ['the left end of the next stripe, nearer to you', 'It lies far to the left. Marks should be spread over the whole photo.', 'the left end of the thirteenth stripe', 'In the shade as well.', 'On the ground.'],
  ['the front corner of the low roof on the right, above the sign with 114', 'Now the building. The foot of its walls is hidden behind ramps and rubble, so take corners of its roofs.', 'the same corner of the roof, beside the driveway', 'The low roof in front of the main building, on its right side.', 'The corner of a roof is higher up. How far the picture shifts it, the tool works out from the other marks.'],
  ['the left end of the same roof, its corner farther back', 'Above the blue sign. The roof has a bevelled end there, with two corners.', 'the same corner of the bevelled end', 'The two corners lie only two metres apart.', 'A roof again.'],
  ['the other corner of the bevelled end, nearer to you', 'It is the one to the right of the blue sign.', 'the same corner', 'Two metres beside the one before.', 'A roof again.'],
  ['the front corner of the middle roof, on its right', 'Left of the stairs, where the next low roof begins.', 'the right front corner of the middle roof', 'The stairs lie between the two low roofs.', 'A roof again.'],
  ['the corner behind it, beside the glass entrance', 'The same roof, but farther back.', 'the rear right corner of the middle roof', 'Close to the wall of the main building.', 'A roof again.'],
  ['the front corner of the roof on the left, behind the tree', 'The third low roof. Its right corner can be seen through the branches.', 'the right front corner of the left roof', 'The third low roof, on the left.', 'A roof again.'],
  ['the highest corner of the main building, at the top right', 'Marks high up in the photo help as well.', 'the front corner of the main roof, beside the driveway', 'The big bluish roof.', 'It is a roof too.'],
  ['the right upper corner of the part with the gable', 'It stands out above the second entrance, left of the middle.', 'the same corner at the front edge of the main roof', 'Where the front of the building steps forward.', 'Higher up.'],
  ['its left upper corner', 'The last mark.', 'the left corner of the same part', 'A few metres farther left.', 'Higher up.']
];
const LEVEL = { 7: 6, 8: 6, 9: 6, 10: 6, 11: 6, 14: 13 }; // the marks that are level with an earlier one
const WHY = { 7: 'Both are corners of one flat roof, so they are at the same height. Each time you can say so, the ring gets smaller.', 8: 'All three belong to one flat roof.', 9: 'The low roofs were built to one height: the same rows of brick run along all of them.', 10: 'The same low roof.', 11: 'The third low roof has that height too.', 12: 'The main building is much higher than the low roofs. If you are not sure, say so: that is never wrong.', 13: 'It is lower than the highest corner and higher than the low roofs.', 14: 'Left and right end of one straight edge.' };

const mark = (q, i) => {
  const [photo, why, above, look, high] = MARKS[i], n = q.n, count = `Mark ${n} of ${MARKS.length}`, mine = () => K().S.pins.find(o => o.n === n), to = (d) => ({ at: button(d), done: () => K().asked !== n || d === 'at:own' && K().up === n, count });
  return [
    { count, t: `Click the spot in the photo: <b>${photo}</b>.`, h: why, at: '#pp', also: ['#pp .br'], spot: () => inPhoto(q.p), before: place, run: () => K().onPhoto(...q.p, q.z), done: () => !!mine()?.p },
    { count, t: `Now from above: <b>${above}</b>.`, h: look, at: '#mp', also: ['#mp .br'], before: () => reach(q.m), spot: () => fromAbove(q.m), run: () => { K().onMap(q.m, false); mine().mz = q.mz; }, done: () => !!mine()?.m },
    q.hidden ? { t: 'It is not on the ground. Click <b>No, higher up</b>.', h: high, ...to('at:own') } : { t: 'Click <b>Yes, on the ground</b>.', h: high, ...to('at:ground'), after: idle },
    q.hidden && n > 6 && { skip: () => K().asked !== n, ...(LEVEL[n] ? { t: `Click <b>Same as mark ${LEVEL[n]}</b>${n > 7 && n < 12 ? ' and its neighbours' : ''}.`, ...to(`at:${LEVEL[n]}`) } : { t: 'Click <b>No, or not sure</b>.', ...to('at:own'), done: () => K().asked !== n }), h: WHY[n], after: idle }
  ].filter(Boolean);
};
const pause = { // what to notice after a mark
  4: { t: () => `A first answer: the camera stood somewhere within ${ring()}.`, h: 'From the fourth mark on the tool works out the camera anew each time. The dashed frame in the photo shows where one more mark would help most, but elsewhere is fine too. The satellite picture has turned, so that it lies like the photo.', at: '.say', look: true },
  6: { t: () => `With six marks the <b>red ring</b> appears: ${ring()}.`, h: 'The camera stood somewhere inside it. Watch how it shrinks with every good mark. You know how it goes now: do the others too, or press “Play” and watch.', at: '#mp', look: true, before: () => sleep(way.quick ? 0 : 700) },
  10: { t: () => `Now the tool is content: ${ring()}, <b>medium</b> sure.`, h: 'It shows the result as soon as there are eight marks and the ring is short enough. Four more marks make it a little smaller, and they check each other.', at: '.say', look: true }
};

// ---------------------------------------------------------------- what the photo cuts off or does not show: a car, and whoever took the photo
const [CAR, WHO] = J.objects, [carFile, whoFile] = [CAR, WHO].map(o => J.shapes[o.shape].name), ROUGH = [31.3393161, 51.5072348], HOLD = [[52, 42], [978, 510]], BODY = [[110, 50], [420, 825]]; // ROUGH: a little too far along the road. The boxes are those with which the models were asked
const scene = async (objects) => { await open({ objects, pins: sure(true), eye: true }); await idle(); button('scene')().click(); await until(() => K().mode === 'scene', 8000); };
const most = ([a, b, c, d], [[e, f], [g, h]]) => { const s = Math.max(0, Math.min(c, g) - Math.max(a, e)) * Math.max(0, Math.min(d, h) - Math.max(b, f)); return s > .5 * ((c - a) * (d - b) + (g - e) * (h - f) - s); }; // these two boxes hold nearly the same
const said = async (what, { taps, frame, line }, pic) => { // what the models said about the two other pictures. It counts for these very files and for what the steps ask, so everything else goes to the models, also when people look around on their own
  await until(() => !pic || pic.sha, 5000); const s = J.shapes[CAR.shape], is = (o) => pic?.sha === J.shapes[o.shape].sha, asked = (box) => !way.alone || !taps?.length && most(frame, box);
  return is(CAR) && what === 'outline' && asked(HOLD) ? SAID.outline : is(CAR) && what === 'shape' && `${line}` === `${SAID.outline}` ? { ...s, ...unpack(s) } : is(WHO) && what === 'pose' && asked(BODY) ? SAID.pose : undefined;
};
const picture = async (url, name) => { K().said = said; give('#ofile', await file(`samples/${url}`, name, 'image/jpeg')); };
const item = () => K().item, inOther = (p) => from('#op', K().side.at(p)), grip = (id, box) => { const r = $(`${box} .h[data-id="${id}"]`)?.getBoundingClientRect(); return r && [r.left + r.width / 2, r.top + r.height / 2]; }, apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const around = ([a, b], done) => ({ at: '#op', also: ['#op .br'], spot: () => inOther(a), to: () => inOther(b), run() { return drag(this.spot(), this.to, $('#op')); }, done });
const aimed = (turn) => { const c = grip('put', '#mp'), r = apart(c, grip('turn', '#mp')), a = turn - (K().map.view().turn + 90) * Math.PI / 180; return [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]; }; // where the round arrow is once it points there
const near = async (high, size, q = K().stands(K().S.objects.at(-1)).m.q) => { K().three.near([q[0], q[1], high], size); await sleep(way.quick ? 0 : 1900); }; // a closer look at the last one, or at another place
const street = async (m) => { if (way.quick) return; const rest = () => until(() => !K().map.map.isMoving(), 3000); await rest(); if (K().map.view().z < 16.8 || !clear(m)) { K().map.go(m, 17.3); await sleep(100); await rest(); } }; // in a small window the map is so far out that neither the kerb nor the red ring can be made out, and after the car it is so close that the camera lies outside
const label = (k, v, t, h) => { const at = () => [...win.document.querySelectorAll(`[data-${k}]`)].at(-1); return { t, h, at, ring: () => k === 'why' ? at().closest('td') : at(), text: v, any: true }; }, whole = (i) => ({ at: `#size${i}`, ring: `.size:has(#size${i})` }); // a size, ringed with its name
const car = [
  { part: 'Add a car', enter: () => scene([]), t: 'Click <b>Add an object</b>.', h: 'A dark car stands at the left edge of the photo. In 3D it is missing so far.', at: button('object'), done: () => !!item() },
  { t: 'This is its rear. The rest of it is <b>cut off</b>.', h: 'The badge, the lamps and the spoiler say which model it is: a VW Tiguan of the first series. If all of it were in the photo, you would drag a box around it now, and the tool would work out by itself where it stood and how large it was.', at: '#pp', look: true, async before() { const b = $('#pp'); if (way.quick) return; K().photo.show([60, 745], Math.min(b.clientWidth / 190, b.clientHeight / 150, 3)); await sleep(600); } },
  { t: 'Click <b>It is missing or cut off here</b>.', h: 'Too little of this car can be seen for that. But since you know the model, you can add all of it.', at: button('away'), done: () => !!item()?.away, after: () => K().photo.fit() },
  { t: 'Click <b>Open a photo</b> and choose a picture of the same model.', h: 'A ready-made SUV would do as well, and with the sizes from the data sheet it is even closer to the real one. But a photo works for anything, so that is what you see here. Best is one from a corner, with nothing in front of it. The example puts one in, by M 93, CC BY 2.0.', at: button('from:other'), instead: true, run: () => picture('tiguan.jpg', carFile), done: () => !!item()?.other },
  { t: 'Drag a <b>box around the car</b>.', h: 'Hold and pull from one ring to the other, so that all of it lies inside. A model then looks for its edge.', ...around(HOLD, () => item()?.other?.line?.length > 2), before: () => sleep(way.quick ? 0 : 500) },
  { t: 'Does the blue line follow the car? Click <b>Yes</b>.', h: 'A click adds what is missing, or takes away what is too much. A second model then makes a 3D shape out of the picture. With your own pictures both are loaded once, 275 MB, and can take a few minutes. What they said about this picture comes with the example.', at: button('lined'), done: () => !!item()?.shape },
  { t: 'Where did it stand? Click <b>beside the kerb</b>, on the far side of the road.', h: 'The model gives the shape and nothing else, and the sides that the picture does not show are made up. Where the car stood is for you to say. Roughly is enough for now.', at: '#mp', also: ['#mp .br'], before: () => street(ROUGH), spot: () => fromAbove(ROUGH), run: () => K().onMap(ROUGH, false), done: () => !!item()?.put },
  ...[['length', '4.43', 'It is in the data sheets of this model. As long as nothing is typed, the tool takes the size of an ordinary car, and says so.'], ['width', '1.81', 'Without the mirrors.'], ['height', '1.7', 'A size that you leave out follows from the others.']].map(([what, text, h], i) => ({ t: `Type its ${what}: <b>${text}</b>.`, h, ...whole(i), text })),
  { t: 'Drag the <b>round arrow</b>, until the car stands along the road.', h: 'It was parked at the kerb, with its rear to the right.', at: '#mp', also: ['#mp .br'], before: () => until(() => !K().map.map.isMoving(), 3000), spot: () => grip('turn', '#mp'), to: () => aimed(CAR.put.turn), run() { return drag(this.spot(), this.to, $('#mp .h[data-id="turn"]')); }, done: () => Math.cos(item().put.turn - CAR.put.turn) > .99, after() { item().put.turn = CAR.put.turn; K().refresh(); } },
  { t: 'Now the photo: drag the <b>cross</b>, until the broken line lies on the car.', h: 'The line is the edge of the 3D car as this camera would see it. The car stood where the line fits its roof, its side and its wheel in the photo.', at: '#pp', also: ['#pp .br'], async before() { const b = $('#pp'); K().photo.show([0, 745], Math.min(b.clientWidth / 400, b.clientHeight / 150, 3)); await sleep(way.quick ? 0 : 600); }, spot: () => grip('put', '#pp'), to: () => inPhoto(K().street(CAR.put.at)), run() { return drag(this.spot(), this.to, $('#pp')); }, done: () => apart(grip('put', '#pp'), inPhoto(K().street(CAR.put.at))) < 8, after() { item().put.at = [...CAR.put.at]; K().refresh(); } },
  { t: 'Click <b>Yes, keep it</b>.', h: 'The line fits now. That is only possible because the camera is known. With a wrong place or a wrong size the line would miss the car.', at: button('placed'), done: () => !item() },
  { t: 'The car stands in the scene, in <b>orange</b>.', h: 'Orange means: put there by hand. The photo shows only the rear, so that the rest looked like this is an assumption. Drag to see it from all sides.', at: '#mp', look: true, free: true, before: () => near(1.5, 3.7) },
  label('object', CAR.name, `Give it a name: <b>${CAR.name}</b>.`, 'In the table below.'),
  label('why', CAR.why, `And say why it stands there: <b>${CAR.why}</b>.`, 'The camera cannot vouch for it, so you have to. Your reason is in the table, the picture sheet and the 3D file.')
];
const person = [
  { part: 'Add a person', enter: () => scene([CAR]), t: 'Nobody is in the photo. But <b>somebody took it</b>.', h: 'You know where: inside the red ring. And the camera was 1.5 to 3.4 m above the marked ground, so most likely they stood and did not kneel.', at: '#mp', look: true, free: true, before: () => near(-.5, 5.6, K().A.p) },
  { t: 'Click <b>Add a person</b>.', h: 'If somebody is in the photo, you drag a box around them right there. Their joints and the camera then say where they were, how tall they are and in which pose.', at: button('person'), done: () => !!item()?.who },
  { t: 'Click <b>They are not in this photo</b>.', h: 'Then you say where they were, and in which pose.', at: button('away'), done: () => !!item()?.away },
  { t: 'Click <b>Open a photo of the pose</b>, and choose a picture of somebody in the same pose.', h: 'Or you take one of the little pictures, such as “Hands at the face”, and bend its arms and legs yourself. For the photo anybody will do, because only the pose is taken from it. The example puts in somebody who takes a photo, by Ben Salter, CC BY 2.0.', at: button('from:other'), instead: true, run: () => picture('taking-a-photo.jpg', whoFile), done: () => !!item()?.other },
  { t: 'Drag a <b>box around them</b>, from head to feet.', h: 'Close around them, and nobody else in it. A model then looks for the joints.', ...around(BODY, () => !!item()?.other?.pose), before: () => sleep(way.quick ? 0 : 500) },
  { t: 'Is every joint in the right place? Click <b>Yes</b>.', h: 'Dark blue is their left side, light blue their right. A joint that is wrong can be dragged. This model is small and comes with the tool. Here too, what it said about the picture is brought along.', at: button('joints'), done: () => !!item()?.other?.ok },
  { t: 'Click <b>They stand, sit or kneel</b>.', h: 'The model cannot tell whether somebody stands or lies. You can.', at: button('rests:no'), slow: 'Working out the figure.', done: () => !!item()?.shape },
  { t: 'Where did they stand? Click the <b>middle of the red ring</b>.', h: 'That is the most likely spot of the camera.', at: '#mp', also: ['#mp .br'], before: () => street(WHO.put.at), spot: () => fromAbove(WHO.put.at), run: () => K().onMap(WHO.put.at, false), done: () => !!item()?.put },
  { t: '<b>How tall</b> they were, nobody knows. So leave it.', h: 'The tool takes an ordinary adult, 1.70 m, and the table says that this is assumed. Whoever stands where the camera was looks the same way as the camera. The round arrow would turn them.', ...whole(0), look: true },
  { t: 'Click <b>Yes, keep it</b>.', h: 'For them there is no broken line in the photo, since no camera sees the one who holds it.', at: button('placed'), done: () => !item() },
  { t: 'The <b>photographer</b> stands under the camera.', h: 'A plain figure, the same for everybody. It shows a place and a pose, not who it was. The camera floats a little above them, because its height is not known exactly.', at: '#mp', look: true, free: true, before: () => near(1.2, 2.6) },
  label('object', WHO.name, `Give them a name: <b>${WHO.name}</b>.`, 'In the table below.'),
  label('why', WHO.why, `And why are they there? <b>${WHO.why}</b>.`, 'That is known here. In other cases it may be what a witness said, or another photo.'),
  { t: 'What was <b>measured</b> and what was <b>put there by hand</b> stay apart.', h: 'Neither the car nor the photographer changes the camera or the heights. Both are marked as put there by hand in everything that you save, and a case does not take them as findings.', at: '#out .sec:has([data-object])', look: true }
];

// ---------------------------------------------------------------- the buildings: [name, what to go around, its top edge, what to drag, why it is a building of its own]
const HOUSES = [
  ['Main building', 'the big bluish roof, which has the shape of a T', 'the long upper edge of the main building', 'It has ten corners. Walls that show beside a roof do not belong to it.'],
  ['Right wing', 'the low roof on the right, beside the driveway', 'the upper edge of the low right wing', 'It is much lower than the main building, so it counts as a building of its own.'],
  ['Middle wing', 'the low roof in the middle', 'the upper edge of the low middle wing', 'The stairs lie between it and the right wing.'],
  ['Left wing', 'the low roof on the left', 'the upper edge of the low left wing, behind the tree', 'The last one. Four corners are enough.']
];
const house = (b, i) => {
  const [name, what, edge, why] = HOUSES[i], count = `Building ${i + 1} of 4: ${name.toLowerCase()}`, d = () => K().draft, tops = Object.entries(b.tops), near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const square = (k) => { const h = $(`#pp .h[data-id="top${k}"]`)?.getBoundingClientRect(); return h && [h.left + h.width / 2, h.top + h.height / 2]; };
  return [
    { count, t: 'Click <b>Add a building</b>.', h: i ? 'The next part of the hospital.' : 'Each part of the hospital with a height of its own is outlined on its own. There are four.', at: button('build'), done: () => !!d() },
    { count, t: () => `Click the corners of <b>${what}</b>, one after the other: ${d()?.ring.length || 0} of ${b.ring.length}.`, h: i ? why : `${why} The example moves the map so that you see all of it.`, at: '#mp', also: ['#mp .br'], many: true, async before() { K().map.fit(b.ring, way.quick); if (!way.quick) await sleep(700); }, spot: () => d().ring.length < b.ring.length && fromAbove(b.ring[d().ring.length]), done: () => d()?.ring.length >= b.ring.length,
      async run(own) { do { const q = b.ring[d().ring.length]; if (!own) await way.point(fromAbove(q)); K().onMap(q, false); d().mz = b.mz; } while (!own && d().ring.length < b.ring.length); } },
    { count, t: 'Click <b>That is all of it</b>.', h: 'The outline closes. A click on the first corner does the same.', at: button('shut'), done: () => !!d()?.shut },
    { count, t: `Click <b>${edge}</b> in the photo.`, h: 'Where the building is on the ground is known from above. How high it is follows from where its top edge is in the photo.', at: '#pp', also: ['#pp .br'], spot: () => inPhoto(b.spot), run: () => K().onPhoto(...b.spot, 1), done: () => !!d()?.spot },
    ...tops.map(([k, p], j) => ({ count, t: j ? 'Drag the <b>other corner</b> into place too.' : 'Drag the <b>yellow square</b> onto the corner of the roof.', h: j ? 'The building moves along.' : i ? 'In the photo you can see exactly where the corner is.' : 'The yellow lines show the building as the camera would see it. They are a little off, because an outline from above is never quite exact.', at: '#pp', also: ['#pp .br'],
      async before() { const { left, top } = $('#pp').getBoundingClientRect(), h = square(k), q = K().photo.to(h[0] - left, h[1] - top); if (!way.quick) { K().photo.show([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], Math.max(1.2, Math.min(4, 80 / near(p, q)))); await sleep(600); } }, spot: () => square(k), to: () => inPhoto(p), // so close that one can see how far off it is
      run() { return drag(this.spot(), this.to, $('#pp')); }, done: () => { const q = d()?.tops?.[k]; return q && near(inPhoto(q), inPhoto(p)) < 9; }, after() { d().tops = { ...d().tops, [k]: p }; K().photo.fit(); K().refresh(); } })),
    { count, t: 'Click <b>Yes, show it in 3D</b>.', h: () => { const t = K().tall(d()); return `The yellow lines follow the building now. ${t ? `Its top is ${t.h.toFixed(1)} m above the ground, somewhere between ${t.r[0].toFixed(1)} and ${t.r[2].toFixed(1)} m.` : ''}`; }, at: button('kept'), done: () => K().S.built.some(o => o.n === b.n) && !d(), after() { if (i) K().S.built.find(o => o.n === b.n).name = name; K().refresh(); } },
    !i && { count, t: 'Give it a name: <b>Main building</b>.', h: 'The photo now covers its walls. The names of the others are filled in for you.', at: `[data-house="${b.n}"]`, text: name }
  ].filter(Boolean);
};

const POST = { a: [1307, 845], b: [1318, 317] }, STRIPE = { a: [832, 879], b: [1206, 903.5] }; // the lamp post in front of the hospital, and one stripe of the crossing
const measure = (kind, name, { a, b }, [first, then], [t, h]) => [
  { t: `Click <b>${kind === 'height' ? 'A height' : 'A distance'}</b>.`, h, at: button(`add:${kind}`), done: () => K().adding?.kind === kind },
  { t: `Click <b>${first}</b>.`, h: 'What is measured has to touch the ground there.', at: '#pp', also: ['#pp .br'], spot: () => inPhoto(a), run: () => K().onPhoto(...a, 1), done: () => !!K().adding?.a },
  { t: `Click <b>${then}</b>.`, at: '#pp', also: ['#pp .br'], spot: () => inPhoto(b), run: () => K().onPhoto(...b, 1), done: () => !K().adding && K().S.things.some(o => o.kind === kind), after() { K().S.things.at(-1).name = name; K().refresh(); } },
  { t, h: () => { const s = $('#say')?.childNodes[0]?.textContent.trim(), r = /Between .+? m\b/.exec($('#say')?.textContent)?.[0]; return `${s || ''} ${r ? `${r}.` : ''} Every answer comes with such a range. It gets much smaller if you know the height of one thing in the photo and type it in below.`; }, at: '.say', look: true }
];

export default [
  { part: 'Find the place', t: 'Click <b>Choose a file</b> and open the photo.', h: 'It shows the regional hospital in Chernihiv, Ukraine, which was hit by artillery fire on 3 March 2022. The photo was taken on 11 April 2022. Where did the photographer stand? The example puts the file in for you.', at: '#pick', instead: true, run: () => open({ pins: [], built: [], objects: [], view: null, base: 'map', sky: 'now' }), done: () => K()?.map && !$('#find').hidden },
  { t: 'Type <b>51.5074, 31.3392</b>.', h: 'You need to know roughly where the photo was taken. Here its description names the hospital. The name of a place, an address or coordinates all work.', at: '#find input', text: '51.5074, 31.3392' },
  { t: 'Click <b>Find</b>.', at: '#find button', done: () => K().map.view().z > 16 && Math.abs(K().map.view().c[1] - 51.5074) < .01 },
  { t: 'This is the place. Click <b>Yes, show it from above</b>.', h: 'A satellite picture shows what a map leaves out: kerbs, road markings, the shape of every roof.', at: button('above'), done: () => K().S.base === 'satellite' },
  { t: 'Click the <b>date</b> above the satellite picture.', h: 'It says when the picture was taken. Esri, who publishes it, keeps others as well: sharper and coarser ones, older and newer ones.', at: '#when', done: () => !$('#found').hidden },
  { t: 'Choose <b>23 Aug 2018</b>.', h: 'Fewer metres a pixel is sharper, and here this is the sharpest. It was taken before the attack, but kerbs, crossing and roofs are where they were.', at: named(/^23 Aug 2018/, '#found button'), slow: 'Esri’s archive takes a moment to answer.', done: () => $('#found').hidden && /23 Aug.*2018/.test($('#when').textContent), after: place },

  { part: 'Mark the same spots', enter: () => open({ pins: [], built: [], objects: [], view: { c: J.origin, z: 18 } }), t: 'Now the heart of it: find the <b>same spots</b> in both pictures.', h: 'Every spot that you mark in the photo and from above narrows down where the camera stood. Good ones are small, sharp and on the ground. The hospital took fourteen.', at: '.panes', look: true, before: place },
  ...J.pins.flatMap((q, i) => [...mark(q, i), pause[q.n] && { count: `After mark ${q.n}`, ...pause[q.n] }].filter(Boolean)),

  { part: 'Read the answer', enter: () => open({ built: [], objects: [] }), t: () => `The camera stood inside the <b>red ring</b>: ${ring()}.`, h: 'The two red lines show what the photo covers. The tool did the calculation 300 times, each time with the marks moved a little. The small dots are the answers, and the ring holds 95 in 100 of them.', at: '#mp', look: true, before: idle },
  { t: 'Below are the <b>numbers</b>, each with its range.', h: 'The best spot as coordinates, the direction the camera faced, how high it was held, and its lens. The satellite picture as a whole can lie up to 10 m off, so the coordinates can too.', at: '#out .nums', look: true },
  { t: 'How sure is it? <b>Medium</b>.', h: 'Low, medium and high compare the size of the ring with the distance to the marks. For high, the ring has to be smaller still and a second person has to get the same answer without seeing yours.', at: '#sure', look: true },

  { part: 'Check it twice', enter: () => open({ built: [], objects: [] }), t: 'Click <b>Check it by eye</b>.', h: 'A good fit is no proof yet, so look for yourself.', at: button('lay'), before: idle, done: () => K().lays !== null },
  { t: 'The photo now lies <b>on the satellite picture</b>.', h: 'Look at the crossing and the kerbs: they continue from one picture into the other. Walls are smeared outwards, because they stand up. Zoom in or move it if you like.', at: '#mp', look: true, free: true },
  { t: 'Click <b>Take the photo off</b>.', h: 'Without it you see what lies underneath. Switching between the two shows even small shifts.', at: button('flip'), done: () => K().lays === false },
  { t: 'Kerbs and stripes line up. Click <b>Yes</b>.', h: 'Less than a metre off is fine near the camera. With No, the tool leads you through the marks to find the wrong one.', at: button('laid:yes'), done: () => K().lays === null },
  { t: 'Click <b>Check the marks</b>.', h: 'The second check: look at every mark again from close by, in both pictures.', at: button('round'), done: () => !!K().round },
  { t: () => `Is it the same spot in both pictures? Click <b>Yes</b>${K().round ? `: mark ${K().round}` : ''}.`, h: 'The one that fits worst comes first. With “Not sure” a mark counts less and the ring may grow, which is more honest than a guess.', at: button('next'), many: true, done: () => !K().round && !K().S.pins.some(q => q.sure === null), after: idle,
    async run() { while (K().round) { const n = K().round; if (!way.quick) await sleep(650); button('next')()?.click(); await until(() => K().round !== n, 3000); } } },
  { t: 'Both checks are done.', h: 'If somebody else has time: “Second person” further down hides your answer and lets them mark the spots again.', at: '.say', look: true },

  { part: 'Rebuild it in 3D', enter: () => open({ built: [], objects: [], pins: sure(true), eye: true }), t: 'Click <b>3D scene</b>.', h: 'Where the camera stood is known, so the photo can be put back into the place.', at: button('scene'), before: idle, done: () => K().mode === 'scene' },
  { t: 'The photo lies on the ground. The <b>buildings</b> are still missing.', h: 'Drag to turn it, use the wheel or two fingers to zoom. Grey is what the photo does not show. Nothing is made up.', at: '#mp', look: true, free: true, before: () => sleep(way.quick ? 0 : 2600) },
  ...J.built.flatMap(house),
  { t: 'That is the <b>hospital</b>. Drag to turn it.', h: 'All four parts, as high as the photo shows them. Trees and people are painted flat on what lies behind them, and sky shows on the walls that are gone. Under <b>Save</b> there is also a picture of this view.', at: '#mp', look: true, free: true },
  { t: 'Click <b>From the camera</b>.', h: 'This is the view from the spot that was worked out.', at: '#eye', done: () => K().three.own },
  { t: 'It looks like the photo. That <b>proves nothing</b>.', h: 'The photo was laid on the scene from exactly here, so it always fits from here. What counts are the marks and the two checks.', at: '#mp', look: true, free: true, before: () => sleep(way.quick ? 0 : 1900), after: () => K().three.over() },
  { t: 'Below are the <b>heights</b>, with their ranges.', h: 'The main building is about 16.6 m high, the three wings about 6.5 m. Names can be changed, and “Change” opens an outline again.', at: '#out .sec:has([data-house])', look: true },

  ...car,
  ...person,

  { part: 'Measure something', enter: () => open({}), t: 'Click <b>Measure</b>.', h: 'Whatever stands on the ground or lies on it can be measured in the photo.', at: button('measure'), done: () => K().mode === 'measure', async before() { if (K().mode === 'scene') button('marks')()?.click(); await idle(); } },
  ...measure('distance', 'Width of the crossing', STRIPE, ['one end of a stripe of the crossing', 'its other end'], ['That is how <b>wide the crossing</b> is.', 'First a distance on the ground.']),
  ...measure('height', 'Lamp post', POST, ['the foot of the lamp post', 'its top, where the arm with the lamp begins'], ['That is how <b>high the lamp post</b> is.', 'Now something that stands upright.']),

  { part: 'Save it', enter: () => open({}), t: 'Click <b>Save</b>.', h: 'Nothing has left your device so far, and nothing is kept unless you save it.', at: button('save'), async before() { if (K().mode !== 'match') button('marks')()?.click(); await idle(); }, done: () => /want to save/.test($('#say').textContent) },
  { t: 'Choose what you need. Each one is a file.', h: '<b>Picture sheet</b>: everything on one page, for a report. <b>Table</b>: every number with its range. <b>3D model</b>: opens in Blender. <b>Project</b>: photo and marks, to go on later or to hand over.', at: '#does', look: true, free: true },
  ...toCase('The camera’s spot comes first, then what was measured, each with its range.')
];
export const end = { t: 'That is how the hospital was done.', h: 'Now take a photo of your own, or a film: there you choose one picture first. Look for eight spots that you can see in both pictures, on the ground if possible, near and far, left and right. The tool tells you the next step each time.' };
