// A photo goes to a colleague and a finished project comes back. The colleague is a second frame with the same page, which the example
// uses in their place: beside the tool where there is room, out of sight on a phone. HRC Share itself opens with a password. Here
// hrcshare/practice.js takes the place of the locked part: it passes real files between the two frames and can reach nothing else.
import { frame, win, $, until, sleep, way, give, type, put } from '../tool.js';

const J = await (await fetch('../standpoint/samples/hospital.standpoint.json')).text(), P = JSON.parse(J).photo;
const other = Object.assign(document.createElement('iframe'), { title: 'The browser of your colleague', inert: true }); frame.parentElement.classList.add('two'); frame.parentElement.append(other);
const theirs = (q) => other.contentWindow.document.querySelector(q), side = () => other.getBoundingClientRect().width > 100, theirCode = (q) => theirs(q).textContent.trim();
const photo = async () => { const b = await (await fetch(P.data)).blob(); return new win.File([b], P.name, { type: P.type }); };
const press = async (q, ms = 1100) => { await sleep(way.quick ? 0 : ms); theirs(q).scrollIntoView({ block: 'center' }); if (!way.quick) await sleep(350); theirs(q).click(); }, fill = async (q, v) => { await sleep(way.quick ? 0 : 900); theirs(q).scrollIntoView({ block: 'center' }); put(theirs(q), v); };
const isOpen = (q) => q('#scrStart') && !q('#scrStart').hidden; // the stand-in for the locked part is there
const noClipboard = () => Object.defineProperty(win.navigator, 'clipboard', { configurable: true, value: { writeText: async () => {} } }); // what people have copied themselves stays as it is
let reply = '', invite = '', same = '';

async function fresh() { // the colleague has just opened the page
  reply = invite = same = ''; await until(() => isOpen($), 15000); noClipboard();
  await new Promise(ok => { other.onload = ok; other.src = `../hrcshare/?learn&${Date.now()}`; }); await until(() => isOpen(theirs), 15000); other.contentWindow.showSaveFilePicker &&= () => Promise.reject(new Error('No question where to save it'));
}
async function answer() { reply = ''; await fill('#offerIn', $('#offerOut').value); await press('#readOffer'); await until(() => !theirs('#scrRecv').hidden); await press('#acceptOffer', 1500); await until(() => theirs('#answerOut').value, 20000); await sleep(way.quick ? 0 : 900); reply = theirs('#answerOut').value; }
async function offer() { invite = ''; const w = other.contentWindow; theirs('#brand').click(); theirs('[name=lane][value=hardened]').click(); const d = new w.DataTransfer(); d.items.add(new w.File([J], `${P.name.replace(/\.\w+$/, '').replace(/[^\p{L}\p{N}]+/gu, '-')}.standpoint.json`, { type: 'application/json' })); theirs('#fileInput').files = d.files; theirs('#fileInput').dispatchEvent(new w.Event('change', { bubbles: true })); await until(() => theirs('#offerOut').value, 20000); invite = theirs('#offerOut').value; }
async function connect() { await fill('#answerIn', $('#answerOut').value); await press('#acceptAnswer'); }
async function arrived() { const b = await (await fetch(theirs('#downloadLink').href)).arrayBuffer(), h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map(x => x.toString(16).padStart(2, '0')).join(''); same = h === P.sha256 ? h : ''; }
const choose = async () => { give($('#fileInput'), await photo()); }, ready = () => !$('#scrSend').hidden && !!$('#offerOut').value;
async function upTo(n) { // the beginning of a part, for people who jump there
  await fresh(); if (n === 4) return; $('#moreOpts').open = true; $('[name=lane][value=hardened]').click(); await choose(); await until(ready, 20000); if (n < 3) return;
  const q = way.quick; way.quick = true; try { await answer(); } finally { way.quick = q; } put('#answerIn', reply); $('#acceptAnswer').click(); await until(() => !$('#senderVerify').hidden && /Connected/.test($('#status').textContent), 20000);
}
const log = (e) => console.warn('The colleague:', e);

