// One camera films the same car park three times within five minutes: which cars leave? First one film, in which everybody can
// count, to find the right setting. Then the other two, one car followed through all three, and proof of what is gone. What the
// models said about these films is brought along (videologue/samples/answers.json). The tool does everything else there and then.
import { win, $, until, sleep, seen, way, put, give, drag, file, toCase } from '../tool.js';

const [F1, F2, F3] = [1, 2, 3].map(n => `car-park-${n}.mp4`), LOW = .25, GONE = [345, 100, 475, 360]; // the place by the lift in film 3, as in tests/record.cjs
const LEAVING = 'Blue car, leaving', EMPTY = 'Empty place by the lift', SILVER = 'Light silver car', LEFT = 'Cars that left', WHY = 'Same place in films 1 and 2. In film 3 that place is empty, and a car of the same color and shape is driving.', NOTE = 'Empty for the whole film. The dark red car stood here in films 1 and 2.';
const things = () => win.kitLearn?.all() || [], shown = (s) => $(s) && !$(s).hidden;
const at = (film, x, y, t) => () => things().find(k => k.film === film && !k.hand && k.seen.some(s => s.t0 <= t && t <= s.t1 && s.box[0] < x && x < s.box[2] && s.box[1] < y && y < s.box[3])); // what the tool found at this place and time
const BLUE = at(F1, 692, 165, 1), SILVER1 = at(F1, 896, 150, 1), SILVER2 = at(F2, 896, 150, 1), SILVER3 = at(F3, 565, 316, 6.5), RED2 = at(F2, 413, 287, 1), BLUE2 = at(F2, 1199, 380, 0), WALKER = [at(F2, 1199, 280, 1), at(F2, 1162, 265, 2)], PLACE = () => things().find(k => k.hand && k.film === F3);
const tile = (k, what) => () => { const e = k(); return e && $(`#t-grid [data-id="${e.id}"] ${what}`); }, pic = (k) => tile(k, '.im'), tick = (k) => tile(k, '.tick'), open = (title) => () => $('#dlg').open && !!$('#d-view') && (!title || $('#dlg-t').textContent === title);
const video = (name) => [...$('#f-video').options].find(o => o.textContent === name)?.value, spot = (x, y) => () => { const r = $('#mark-draw').getBoundingClientRect(); return [r.left + x / 1280 * r.width, r.top + y / 720 * r.height]; };
const megabytes = () => /(\d+) MB/.exec($('#dl-note')?.textContent)?.[1] || 150;

// How the tool gets to where a part begins
const ready = () => until(() => win.kitLearn), low = (v) => { $('#look [name=faces]').checked = false; put('#look [name=min]', v); }, answer = (ask, value, button) => { const own = win[ask]; win[ask] = () => value; $(button).click(); win[ask] = own; }; // the browser's own windows cannot be shown in a step, so the example answers this one question
const read = async (films) => { give('#file', await Promise.all(films.map(n => file(`samples/${n}`, n, 'video/mp4')))); await until(() => shown('#scr-review'), 60000); }, list = () => $('#rev-go').click();
const calm = async () => { await sleep(80); win.document.activeElement?.blur(); }; // the tool marks what has the focus, which somebody who clicks would not see
const fresh = async () => { await ready(); answer('confirm', true, '#wipe'); await until(() => shown('#scr-import') && !things().length, 5000); };
const first = async (v) => { await fresh(); low(v); await read([F1]); list(); }, cars = () => { if (seen($('.side-flip')) && !seen($('#side'))) $('.side-flip').click(); const i = $('#f-labels input[value=person]'); if (i?.checked) i.click(); return calm(); }; // as the parts before leave it
const all3 = async () => { await fresh(); low(LOW); await read([F1, F2, F3]); list(); await cars(); };
const right = (k) => { pic(k)().click(); $('[data-d=confirmed]').click(); }, checked = async () => { await all3(); right(BLUE2); put('#d-own', LEAVING); $('#d-own').dispatchEvent(new win.Event('change', { bubbles: true })); $('#dlg [data-close]').click(); await calm(); };
const toStart = async () => { put('#mark-at', 0); await until(() => { const v = $('#mark-view video'); return v?.readyState >= 2 && !v.seeking && v.currentTime < .01; }, 8000); };
const documented = async () => { await checked(); right(RED2); $('#dlg [data-close]').click(); $('#t-mark').click(); put('#mark-f [name=video]', video(F3)); await until(() => $('#mark-view video')?.readyState >= 2, 8000); await toStart(); await drag(spot(...GONE)(), spot(...GONE.slice(2)), $('#mark-draw')); put('#mark-f [name=label]', EMPTY); $('#mark-save').click(); await until(PLACE, 20000); $('#mark [data-close]').click(); await calm(); };

