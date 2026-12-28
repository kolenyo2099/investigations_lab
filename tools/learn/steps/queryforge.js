// Learn QueryForge: who warned about the two dams above Derna, Libya, before they broke in September 2023? From the first
// words to a search that others can repeat. The outlets come from Media Cloud (CC0) and the GDELT Project.
import { win, all, $, until, seen, named, toCase, put } from '../tool.js';

const EN = 'Derna dam, Derna dams, Wadi Derna', WORDS = [EN, 'سد درنة', 'سدود درنة', 'وادي درنة'].join(', '), DAY = '2023-09-11', PROJECT = 'Dams of Derna', OTHER = 'hizbaltahriralmasry.org', OWN = 'libyaupdate.com';
const NOTE = 'A. Ashoor, 2022, journal of Sebha University: high risk of floods, the dams of Wadi Derna need regular maintenance. sebhau.edu.ly/journal/jopas/article/view/2137';
const K = () => win.kitLearn, state = () => K().state, on = (l) => l.filter(i => i.on).length, group = (n) => state().groups[n]?.items || [], line = (s) => all('#vaultBody .vitem').find(r => r.textContent.includes(s)), tick = (n) => () => all('#vaultBody .vgroup-head input')[n];
const sites = () => win.allSites().length, plan = () => win.sweepPlan(), pdf = (text) => () => { const e = all('.ledger-entry').find(e => /filetype:pdf/.test(e.textContent)); return e && all('button', e).find(b => b.textContent === text); };
const calm = () => { const e = win.document.activeElement; if (e !== win.document.body) e?.blur(); }; // the tool's own yellow frame around a field would look like the ring
const whole = (id) => () => $(id).addEventListener('mousedown', (e) => { if (win.document.activeElement !== e.target) { e.preventDefault(); e.target.focus(); } }); // wherever a date is pressed, typing begins with its first part
async function quiet(press) { // the tool runs its search, only the tab with Google does not open, so that nobody is led away. The entry in the ledger is made all the same
  const open = win.open, n = K().entries.length; win.open = () => null; try { press(); } finally { win.open = open; } await until(() => K().entries.length > n, 5000);
}
const search = (e) => ({ at: e, instead: true, run: () => quiet(() => (typeof e === 'string' ? $(e) : e()).click()) });

// What the parts before have done, for people who begin later
const ready = async () => { await until(() => K()); await K().ready; };
async function asked() { await ready(); win.openProjects(true); put('#projectName', PROJECT); named('Create project')().click(); await until(() => !$('#projectDialog').open, 5000); put('#startTerms', 'Derna dam'); named('Build the query')().click(); calm(); }
async function worded() { await asked(); $('#btnClear').click(); put('#termsOr', WORDS); put('#dateUntil', DAY); }
async function looked() { await worded(); $('#opDetails').open = true; $('[data-op-id=filetype]').click(); $('#opAddBtn').click(); await quiet(() => $('#btnSearch').click()); $('#opChips .chip-x').click(); $('#opDetails').open = false; }
async function picked() { await looked(); $('#step0').open = true; $('#doorDb').click(); win.chooseCountry('LY'); await win.runDbFetch(); group(0).find(i => i.domain === OTHER).on = false; win.openVault(false); win.render(); calm(); }
async function listed() { await picked(); put('#dbPick', 'gdelt'); await win.runDbFetch(); for (const i of group(1)) i.on = /liby/.test(i.domain); win.openVault(false); $('#step3').open = true; win.addExtraSite(OWN); calm(); }
async function swept() { await listed(); $('#btnSweep').click(); put('#sweepUnit', 'months'); for (let i = 0; i < 2; i++) await quiet(() => $('#sweepNext').click()); win.closeSweep(); calm(); }