export default [
  { part: 'Choose the file', enter: fresh, t: 'You send a photo to <b>a colleague</b>.', h: () => `The example plays the colleague${side() ? ', on the right' : ''}, who has the same page open. Both browsers are on this page here, so nothing leaves your device. The real tool sends the file straight to the other person. No server keeps a copy.`, at: '#dropZone', ring: false, look: true },
  { t: 'HRC Share itself opens with <b>a password</b>.', h: 'You get it from the person you work with at the Investigations Lab. The other person needs one as well. This example does without, because it can only send to itself.', at: '#dropZone', ring: false, look: true },
  { t: 'Now what it <b>does not protect</b>.', h: 'You both learn each other’s internet address. So the transfer is private, but not anonymous. Whoever has to hide where they are should use OnionShare instead.', at: '#scrStart .note', look: true },
  { t: 'Click <b>More options</b>.', h: 'Two things to decide before you choose the file.', at: '#moreOpts summary', done: () => $('#moreOpts').open },
  { t: 'Here it stays with <b>Same network only</b>.', h: 'It works when both of you use the same Wi-Fi, office network or VPN. Between two homes you need “Across networks”. A Google server then sees both addresses, but not the file. “Test this network” says whether it is likely to work.', at: () => $('[name=net][value=lan]').closest('label'), look: true },
  { t: 'Choose <b>Compare a verification code first</b>.', h: 'Someone who has a password and can change your messages could get in between. With this option you would notice.', at: () => $('[name=lane][value=hardened]').closest('label'), done: () => $('[name=lane][value=hardened]').checked },
  { t: 'Click <b>Choose a file to send</b>.', h: 'The example puts in the photo of the hospital in Chernihiv. Messengers often shrink a photo and remove what is stored in it, such as the date. Here every byte stays as it is.', at: '#pick', instead: true, run: choose, slow: 'Writing the invite code.', done: ready },

  { part: 'Swap the codes', enter: () => upTo(2), t: 'Click <b>Copy invite code</b>.', h: 'The code says how to reach your browser, and the name and size of the file. Send it through a channel you trust, such as an encrypted messenger. Here the example delivers it.', at: '#copyOffer' },
  { t: 'Your colleague <b>pastes it</b> and gets a reply code.', h: 'Their page shows the name and size of the file first. They can still say no.', at: '#offerOut', wait: true, before() { answer().catch(log); }, slow: 'Your colleague’s browser is writing the reply.', done: () => !!reply },
  { t: 'Click the empty field. The example <b>pastes the reply</b>.', h: 'Your colleague has sent it back through the messenger.', at: '#answerIn', instead: true, run: () => type('#answerIn', reply), done: () => !!$('#answerIn').value && $('#answerIn').value === reply },
  { t: 'Click <b>Connect and send</b>.', h: 'Nothing is sent yet, only the connection is made.', at: '#acceptAnswer', slow: 'The two browsers are looking for each other.', done: () => !$('#senderVerify').hidden && /Connected/.test($('#status').textContent) },

  { part: 'Compare and send', enter: () => upTo(3), t: 'Compare the <b>six digits</b> in a call.', h: () => `Your colleague reads out <b>${theirCode('#receiverAuthCode')}</b>. If someone had got in between, the digits would differ. Then stop, and start again on another channel.`, at: '#senderAuthCode', look: true },
  { t: 'Click <b>The codes match, send the file</b>.', at: '#confirmSenderAuth', done: () => $('#confirmSenderAuth').disabled },
  { t: 'Your colleague <b>confirms</b> as well.', h: 'The file is sent once both of you have confirmed.', at: '#scrSend, #scrXfer', wait: true, before() { press('#confirmReceiverAuth', 1600).then(() => until(() => !theirs('#downloadLink').hidden, 60000)).then(arrived).catch(log); }, slow: 'The photo is on its way.', done: () => !!same },
  { t: 'It has arrived, <b>byte for byte</b>.', h: () => `The photo has the same fingerprint on both sides (${same.slice(0, 12)}…). So you can still show that it is the original. Keep the page open until the other person says that the file is there.`, at: '#progress', look: true },

  { part: 'Receive a file', async enter() { await upTo(4); await offer(); }, skip: () => !$('#scrStart').hidden, t: 'Click <b>Start another transfer</b>.', h: 'Now the other way round. Your colleague has found out in Standpoint where the photo was taken, and sends you the project.', at: '#again', before() { invite = ''; }, done: () => !$('#scrStart').hidden },
  { t: 'Click the field. The example <b>pastes the invite code</b>.', h: 'Your colleague has chosen the file and sent you the code. The file is what they worked out in Standpoint: where the photo was taken.', at: '#offerIn', instead: true, async before() { if (!invite) await offer().catch(log); }, run: () => type('#offerIn', invite), done: () => !!invite && $('#offerIn').value === invite },
  { t: 'Click <b>Read the invite</b>.', h: 'Your browser reads the code. It contacts nobody yet.', at: '#readOffer', done: () => !$('#scrRecv').hidden },
  { t: 'Is this <b>the file you expect</b>?', h: 'Look at the name and the size. Ask the other person if something is odd.', at: '#recvName', also: ['#recvChecks'], look: true },
  { t: () => `Click <b>${$('#acceptOffer').textContent}</b>.`, h: () => win.showSaveFilePicker ? 'Your browser would ask now where to save the file. The example skips that, so the file waits in the page until you save it.' : 'The file will wait in the page until you save it.', at: '#acceptOffer', before() { if (win.showSaveFilePicker) win.showSaveFilePicker = () => Promise.reject(new Error('No question where to save it')); }, slow: 'Writing the reply code.', done: () => !$('#replyBlock').hidden },
  { t: 'Click <b>Copy reply code</b>.', h: 'It goes back the way the invite came. Here the example delivers it.', at: '#copyAnswer' },
  { t: 'Your colleague pastes it and <b>connects</b>.', at: '#replyBlock', wait: true, before() { connect().catch(log); }, slow: 'The two browsers are looking for each other.', done: () => !$('#receiverVerify').hidden && /\d/.test(theirCode('#senderAuthCode')) },
  { t: 'Compare the digits. Then click <b>The codes match, accept the file</b>.', h: () => `Your colleague reads out <b>${theirCode('#senderAuthCode')}</b>.`, at: '#confirmReceiverAuth', done: () => $('#confirmReceiverAuth').disabled },
  { t: 'Your colleague <b>confirms</b> as well.', at: '#scrRecv, #scrXfer', wait: true, before() { press('#confirmSenderAuth', 1400).catch(log); }, slow: 'The file is on its way.', done: () => !$('#downloadLink').hidden },
  { t: 'The file is here. <b>Save it</b> if you like.', h: 'It is an ordinary file now, no longer encrypted. Open it with the same care as any download. This one opens in Standpoint, where you can repeat the work.', at: '#downloadLink', look: true, free: true }
];
export const end = { t: 'Now you can send and receive files without a server.', h: 'HRC Share asks for a password first. You get it from the Investigations Lab. In the Case file, “Send the case to a colleague” brings the whole case there, already encrypted. Give its passphrase in a call.' };
