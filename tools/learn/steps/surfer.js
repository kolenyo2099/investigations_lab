// The poisoned turkeys of Thanksgiving 2015: from a table of posts to two groups of accounts, their posts, and a verdict. The
// posts are real (surfer/samples/thanksgiving-2015.csv), and every number is what Surfer works out from them there and then.
import { win, $, all, until, sleep, seen, put, file, give, drag, clickAt, way, toCase } from '../tool.js';

const K = () => win.kitLearn, busy = () => $('#loading').classList.contains('active'), idle = async () => { await sleep(150); await until(() => !busy(), 60000); }, screen = (id) => win.document.body.dataset.screen === id;
let minute = new Set(); // the accounts found with 1 minute
const n = (x) => Math.round(x).toLocaleString('en-US'), found = () => K().found, people = () => n(found().suspiciousUsers.size), chance = () => n(found().chanceAccounts);
const flip = () => $('.side-flip'), phone = () => seen(flip()), panel = (open) => { if (phone() && $('#scr-work').classList.contains('side-open') !== open) flip().click(); }; // on phones the settings are behind a button

// The tool as it is at the beginning of a part
const read = async () => { await until(() => K() && $('#file-input')); give($('#file-input'), await file('samples/thanksgiving-2015.csv', 'thanksgiving-2015.csv', 'text/csv')); await until(() => $('#csv-mapper-modal.active'), 15000); };
const explore = async () => { await read(); put('#csv-date-format', 'us'); $('#csv-import').click(); await until(() => screen('scr-check'), 15000); $('#open-explorer-btn').click(); await idle(); };
const check = async () => { await explore(); $('#cib-btn').click(); await until(found, 60000); await idle(); };

const settings = { t: 'Click <b>Settings and filters</b>.', h: 'On a small screen they are behind this button.', at: flip, skip: () => !phone() || $('#scr-work').classList.contains('side-open'), done: () => $('#scr-work').classList.contains('side-open') };
const look = (t, h, was = () => true) => ({ t, h, at: '#cib-btn', before: () => panel(false), done: () => found() && !busy() && was() }), again = (w, h = '') => look('Click <b>Look again</b>.', h, () => found().window === w);
const within = (v, t, h = '') => ({ t, h, at: '#time-window', pick: v }), modal = () => $('#node-modal').style.display === 'flex', close = { t: 'Click <b>Close</b>.', at: '#modal-close', done: () => !modal() };
const account = (name, t, h) => ({ t, h, at: `#cib-results [data-account="${name}"]`, done: () => modal() && $('#modal-title').textContent === `@${name}` }), compare = (name, t, h) => ({ t, h, at: `.comparison-link[data-username="${name}"]`, done: () => !!$('#back-to-single') });

// Where a dot of the network is on the screen. Asked for in every frame, and slow to read, so the answer is kept for a moment
let dotAt = null, asked = 0;
const dot = (id) => () => {
  if (performance.now() - asked < 150) return dotAt; asked = performance.now(); const v = K().viz, i = v.nodeIndex.get(id), p = v.graph.getPointPositions(), r = $('#network-canvas').getBoundingClientRect();
  const [x, y] = v.graph.spaceToScreenPosition([p[2 * i], p[2 * i + 1]]); return dotAt = Number.isFinite(x) ? [r.left + x, r.top + y] : null;
};
const still = async () => { const v = K().viz; v.graph.pause(); v._autoFit = false; v.graph.fitView(0, .12); await sleep(200); }; // the dots keep moving for a while, and nobody can hit one that moves
const STORY = 'url_en.wikipedia.org/wiki/2015_New_York_poisoned_turkey_incident';
const chart = () => $('#timeline-body canvas'), day = (d) => () => { const r = chart().getBoundingClientRect(), x = K().time._xForSec(Date.parse(`2015-11-${d}Z`) / 1000, r.width); return [r.left + Math.max(6, x), r.top + r.height / 2]; };

const WORDS = /This tradegy is on/, post = () => all('#modal-body .post').find(p => WORDS.test(p.textContent)), others = () => /\d+/.exec(post()?.querySelector('.same')?.textContent)?.[0];
const WHY = 'Same sentence with the same typing mistake as 7 other accounts. Same 4 links as @PETER_DOWNS_UP, each within a minute. No ordinary reason found.';

const judge = () => { K().account('RADEKESOFIA'); if (!$('.verdict input:checked')) { $('.verdict input[value=coordinated]').click(); put('.verdict textarea', WHY); } $('#modal-close').click(); }; // for those who left out part 4: without a verdict there is nothing to save to a case

