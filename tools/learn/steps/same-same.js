// A newsreel from 1956 that comes back in three posts: compared, then checked by ear and by eye. After that two cameras at one
// event, lined up by sound and corrected by eye. These two are drawn: no free recordings of that kind were found, and in a
// drawing the right answer is known (same-same/samples/make.py). Everything else is worked out by the tool, there and then.
import { $, all, until, sleep, seen, way, put, give, file, toCase } from '../tool.js';

const NEWS = 'newsreel-1956.mp4', CAPTION = 'posted-with-caption.mp4', MIRROR = 'posted-mirrored.mp4', STREET = 'street-same-voice.mp4', NEAR = 'drawn-near.mp4', FAR = 'drawn-far.mp4', POSTS = [NEWS, CAPTION, MIRROR, STREET], CAMERAS = [NEAR, FAR];
const BEFORE = 6.03, FLASH = 6.5, WHEN = '2026-05-01 17:42:10', NOTE = 'Flash in front of the houses'; // the flash is in the pictures of both cameras at 6.5 s on the clock of the near one
const names = () => all('#facts .fname').map(e => e.textContent), has = (l) => l.every(n => names().includes(n)), shown = () => !$('#scr-work').hidden && $('#info')?.children.length > 0, plays = () => $('#playb')?.textContent === 'Pause', quiet = () => { if (plays()) $('#playb').click(); };
const about = (name) => all('.copy, #info section > .link').find(e => $('h4, p', e)?.textContent.includes(name)), on = (name, what) => () => { const e = about(name); return e && $(what, e); }; // its card among the copies, or its line among the matches
const fact = (name, k) => all('dt', about(name)).find(d => d.textContent === k)?.nextElementSibling.textContent || '', line = (name) => $('p', about(name))?.textContent.trim() || '';
const lane = (name) => all('.lane').find(l => $('.n', l)?.textContent === name), track = (name) => () => { const l = lane(name); return l && $('.track', l); }, time = () => +$('.seek').value, spotOn = (name, t) => () => { const r = track(name)().getBoundingClientRect(); return [r.left + t / $('.seek').max * r.width, r.top + r.height / 2]; };

const ready = () => until(() => $('#go').onclick, 15000), add = async (l) => { give('#file', await Promise.all(l.map(n => file(`samples/${n}`, n, 'video/mp4')))); await until(() => has(l) && !/Working out/.test($('#facts').textContent), 15000); };
const open = async (l) => { await ready(); await add(l); $('#go').click(); await until(shown, 40000); };
const lined = async () => { await open(CAMERAS); put('.seek', FLASH); $('[data-shift]', lane(FAR)).click(); for (let i = 0; i < 3; i++) $('[data-by="0.1"]').click(); on(FAR, '[data-mark=right]')().click(); }; // as it is after the part with the two cameras
const noted = async () => { await lined(); put('#when input', WHEN); $('#when button').click(); put('#note input', NOTE); $('#note button').click(); };
const again = (b, done) => async (own) => { do { $(b)?.click(); if (!way.quick) await sleep(420); } while (!own && !done()); }; // the same button until it is right
const groups = (skip = () => false) => ({ t: 'Click <b>Groups</b>.', h: 'On a small screen the list of groups is behind this button.', at: '.side-flip', before: quiet, skip: () => !seen($('.side-flip')) || seen($('#side')) || skip(), done: () => seen($('#side')) });
const flash = () => time() > FLASH - .04, both = () => /by 0\.30 s/.test($('.shift')?.textContent);

