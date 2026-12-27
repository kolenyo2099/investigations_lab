// Learn the Event Data Explorer: who attacked civilians in DR Congo in July 2025? From a table of the Uppsala Conflict Data Program (CC BY 4.0) to a map that can be shared.
import { win, all, $, sleep, until, seen, named, practice, toCase, put, give, clickAt, drag } from '../tool.js';

const S = () => win.kitLearn.S, shut = () => win.closeDrawer(), big = (i) => all('#stats b')[i]?.textContent, sum = (l, k = 'fat') => l.reduce((n, e) => n + e[k], 0).toLocaleString('en');
const row = (id) => S().ds.rows.find(e => e.id === id), REST = '589988'; // the event with what is left of the UN's total
const spot = (lat, lon) => () => { const m = win.kitLearn.map, r = m.getContainer().getBoundingClientRect(), p = m.latLngToContainerPoint([lat, lon]); return [r.left + p.x, r.top + p.y]; }, MIDDLE = spot(0, 25), REGION = spot(2.7667, 27.6167), PLAIN = spot(3.1, 29.15);
const calm = () => { if (win.document.activeElement?.id === 'dr-x') win.document.activeElement.blur(); }; // the panel's own yellow frame around “Close” would look like the ring
const deaths = () => named(/^Fatalities/, '#tbl th')()?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); // on a phone the list is wider than the screen, and cut numbers can be read wrongly
const july = () => { const r = $('#tl .hit').getBoundingClientRect(); return [r.left + r.width * 6.5 / 12, r.top + r.height * .6]; };
const type = (name) => () => all('#cl-cat label').find(l => l.textContent.includes(name)), bar = (name) => () => all('#bd .bd-row').find(b => b.querySelector('.t').textContent === name), field = (name) => () => all('#dr-b .ff').find(l => l.firstChild.textContent.split(' · ')[0] === name)?.querySelector('input,textarea');
const said = (f) => $(`[data-f=${f}]`)?.innerText.trim() || '';
async function say(f, text) { // on the graphic people write into the text itself. Leaving the field before draws it anew, so it is looked up again
  $(`[data-f=${f}]`).focus({ preventScroll: true }); await sleep(120); const e = $(`[data-f=${f}]`); e.focus({ preventScroll: true });
  for (let i = 1; i <= text.length; i += 2) { e.textContent = text.slice(0, i + 1); await sleep(20); } e.dispatchEvent(new win.InputEvent('input', { bubbles: true })); e.blur();
}

// What the parts before have done, for people who begin later
const press = (f) => (typeof f === 'string' ? $(f) : f()).click();
async function opened() { await until(() => win.kitLearn, 9000); give('#file', new win.File([$('#sample-ucdp').textContent], 'gedevents_490_2025-2026.csv', { type: 'text/csv' })); await until(() => seen($('#rev .btn.pri')), 9000); }
async function read() { await opened(); press('#rev .btn.pri'); await until(() => big(1) && win.kitLearn.map, 9000); press(named('Deaths', '#measure button')); put('#t-bin', 'month'); press(named(/^Fatalities/, '#tbl th')); }
async function mended() { await read(); win.edit([[row('588023').raw, 'latitude', '-3.1']]); await sleep(50); }
async function asked() { await mended(); Object.assign(S().F, { from: Date.UTC(2025, 6, 1), to: Date.UTC(2025, 6, 31) }); S().F.ex.cat = new win.Set(['State-based', 'Non-state']); win.buildFilters(); press(named('Events', '#measure button')); win.fitData(); }
async function checked() { await asked(); press(bar('AFC')); win.addCol(S().ds.cols.length); win.closeMenu(false); win.renameCol(S().ds.cols.length - 1, 'Checked'); win.edit([[row(REST).raw, 'Checked', NOTE]]); await sleep(50); }
async function told() { await checked(); press('#to-story'); await until(() => seen($('[data-f=gtitle]')), 9000); for (const [k, v] of [['name', TITLE], ['source', SOURCE], ['intro', INTRO]]) win.setStory(k, v); win.setRoles(row(REST).raw, { notes: CARD }); await sleep(50); }