export default [
  { part: 'Open the file', t: 'Click <b>Choose a file</b> and open the table.', h: '6,463 posts on Twitter from Thanksgiving week 2015. Twitter later told the US Congress that the Internet Research Agency in Russia ran these accounts. Which of them acted together? The example puts the file in for you.', at: () => $('#file-input').closest('label'), instead: true, run: read, done: () => seen($('#csv-mapper-modal')) },
  { t: 'Look at the first rows: <b>one row for each post</b>.', h: 'Who wrote it, when, what, and its links. Move the table sideways to see all of it. Two accounts have the same headline in the same minute. Keep that in mind.', at: '#csv-preview', look: true, free: true },
  { t: 'Surfer guesses which <b>column</b> holds what. Compare it with the rows.', h: 'Fields with a star are needed. “Author ID” is empty: this file has no number for each account, so the names are used. “Links in the post” is worth a look, because Surfer compares the links.', at: '#csv-mapping-grid', look: true, free: true },
  { t: 'Under “Date and time format”, choose <b>US (MM/DD/YYYY HH:mm:ss)</b>.', h: 'The rows say 11/23/2015. There is no month 23, so the month comes first. With the wrong format the days are wrong, or missing.', at: '#csv-date-format', pick: 'us', before: () => $('#csv-date-format').scrollIntoView({ block: 'center' }) },
  { t: 'Click <b>Read the file</b>.', at: '#csv-import', done: () => screen('scr-check') && !busy() },
  { t: 'Surfer says what it <b>understood</b>.', h: 'Compare the posts, accounts and days with what you know about your file. Here the times are exact to the minute only. There are no reposts, because the example leaves them out.', at: '#scr-check .rev > div', look: true },
  { t: 'Click <b>Open the explorer</b>.', at: '#open-explorer-btn', done: () => screen('scr-work') && !busy() },

  { part: 'Look around', enter: explore, t: '<b>Posts over time</b>: each bar is about an hour.', h: 'Below the chart you see when most was posted. 00:35 UTC is 19:35 in New York, the evening of Thanksgiving. What were all these posts about?', at: '#timeline-strip', look: true, before: () => panel(false) },
  settings,
  { t: 'Under “Connect accounts by”, choose <b>Shared links</b>.', h: 'At first the network shows who names whom, but these posts hardly name anyone. So connect each account with the links it posted.', at: '#network-type', pick: 'urlCoshare', after: idle },
  { t: 'Each <b>dot</b> is an account or a link.', h: 'An account with a ring of its own links around it posts what nobody else posts. In one spot dozens of accounts crowd around the same few links. “Find communities” in the settings colors such clusters.', at: '.graph-area', look: true, free: true, before: async () => { panel(false); if (!way.quick) await sleep(2500); } },
  { t: 'Click the <b>green dot</b> in the crowd.', h: 'It is a link that many of them posted.', at: '#network-canvas', before: still, spot: dot(STORY), run: () => K().viz.config.onNodeClick(K().viz.nodes[K().viz.nodeIndex.get(STORY)]), done: modal },
  { t: 'All <b>posts with this link</b>. Read some of them.', h: 'They say that turkeys from “Koch Farms”, sold by Walmart, poisoned people in New York. The US agriculture department and New York health officials found no such cases, Food Processing magazine reported in 2018.', at: '#modal-body .posts', look: true, free: true },
  close,

  { part: 'Look for coordination', enter: explore, ...look('Click <b>Look for coordination</b>.', 'For every two accounts Surfer counts how often both posted within a minute, and how often both posted the same link within a minute. Then it moves all posts by up to an hour at random and counts again, 20 times.') },
  { t: () => `<b>${people()} accounts</b> in ${found().groups.length} groups acted together. By chance it would be about ${chance()}.`, h: 'So some of these accounts may be here by chance, and the number does not say which. A group is where your reading starts. It proves nothing.', at: '#headline', look: true },
  { t: () => `${n(found().signals.sync.accounts)} accounts posted <b>at the same time</b>, ${n(found().signals.links.accounts)} posted <b>the same links</b>.`, h: () => `At least ${found().signals.sync.need} times, and at least ${found().signals.links.need} different links. Surfer sets these limits itself, so high that chance explains at most 1 in 10 of the pairs.`, at: '.sig-list', look: true },
  { t: 'Below are the <b>groups</b>.', h: 'Accounts that are connected by such pairs form a group. Not everybody in a group acted together with everybody else in it.', at: '.sig-groups', look: true },
  { t: 'Further down, Surfer can look for <b>posts that say nearly the same</b>.', h: 'A language model then reads all posts in view, also those of accounts in no group. It needs a download of 135 MB, so it is left out here. On these posts it takes about a minute.', at: '#said-panel', look: true, before: () => $('#said-panel').scrollIntoView({ block: 'center' }) },
  { t: 'One thing is <b>different</b> in your own data.', h: () => `There most accounts will be ordinary people. Here all ${n(found().accounts)} are on Twitter’s list, also the ${n(found().accounts - found().suspiciousUsers.size)} in no group. So this file cannot show how often Surfer names an ordinary account by mistake.`, at: '#stats', look: true },

  { part: 'Read the posts', enter: check, ...account('SCREAMYMONKEY', 'Click <b>@SCREAMYMONKEY</b>.', 'Numbers cannot say why accounts act together. The posts can help. Begin with the group of two.') },
  compare('SPECIALAFFAIR', 'It acted together with one account. Click <b>@SPECIALAFFAIR</b>.', 'That puts the two side by side.'),
  { t: 'Both posted <b>the same headlines</b> in the same minute.', h: 'That can have an ordinary reason: one newsroom with two accounts, or an app that posts to both. Look for such a reason first, and ask who runs the accounts.', at: '#modal-body .posts', look: true, free: true },
  close,
  { t: 'Now the big one. Click <b>Group 2</b>.', h: 'Sixty accounts. It shows twelve names, and “and 48 more” shows the others.', at: '.sig-groups li:nth-child(2) summary', done: () => $('.sig-groups li:nth-child(2) details').open },
  account('RADEKESOFIA', 'Click <b>@RADEKESOFIA</b>.', 'Nobody can read everything at once. Take one account after the other.'),
  { t: () => `It acted together with <b>${all('.comparison-link').length} accounts</b>.`, h: 'The table says how often both posted within a minute, and how many links both posted within a minute.', at: '#modal-body .together', look: true },
  { t: 'Now read <b>its posts</b>. Scroll down in the list.', h: 'First song lines. From 23:16 on only poisoned turkeys, up to four posts a minute. At 23:19 the family is fine. At 00:45 it says “In hospital”, and 16 more posts follow within 40 minutes.', at: '#modal-body .posts', look: true, free: true },
  { t: 'Find the post <b>“This tradegy is on”</b>.', h: () => `“Tradegy” is a typing mistake. The line below says that ${others()} other accounts posted the same words, with the same mistake. People do repeat a joke or a headline. Would that explain it?`, at: post, look: true, before: () => post().scrollIntoView({ block: 'center' }) },
  compare('PETER_DOWNS_UP', 'Compare it with another account. Click <b>@PETER_DOWNS_UP</b>.', ''),
  { t: 'Both posted <b>the same 4 links</b>, each time within a minute.', h: 'A cooking forum, a picture, and two Wikipedia lists of food poisonings. What they write around the links differs. The next list has every time both posted within a minute.', at: '#modal-body .posts', look: true, free: true },
  { t: 'Click <b>Back</b>.', at: '#back-to-single', done: () => modal() && !$('#back-to-single') },
  { t: 'Now your verdict. Choose <b>Looks coordinated</b>.', h: 'Surfer counts, you judge. “Cannot tell” and “Ruled out” are good answers too, if you say why.', at: () => $('.verdict input[value=coordinated]').closest('label'), done: () => $('.verdict input[value=coordinated]').checked },
  { t: 'Write down <b>why</b>.', h: 'Say what you read, so that somebody else can check it.', at: '.verdict textarea', text: WHY, any: true },
  close,
  { t: 'Click <b>Show these accounts as a network</b>.', at: '#view-coord-network-btn', done: () => $('#network-type').value === 'coordinationNetwork' && !busy() },
  { t: 'Each <b>dot</b> is an account, each line two that acted together.', h: 'The colors of the lines are in the key. The pair with the headlines lies apart from the sixty. Click a dot to read the posts of an account. In the settings you choose what the color and the size of a dot mean.', at: '.graph-area', look: true, before: () => sleep(way.quick ? 0 : 2200) },
  { t: 'Click <b>Table</b>.', at: '#view-table-btn', before: () => $('#view-table-btn').scrollIntoView({ block: 'center' }), done: () => seen($('#table-view')) },
  { t: 'The same accounts as a <b>list</b>.', h: 'Those that acted together most often are at the top. The head of a column sorts by it, a row opens the account. So you can go through all of them and write down a verdict for each.', at: '#table-view', look: true },

  { part: 'Change the settings', enter: check, ...settings },
  { ...within('300', 'Under “Within how long of each other”, choose <b>5 minutes</b>.', 'Does the finding hold with another setting?'), before: () => { minute = found().suspiciousUsers; } },
  again(300),
  { t: () => `<b>${people()} accounts</b>, and about ${chance()} by chance.`, h: () => `${[...found().suspiciousUsers].filter(u => minute.has(u)).length} of them were there with 1 minute as well. So the finding does not hang on this one setting.`, at: '#headline', look: true },
  settings,
  within('1800', 'Now choose <b>30 minutes</b>.'),
  again(1800),
  { t: () => `<b>${people()} accounts</b>, but about ${chance()} by chance.`, h: 'That is more than half. Within 30 minutes many accounts meet that have nothing to do with each other. More accounts are not a better finding.', at: '#headline', look: true },
  settings,
  within('60', 'Choose <b>1 minute</b> again.'),
  { t: 'Below are the <b>filters</b>.', h: 'With a minimum engagement, only posts with that many likes, comments and shares count. The search field shows where an account or a hashtag is in the network. The days can also be set in the chart, as in the next step.', at: () => $('#date-start').closest('.fsec'), look: true },
  { t: 'Drag across the <b>first three days</b> in the chart.', h: 'That keeps only the posts of 23 to 25 November, before the story began.', at: chart, before: () => panel(false), spot: day('23T02:00'), to: day('25T18:00'), run() { return drag(this.spot(), this.to, chart()); }, done: () => $('#date-end').value === '2015-11-25' && !busy() },
  look('Click <b>Look for coordination</b>.', 'Other posts are in view now, so the old result is gone.'),
  { t: () => `On these days only <b>${people()} accounts</b> act together: the pair with the headlines.`, h: 'The sixty do not show at all. It depends on the days in your file whether a group shows. “Nobody found” never means that nobody acted together.', at: '#headline', look: true },
  { t: 'Click <b>once</b> on the chart.', h: 'That brings all days back.', at: chart, before: () => chart().scrollIntoView({ block: 'center' }), spot: day('27T00:30'), run: () => clickAt(day('27T00:30')(), chart()), done: () => !$('#date-start').value && !busy() },

  { part: 'Test the check', enter: explore, ...settings },
  { t: 'Click <b>Test the check</b>.', h: 'How small a group would Surfer still find in this file? Try it with a group that you know.', at: '#synthetic-panel summary', done: () => $('#synthetic-panel').open },
  { t: 'Click <b>Plant the group and run the check</b>.', h: 'Six made-up accounts go into the data. They post together 8 times.', at: '#syn-inject-btn', done: () => !busy() && !!$('#synthetic-report').textContent.trim() },
  { t: () => `<b>${$('#synthetic-report b')?.textContent}</b> planted accounts were found.`, h: () => (/^0 /.test($('#synthetic-report b')?.textContent) ? 'In a file this busy, 8 times together can be chance. So a small group can be in your file without being found. Raise the numbers in the fields above to see where the limit lies.' : 'So a group of this size would be found in this file. Lower the numbers in the fields above to see where the limit lies.'), at: '#synthetic-report', look: true },
  { t: 'Click <b>Remove them</b>.', h: 'Made-up posts must not get into your results. Surfer exports nothing until they are gone.', at: '#syn-remove-btn', done: () => !busy() && !seen($('#syn-remove-btn')) },

  { part: 'Save it', enter: explore, ...look('Click <b>Look for coordination</b> once more.', 'So that what you save is counted from the real posts only.'), before: () => { panel(false); judge(); } },
  settings,
  { t: 'Click <b>Save and export</b>.', h: 'Nothing has left your device so far, and nothing is kept unless you save it.', at: '#section-export summary', done: () => $('#section-export').open },
  { t: 'Choose what you need. Each one is a <b>file</b>.', h: '<b>Project</b>: everything, to go on later. <b>Report</b>: the counts, how they were made, and the posts behind them. <b>Accounts</b>: a table with your verdicts. <b>Network</b>: for other programs.', at: '#section-export .side-stack', look: true, free: true },
  ...toCase('The accounts you gave a verdict are offered, each with your reason and its counts.')
];
export const end = { t: 'That is how the two groups were found.', h: 'Now take data of your own. Collect all posts on a topic, by everybody, and not only by the accounts you suspect. Only then can you see what is ordinary on that topic.' };