const LIST = () => $(seen($('.side-flip')) ? '#t-grid' : '#t-head'); // on a phone the pictures are not on the same screen as the line above them
const filters = (skip = () => false) => ({ t: 'Click <b>Filters and options</b>.', h: 'On a small screen the settings are behind this button.', at: '.side-flip', skip: () => !seen($('.side-flip')) || seen($('#side')) || skip(), done: () => seen($('#side')) });
const whole = (name) => name.replaceAll('-', '‑') /* a file name on one line */, film = (name, h, more) => Object.defineProperty({ t: `Choose <b>${whole(name)}</b> under “Video”.`, h, at: '#f-video', ...more }, 'pick', { get: () => /^All/.test(name) ? '' : video(name) }), view = (name, id, h) => ({ t: `Click <b>${name}</b>.`, h, at: `#views [data-view=${id}]`, done: () => $(`#views [data-view=${id}]`).ariaPressed === 'true' });
const found = (h) => ({ t: 'Click <b>See what was found</b>.', h, at: '#rev-go', done: () => shown('#scr-work') }), choose = (k, count, h) => ({ count, t: 'Tick <b>this picture</b>.', h, at: tick(k), done: () => $('input', tick(k)()).checked });

export default [
  { part: 'Try one film', enter: fresh, t: 'Click <b>Change what it looks for</b>.', h: 'Three short films show the same car park within five minutes. Which cars leave? The tool makes a list of what is in a film. First choose what should be in the list.', at: '#look-go' },
  { t: 'Untick <b>Faces</b>.', h: 'The question is about cars, and about people near them. What you do not need makes the list longer. You can search again for something else later.', at: () => $('#look [name=faces]').closest('label'), done: () => !$('#look [name=faces]').checked },
  { t: 'Your own words work too: <b>Something you describe</b>.', h: 'For what is not in these lists, you can type up to five short descriptions in English, such as “watchtower” or “yellow bus”. That needs one more model, and every description makes the search slower.', at: () => $('#look [name=described]').closest('label'), look: true },
  { t: 'Leave <b>weapons and victims</b> off, unless you need them.', h: 'These two are often wrong, and nobody has tested them on footage from investigations. What they find stays marked as a lead until a person has looked at it.', at: '.leads', look: true },
  { t: 'Click <b>Choose videos</b> and open the first film.', h: () => `Begin with one film, in which you can count the cars yourself. The tool would now download its models, about ${megabytes()} MB, once. The example brings along what the larger one said about these films, so nothing is downloaded.`, at: '#pick', instead: true, run: () => read([F1]), slow: 'Reading the film.', done: () => shown('#scr-review') },
  { t: () => `<b>${$('#rev h2').textContent}.</b>`, h: 'The tool looked at one picture every half second. What is shorter than that can be missed. Read the note below as well: if something is not in the list, it can still be in the film.', at: '#rev', look: true },
  found('The list opens.'),

  { part: 'Find what it missed', enter: () => first(.4), t: 'Click the picture of the <b>blue car</b>.', h: 'Every picture is one thing in the film. Below it you see what the tool calls it, the time in the film and the file. “SUV” is a word for a tall car.', at: pic(BLUE), done: open() },
  { t: 'Count the cars. The tool <b>missed three</b>.', h: () => `Ten cars stand here, but only ${things().length} are in the list. The dark ones are missing: the one at the left edge, the dark red one by the orange lift, and the one to the right of the lift.`, at: '#d-view', look: true },
  { t: 'Every find has a <b>score</b>.', h: 'It says which guesses the model trusts more. It is not a probability. Everything below 0.40 was left out. Perhaps the dark cars were just below. You can try that.', at: () => [...$('#dlg-b').querySelectorAll('dt')].find(d => d.textContent === 'Score')?.nextElementSibling, look: true },
  { t: 'Click <b>Close</b>.', at: '#dlg [data-close]', done: () => !$('#dlg').open },
  filters(),
  { t: 'Click <b>Videos and storage</b>.', h: 'Here is every film that was read, and what the tool looked for in it.', at: '#side .fsec summary', done: () => $('#side .fsec').open },
  { t: 'Click <b>Search again</b>.', h: 'What you have checked, named or collected stays as it is.', at: '#vids [data-again]', done: () => shown('#again') },
  { t: 'Click <b>How the videos are read</b>.', at: '#look .fmt-d summary', done: () => $('#look .fmt-d').open },
  { t: 'Set <b>Lowest score to keep</b> to 0.25.', h: 'Click the spot on the line. A lower number keeps more guesses, and more wrong ones.', at: '#look [name=min]', spot: () => { const r = $('#look [name=min]').getBoundingClientRect(); return [r.left + 8 + (LOW - .2) / .7 * (r.width - 16), r.top + r.height / 2]; }, run: () => put('#look [name=min]', LOW), done: () => +$('#look [name=min]').value === LOW },
  { t: 'Click <b>Search with these choices</b>.', at: '#again-go', slow: 'Searching the film again.', done: () => shown('#scr-review') },
  found(() => `${/gave (\d+) new/.exec($('#rev .checks').textContent)?.[1]} new things. The others were there already and are not listed twice.`),
  { t: 'Now <b>all ten cars</b> are in the list.', h: 'So 0.25 is right for this camera and this light. Elsewhere it may not be. Try your settings on a film in which you know the answer, and then keep them for the others.', at: LIST, look: true },

  { part: 'Add the other films', enter: () => first(LOW), t: 'Click <b>Add videos</b>.', at: '#hdr-add', done: () => shown('#scr-import') },
  { t: 'Click <b>Choose videos</b> and open the other two.', h: 'The second film begins about three minutes after the first. The third begins about one and a half minutes after that. Your choices have not changed.', at: '#pick', instead: true, run: () => read([F2, F3]), slow: 'Reading the films.', done: () => shown('#scr-review') },
  found(() => { const [a, b] = [...$('#rev .checks').textContent.matchAll(/gave (\d+)/g)].map(m => m[1]); return `Film 2 gave ${a} things and film 3 gave ${b}. Why so many in film 2? Look at the people.`; }),
  { count: 'Picture 1 of 2', t: 'One person, <b>many entries</b>. Tick this one.', h: 'This person walks across the car park. From one picture to the next they move so far that the tool takes them for somebody new. So never count entries to count people.', at: tick(WALKER[0]), done: () => $('input', tick(WALKER[0])()).checked },
  { count: 'Picture 2 of 2', t: 'Tick the same person <b>here</b>.', h: 'Look at the cap, the coat and the way they go.', at: tick(WALKER[1]), done: () => $('input', tick(WALKER[1])()).checked },
  { t: 'Click <b>Merge into one entry</b>.', h: 'Your browser asks whether you are sure. The example says yes. If you merged two different people, open the entry and take one out again.', at: '#picked [data-act=merge]', instead: true, run: () => answer('confirm', true, '#picked [data-act=merge]'), done: () => /Merged/.test($('#picked').textContent) },
  filters(),
  { t: 'Untick <b>person</b>.', h: 'The question is about cars. What you hide here stays in the catalogue.', at: () => $('#f-labels input[value=person]')?.closest('label'), done: () => $('#f-labels input[value=person]')?.checked === false },
  film(F3, 'Now you see only what is in the last film.'),
  { t: () => `<b>${$('#t-grid').children.length} cars</b> are left. In film 1 there were ten.`, h: 'The blue car is missing, the dark red one, and the dark one that stood at the left edge. That is what the list says. The next parts check it in the films.', at: LIST, look: true },

  film(F2, 'Where did the blue car go?', { part: 'Watch a car leave', enter: all3 }),
  { t: 'Click the picture of the <b>blue car</b>.', h: 'It has left its place and is at the right edge now.', at: pic(BLUE2), done: open() },
  { t: 'Click <b>Watch this moment in the video</b>.', at: '[data-d=play]', done: () => $('#d-view video')?.readyState >= 2 },
  { t: 'The blue car <b>drives out</b> of the picture.', h: 'A list says that something is there. What happens you see only in the film. Times count from the start of a file, so always write down which file.', at: '#d-view', look: true, free: true },
  { t: 'Click <b>The label is right</b>.', h: 'It is a car. From now on the entry says that a person has checked it, also in everything that you export. For several at once, tick them in the list and click <b>Mark as right</b>.', at: '[data-d=confirmed]', done: () => $('[data-d=confirmed]').ariaPressed === 'true' },
  { t: `Type <b>${LEAVING}</b>.`, h: 'Your own label takes the place of the tool’s word. Use it when that word is wrong or says too little.', at: '#d-own', text: LEAVING, any: true },
  { t: 'Click <b>Close</b>.', at: '#dlg [data-close]', done: () => !$('#dlg').open },

  film('All 3 videos', 'Now one car through all three films.', { part: 'Follow one car', enter: checked, skip: () => $('#f-video').value === '' }),
  { t: 'Click the picture of <b>this silver car</b>.', h: 'In film 1 it stands between two other silver cars.', at: pic(SILVER1), done: open() },
  { t: 'Click <b>Find things that look like this</b>.', h: 'The tool compares this picture with every other in the catalogue.', at: '[data-d=like]', done: () => !!$('#unlike') },
  { t: 'The most alike come first. <b>Are they right?</b>', h: 'First comes the car itself, then the one in the same place in film 2. The next three show the car beside it, a different one. Only then comes the car that drives in film 3.', at: LIST, look: true },
  choose(SILVER1, 'Picture 1 of 3', 'You say which pictures show the same car. The tool only puts them in order.'),
  choose(SILVER2, 'Picture 2 of 3', 'The same car in the same place, three minutes later.'),
  choose(SILVER3, 'Picture 3 of 3', 'In film 3 the place of this car is empty. The one that drives here has the same color and the same shape. So it is most likely the same, although other cars came before it in the list.'),
  { t: 'Click <b>Same subject</b>.', h: `A subject is one person or one thing that you follow through your films. Your browser asks for a name. The example writes “${SILVER}”.`, at: '#picked [data-act=subject]', instead: true, run: () => answer('prompt', SILVER, '#picked [data-act=subject]'), done: () => /Now part of/.test($('#picked').textContent) },
  view('Subjects', 'subjects', 'Here is everything that you know about it.'),
  { t: 'Write down <b>why</b> it is the same car.', h: 'Others have to be able to follow you. You could also write what speaks against it: no license plate can be read here.', at: '#s-about', text: WHY, any: true },
  { t: 'The bars show <b>where it appears</b>.', h: 'Three films, three bars. A click on a bar opens that moment. A gap would only mean that nobody has found it there, not that the car was gone. <b>Find more that look like it</b> goes on searching.', at: () => $('.lane')?.closest('.card'), look: true, free: true },

  { part: 'Show what is gone', enter: checked, ...view('Found things', 'things', 'Next, the dark red car.'), before: () => { if ($('#dlg').open) $('#dlg [data-close]').click(); }, skip: () => $('#views [data-view=things]').ariaPressed === 'true' },
  { t: 'Click the picture of the <b>dark red car</b>.', h: 'In film 2 it still stands in front of the orange lift. For film 3 the list has no entry.', at: pic(RED2), done: open() },
  { t: 'The tool <b>lost this car</b> for a while.', h: 'It was seen, then not, then seen again. But it stands still for the whole film. So a missing entry proves nothing, also in film 3. You have to look at the film yourself.', at: '#dlg .seen', look: true },
  { t: 'Click <b>The label is right</b>.', h: 'It is an SUV, and you have looked at it yourself. The contact sheet will say so.', at: '[data-d=confirmed]', done: () => $('[data-d=confirmed]').ariaPressed === 'true' },
  { t: 'Click <b>Close</b>.', at: '#dlg [data-close]', done: () => !$('#dlg').open },
  { t: 'Click <b>Add something the tool missed</b>.', h: 'Here you can look at a film, and add what is important in it. You need no model for that.', at: '#t-mark', done: () => $('#mark').open },
  { t: `Choose <b>${whole(F3)}</b> under “Video”.`, h: 'This is the last film.', at: '#mark-f [name=video]', get pick() { return video(F3); } },
  { t: 'The place in front of the orange lift is <b>empty</b>.', h: 'Does it stay like that? Move the line below the film, or click Play.', at: '#mark-draw', also: ['#mark-play'], look: true, free: true },
  { t: 'Draw a box around the <b>empty place</b>.', h: 'Hold and pull from one ring to the other. The lift has to be in it, so that everybody can find the place again.', at: '#mark-draw', before: toStart, spot: spot(...GONE), to: spot(...GONE.slice(2)), run: () => drag(spot(...GONE)(), spot(...GONE.slice(2)), $('#mark-draw')), done: () => !$('#mark-save').disabled },
  { t: `Type <b>${EMPTY}</b>.`, h: 'Say what can be seen, not what you think happened.', at: '#mark-f [name=label]', text: EMPTY, any: true },
  { t: 'Click <b>Add to the catalogue</b>.', h: 'It becomes an entry like the others, marked as added by hand. With “In view until here” you could also record how long it stays like that.', at: '#mark-save', slow: 'Saving.', done: () => /is now in your catalogue/.test($('#mark-msg').textContent) },
  { t: 'Click <b>Close</b>.', at: '#mark [data-close]', done: () => !$('#mark').open },

  { part: 'Gather and save', enter: documented, ...choose(RED2, 'Picture 1 of 3', 'A collection holds what matters for one question. The first picture: the dark red car, still there in film 2.') },
  choose(BLUE2, 'Picture 2 of 3', 'The blue car, leaving.'),
  choose(PLACE, 'Picture 3 of 3', 'The empty place in film 3.'),
  { t: 'Click <b>Add to this collection</b>.', h: `Your browser asks for a name. The example writes “${LEFT}”.`, at: '#picked [data-act=add]', instead: true, run: () => answer('prompt', LEFT, '#picked [data-act=add]'), done: () => /Added to/.test($('#picked').textContent) },
  view('Collections', 'collections', ''),
  { t: 'Write a <b>note</b> about the empty place.', h: 'What did you check, and how? With “Earlier” and “Later” you change the order.', at: () => [...$('#cview').querySelectorAll('.tile')].find(e => e.dataset.id === PLACE()?.id)?.querySelector('textarea'), text: NOTE, any: true },
  { t: 'Click <b>Make a contact sheet</b>.', h: 'A page to print or to send, with all pictures of the collection.', at: '[data-c-act=sheet]', done: () => $('#sheet').open },
  { t: 'Choose <b>The whole frame, with a box around the thing</b> under “Pictures”.', h: 'A car alone could stand anywhere. The whole picture shows where.', at: '#sheet-f [name=pic]', pick: 'frame' },
  { t: 'Choose <b>2</b> under “Pictures across the page”.', h: 'With only a few pictures there is room to make them large.', at: '#sheet-f [name=cols]', pick: '2' },
  { t: 'Every picture has its <b>file, time and check</b>.', h: 'Below it stands your note. “Download as pictures” saves the page as a picture, “Download a page to print” as a file for the printer. You need not save anything now.', at: '#sheet-prev', also: ['#sheet-f'], look: true, free: true },
  { t: 'Click <b>Close</b>.', at: '#sheet [data-close]', done: () => !$('#sheet').open },
  { t: 'Take the rest <b>with you</b>.', h: '“Download pictures and table” saves every picture, with file, time and note in a table. “Download the collection file” is for someone who goes on in Videologue. Until you delete it, the catalogue stays in this browser.', at: '#cview .side-acts', look: true, free: true },
  ...toCase('The pictures of this collection are ticked, with your notes.')
];
export const end = { t: 'You know which cars left, and you can show it.', h: 'The blue one and the dark red one are checked. The dark car from the left edge is still open: do the same for it. Then try your own films, one of them first, then a whole folder.' };
