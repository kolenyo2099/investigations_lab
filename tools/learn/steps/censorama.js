// A newsreel from 1956 about the war in Algeria. Nobody is hurt in it, so it shows both sides of the tool: who stays visible, and what is
// covered by mistake. What the models found in this film was saved once and comes with the example (censorama/example.js).
import { $, all, win, until, sleep, seen, put, give, file, toCase } from '../tool.js';

const FILM = 'newsreel-1956.mp4', SMOKE = 16.34, FIRE = 12.02, DEBRIS = 20.02; // in the middle of a picture, there are 25 a second
const NOTE1 = 'Four soldiers walk through smoke. Nobody is hurt.', NOTE2 = 'Fire and smoke in a field. No people.';
const video = () => $('#src'), ready = () => win.kitLearn?.ready(), number = () => +($('#headline b')?.textContent || 0), notes = () => all('#notes li'), phone = () => seen($('.side-flip')), box = (id) => () => $(id).closest('label');
const stop = () => { if ($('#play').textContent === 'Pause') $('#play').click(); };
const go = async (t) => { stop(); if (Math.abs(video().currentTime - t) > .001) put('#seek', t); await sleep(60); await until(ready, 20000); }, at = (t) => () => Math.abs(video().currentTime - t) < .02 && ready();
const pick = (s) => { const e = $(s); if (!e.checked) e.click(); }, tick = (s, on) => { if ($(s).checked !== on) $(s).click(); };
const along = (id, v) => () => { const e = $(id), r = e.getBoundingClientRect(); return [r.left + 8 + (r.width - 16) * (v - e.min) / (e.max - e.min), r.top + r.height / 2]; }; // the place of a value on a slider
const film = () => $('.stage').scrollIntoView({ block: 'center' }), STAND = '#poses input[value=standing]', CLEAR = '#care input[value=lighter]', CAREFUL = '#care input[value=careful]', MOST = '#who input[value=most]';

const all87 = () => $('#prog').value === 1 && !$('#watchBtn').disabled;
const add = async () => { give('#file', await file(`../same-same/samples/${FILM}`, FILM, 'video/mp4')); await until(() => !$('#scr-check').hidden, 8000); };
const opened = async () => { await until(() => win.kitLearn); await add(); await until(all87, 60000); $('#watchBtn').click(); await until(ready, 30000); }; // the parts begin as the ones before leave the tool
const calm = async () => { await opened(); tick('#mute', true); tick('#blurAll', false); await go(SMOKE); };
const everyone = async () => { await calm(); $('#changeWho').click(); pick(MOST); await sleep(100); await until(all87, 60000); $('#watchBtn').click(); await until(ready, 30000); };
const note = async (t, text) => { await go(t); put('#noteText', text); $('#noteForm button').click(); }, noted = async () => { await calm(); await note(FIRE, NOTE2); await note(SMOKE, NOTE1); };
const panel = (open) => ({ t: `Click <b>${open ? 'Viewing settings' : 'Hide viewing settings'}</b>.`, h: open ? 'On a small screen the settings are behind this button.' : 'Then you see the picture again.', at: '.side-flip', skip: () => !phone() || seen($('.side')) === open, done: () => seen($('.side')) === open });