export default [
  { part: 'Open the files', t: 'Click <b>Choose files</b> and open the four videos.', h: 'One is part of a newsreel from 1956 about the war in Algeria. The other three were made for this example, as people do when they post a film again. The example puts the files in for you.', at: '#pick', instead: true, before: ready, run: () => add(POSTS), done: () => has(POSTS) },
  { t: 'Every file has a line. Look at its <b>SHA-256</b>.', h: 'It is the fingerprint of a file. All four differ, although some show the same film: a film that was only saved again gets a new one. So fingerprints do not find copies like these.', at: '#facts', look: true },
  { t: 'Now look at <b>Written in the file</b>.', h: 'Phones often write the date, the device and the place into a video. Many websites take that out. Here only the program is left that saved the file last.', at: '#facts td:nth-child(7)', look: true },
  { t: 'Click <b>Compare these files</b>.', h: 'Every file is compared with every other, first by sound, then by picture. The part that looks at pictures is loaded for this, 10 MB, once. Your videos stay on your device.', at: '#go', slow: 'Comparing the files.', done: shown },

  { part: 'Check the match', enter: () => open(POSTS), t: 'The tool put all four files into <b>one group</b>.', h: 'Plain bars are recordings, striped bars are copies. Each bar lies where the file belongs on one shared clock. That is what the tool found. A person has to check it.', at: '#lanes', look: true },
  { t: 'One match rests on <b>sound</b> alone.', h: () => `${line(STREET)} Unrelated files reached at most 6.1 in tests, so these two do share a sound. It says no more than that.`, at: () => about(STREET), look: true },
  { t: 'Turn on your sound and click <b>Listen to both</b>.', h: 'Both files play side by side, from the moment that they share.', at: on(STREET, '[data-both]'), done: plays },
  { t: 'Listen and look. Is this <b>one event</b>?', h: 'The same voice speaks in both. But one shows soldiers on a road in the hills, the other a street with cars and buses. For this example the sound of the newsreel was laid over a film from Paris.', at: '#stage', look: true },
  { t: 'Click <b>This is wrong</b>.', h: 'Two cameras at one event record the same bangs and shouts. Here both have the same speaker, who was added later. A song that many people put on their clips has the same effect.', at: on(STREET, '[data-mark=wrong]'), before: quiet, done: () => shown() && !lane(STREET) },
  { t: 'The street has <b>left the group</b>.', h: 'One recording and two copies of it are left. The match that you refused stays in this list, with “Undo” beside it.', at: () => about(STREET), look: true },
  groups(),
  { t: 'Click <b>No link found: 1 file</b>.', h: 'Files that belong to no group wait here.', at: '[data-group=none]', done: () => !!$('form[data-hand]') },
  { t: 'If you know better, <b>line a file up</b> by hand here.', h: 'No link does not mean that files are unrelated. Loud music, silence or a short overlap can hide one. If two files show the same flash, for example, you can start from there.', at: 'form[data-hand]', look: true },
  groups(),
  { t: 'Click <b>Group 1: 3 files</b>.', h: 'Back to the newsreel and its copies.', at: '[data-group="0"]', done: () => !!$('#stage') },

  { part: 'See what was changed', enter: () => open(POSTS.slice(0, 3)), count: 'Copy 1 of 2', t: 'This is the first <b>copy</b>, in numbers.', h: () => `Time: ${fact(CAPTION, 'Time')}. Picture: ${/\d+%/.exec(fact(CAPTION, 'Picture'))} of it is left. The copy also has fewer pixels and a lower data rate, as files often do after an upload.`, at: () => { const e = about(CAPTION); return e && $('dl', e); }, look: true },
  { count: 'Copy 1 of 2', t: 'And here in <b>pictures</b>.', h: 'Blue is the part that the copy shows: only the middle, in the shape of a phone. Orange is where the two differ: a red bar with words was put on top.', at: on(CAPTION, '.pics'), look: true },
  { count: 'Copy 1 of 2', t: 'Click <b>Watch both</b>.', h: 'See for yourself whether it is the same film all the way. Do the smoke and the camera move alike?', at: on(CAPTION, '[data-both]'), done: plays },
  { count: 'Copy 1 of 2', t: 'Below each file is <b>its own time</b>.', h: () => `The copy begins ${/first ([\d.]+ s)/.exec(fact(CAPTION, 'Time'))?.[1]} into the newsreel. If you write down what happens at 0:02, always say in which file.`, at: '#stage', look: true },
  { count: 'Copy 1 of 2', t: 'If it is the same film, click <b>This is right</b>.', h: 'Your answer is kept with the result. Without it the tool says “Not confirmed yet”.', at: on(CAPTION, '[data-mark=right]'), before: quiet },
  { count: 'Copy 2 of 2', t: 'The second copy is <b>mirrored</b> and plays faster.', h: () => { const [a, n] = fact(MIRROR, 'Points that agree').split(' of '); return `It has other music, so its sound did not help. The tool followed how the pictures change. Then it compared ${n} points in them, and ${a} agree.`; }, at: () => { const e = about(MIRROR); return e && $('dl', e); }, look: true },
  { count: 'Copy 2 of 2', t: 'Click <b>Watch both</b>.', h: 'In a mirrored film all writing is reversed. Here there is none in the picture, so look at other things.', at: on(MIRROR, '[data-both]'), done: plays },
  { count: 'Copy 2 of 2', t: 'Is it the same film, <b>the other way round</b>?', h: () => `Compare the slope of the hill and where the smoke goes. The tool says ${fact(MIRROR, 'Speed')}. It was made 1.15 times as fast, so take such a number as roughly right.`, at: '#stage', look: true },
  { count: 'Copy 2 of 2', t: 'If it is the same film, click <b>This is right</b>.', h: 'With “This is wrong” the file would leave the group.', at: on(MIRROR, '[data-mark=right]'), before: quiet },
  { t: 'Click the <b>beginning</b> of the top bar.', h: 'Now to the question where the film comes from. The fullest file may still have what the copies lost.', at: track(NEWS), spot: spotOn(NEWS, 1), run: () => put('.seek', 1), done: () => time() < 2 && !plays() },
  { t: 'The copies lost the <b>title</b>.', h: '“France Digs In for Total Algerian War”, from Universal-International News. With these words the film can be found: it was shown in May 1956.', at: '#stage', look: true },
  { t: 'The <b>fullest</b> file is not always the original.', h: 'This one was cut too: the whole newsreel is 74 seconds long. The tool compares files. Who filmed it, when, and who posted it first has to be found out in other ways.', at: () => { const e = about(CAPTION); return e && $('.card-h', e.closest('section')); }, look: true },

  { part: 'Line up two cameras', enter: ready, t: 'Click <b>Files</b>.', h: 'The tool also lines up recordings that several people made of one event.', at: '#nav [data-go=files]', skip: () => !$('#scr-files').hidden, done: () => !$('#scr-files').hidden },
  { t: 'Click <b>Choose files</b> and open two cameras.', h: 'These two are drawn. No free recordings of one event by several people were at hand, and in a drawing the right answer is known. Both show a square where something bangs twice.', at: '#pick', instead: true, run: () => add(CAMERAS), done: () => has(CAMERAS) },
  { t: () => `Click <b>${$('#go').textContent}</b>.`, h: () => `Here the tool looks for bangs, steps and voices that are in both.${names().length > 2 ? ' What was compared before is not done again.' : ''}`, at: '#go', slow: 'Comparing the files.', done: shown },
  groups(() => !!about(FAR)),
  { t: 'Click <b>Group 2: 2 files</b>.', h: 'The newsreel is one group, the two cameras are another.', at: '[data-group="1"]', skip: () => !!about(FAR), done: () => !!about(FAR) },
  { t: 'The two cameras were <b>lined up</b> by sound.', h: () => `${line(FAR)} The tool slides one sound along the other until they agree.`, at: () => about(FAR), look: true },
  { t: 'Click <b>Listen to both</b>.', h: 'The cameras look at different houses. What they share is the sound. Listen for the bangs and the bell.', at: on(FAR, '[data-both]'), done: plays },
  { t: 'Click the <b>speaker</b> beside drawn-near.mp4.', h: 'Now you hear only the far camera. The eye beside it hides a picture. With many files it helps to listen to one at a time.', at: () => { const l = lane(NEAR); return l && $('[data-ear]', l); }, done: () => $('[data-ear]', lane(NEAR)).ariaPressed !== 'true' },
  { t: 'Click <b>Pause</b>.', h: 'You heard that it fits. Now check it with your eyes as well.', at: '#playb', skip: () => !plays(), done: () => !plays() },
  { t: 'Click the bar just before the <b>first bang</b>.', h: 'It comes shortly after 0:06.', at: track(NEAR), spot: spotOn(NEAR, BEFORE), run: () => { quiet(); put('.seek', BEFORE); }, done: () => Math.abs(time() - BEFORE) < .02 && !plays() },
  { before: () => $('#stage').scrollIntoView(), t: 'Click <b>Frame ▸</b> until drawn-near.mp4 shows a flash.', h: 'Each click goes on by one picture. A flash can be so short that you see it only this way. Watch both cameras.', at: '[data-act=on]', many: true, run: again('[data-act=on]', flash), done: flash },
  { t: 'The flash came <b>first in the far camera</b>, then in the near one.', h: 'It was one flash, so they are not quite in step. Light arrives at once, but sound needs about 0.3 s for 100 m. A camera farther away hears the bang late, and the match by sound is off by that much.', at: '#stage', look: true },
  { t: 'Click the <b>arrows</b> beside drawn-far.mp4.', h: 'With them you shift a file by hand.', at: () => { const l = lane(FAR); return l && $('[data-shift]', l); }, done: () => !!$('.shift') },
  { t: 'Click <b>+0.1 s</b> until both show the flash.', h: 'The other files stay as they are. “+1 frame” is for the last bit.', at: '[data-by="0.1"]', many: true, run: again('[data-by="0.1"]', both), done: both },
  { t: 'Now <b>both</b> show the flash.', h: 'Shifted by 0.30 s. That tells you something about the place too: the far camera stood about 100 m farther from the bang than the near one.', at: '#stage', look: true },
  { t: 'Click <b>This is right</b>.', h: 'You heard the same sounds, and you saw the same flash.', at: on(FAR, '[data-mark=right]'), before: quiet },

  { part: 'Note the moment', enter: lined, t: `Type <b>${WHEN}</b>.`, h: 'Do you know when one moment happened? A clock in the picture, a message or a call may tell you. Then every file gets real times. This one is invented, like the square.', at: '#when input', text: WHEN },
  { t: 'Click <b>Set</b>.', at: '#when button', done: () => !!$('#real').textContent },
  { t: 'Below the bars are <b>real times</b> now.', h: 'They are only as good as the clock that they come from. Write down which one it was.', at: '#lanes', look: true },
  { t: `Write what happens here: <b>${NOTE}</b>.`, h: 'Only what can be seen or heard, not what it may mean.', at: '#note input', text: NOTE, any: true },
  { t: 'Click <b>Add this moment</b>.', at: '#note button', done: () => !!$('[data-moment]') },
  { t: 'The moment has its place in <b>every file</b>.', h: () => `${$('#moments .hint')?.textContent}. Dotted lines mark it in the bars. A click on its time takes you back to it.`, at: '#moments', look: true },

  { part: 'Save it', enter: noted, t: 'This button makes a <b>picture sheet</b>.', h: 'It shows every file at this moment, each with its name, its own time and its fingerprint. That is useful in a report.', at: '[data-act=sheet]', look: true, free: true },
  groups(),
  { t: 'This one saves <b>the table</b>.', h: 'It has a line for every file: fingerprint, group, start, what a copy shows of the fuller file, and whether a person said that the match is right.', at: '[data-act=csv]', look: true, free: true },
  ...toCase('The tool offers what the open group shows: here the moment and the match. For the two copies, open Group 1 first.')
];
export const end = { t: 'That is how files are compared.', h: 'Now take your own: one film from several websites, or several films of one event. Listen and look before you accept a match, and note what you did.' };
