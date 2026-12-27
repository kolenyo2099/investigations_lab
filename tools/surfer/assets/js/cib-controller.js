/**
 * Coordination check: starts the worker, keeps the result, and shows it.
 */
import { filteredData, cibDetection, nodes, vizManager, setCibDetection } from './state.js';
import { saveCheckpoint, clearCheckpoint } from './data-loader.js';
import { openAccount, renderLegend } from './ui-controller.js';
import { createWorkerManager } from './worker-utils.js';
import { toast } from './notifications.js';
import { escapeAttr, escapeHtml } from './utils.js';
import { normalizeUserIdentifier } from './post-utils.js';
import { SIGNALS } from './co-action.js';
import { SIGNAL_INFO, accountIndex, contextLines, fmt, fmtWindow, plural, rowsFromPosts, signalLine, unpackDetection } from './evidence.js';

const TIMEOUT_MS = 15 * 60 * 1000;
const manager = createWorkerManager('assets/js/cib-worker.js');
let running = null;
const $ = (id) => document.getElementById(id);

/** Resolves when the result is on screen, or with 'cancelled'. A second call joins the running check. */
export function detectCIB() {
  if (!filteredData?.length) return Promise.resolve();
  return (running ||= run().finally(() => { running = null; }));
}

async function run() {
  const loading = $('loading'), text = $('loading-text'), cancel = $('cancel-cib-btn');
  loading.classList.add('active');
  text.textContent = 'Starting the check';
  let worker, onMessage, onCancel, timer;
  try {
    worker = await manager.ensureWorker();
    saveCheckpoint('CIB Detection', 0, { stage: 'Starting the check' }, { includeData: true });
    const result = await new Promise((resolve, reject) => {
      onMessage = ({ data: m }) => {
        if (m.type === 'progress') text.textContent = m.message;
        else if (m.type === 'complete') resolve(m.result);
        else if (m.type === 'error') reject(new Error(m.error));
      };
      onCancel = () => { manager.terminate(); resolve(null); };
      worker.addEventListener('message', onMessage);
      cancel.style.display = 'inline-block';
      cancel.addEventListener('click', onCancel);
      // A browser can stop a worker in a background tab without saying so.
      timer = setTimeout(() => { manager.markUnhealthy(); reject(new Error('It took more than 15 minutes. Try fewer dates or a shorter time window.')); }, TIMEOUT_MS);
      worker.postMessage({ type: 'detect', rows: rowsFromPosts(filteredData), window: Number($('time-window').value), meaning: $('compare-meaning').checked });
    });
    clearCheckpoint().catch(() => {});
    if (!result) return 'cancelled';
    setCibDetection(unpackDetection(result));
    showDetection();
  } catch (err) {
    clearCheckpoint().catch(() => {});
    toast('The check could not finish. ' + err.message, { type: 'error' });
    throw err;
  } finally {
    clearTimeout(timer);
    worker?.removeEventListener('message', onMessage);
    cancel.removeEventListener('click', onCancel);
    cancel.style.display = 'none';
    loading.classList.remove('active');
  }
}

/** Put the current result on screen: card, headline, network colours, exports. */
export function showDetection() {
  const has = !!cibDetection;
  $('export-report-btn').disabled = !has;
  $('export-csv-btn').disabled = !cibDetection?.suspiciousUsers.size;
  const option = document.querySelector('#network-type option[value="coordinationNetwork"]');
  if (option) option.disabled = !cibDetection?.suspiciousUsers.size;
  $('stat-suspicious').textContent = has ? fmt(cibDetection.suspiciousUsers.size) : '0';
  if (has) displayCIBResults(cibDetection); else $('cib-panel').style.display = 'none';
  applyCibFlags();
  if (has && vizManager) {
    vizManager.setMode('risk');
    $('viz-mode').value = 'risk';
    vizManager.refreshStyling();
    renderLegend();
  } else if (vizManager?.mode === 'risk') {
    vizManager.setMode('community');
    $('viz-mode').value = 'community';
    renderLegend();
  }
  window.dispatchEvent(new Event('surfer:cib-results'));
}

/** Mark the current network's dots with the latest result. */
export function applyCibFlags() {
  const byName = new Map();
  accountIndex(cibDetection).forEach((x, id) => byName.set(normalizeUserIdentifier(id), { ...x, id }));
  (nodes || []).forEach(node => {
    node.together = node.type === 'user' ? byName.get(normalizeUserIdentifier(node.id)) || null : null;
    node.suspicious = !!node.together;
  });
}

const GROUPS_SHOWN = 10;
function displayCIBResults(det) {
  const row = ({ value, hint, off }, name) =>
    `<li class="sig${off ? ' off' : ''}"><span class="sig-n">${name}${hint ? `<span class="hint">${hint}</span>` : ''}</span><span class="sig-v">${value}</span></li>`;
  let html = `<ul class="sig-list">${SIGNALS.map(s => row(signalLine(det, s), SIGNAL_INFO[s].name)).join('')}</ul>`;

  if (det.groups.length) {
    const group = (g, i) => {
      const names = g.users.map(u => det.names.get(u) || u).map(n => `<button type="button" class="lnk" data-account="${escapeAttr(n)}">@${escapeHtml(n)}</button>`), more = names.length - 12;
      const facts = [`${plural(g.posts, 'post')} in all`, ...contextLines(g)];
      const shared = [g.links && plural(g.links, 'shared link'), g.reposts && plural(g.reposts, 'shared repost')].filter(Boolean);
      return `<li><details${i === 0 ? ' open' : ''}><summary><b>Group ${i + 1}</b>: ${plural(g.users.length, 'account')}, together ${[plural(g.times, 'time'), ...shared].join(', ')}</summary>
        <p class="names">${names.slice(0, 12).join(' ')}${more > 0 ? ` <span hidden>${names.slice(12).join(' ')}</span> <button type="button" class="lnk more">and ${fmt(more)} more</button>` : ''}</p>
        <p class="hint">${facts.join('. ')}.</p></details></li>`;
    };
    html += `<h4 class="eyebrow">Groups</h4><ul class="sig-groups">${det.groups.slice(0, GROUPS_SHOWN).map(group).join('')}</ul>`;
    if (det.groups.length > GROUPS_SHOWN) html += `<p class="hint">${fmt(det.groups.length - GROUPS_SHOWN)} more in the network and the report.</p>`;
    html += '<div class="sig-foot"><button type="button" class="btn sm" id="view-coord-network-btn">Show these accounts as a network</button></div>';
  }
  const by = det.rounds ? `Chance is measured by moving every post by up to ${fmtWindow(det.shift)} at random and counting again, ${det.rounds} times.` : '';
  html += `<p class="hint">Times are counted within ${fmtWindow(det.window)}. ${by} ${escapeHtml(det.notes || '')}</p>`;

  $('cib-results').innerHTML = html;
  $('cib-panel').style.display = 'block';
  $('cib-results').onclick = ({ target: b }) => { if (b.dataset?.account) openAccount(b.dataset.account); else if (b.classList.contains('more')) { b.previousElementSibling.hidden = false; b.remove(); } };
  $('view-coord-network-btn')?.addEventListener('click', () => {
    const sel = $('network-type');
    sel.value = 'coordinationNetwork';
    sel.dispatchEvent(new Event('change'));
  });
}
