/**
 * A person's verdict on each account: what they concluded after reading its posts, and why.
 * The detector only raises signals; this is where the judgement is written down. Verdicts are kept
 * in the project file and go into the report, the CSV and the kit's case.
 */
import { cibDetection, idToNode, rawData } from './state.js';
import { normalizeUserIdentifier } from './post-utils.js';
import { accountIndex, countsText, fmtWindow } from './evidence.js';

export const VERDICTS = { coordinated: 'Looks coordinated', unsure: 'Cannot tell', ruledout: 'Ruled out' };
const verdicts = new Map(); // account -> { v, note, at }
let current = null, unsaved = false;

export const verdictFor = (id) => verdicts.get(normalizeUserIdentifier(id)) || null;
export const verdictsToJSON = () => [...verdicts.entries()];
export function setVerdicts(list) {
  verdicts.clear(); unsaved = false;
  for (const [id, x] of Array.isArray(list) ? list : []) if (VERDICTS[x?.v]) verdicts.set(String(id), { v: x.v, note: String(x.note || '').slice(0, 1000), at: String(x.at || '') });
}
export const markVerdictsSaved = () => { unsaved = false; };

export function renderVerdict(node, body) {
  current = node;
  if (!body || node.type !== 'user') return;
  const el = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const had = verdictFor(node.id), box = el('fieldset', { className: 'verdict' });
  box.style.cssText = 'border:1px solid var(--line-2);border-radius:3px;margin:14px 0 0;padding:10px 12px;display:grid;gap:8px';
  const note = el('textarea', { rows: 2, maxLength: 1000, value: had?.note || '', placeholder: 'What you read, and what convinced you' });
  note.style.cssText = 'width:100%;font:14px/1.45 var(--sans);border:1px solid var(--line-2);border-radius:3px;padding:6px 8px';
  note.setAttribute('aria-label', 'Why');
  const radios = Object.entries(VERDICTS).map(([k, label]) => el('input', { type: 'radio', name: 'verdict', value: k, checked: had?.v === k, ariaLabel: label }));
  const store = () => {
    const v = radios.find(r => r.checked)?.value;
    if (v) { verdicts.set(normalizeUserIdentifier(node.id), { v, note: note.value.trim(), at: new Date().toISOString() }); unsaved = true; }
  };
  radios.forEach(r => r.addEventListener('change', store)); note.addEventListener('input', store);
  const clear = el('button', { type: 'button', className: 'btn sm', textContent: 'Clear', onclick: () => { verdicts.delete(normalizeUserIdentifier(node.id)); radios.forEach(r => { r.checked = false; }); note.value = ''; unsaved = true; } });
  const save = el('button', { type: 'button', className: 'btn sm', textContent: 'Save to case' }); save.dataset.kitSave = '';
  const row = el('div', {}, ...radios.map((r, i) => { const l = el('label', { className: 'chk' }, r, ` ${Object.values(VERDICTS)[i]}`); l.style.marginRight = '14px'; return l; }));
  const foot = el('div', {}, clear, ' ', save);
  box.append(el('legend', { textContent: 'Your verdict, after reading the posts' }), row, note, foot);
  body.append(box);
}

let dataFile = null;
export const setDataFile = (f) => { dataFile = f; };
window.kitCase = {
  file: () => dataFile,
  offer() {
    const planted = rawData.some(p => p?.synthetic);
    const open = document.getElementById('node-modal')?.style.display === 'flex' && current?.type === 'user' ? [current.id] : [];
    const judged = [...idToNode.keys()].filter(id => verdictFor(id)), index = accountIndex(cibDetection);
    const list = open.length ? open : judged.length ? judged : [...index.keys()].sort((a, b) => index.get(b).sync - index.get(a).sync || index.get(b).links - index.get(a).links).slice(0, 100);
    return list.map(id => {
      const node = idToNode.get(id), name = node?.label || cibDetection?.names?.get(id) || id, v = verdictFor(id), x = node?.together || index.get(id);
      const posts = rawData.filter(p => p?.data?.author && [p.data.author.id, p.data.author.uniqueId].map(normalizeUserIdentifier).includes(normalizeUserIdentifier(id)));
      const out = v?.v === 'ruledout' && v.note;
      return {
        key: `surfer:${normalizeUserIdentifier(id)}`, title: `Account @${String(name).replace(/^@/, '')}${v ? `: ${VERDICTS[v.v].toLowerCase()}` : ''}`, kind: 'account',
        text: [v?.note?.replace(/([^.!?…])$/, '$1.'), x && `In a group of ${cibDetection.groups[x.group].users.length} accounts. Closest to @${x.partners[0].name}: ${countsText(x.partners[0])}, within ${fmtWindow(cibDetection.window)} of each other.`, `${posts.length} posts in the data.`, planted && 'The data included planted test accounts.', 'Counts are a reason to look, not proof of coordination.'].filter(Boolean).join(' '),
        source: dataFile ? { file: dataFile } : { name: 'Social media data opened in Surfer' }, made: { by: 'Surfer' }, status: out ? 'dismissed' : 'lead', how: out ? v.note : '', pick: open.length > 0 || !!v
      };
    });
  }
};
if (!new URLSearchParams(globalThis.location?.search || '').has('learn')) addEventListener('beforeunload', (e) => { if (unsaved && verdicts.size) e.preventDefault(); }); // the example can be left at any time