export default [
  { part: 'Open the film', t: 'First read what the tool <b>cannot do</b>.', h: 'It can miss somebody who is hurt, and it does not look for blood or injuries on their own. So you see less, but not nothing.', at: '.imp-side .note', look: true },
  { t: 'Click <b>Choose a video</b>.', h: 'The example opens part of a newsreel from 1956 about the war in Algeria, 21 seconds long. It shows soldiers on a road, fire, smoke and debris. Nobody is hurt in it.', at: '#pick', instead: true, before: () => until(() => win.kitLearn), run: add, done: () => !$('#scr-check').hidden },
  { t: 'The tool goes through the <b>whole film</b> before you watch.', h: 'With your own video, this needs Chrome or Edge on a computer and about 260 MB of models, loaded once. A minute of film can take a minute or longer. In this example, what the models found is already there.', at: '#checks', look: true },
  { t: 'Here you choose <b>who is covered</b>.', h: 'At first these are only people who look hurt or dead. Everyone else stays visible, so that you can follow what happens. We begin with that.', at: '#who', look: true },
  { before: () => until(all87, 60000), t: 'Click <b>Start watching</b>.', at: '#watchBtn', done: () => !$('#scr-work').hidden },

  { part: 'Watch it blurred first', enter: opened, before: () => until(ready, 20000), t: 'The film opens <b>blurred</b>.', h: 'You see what happens, but no details. The blur also hides somebody whom the models have missed. Leave it on until you know what is coming.', at: '.stage', look: true },
  panel(true),
  { t: 'Click <b>Mute the sound</b>.', h: 'Sounds can be harder to bear than pictures. Begin without them. In this film you would hear a speaker.', at: box('#mute'), done: () => $('#mute').checked },
  { t: 'Look at <b>Show in greyscale</b> too.', h: 'It takes the colors away, also the red of blood. This film has none, so nothing changes here.', at: box('#gray'), look: true, free: true },
  panel(false),
  { t: 'Click <b>Play</b>.', h: 'Watch the whole film once like this. It takes 21 seconds.', at: '#play', done: () => !video().paused || video().ended },
  { t: 'When do you see <b>people</b>, and when <b>fire or smoke</b>?', h: 'Remember the times at which you want to look closely. You can stop with Pause whenever you like.', at: '.stage', also: ['#play', '#seek'], look: true, free: true },
  { t: 'Click the line at <b>0:16</b>.', h: 'This is how you jump to a moment. People come through the smoke here.', at: '#seek', before: () => { stop(); film(); }, spot: along('#seek', SMOKE), run: () => go(SMOKE), done: at(SMOKE) },
  panel(true),
  { t: 'Take the tick off <b>Blur the whole picture</b>.', h: 'Now you know what is coming. Take the blur away only where you have to see more. The key B does the same.', at: box('#blurAll'), done: () => !$('#blurAll').checked && ready() },
  panel(false),
  { t: 'The soldiers are <b>not covered</b>.', h: 'The models did not see anyone hurt here, and that is right. You can see where they walk and what they carry. Their faces are visible too, so this is no way to make people anonymous.', at: '.stage', look: true },

  { part: 'See where it is wrong', enter: calm, before: async () => { await go(FIRE); film(); }, t: 'Here it covers <b>fire</b>. Nobody is in this picture.', h: 'The careful setting covers whatever might be somebody hurt. It is wrong quite often: in about two of five test pictures in which nobody was hurt, it covered something.', at: '.stage', look: true },
  panel(true),
  { t: 'Click <b>Cover only the people who clearly look hurt</b>.', at: () => $(CLEAR).closest('label'), done: () => $(CLEAR).checked && ready() },
  panel(false),
  { before: () => until(ready, 20000), t: 'The cover is <b>gone</b>.', h: 'You see more now, but there is a price. In the tests this setting covered 122 of 135 people who were hurt, the careful one 127.', at: '.stage', look: true },
  panel(true),
  { t: 'Go back to <b>Cover anyone who might be hurt</b>.', h: 'Begin every film that you do not know with this one.', at: () => $(CAREFUL).closest('label'), done: () => $(CAREFUL).checked && ready() },

  { part: 'Cover everyone', enter: calm, t: 'You can also cover <b>everyone</b>. Open the settings for it.', h: 'Do this when a missed person would harm you, or when you cannot tell what is in the film.', at: () => phone() && !seen($('.side')) ? $('.side-flip') : $('#changeWho'), look: true },
  panel(true),
  { t: 'Click <b>Change who is covered</b>.', at: '#changeWho', done: () => !$('#scr-check').hidden },
  { t: 'Click <b>Everyone, apart from some postures</b>.', h: 'The tool goes through the film again, because it now looks for all people.', at: () => $(MOST).closest('label'), done: () => $(MOST).checked },
  { before: () => until(all87, 60000), t: 'Click <b>Start watching</b>.', at: '#watchBtn', done: () => !$('#scr-work').hidden },
  { before: async () => { await go(SMOKE); film(); }, t: 'The soldiers are <b>still visible</b>.', h: 'Standing and walking people are left out at first, if the models are very sure of it. That can be changed.', at: '.stage', look: true },
  panel(true),
  { t: 'Tick <b>Standing or walking</b>.', at: () => $(STAND).closest('label'), done: () => $(STAND).checked && ready() },
  panel(false),
  { before: () => until(ready, 20000), t: 'Now they are <b>covered</b>.', h: () => `The covers follow the outlines of the people. The tool counts ${number()}, but take that as a rough guide: it can count somebody twice, or miss somebody.`, at: '.stage', look: true },
  { before: async () => { await go(DEBRIS); film(); }, t: 'And here it covers <b>debris</b>.', h: 'Nobody is in this picture either. This way of covering is the safer one, and it hides more that is not a person.', at: '.stage', look: true },

  { part: 'Write notes', enter: calm, before: async () => { await go(SMOKE); }, t: `Write what happens here: <b>${NOTE1}</b>`, h: 'With notes a colleague knows what is coming, or need not watch the film at all. Write what can be seen, how many people, and whether anybody is hurt.', at: '#noteText', text: NOTE1, any: true },
  { t: 'Click <b>Add the note</b>.', at: '#noteForm button', done: () => notes().length > 0 },
  { t: 'Click the line at <b>0:12</b>.', h: 'Moments without people are worth a note too.', at: '#seek', before: film, spot: along('#seek', FIRE), run: () => go(FIRE), done: at(FIRE) },
  { t: `Write: <b>${NOTE2}</b>`, h: 'What burns there cannot be made out, so the note does not guess.', at: '#noteText', text: NOTE2, any: true },
  { t: 'Click <b>Add the note</b>.', at: '#noteForm button', done: () => notes().length > 1 },
  { t: 'Click the time <b>0:16</b> in your notes.', h: 'It takes you back to that picture. Compare the note with what you see.', at: () => all('#notes li button').find(b => b.textContent === '0:16'), done: at(SMOKE) },

  { part: 'Save it', enter: noted, t: 'This button saves the notes as <b>a table</b>.', h: 'It has the name of the film, the time and your words. Excel can open it. The notes are gone when you close the page, so save them before.', at: '#notesCsv', look: true, free: true },
  { t: 'The film <b>cannot be saved</b> with its covers.', h: 'This tool is only for watching. If you want to publish a film, faces have to be covered with another tool, and a person has to check every moment.', at: '.stage', look: true },
  ...toCase('Every note is offered with its time and its film. No picture goes along.')
];
export const end = { t: 'You know what is in this film, and where the tool was wrong.', h: 'Now try a film of your own that you already know. It shows you what is missed in such pictures. And take breaks: a cover makes a hard film easier, not harmless.' };