const TITLE = 'DR Congo, July 2025: attacks on civilians attributed to the AFC/M23', INTRO = 'These are deaths that UN offices, human rights groups and media reported. What nobody could report is missing.', SOURCE = 'Source: UCDP Georeferenced Event Dataset (CC BY 4.0)';
const NOTE = 'Probably what is left of the UN total of 319 for 9 to 21 July, not one attack.', CARD = 'Probably not one attack. With six other events in this area these deaths add up to 319, the UN’s total for four villages from 9 to 21 July.';

export default [
  // ------------------------------------------------------------------ 1
  { part: 'Open the table', t: 'Click <b>Choose a file</b>.', h: 'The example opens a table of the Uppsala Conflict Data Program (UCDP). Its researchers read reports and write one row for each event of violence. This table covers DR Congo in 2025.', at: '#pick', instead: true, run: opened, done: () => seen($('#rev .checks')) },
  { t: 'See what the page found in the file.', h: () => `All ${S().pend?.raw.length.toLocaleString('en')} rows have a date and a place. The orange mark is a warning: in some rows the low, the best and the high number of deaths contradict each other. You will meet one.`, at: '#rev .checks', look: true },
  { t: 'Click <b>Columns (detected automatically)</b>.', h: 'The page knows the tables of UCDP, ACLED, GDELT and others. For a table of your own, choose here which column holds the date, the place and the deaths, and compare the example beside it.', at: '#rev .mapping summary', done: () => $('#rev .mapping').open },
  { t: 'Click <b>Open the explorer →</b>.', h: 'The table stays in your browser. Nothing is sent anywhere.', at: '#rev .btn.pri', done: () => seen($('#stats b')) },

  // ------------------------------------------------------------------ 2
  { part: 'Read the numbers', enter: async () => { await opened(); press('#rev .btn.pri'); }, t: 'Start with the line at the top.', h: () => `${big(0)} events and ${big(1)} deaths. Reports differ, so UCDP gives a low, a best and a high number for each event. Added up, they reach from ${$('#stats').textContent.match(/range ([\d,]+)–([\d,]+)/)?.slice(1).join(' to ')}.`, at: '#stats', look: true },
  { t: 'Read the key of the map.', h: '<b>State-based</b>: a government fights an armed group. <b>Non-state</b>: armed groups fight each other. <b>One-sided</b>: attacks on civilians. The larger the mark, the more deaths.', at: () => seen($('#legend .lg-cat')) ? $('#legend') : $('#cl-cat').closest('.fsec'), look: true },
  { t: 'Click <b>Deaths</b>.', h: 'An event is one incident, whether nobody was killed or hundreds were. The page counts events at first. With this, the chart and the lists below count deaths.', at: named('Deaths', '#measure button') },
  { t: 'Set <b>Interval</b> to <b>Month</b>.', h: 'Each bar then stands for one month.', at: '#t-bin', pick: 'month' },
  { t: 'Look at January.', h: () => { const j = S().ds.rows.filter(e => new Date(e.date).getUTCMonth() === 0); return `It has ${sum(j)} of the ${sum(S().ds.rows)} deaths, but only ${j.length} of the ${big(0)} events. Events show how often, deaths show how deadly. Long events count on their first day, as the text above the chart says.`; }, at: () => $('#tl').closest('.card'), look: true },
  { t: 'Click <b>Fatalities</b> above the list.', h: 'Fatalities are deaths. The deadliest event then comes first. The events there are what your numbers rest on, so check them before all others.', at: named(/^Fatalities/, '#tbl th'), before: () => $('#tbl').scrollIntoView({ block: 'center' }) },
  { t: 'Click the first event.', h: 'The town of Goma, in the last week of January 2025.', at: '#tbl tbody tr', before: deaths, done: () => S().sel, after: calm },
  { t: 'Compare the three numbers.', h: () => `Best ${S().sel?.fat.toLocaleString('en')}, low ${S().sel?.lo.toLocaleString('en')}, high ${S().sel?.hi.toLocaleString('en')}. The high number is below the best one. That cannot be right, and the page says so. For ${(+S().sel?.raw.deaths_unknown).toLocaleString('en')} of the dead nobody says which side they were on.`, at: '#dr-b .kv', look: true },
  { t: 'Read what the sources say, and when.', h: '“At least 770 killed” on 1 February, “Nearly 3,000 killed” on 6 February. One number in a table can stand for many reports. Each source has a search of its own, to find the report and read it.', at: '#dr-b .srcs', look: true, free: true },

  // ------------------------------------------------------------------ 3
  { part: 'Find the odd dots', enter: read, before: () => { shut(); win.fitData(); }, t: 'Click the dark mark in the middle of the country.', h: 'A dot on a map looks exact. Some are not. A mark that stands alone is a good place to start.', at: '#map', spot: MIDDLE, run: () => clickAt(MIDDLE()), done: () => S().group, after: calm },
  { t: 'Click the event with <b>80</b> deaths.', h: () => `Events at the same place lie on top of each other, so the page lists them. Here ${S().group?.items.length} events of different groups and months share one point.`, at: () => all('#dr-b .gi').find(b => b.querySelector('.num').textContent === '80'), done: () => S().sel },
  { t: 'Look at <b>Precision</b>.', h: 'Level 6, country only: the source says that it happened in DR Congo, but not where. UCDP puts such events in the middle of the country. Nothing says that somebody was killed there.', at: '#dr-b .kv', look: true, after: shut },
  { t: 'Click the large triangle in the north.', h: 'It is large, and no other mark is near it. Those are two reasons to look closer.', at: '#map', spot: REGION, run: () => clickAt(REGION()), done: () => S().sel, after: calm },
  { t: 'Look at the date and the place.', h: () => `${S().sel?.fat} deaths from 1 January to 30 June, somewhere in “Northeastern DR Congo”. This is a total for half a year and two provinces. It is not one attack, and not one place.`, at: '#dr-b .kv', look: true, after: shut },
  { t: 'Click the large circle beside it.', h: 'Remember where it lies: far in the north, near the border.', at: '#map', spot: PLAIN, run: () => clickAt(PLAIN()), done: () => S().sel, after: calm },
  { t: 'Compare <b>Location</b> with the dot.', h: 'Uvira territory is in Sud Kivu province, in the south, at Lake Tanganyika. South of the equator the first of the two <b>Coordinates</b> has to be negative. Here the minus sign is missing.', at: '#dr-b .kv', look: true },
  { t: 'Click <b>Edit this row</b>.', h: 'You change your own copy. The file that you opened stays as it is.', at: named('Edit this row'), done: () => seen(field('latitude')()) },
  { t: 'Change <b>latitude</b> to <b>-3.1</b>.', h: 'All columns of the row can be changed here. The sheet, which comes later, can undo every change.', at: field('latitude'), text: '-3.1', after: async () => { await sleep(60); shut(); } },
  { t: 'The circle has moved to the south.', h: 'The black ring shows it, near Bujumbura, 690 km from where it was. Write down each correction, and tell the people who made the table, so that they can repair it for everyone.', at: '#map', look: true, before: () => { win.fitData(); S().sel = row('588023'); win.drawHi(); } },

  // ------------------------------------------------------------------ 4
  { part: 'Ask your question', enter: mended, before: shut, t: 'Click the bar of <b>July</b>.', h: 'The question: who attacked civilians in July 2025? A click on a bar picks its month. To pick a longer time, drag across several bars.', at: '#tl', spot: july, run: () => drag(july(), july(), undefined, 60), done: () => S().F.from === Date.UTC(2025, 6, 1) },
  { t: 'Click <b>Filters</b>.', h: 'Only what you tick there is counted.', at: '#side-btn', skip: () => !seen($('#side-btn')), done: () => seen($('#filters')) },
  { t: 'Take the tick off <b>State-based</b>.', h: 'That is fighting between a government and an armed group.', at: type('State-based'), done: () => S().F.ex.cat?.has('State-based') },
  { t: 'Take the tick off <b>Non-state</b>.', h: 'That is fighting between armed groups. Attacks on civilians are left.', at: type('Non-state'), done: () => S().F.ex.cat?.has('Non-state') },
  { t: 'Click <b>More filters: dates, actors, regions, precision…</b>', h: 'You can also search for a word, or choose a group or a province.', at: '.fmore button', done: () => seen($('#f-prec')) },
  { t: 'Set <b>Location precision</b> to <b>Level 2 or better</b>.', h: 'Level 1 is an exact place. Level 2 lies within about 25 km of it.', at: '#f-prec', pick: '2', after: () => win.document.body.classList.remove('side-open') },
  { t: 'Click <b>×</b> beside <b>Precision level ≤ 2</b>.', h: () => `${big(0)} attacks are left. Without this filter there are ${S().ds.rows.filter(e => e.cat === 'One-sided' && e.date >= S().F.from && e.date <= S().F.to).length}, so nearly all of them have a known place. This line always shows what is filtered.`, at: () => all('#chips .chip').find(c => /Precision/.test(c.textContent))?.querySelector('button'), done: () => S().F.precMax == null },
  { t: () => `${big(0)} attacks on civilians, ${big(1)} deaths.`, h: 'That is what was reported. Wounded, missing and displaced people are not in this table. Where nobody could report, there is no dot.', at: '#stats', look: true },
  { t: 'See who attacked, by deaths.', h: 'The AFC, the alliance that the M23 belongs to, is first with 380 deaths. IS is second with 152. That is UCDP’s name for the ADF.', at: () => $('#bd').closest('.card'), look: true },
  { t: 'Click <b>Events</b>.', h: 'The same list can also count attacks instead of deaths.', at: named('Events', '#measure button'), before: () => $('#measure').scrollIntoView({ block: 'center' }), done: () => S().V.measure === 'events' },
  { t: 'Now IS is first, with 16 attacks to 14.', h: 'Both orders are right. One counts attacks, the other one deaths. If you write “the most”, say what you counted.', at: () => $('#bd').closest('.card'), look: true },
  { t: 'Compare with a second table, if there is one.', h: 'ACLED counts by other rules, so its numbers differ. Open its file too (⋯, then “Open another file”). Then <b>Compare with</b> appears here and shows both on one map and one chart.', at: () => $('#map-ctl').closest('.card-h'), look: true },

  // ------------------------------------------------------------------ 5
  { part: 'Check one event', enter: asked, before: shut, t: 'Click the bar <b>AFC</b>.', h: 'A click on a bar filters by it.', at: bar('AFC'), done: () => S().view.length === 14 },
  { t: 'Click the first event.', h: 'Kiseguru village, 148 deaths from 9 to 21 July. The next one is the same village, 107 deaths from 9 to 14 July. Is one attack counted twice?', at: '#tbl tbody tr', before: deaths, done: () => S().sel, after: calm },
  { t: 'Read the first source.', h: '“Le M23/RDF accusé d’un massacre de 319 civils”: the M23 and Rwanda’s army are accused of killing 319 civilians. The UN Human Rights Office gave this number for four villages, from 9 to 21 July.', at: '#dr-b .srcs', look: true, free: true },
  { t: 'Add up the events of those days.', h: () => { const l = S().view.filter(e => e.adm2 === 'Rutshuru territory' && e.date >= Date.UTC(2025, 6, 9) && e.end <= Date.UTC(2025, 6, 21)).map(e => e.fat).sort((a, b) => b - a); return `In Rutshuru territory the AFC has ${l.length} events from 9 to 21 July: ${l.join(' + ')} = ${l.reduce((a, b) => a + b, 0)}. That is the UN’s number. So the 148 are probably what was left of the total, not one attack.`; }, at: '#dr-b .kv', look: true },
  { t: 'Click <b>Sheet</b>.', h: 'The sheet is the table itself. It opens at the row of this event.', at: named('Sheet', '#hdr-nav button'), done: () => seen($('#sh-grid')) },
  { t: 'Click <b>+ Column</b>.', h: 'Keep what you find out beside the numbers. In a column of your own it does not mix with what UCDP wrote.', at: named('+ Column', '#sh-bar button'), done: () => seen($('#colmenu')) },
  { t: 'Name it <b>Checked</b>.', h: 'This small window opens with a click on any column name. It also sorts, and keeps a column out of what you export.', at: '#colmenu input', text: 'Checked', after: async () => { win.closeMenu(true); await sleep(60); } },
  { t: 'Click <b>Open row</b>.', h: 'It shows all fields of this row, one below the other. That is easier for long texts, and on a phone.', at: '#sh-form', done: () => seen(field('Checked')()) },
  { t: 'Write down what you found out.', h: 'Say what you checked, and what came out.', at: field('Checked'), text: NOTE, any: true, after: async () => { await sleep(60); shut(); } },
  { t: 'Your note is in the row now.', h: '<b>Undo</b> takes back a change, also the one to the latitude. <b>+&nbsp;Row</b> adds an event that is missing. You can also begin with an empty table and fill it yourself.', at: '#sh-grid td.sel', look: true },

  // ------------------------------------------------------------------ 6
  { part: 'Tell it on a map', enter: checked, before: shut, t: 'Click <b>Explore</b>.', h: 'Your filters are still on there.', at: named('Explore', '#hdr-nav button'), skip: () => seen($('#stats')), done: () => seen($('#stats')) },
  { t: 'Click <b>Make a map timeline</b>.', h: () => `Each of the ${big(0)} events that match the filters gets a card, in the order of their dates. Readers go from one to the next.`, at: '#to-story', done: () => seen($('[data-f=gtitle]')) },
  { t: 'Click the title and write a better one.', h: 'Say what, where and when. “Attributed to” says that others name who did it, not you.', at: '[data-f=gtitle]', text: TITLE, any: () => !/^(gedevents.*)?$/.test(said('gtitle')), run: () => say('gtitle', TITLE) },
  { t: 'Write an <b>Introduction</b>.', h: 'Where do the numbers come from, and what do they leave out? Readers see this first.', at: '[data-f=intro]', text: INTRO, any: () => said('intro').length > 2, run: () => say('intro', INTRO) },
  { t: 'Name the <b>Source</b> below the map.', h: 'UCDP’s licence asks for its name, and readers want to know it.', at: '[data-f=gsource]', text: SOURCE, any: () => said('gsource').length > 2, run: () => say('gsource', SOURCE) },
  { t: 'Click the arrow until it says <b>3 of 14</b>.', h: 'The strip beside it shows when each event was. Long events are long bars.', at: '[data-f=next]', many: true, run: async () => { while (S().st.i < 2) { press('[data-f=next]'); await sleep(500); } }, done: () => S().st.items[S().st.i]?.e?.id === REST },
  { t: 'Read the card like a reader.', h: 'It says that 148 people were killed in Kiseguru village. You found out that this number probably stands for more than one place and day. You can change every text here, add a picture, or <b>Leave out</b> the event.', at: '#st-card', look: true },
  { t: 'Tell readers what you know about this number.', h: 'What happened, who says so, and what is still disputed? Also say what the accused side answered, if it did.', at: '[data-f=notes]', text: CARD, any: () => said('notes').length > 2, run: () => say('notes', CARD) },

  // ------------------------------------------------------------------ 7
  { part: 'Share and save', enter: told, before: () => win.document.activeElement?.blur?.(), t: 'Click <b>Share</b>.', h: 'The browser may clear what it keeps. Save the project as a file when you stop.', at: '#hdr-share', done: () => seen($('#colmenu')) },
  { t: 'Choose how to take it with you.', h: '<b>Project file</b>: everything, to go on later or for a colleague. <b>Spreadsheet</b>: the whole table with your note and your correction. In Explore there is also a web page of the filtered map.', at: '#colmenu', look: true, free: true },
  { t: 'Click <b>Embed the map timeline in an article</b>.', h: 'This makes the map ready for a website.', at: named(/^Embed the map timeline/, '#colmenu button'), before: () => { if (!$('#colmenu')) press('#hdr-share'); }, done: () => $('#share').open },
  { t: 'Read <b>Before you share</b>.', h: 'The page lists what readers would miss. One line is about safety: exact places can lead someone to witnesses or survivors.', at: '#sx-side .checks', look: true },
  { t: 'Tick <b>Blur locations to about 1 km</b>.', h: 'The places are then rounded in what you share. Your project keeps the exact ones.', at: () => $('#sx-blur')?.closest('label'), done: () => S().sx?.blur },
  { t: 'Copy the code, or choose <b>Hosted file</b>.', h: 'The code holds the whole map and loads nothing from other sites. Some websites refuse long codes. Then upload the file and use the short code.', at: () => $('#sx-code').closest('section'), look: true, free: true },
  ...toCase('The event that is open is offered. If none is open, all that match your filters are.', { before: async () => { if ($('#share').open) $('#share').close(); win.openView(S().ds, 'scr-explore'); win.select(row(REST), true); await practice(); } })
];
export const end = { t: 'You asked a table a question, and checked its answer.', h: 'With your own table, first ask: what is one row, who counted, how exact are the place and the date, and what is missing? The <b>Guide</b> in the tool says where to find event data, and how to collect your own.' };
