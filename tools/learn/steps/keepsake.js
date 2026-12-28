// An invented page on which a council says more than it may like later: what the button copied, what only a person can add,
// the sealed archive, and the same archive after somebody changed one word in it.
import { win, $, give, seen, toCase } from '../tool.js';
import { unzip, zip } from '../../keepsake/core.js';

let theirs = null; const tick = (name) => ({ at: () => $(`[name=${name}]`).closest('label'), done: () => !$(`[name=${name}]`).checked });
async function changed() { // the archive that was just sealed, with one word changed in the text of the page
  const files = await unzip(win.kitCase.file()), text = await files.get('text.txt').text(); files.set('text.txt', new Blob([text.replace('told about this in November', 'told about this in March')]));
  return new win.File([await zip([...files])], 'footbridge, sent back.zip', { type: 'application/zip' });
}

export default [
  { part: 'Copy the page', t: 'This is the <b>button</b> that keeps a page.', h: 'You drag it to your bookmarks bar once. Then you press it on any page you want to keep, and it copies that page from your own browser, just as you see it.', at: '#button', look: true },
  { t: 'Click <b>Open the sample</b>.', h: 'Here the button was pressed for you, on an invented page about a closed bridge. The council writes there that it had been told about the soft wood in November. A sentence like that can be gone tomorrow.', at: '#sample', done: () => seen($('#copy-of')) },
  { t: 'This is the <b>whole page</b>, from top to bottom.', h: 'The strip above it gives the address and the time. You can scroll down and read it. The sentence about November is below the drawing of the bridge.', at: '.pic', look: true, free: true },
  { t: 'This is <b>what was copied</b>.', h: 'The code of the page is there twice: as the site sent it, and as your browser had it. If something could not be copied, a yellow mark here tells you so, and says what you can do about it.', at: '#copy-of .checks', look: true },

  { part: 'Complete the record', t: 'Type <b>your name</b>.', h: 'Someone may want to ask the person who made the copy, perhaps years from now. Initials or a staff number are fine too, as long as your organisation knows who that is.', at: '[name=collector]', text: 'A. Collector', any: true },
  { t: 'Write <b>why</b> you are keeping this page.', h: 'The Berkeley Protocol asks for it, so that others can follow your decision later.', at: '[name=why]', text: 'The council says that it was told about the soft wood in November.', any: true },
  { t: 'Open <b>What you know about the content</b>.', h: 'The tool knows when you copied the page. When it was written, where and by whom is something that only a person can judge.', at: '#form summary', done: () => $('#form details').open },
  { t: 'Fill in <b>when it was made</b>.', h: 'The page says so itself, below its title: written on 14 March, changed on 16 March.', at: '[name=when]', text: '14 March 2026, changed on 16 March', any: true },
  { t: 'Take out the tick at <b>The internet address of this computer</b>.', h: 'The protocol asks for this address. It can also show where you are, so please leave it out whenever that could put someone in danger. For practice nobody needs it.', ...tick('ip') },
  { t: 'Take out the tick at <b>Who runs the site</b> as well.', h: 'This site is invented, so there is nobody to ask about. For a real page, leave it in.', ...tick('whois') },

  { part: 'Seal it', t: 'Click <b>Seal and save the archive</b>.', h: 'Every file gets a fingerprint, and two independent clocks sign the list of all fingerprints. They never see the page.', at: '#seal', slow: 'The two clocks are being asked.', done: () => seen($('#done')) },
  { t: 'The archive is <b>sealed</b>.', h: 'If a file is changed from now on, its fingerprint no longer fits. With a page of your own, the ZIP file is in your downloads folder now. The example leaves that out.', at: '#done .checks', look: true },
  { t: 'The archive holds a <b>report</b>.', h: 'It follows the form in the Berkeley Protocol: who collected what, when, from where and with which tools, with every fingerprint. “Read the report” opens it in a new tab.', at: '#read', look: true, free: true },
  ...toCase('It offers the archive, with the address of the page, the time and the fingerprint.'),

  { part: 'Check an archive', t: 'Click <b>Keep another page</b>.', h: 'Suppose a colleague sends you this archive a year from now. Is it still the way it was sealed?', at: '#again', before: async () => { theirs = await changed(); }, done: () => seen($('#start')) },
  { t: 'Click <b>Choose files</b>.', h: 'The example gives the tool the archive that came back.', at: '#pick', instead: true, run: () => give('#file', theirs), done: () => seen($('#checked')) },
  { t: 'Somebody <b>changed a file</b>, and the check says which one.', h: 'In the text of the page, “November” has become “March”. The picture and the code still have their fingerprints, and they show what the page really said.', at: '#checked .checks', look: true }
];
export const end = { t: 'That is how a page is kept, sealed and checked.', h: 'Now drag the button to your bookmarks bar and try it on a page of your own. Keep the ZIP file as it is, and work with a copy of it.' };
