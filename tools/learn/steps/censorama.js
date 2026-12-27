// A newsreel from 1956 about the war in Algeria, watched with the people covered. Nobody is hurt in it. The tool loads its own
// model and masks every picture there and then. The moments were chosen because the result holds for several pictures in a row,
// with scores that are not close to the limits (censorama/README.md), so that it does not hang on one picture or one computer.
import { $, all, win, until, sleep, seen, way, put, give, file, toCase } from '../tool.js';

const FILM = 'newsreel-1956.mp4', SMOKE = 16.34, FIRE = 12.02, MISSED = 6.54, EDGE = 6.42, DEBRIS = 20.02; // in the middle of a picture, there are 25 a second
const NOTE1 = 'Four soldiers walk through smoke. Nobody is hurt.', NOTE2 = 'Fire and smoke in a field. No people.';
const video = () => $('#src'), ready = () => win.kitLearn?.ready(), number = () => +$('#headline b')?.textContent, notes = () => all('#notes li'), phone = () => seen($('.side-flip')), box = (id) => () => $(id).closest('label');
const go = async (t) => { video().pause(); if (Math.abs(video().currentTime - t) > .001) video().currentTime = t; await sleep(60); await until(ready, 20000); }, at = (t) => () => Math.abs(video().currentTime - t) < .02 && ready();
const tick = (id, on) => { if ($(id).checked !== on) $(id).click(); }, slide = async (id, v) => { const e = $(id), a = +e.value; for (let i = 1; i < 8 && !way.quick; i++) { put(e, a + (v - a) * i / 8); await sleep(60); } put(e, v); };
const along = (id, v) => () => { const e = $(id), r = e.getBoundingClientRect(), x = v ?? +e.value; return [r.left + 8 + (r.width - 16) * (x - e.min) / (e.max - e.min), r.top + r.height / 2]; }; // the place of a value on a slider, or where its button is now
const film = () => $('.stage').scrollIntoView({ block: 'center' }); // on a phone the line below it can then be seen as well
const picture = (x, y) => () => { const r = $('#out').getBoundingClientRect(); return [r.left + x * r.width, r.top + y * r.height]; };

const add = async () => { give('#file', await file(`../same-same/samples/${FILM}`, FILM, 'video/mp4')); await until(() => !$('#scr-check').hidden, 8000); }, speed = () => all('#checks .ck').find(e => /ms to mask/.test(e.textContent));
const opened = async () => { await until(() => win.kitLearn, 15000); await add(); await until(() => !$('#watchBtn').disabled, 90000); $('#watchBtn').click(); await until(ready, 30000); }; // the parts begin as the ones before leave the tool
const seenOnce = async () => { await opened(); tick('#mute', true); await go(SMOKE); }, adjusted = async () => { await seenOnce(); put($('#conf'), .1); tick('#blurAll', true); await go(EDGE); };
const note = async (t, text) => { await go(t); put('#noteText', text); $('#noteForm button').click(); }, noted = async () => { await adjusted(); tick('#blurAll', false); await note(FIRE, NOTE2); await note(SMOKE, NOTE1); };
const panel = (open) => ({ t: `Click <b>${open ? 'Detection settings' : 'Hide detection settings'}</b>.`, h: open ? 'On a small screen the settings are behind this button.' : 'Then you see the picture again.', at: '.side-flip', skip: () => !phone() || seen($('.side')) === open, done: () => seen($('.side')) === open });