export default [
  // ------------------------------------------------------------------ 1
  { part: 'Ask a question', enter: ready, before: async () => { await ready(); calm(); }, t: 'Who warned about the dams above Derna?', h: 'In the night of 10 to 11 September 2023 two dams above the Libyan city of Derna broke. Thousands of people died. This example builds a search for what was written about the dams before that night.', at: '#startForm', look: true },
  { t: 'Choose <b>New project…</b> under <b>Project</b>.', h: 'Every search is written down in the project it belongs to. One project for each question keeps them apart.', at: '#startProject', pick: '__new', done: () => $('#projectDialog').open },
  { t: `Type a name for the project, such as <b>${PROJECT}</b>.`, h: '', at: '#projectName', text: PROJECT, any: true, after: calm },
  { t: 'Click <b>Create project</b>.', h: 'From now on your searches are noted there, with day and time. At the top of the page you can change to another project.', at: named('Create project'), done: () => !$('#projectDialog').open },
  { t: 'Under <b>What are you looking for?</b>, type <b>Derna dam</b>.', h: 'Start with the words that come to mind first.', at: '#startTerms', text: 'Derna dam', after: calm },
  { t: 'Click <b>Build the query</b>.', h: 'A query is what you ask a search engine. If you already have a finished one for Google, <b>Simple search</b> takes it as it is.', at: named('Build the query'), done: () => seen($('#termsAnd')), after: calm },
  { t: 'Read what Google would be asked.', h: 'Google is told to take words exactly as they are written. This query misses pages about “the dams of Derna”, because it says “dam”. And it misses pages in Arabic.', at: '#queryCard', look: true },

  // ------------------------------------------------------------------ 2
  { part: 'Find all the words', enter: asked, t: 'Click <b>Clear all</b>.', h: 'You will write the same thing in several ways instead.', at: '#btnClear', done: () => !$('#termsAnd').value },
  { t: `Under <b>Terms where any one is enough</b>, type <b>${EN}</b>.`, h: 'A wadi is a valley whose river is often dry. The two dams stood in the Wadi Derna, and some texts name only the valley. The fields above are for words that must all be there, and for an exact phrase.', at: '#termsOr', text: EN },
  { t: 'Add the same three in Arabic. <b>Do it for me</b> types them.', h: 'Most of what is written in Libya is in Arabic. Ask somebody who speaks the language which words people use. A translation by a machine is only a start.', at: '#termsOr', text: WORDS, any: () => /[\u0600-\u06ff]/.test($('#termsOr').value) },
  { t: 'Look at the query again.', h: 'OR means that one of them is enough. Words between quotation marks have to stand side by side. Collect your own words in the same way: one and many, other spellings, old names, every language.', at: '#queryCard', look: true, before: calm },
  { t: 'Set the second date under <b>Published between</b> to <b>11 September 2023</b>.', h: 'Since the flood thousands of pages use the same words, and they come first. “Before” leaves out this day and everything after it.', at: '#dateUntil', before: whole('#dateUntil'), text: '09112023', run: () => put('#dateUntil', DAY), done: () => $('#dateUntil').value === DAY, after: calm },
  { t: 'Do not trust the date alone.', h: 'Google often guesses when a page was published, and a page that was changed later can have the wrong date. Look for the date on the page itself. An archive such as the Wayback Machine shows older versions.', at: '#queryCard', look: true },

  // ------------------------------------------------------------------ 3
  { part: 'Look for documents', enter: worded, t: 'Click <b>Narrow it down further</b>.', h: 'A warning can stand in a study or in the report of an authority long before it is in the news. Many of these are PDF files.', at: '#opDetails summary', done: () => $('#opDetails').open },
  { t: 'Click <b>File type</b>.', h: 'The other filters ask for a word in the headline, in the address or in the text, or leave out pages with a certain word.', at: '[data-op-id=filetype]', done: () => seen($('#opPanelSelect')) },
  { t: 'Click <b>Add filter</b>.', h: 'PDF is chosen already. The list beside it also has tables, presentations and maps.', at: '#opAddBtn', done: () => state().operators.length },
  { t: 'Click <b>Search Google</b>.', h: 'With your own query Google opens in a new tab. Here it stays closed, so that you do not leave the example. The search is noted in the <b>Search ledger</b> all the same.', ...search('#btnSearch') },
  { t: 'Click the × beside <b>filetype:pdf</b>.', h: 'The filter is not needed for the next search, which goes through the news.', at: '#opChips .chip-x', done: () => !state().operators.length },

  // ------------------------------------------------------------------ 4
  { part: 'Pick the outlets', enter: looked, t: 'Click <b>Search inside a list of sites</b>.', h: 'On the whole web large sites come first, and a small local paper gets lost. So the next search asks the news outlets of the country, and only those.', at: '#step0 summary', done: () => $('#step0').open },
  { t: 'Click <b>Browse source databases</b>.', h: 'You can also bring a list of your own, as a Google Sheet or as pasted text.', at: '#doorDb', done: () => !$('#panelDb').hidden },
  { t: 'Under <b>Country</b>, type <b>Libya</b>.', h: 'The first database is <b>Media Cloud</b>, a research project that sorts news sites by country.', at: '#countryPick', text: 'Libya' },
  { t: 'Click <b>Libya</b> in the list.', h: 'The number beside a country says how many sites the database has there.', at: '#countryList [data-iso=LY]', also: ['#countryPick'], run: () => win.chooseCountry('LY'), done: () => state().country === 'LY', after: calm },
  { t: 'Click <b>Fetch sources</b>.', h: '', at: '#dbFetch', done: () => state().vaultOpen, after: calm },
  { t: () => `Media Cloud has <b>${group(0).length} sites</b> for Libya.`, h: '<b>asserted</b> means that the makers of the list say so. Each address is a link, so that you can look at the ones you do not know. Some may be gone, or belong to somebody else now.', at: () => all('#vaultBody .vgroup')[0], look: true },
  { t: `Take out <b>${OTHER}</b>.`, h: 'Click the tick in front of it. In Arabic the address reads “Egyptian Liberation Party”. That does not sound like a Libyan news outlet. Every list has mistakes, so read it line by line.', at: () => line(OTHER)?.querySelector('input'), done: () => !group(0).find(i => i.domain === OTHER).on },
  { t: 'Click <b>Close</b>.', h: '', at: '#vaultCloseBtn', done: () => !state().vaultOpen },
  { t: () => `Now ${sites()} sites are asked, and nothing else.`, h: '“site:” and an address mean: only pages from there. Scroll in the grey box to see them all. <b>Copy query</b> takes it along, for example into a mail.', at: '#queryCard', look: true, free: true },

  // ------------------------------------------------------------------ 5
  { part: 'Check a second list', enter: picked, t: 'Under <b>Database</b>, choose <b>GDELT</b>.', h: 'Two lists know more than one. GDELT collects news from all over the world. A computer guessed the country of each site from what it writes about.', at: '#dbPick', pick: 'gdelt' },
  { t: 'Click <b>Fetch sources</b>.', h: 'The database <b>Wikidata</b> also has universities and authorities. It is asked online. It then learns the country and the kind of source, but never your words.', at: '#dbFetch', done: () => group(1).length, after: calm },
  { t: () => `<b>${group(1).length}</b> more sites, marked <b>inferred</b>.`, h: 'Inferred means guessed. Scroll through the names: burgershereandthere.com is hardly a Libyan paper. It wrote about Libya at some time, and the computer put it there.', at: () => all('#vaultBody .vgroup')[1], look: true },
  { t: 'Click the tick beside the name of this group.', h: 'That takes them all out. Then you pick the good ones.', at: tick(1), done: () => !on(group(1)) },
  { t: 'In the field <b>Filter sources</b>, type <b>liby</b>.', h: 'You then see only addresses with Libya in them, in English or in French.', at: '#vaultFilter', text: 'liby', after: calm },
  { t: 'Click the tick beside the name of the group again.', h: 'It counts only for what you see now. A Libyan outlet without Libya in its address is lost this way. For your own search, read the whole list.', at: tick(1), done: () => on(group(1)) },
  { t: () => `Click <b>Close</b>.`, h: () => `${on(group(1))} of the ${group(1).length} are in.`, at: '#vaultCloseBtn', done: () => !state().vaultOpen },
  { t: 'Click <b>Add single sites by hand</b>.', h: 'The list of GDELT ends in 2021. Outlets that are younger, or that nobody put on a list, you add yourself.', at: '#step3 summary', done: () => $('#step3').open },
  { t: `Type <b>${OWN}</b>.`, h: 'The Libya Update began in 2021 in Benghazi, the largest city in the east of the country, where Derna lies as well. You can also paste a whole link. The tool keeps the part it needs.', at: '#domainInput', text: OWN, after: calm },
  { t: 'Click <b>Add site</b>.', h: '', at: '#domainAddBtn', done: () => state().extraSites.length },
  { t: () => `Google cannot take ${sites()} sites at once.`, h: () => { const l = win.buildBatches(), n = win.googleWords(win.baseQuery()); return `It reads the first 32 words and ignores the rest. Your words use ${n}, and each site uses 1. So the tool makes ${l.length} searches of it, called passes: the first with ${l[0].sites.length} sites, the second with ${l[1]?.sites.length}.`; }, at: '#lenWarn', look: true },
  { t: 'Click <b>Next pass</b>.', h: 'This is the second search: the same words, and the rest of the sites. Only both together are complete.', at: '#bNext', done: () => state().batchIndex === 1 },

  // ------------------------------------------------------------------ 6
  { part: 'Go through the months', enter: listed, t: 'Click <b>Sweep a date range</b>.', h: 'A search for a whole year puts the best known pages first, and nobody reads to the end. A sweep asks for one short time after the other.', at: '#btnSweep', done: () => $('#sweepBackdrop').classList.contains('visible'), after: calm },
  { t: 'Check the period.', h: 'The last day comes from your query: it is the day before 11 September. The first day is one year earlier. Change it if your question reaches further back.', at: '.sweep-inputs', look: true },
  { t: 'Under <b>Window size</b>, choose <b>months</b>.', h: () => `In weeks this would be ${plan().total} searches. Choose the size so that you can read to the end what one search finds.`, at: '#sweepUnit', pick: 'months' },
  { t: () => `This is the plan: <b>${plan().total} searches</b>.`, h: () => `${plan().windows.length} months, and ${plan().passes} passes for each. The small numbers are the passes. A month gets its tick once all of them were run.`, at: '#sweepList', look: true },
  { t: 'Click <b>Open the next search</b>.', h: 'Here, too, Google stays closed. The first number turns blue, and the search goes into the ledger.', ...search('#sweepNext') },
  { t: 'Click the <b>2</b> in the first line.', h: 'You can take the searches in any order. Read what each one finds before you open the next. The tool remembers what is done, so you can go on tomorrow.', ...search(() => all('.sweep-cell')[1]) },
  { t: 'What if a sweep finds nothing?', h: 'Then Google shows no such page. That does not mean that nobody warned. Papers close and their sites disappear, and much is said only on Facebook, on television or in a letter.', at: () => all('.sweep-row')[0], look: true },
  { t: 'Click <b>Close</b>.', h: '', at: '#sweepClose', done: () => !$('#sweepBackdrop').classList.contains('visible') },

  // ------------------------------------------------------------------ 7
  { part: 'Write it down and save', enter: swept, t: 'Click <b>Search ledger</b>.', h: 'It holds every search of this project, the newest first, and every query that you keep for later with <b>Save query</b>.', at: '#ledgerOpen', done: () => $('#ledgerBackdrop').classList.contains('visible'), after: calm },
  { t: 'Read the newest entry.', h: 'You see the words, the pass, the month and the number of sites. The number with letters is a fingerprint of the entry. It would no longer fit if somebody changed the entry later.', at: '.ledger-entry', look: true },
  { t: 'Do you want to see what Google finds?', h: 'This is the search for PDF files. Click <b>Run again</b>, and Google opens in a new tab. Its results change from day to day. Come back to this tab afterwards, or go on without it.', at: pdf('Run again'), look: true, free: true },
  { t: 'Click <b>Add note</b>.', h: 'Write down what a search found while you still see it.', at: pdf('Add note'), done: () => seen($('.ledger-note-input')) },
  { t: 'Write what you found, and where.', h: 'This study is real. It came out in 2022, and reporters named it after the flood.', at: '.ledger-note-input', text: NOTE, any: true, after: calm },
  { t: 'Click <b>Seal note</b>.', h: 'The note gets a fingerprint too. Later notes are added below it.', at: named('Seal note'), done: () => K().entries.at(-1).event === 'annotation' },
  { t: 'For a search without a result there is <b>Found nothing</b>.', h: 'Click it only once you have read the results. It shows what you have covered, so that nobody has to search there again.', at: named('Found nothing'), look: true },
  { t: 'Click <b>Export, verify and retention</b>.', h: 'Retention means how long the entries are kept. They can also be deleted by themselves after 30 or 90 days, or after a year.', at: '#ledgerCard details summary', done: () => $('#ledgerCard details').open },
  { t: 'Click <b>Verify the chain</b>.', h: 'The tool works out every fingerprint anew and compares it.', at: '#ledgerVerify', done: () => /verified/.test($('#ledgerStatus').textContent) },
  { t: 'Nothing was changed.', h: 'The last fingerprint stands for the whole ledger. Put it into your notes, or send it to a colleague. Then it can be checked later whether the ledger is still the same.', at: '#ledgerStatus', look: true },
  { t: 'Take the ledger with you.', h: '<b>CSV</b> is a table, for the part of your report that says how you searched. <b>JSONL</b> also keeps what is needed to check the fingerprints. If the data of this browser is cleared, the ledger is gone.', at: '#ledgerCard details .ledger-toolbar', look: true, free: true },
  { t: 'Click <b>Done</b>.', h: '', at: '#ledgerDone', done: () => !$('#ledgerBackdrop').classList.contains('visible') },
  ...toCase('Your searches are offered, the newest first, with their notes.')
];

export const end = { t: 'Others can repeat and check this search.', h: 'With your own question: collect the words in every language, read the list of sites line by line, and note what each search found, even nothing. A page that you find is a lead. Save a copy, and check who wrote it and when.' };