export default [
  { part: 'Open the film', t: 'First read what the tool <b>cannot do</b>.', h: 'It can miss people, and it does not cover blood or injuries on their own. So you see less, but not nothing. This example shows both: what it covers, and what it misses.', at: '.imp-side .note', look: true },
  { t: 'Click <b>Choose a video</b>.', h: 'The example opens part of a newsreel from 1956 about the war in Algeria, 21 seconds long. It shows soldiers on a road, fire, smoke and debris. Nobody is hurt in it.', at: '#pick', instead: true, before: () => until(() => win.kitLearn, 15000), run: add, done: () => !$('#scr-check').hidden },
  { t: 'The tool checks the film and loads its <b>model</b>.', h: 'That is the program that finds people in a picture. With all that belongs to it, it is 36 MB, loaded once. It runs on your device, and the film is not sent anywhere.', at: '#checks', look: true },
  { t: 'The model is <b>loading</b>.', h: '36 MB can take a while on a slow connection.', at: '#checks', wait: true, skip: () => !!speed(), done: () => !!speed(), slow: 'Loading the model, 36 MB.', most: 90000 },
  { t: 'This line says how <b>fast</b> it goes on your device.', h: () => `One picture takes about ${/[\d.]+ ms/.exec(speed()?.textContent)?.[0]} here. When the tool cannot keep up with the film, it leaves pictures out. It never shows one that it has not masked.`, at: speed, look: true },
  { t: 'Click <b>More options: detection model</b>.', at: '#moreOpts summary', done: () => $('#moreOpts').open },
  { t: 'Here you can choose a <b>larger model</b>.', h: 'YOLO11s is 41 MB and slower. Larger is not always better. On the road in this film it found more people than the small one in 11 of 39 pictures, and fewer in 15. Try both with your own film.', at: '#models', look: true },
  { t: 'Click <b>Start watching</b>.', at: '#watchBtn', done: () => !$('#scr-work').hidden },

  { part: 'Watch it blurred first', enter: opened, before: () => until(ready, 20000), t: 'You only see pictures that are <b>already masked</b>.', h: 'This is the title of the newsreel. Nobody is in it, so nothing is covered. After every jump the screen stays dark until the next picture is masked.', at: '.stage', look: true },
  { t: 'Click <b>Mute</b>.', h: 'Sounds can be harder to bear than pictures. Begin without them. If you need them later, turn them on for that moment only. In this film you would hear a speaker.', at: box('#mute'), done: () => $('#mute').checked },
  { t: 'Click <b>Blur the whole picture</b>.', h: 'Do this first with every film that you do not know. You see what happens, but no details.', at: box('#blurAll'), done: () => $('#blurAll').checked },
  { t: 'Look at <b>Greyscale</b> too.', h: 'It takes the colors away, also the red of blood. This film has none, so nothing changes here. With your own film, turn it on before you start.', at: box('#gray'), look: true, free: true },
  { t: 'Click <b>Play</b>.', h: 'Watch the whole film once like this. It takes 21 seconds.', at: '#play', done: () => !video().paused || video().ended },
  { t: 'When do you see <b>people</b>, and when <b>fire or smoke</b>?', h: 'Remember the times at which you want to look closely. You can stop with Pause whenever you like.', at: '.stage', also: ['#play', '#seek'], look: true, free: true },
  { t: 'Click the line at <b>0:16</b>.', h: 'This is how you jump to a moment. People come through the smoke here.', at: '#seek', before: () => { video().pause(); film(); }, spot: along('#seek', SMOKE), run: () => go(SMOKE), done: at(SMOKE), slow: 'Masking the picture.' },
  { t: 'Take the tick off <b>Blur the whole picture</b>.', h: 'Now you know what is coming. Take the blur away only where you have to see more.', at: box('#blurAll'), done: () => !$('#blurAll').checked && ready() },
  { t: () => `<b>${number()} people</b> are covered in this picture.`, h: 'Soldiers walk through the smoke. You see where they go, but not their faces and bodies. The number says how many the tool found. It does not say how many are there.', at: '.stage', look: true },

  { part: 'Find what it misses', enter: seenOnce, before: async () => { await go(5.02); film(); }, t: 'Move the line slowly from <b>0:05 to 0:07</b>.', h: () => `Soldiers walk along a road here. Is everybody covered? Stop at several pictures, because the covers come and go.${phone() ? '' : ' The arrow keys go on by one picture.'}`, at: '#seek', also: ['.stage'], look: true, free: true },
  { before: () => go(MISSED), t: 'Click the people who are <b>not covered</b>.', h: () => `The tool found ${number() === 1 ? 'one person' : `${number()} people`} here. More soldiers come behind, small and close together. Such people are often missed.`, at: '#out', spot: picture(.725, .27), run: () => {} },
  panel(true),
  { t: 'Drag <b>Confidence</b> to the left end, 0.10.', h: 'The tool works out how sure it is that something is a person. What lies below the value here is not covered. At 0.10 it also covers what it is hardly sure of.', at: '#conf', spot: along('#conf'), to: along('#conf', .1), run: () => slide('#conf', .1), done: () => +$('#conf').value <= .1 },
  panel(false),
  { before: () => until(ready, 20000), t: 'Now the soldiers behind are <b>covered too</b>.', h: () => `The tool counts ${number()} people. Those who walk close together can share one cover, so take the number as a rough guide.`, at: '.stage', look: true },
  { before: () => go(EDGE), t: 'Somebody is <b>still not covered</b>. Click them.', h: 'This is a moment earlier. A soldier walks out of the picture on the left, and only a part of the body is left to see. No value of Confidence covers them here.', at: '#out', spot: picture(.028, .75), run: () => {} },
  { before: () => go(DEBRIS), skip: () => at(DEBRIS)() && !number(), t: 'Here the tool covers <b>debris</b>, not a person.', h: 'Nobody is in this picture. With Confidence at 0.35 nothing is covered here. A low value covers more people, and also more things that are not people.', at: '.stage', look: true },
  panel(true),
  { before: () => go(SMOKE), t: '<b>Mask threshold</b> sets how large each cover is.', h: 'Try it if you like. A lower value helps when a hand or a foot can be seen beside a cover. It also hides more of what is around the person.', at: () => $('#maskT').closest('label'), look: true, free: true },
  { t: '<b>Overlap merge</b> matters in a crowd.', h: 'With a higher value, two people who stand close together are more often covered as two. No values are right for every film, so try them each time.', at: () => $('#iou').closest('label'), look: true, free: true },
  panel(false),
  { before: () => go(EDGE), t: 'Click <b>Blur the whole picture</b>.', h: 'No setting finds everybody. If it would harm you to see somebody whom the tool has missed, leave the blur on.', at: box('#blurAll'), done: () => $('#blurAll').checked && ready() },
  { t: 'The soldier on the left is <b>blurred</b> now.', h: 'The covers stay on top of the blur.', at: '.stage', look: true },

  { part: 'Write notes', enter: adjusted, before: async () => { tick('#blurAll', false); await go(SMOKE); }, t: `Write what happens here: <b>${NOTE1}</b>`, h: 'With notes a colleague knows what is coming, or need not watch the film at all. Write what can be seen, how many people, and whether anybody is hurt.', at: '#noteText', text: NOTE1, any: true },
  { t: 'Click <b>Add the note</b>.', at: '#noteForm button', done: () => notes().length > 0 },
  { t: 'Click the line at <b>0:12</b>.', h: 'Moments without people are worth a note too.', at: '#seek', before: film, spot: along('#seek', FIRE), run: () => go(FIRE), done: at(FIRE), slow: 'Masking the picture.' },
  { t: `Write: <b>${NOTE2}</b>`, h: 'What burns there cannot be made out, so the note does not guess.', at: '#noteText', text: NOTE2, any: true },
  { t: 'Click <b>Add the note</b>.', at: '#noteForm button', done: () => notes().length > 1 },
  { t: 'Click the time <b>0:16</b> in your notes.', h: 'It takes you back to that picture. Compare the note with what you see.', at: () => all('#notes li button').find(b => b.textContent === '0:16'), done: at(SMOKE), slow: 'Masking the picture.' },

  { part: 'Save it', enter: noted, t: 'This button saves the notes as <b>a table</b>.', h: 'It has the name of the film, the time and your words. Excel can open it. The notes are gone when you close the page, so save them before.', at: '#notesCsv', look: true, free: true },
  { t: 'The film <b>cannot be saved</b> with its covers.', h: 'This tool is only for watching. If you want to publish a film, faces have to be covered with another tool, and a person has to check every moment.', at: '.stage', look: true },
  ...toCase('Every note is offered with its time and its film. No picture goes along.')
];
export const end = { t: 'You know what is in this film, and what the tool missed.', h: 'Now try a film of your own that you already know. It shows you what is missed in such pictures. And take breaks: a cover makes a hard film easier, not harmless.' };
