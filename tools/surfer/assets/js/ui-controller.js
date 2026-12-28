/**
 * UI Controller
 *
 * DOM-only rendering helpers for stats, legends, coaching tips, and modals.
 */

import { escapeHtml, escapeAttr } from './utils.js';
import { graphData, networkMetrics, communities, vizManager, rawData, filteredData, nodes, cibDetection, adjacency, idToNode, comparisonState, setComparisonState } from './state.js';
import { NODE_TYPE_COLORS, communityColors, TOGETHER_COLOR, OTHERS_COLOR } from './visualization.js';
import { SIGNAL_INFO, accountIndex, countsText, contextLines, fmt, fmtWindow, pairEvidence, plural, rowsFromPosts, sameWords } from './evidence.js';
import { postEngagement, postMatchesNode, postUrl, safeExternalUrl } from './post-utils.js';
import { renderVerdict } from './verdicts.js';

export function updateStatCards(statsData) {
  if (!statsData) return;
  const posts = document.getElementById('stat-posts');
  const users = document.getElementById('stat-users');
  const hashtags = document.getElementById('stat-hashtags');
  const engagement = document.getElementById('stat-engagement');

  if (posts) posts.textContent = (statsData.posts ?? 0).toLocaleString();
  if (users) users.textContent = (statsData.users ?? 0).toLocaleString();
  if (hashtags) hashtags.textContent = (statsData.hashtags ?? 0).toLocaleString();
  if (engagement) engagement.textContent = (statsData.engagement ?? 0).toLocaleString();
}

// What the dots and lines of each network are.
const COACH = {
  mention: 'Each line joins an account to one that its posts name. Large dots are named often, or name many others.',
  repost: 'Each line joins an account to one whose posts it repeats or quotes.',
  urlCoshare: 'Each line joins an account to a link it posted. Click a link to see who posted it, and when.',
  coHashtag: 'Each line joins two hashtags used in the same post. Hashtags that always appear together can come from a campaign, or from a popular joke.',
  userHashtag: 'Each line joins an account to a hashtag it used. Click a hashtag to see who uses it.',
  hashtag: 'Each dot is a hashtag. The larger it is, the more posts use it.',
  photoTag: 'Each line joins an account to one it tagged in a photo.',
  location: 'Each line joins an account to a place it posted from.',
  coordinationNetwork: 'Each dot is an account in a group, and each line joins two accounts that acted together often enough to count. Click a dot to see with whom, and how often.'
};
export function updateCoach() {
  const coach = document.getElementById('edu-coach'), of = communities?.count ?? 0, dens = 100 * (parseFloat(networkMetrics?.density) || 0);
  if (!coach) return;
  if (!graphData?.nodes.length) { coach.innerHTML = '<p>Point at a dot for a summary and click it to read its posts.</p>'; return; }
  coach.innerHTML = `<p>${COACH[document.getElementById('network-type')?.value] || ''}</p>
    ${dens ? `<p>Of 100 connections that could exist here, ${dens < 1 ? 'fewer than 1 does' : `about ${fmt(Math.round(dens))} do`}. That is the density.</p>` : ''}
    <p>${of ? `<b>${fmt(of)}</b> ${of === 1 ? 'community was' : 'communities were'} found. The dots in each are more connected among themselves than with the rest.` : '“Find communities” in the settings sorts the dots into sets that are more connected among themselves than with the rest.'}</p>`;
}

export function renderLegend() {
  const legendContent = document.getElementById('legend-content');
  if (!legendContent || !vizManager) return;

  const networkTypeSelect = document.getElementById('network-type');
  if (networkTypeSelect?.value === 'coordinationNetwork') {
    legendContent.innerHTML = Object.values(SIGNAL_INFO).map(s =>
      `<div class="legend-item"><div class="legend-dot" style="background:${s.color};"></div><span>${s.name}</span></div>`).join('');
    return;
  }

  const mode = vizManager.mode, rename = document.querySelector('.legend-note');
  if (rename) rename.hidden = true;

  if (mode === 'risk') {
    legendContent.innerHTML = `
      <div class="legend-item"><div class="legend-dot" style="background:${TOGETHER_COLOR};"></div><span>Acts together with others</span></div>
      <div class="legend-item"><div class="legend-dot" style="background:${OTHERS_COLOR};"></div><span>Everyone else</span></div>
    `;
    return;
  }

  if (mode === 'community') {
    const stats = vizManager.currentClusterStats;
    if (!stats || stats.size === 0) {
      const kinds = new Set(vizManager.getNodes().map(n => (n.type === 'user' ? (n.verified ? 'userVerified' : 'userUnverified') : n.type)));
      const names = { userVerified: 'Verified account', userUnverified: 'Account', link: 'Link', hashtag: 'Hashtag', location: 'Place' };
      legendContent.innerHTML = Object.keys(names).filter(k => kinds.has(k)).map(k => `<div class="legend-item"><div class="legend-dot" style="background:${NODE_TYPE_COLORS[k]};"></div><span>${names[k]}</span></div>`).join('') + '<p class="hint">“Find communities” in the settings groups the dots.</p>';
      return;
    }

    legendContent.innerHTML = '';
    if (rename) rename.hidden = false;
    const sortedCids = Array.from(stats.keys()).sort((a, b) => a - b);
    const noiseId = communities?.noiseClusterId;

    sortedCids.forEach(cid => {
      const stat = stats.get(cid);
      if (stat.isNoise || cid === noiseId) return;

      let color = communityColors[(cid - 1) % communityColors.length];
      const customName = communities?.names?.get(cid) || `Cluster ${cid}`;

      const item = document.createElement('div');
      item.className = 'legend-item';
      item.style.display = 'flex';
      item.style.alignItems = 'center';
      item.style.marginBottom = '0.5rem';

      item.innerHTML = `
        <div class="legend-dot" style="background:${color}; flex-shrink:0;"></div>
        <input type="text" class="legend-input" value="${escapeAttr(customName)}" data-cid="${cid}" style="
          border: 1px solid transparent;
          background: transparent;
          font-size: 0.75rem;
          color: #374151;
          width: 100%;
          margin-left: 0.5rem;
          border-radius: 4px;
          padding: 2px 4px;
        " placeholder="Cluster ${cid}">
        <span style="font-size:0.7rem; color:#9ca3af; margin-left:auto;">(${stat.size})</span>
      `;

      const input = item.querySelector('input');
      input.addEventListener('focus', () => input.style.border = '1px solid #d1d5db');
      input.addEventListener('blur', () => input.style.border = '1px solid transparent');
      input.addEventListener('change', (e) => {
        const newName = e.target.value;
        if (communities) {
          if (!communities.names) communities.names = new Map();
          communities.names.set(cid, newName);
        }
        // Reflect the rename on the canvas cluster labels too
        vizManager?.scheduleClusterLabelRefresh?.();
      });

      legendContent.appendChild(item);
    });
  }
}

// =========================
// Posts
// =========================

const SHOWN = 300; // the most posts written into one list
const when = (t) => (t > 0 ? `${new Date(t * 1000).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', ...(t % 60 ? { second: '2-digit' } : {}), timeZone: 'UTC' })} UTC` : 'no time');
const inView = () => (filteredData?.length ? filteredData : rawData) || [];

/** An account's own posts in the order of time, and those that only name it. For anything else, all posts with it. */
export function postsOf(node) {
  const time = (p) => p.data?.createTime || 0, all = inView().filter(p => postMatchesNode(p, node)).sort((a, b) => time(a) - time(b));
  if (node.type !== 'user') return [all.sort((a, b) => postEngagement(b) - postEngagement(a)), []];
  const own = new Set(all.filter(p => postMatchesNode({ data: { author: p.data?.author } }, node)));
  return [[...own], all.filter(p => !own.has(p))];
}

/** @param {boolean} [open] whether the name opens the window of the account; not inside that window itself */
export function renderPostHTML(p, open = false) {
  const d = p?.data || {}, name = d.author?.uniqueId, text = d.desc || '', url = safeExternalUrl(postUrl(p)), eng = postEngagement(p), place = d._instagram?.location?.name;
  const links = (d.urls || []).map(u => u?.url).filter(u => u && !text.includes(u)), same = sameWords(inView(), p);
  return `<div class="post"><div class="post-h">${open && name ? `<button type="button" class="lnk" data-account="${escapeAttr(name)}">@${escapeHtml(name)}</button>` : `<b>${name ? `@${escapeHtml(name)}` : '(unknown user)'}</b>`} <span class="hint">${when(d.createTime)}${eng ? ` · engagement ${fmt(eng)}` : ''}${place ? ` · ${escapeHtml(place)}` : ''}</span>${url ? ` <a href="${escapeAttr(url)}" target="_blank" rel="noopener">view post</a>` : ''}</div>
    <div>${escapeHtml(text.slice(0, 600))}${text.length > 600 ? '…' : ''}</div>
    ${links.length ? `<div class="hint">Link: ${links.map(escapeHtml).join(', ')}</div>` : ''}
    ${same.length ? `<div class="hint same">The same words from ${plural(same.length, 'other account')}: ${same.slice(0, 6).map(n => `@${escapeHtml(n)}`).join(', ')}${same.length > 6 ? ` and ${fmt(same.length - 6)} more` : ''}</div>` : ''}
  </div>`;
}
const postList = (posts, none = 'No posts found with the current filters.') => (posts.length
  ? `<div class="posts">${posts.slice(0, SHOWN).map(renderPostHTML).join('')}</div>${posts.length > SHOWN ? `<p class="hint">The first ${SHOWN} of ${fmt(posts.length)} are shown.</p>` : ''}` : `<p class="hint">${none}</p>`);

// =========================
// Account window
// =========================

/** The account in the current network or, if it is not part of that, what its posts say about it. */
function accountNode(name) {
  const known = [name, `u_${name}`, `@${name}`].map(id => idToNode.get(id)).find(Boolean) || nodes.find(n => n.label === name || n.label === `@${name}`);
  if (known) return known;
  const d = inView().find(p => p.data?.author?.uniqueId === name)?.data, id = String(d?.author.id ?? name), x = accountIndex(cibDetection).get(id);
  return { id, label: name, type: 'user', followers: d?.authorStats?.followerCount || 0, verified: !!d?.author.verified, together: x ? { ...x, id } : null };
}
export const openAccount = (name) => openNodeModal(accountNode(name));

/** Two accounts side by side: first what they posted together, then everything. */
function openComparisonView(node, name) {
  const other = accountNode(name), pair = node.together.partners.find(p => p.name === name), within = fmtWindow(cibDetection.window), at = (id) => document.getElementById(id), MOST = 100;
  setComparisonState({ primaryNode: node, comparisonNode: other });
  at('modal-content-wrapper').style.width = 'min(1200px, 95vw)';
  at('modal-title').innerHTML = `@${escapeHtml(node.label)} and @${escapeHtml(name)} <button type="button" class="btn sm" id="back-to-single">Back</button>`;
  at('back-to-single').onclick = () => openNodeModal(node);

  const e = pairEvidence(rowsFromPosts(inView()), node.together.id, pair.id, cibDetection);
  const line = (r) => `<div><b>@${escapeHtml(r.name)}</b> ${escapeHtml(r.text.slice(0, 300))}</div>`;
  const list = (title, items, head) => (items.length ? `<div><h3>${title} (${fmt(items.length)})</h3><div class="posts">${items.slice(0, MOST).map(x => `<div class="post">${head(x)}${x.posts.slice(0, 8).map(line).join('')}</div>`).join('')}</div>${items.length > MOST ? `<p class="hint">The first ${MOST} are shown.</p>` : ''}</div>` : '');
  const shared = (x) => `<div class="hint">${when(x.start)}</div><div class="post-l">${escapeHtml(x.item)}</div>`;
  const column = (n) => { const [own] = postsOf(n); return `<div><h3>All posts of @${escapeHtml(n.label)} (${fmt(own.length)})</h3>${postList(own)}</div>`; };
  at('modal-body').innerHTML = `<p><b>These two accounts: ${countsText(pair)}</b>, within ${within} of each other.</p>
    <div class="two">${list('Both posted the same link', e.links, shared)}${list('Both reposted the same post', e.reposts, shared)}${list(`Both posted within ${within}`, e.moments, (x) => `<div class="hint">${when(x.start)}</div>`)}</div>
    <div class="two">${column(node)}${column(other)}</div>`;
  at('modal-content-wrapper').scrollTop = 0;
}

export function openNodeModal(node) {
  fillNodeModal(node);
  renderVerdict(node, document.getElementById('modal-body'));
}
/** Whom an account acts together with, and how often. Counts only. */
function togetherHTML(node) {
  const x = node.together;
  if (!x) return '';
  const g = cibDetection.groups[x.group], also = contextLines(g), shown = x.partners.slice(0, 50);
  return `<div class="together">
    <h3>Acts together with ${plural(x.partners.length, 'account')}</h3>
    <p class="hint">Group ${x.group + 1}, ${plural(g.users.length, 'account')}. Counted within ${fmtWindow(cibDetection.window)}. Choose an account to compare the two.</p>
    <table><thead><tr><th>Account</th><th>Times together</th><th>Same links</th><th>Same reposts</th></tr></thead><tbody>
      ${shown.map(p => `<tr><td><a href="#" class="comparison-link" data-username="${escapeAttr(p.name)}">@${escapeHtml(p.name)}</a></td><td>${fmt(p.sync)}</td><td>${fmt(p.links)}</td><td>${fmt(p.reposts)}</td></tr>`).join('')}
    </tbody></table>
    ${x.partners.length > shown.length ? `<p class="hint">${fmt(x.partners.length - shown.length)} more in the report.</p>` : ''}
    ${also.length ? `<p class="hint">In this group: ${also.join('; ')}.</p>` : ''}
  </div>`;
}

const TYPES = { hashtag: 'Hashtag', link: 'Link', location: 'Place' };
function fillNodeModal(node) {
  const at = (id) => document.getElementById(id), account = node.type === 'user', [posts, named] = postsOf(node), near = [...(adjacency.get(node.id) || [])], followers = posts.findLast(p => p.data.authorStats?.followerCount)?.data.authorStats.followerCount || node.followers;
  setComparisonState(null);
  at('modal-content-wrapper').style.width = 'min(780px, 92vw)';
  at('modal-title').textContent = `${account ? '@' : node.type === 'hashtag' ? '#' : ''}${String(node.label || node.id)}`;

  const facts = [
    !account && ['Type', TYPES[node.type] || node.type],
    ['Posts', fmt(posts.length)],
    account && ['Followers', followers ? fmt(followers) : 'not in the data'],
    near.length > 0 && ['Connections', node.degree > near.length ? `${fmt(node.degree)}, to ${plural(near.length, 'other')}` : fmt(near.length)],
    account && node.verified && ['Verified', 'Yes'],
    node.type === 'location' && ['Coordinates', `${node.lat?.toFixed(4) || '?'}, ${node.lng?.toFixed(4) || '?'}`]
  ].filter(Boolean);
  at('modal-body').innerHTML = `
    <dl class="facts">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${escapeHtml(v)}</dd></div>`).join('')}</dl>
    ${togetherHTML(node)}
    <div><h3>${account ? 'Its posts' : 'Posts'} (${fmt(posts.length)})</h3>${postList(posts)}</div>
    ${named.length ? `<div><h3>Posts that name it (${fmt(named.length)})</h3>${postList(named)}</div>` : ''}
    ${near.length ? `<div><h3>Connected to (${fmt(near.length)})</h3><p class="near">${near.slice(0, 30).map(id => `<code>${escapeHtml(idToNode.get(id)?.label || id)}</code>`).join(' ')}${near.length > 30 ? ` and ${fmt(near.length - 30)} more` : ''}</p></div>` : ''}
    ${node.together ? '<p class="note">Look for an ordinary reason first. One newsroom with several accounts, an app that posts to all of them, fans, the volunteers of a campaign, or people who repeat a joke or a headline act together too.</p>' : ''}`;
  at('modal-body').querySelectorAll('.comparison-link').forEach(a => a.addEventListener('click', (e) => { e.preventDefault(); openComparisonView(node, a.dataset.username); }));
  at('modal-content-wrapper').scrollTop = 0;
  at('node-modal').style.display = 'flex';
}

export function showNodeInfo(node) {
  const nodeDetails = document.getElementById('node-details');
  const nodeInfo = document.getElementById('node-info');

  let html = `<div class="info-row"><span class="info-label">Name:</span> <span class="info-value">${escapeHtml(node.label)}</span></div>`;
  html += `<div class="info-row"><span class="info-label">Type:</span> <span class="info-value">${node.type === 'user' ? 'Account' : TYPES[node.type] || escapeHtml(node.type)}</span></div>`;
  if (node.degree !== undefined) html += `<div class="info-row"><span class="info-label">Connections:</span> <span class="info-value">${node.degree}</span></div>`;
  if (node.followers !== undefined) html += `<div class="info-row"><span class="info-label">Followers:</span> <span class="info-value">${(node.followers || 0).toLocaleString()}</span></div>`;
  if (node.count !== undefined) html += `<div class="info-row"><span class="info-label">Used in:</span> <span class="info-value">${node.count} posts</span></div>`;
  if (node.suspicious) {
    const x = node.together;
    html += `<div class="info-row"><span class="info-label">Acts together with:</span> <span class="info-value">${plural(x.partners.length, 'account')}</span></div>`;
    html += `<div class="info-row"><span class="info-label">Most with one account:</span> <span class="info-value">${countsText(x)}</span></div>`;
  }
  if (communities && communities.communities.has(node.id)) {
    const cid = communities.communities.get(node.id);
    const isNoise = cid === communities.noiseClusterId;
    const clusterLabel = isNoise ? 'Noise' : `#${cid}`;
    html += `<div class="info-row"><span class="info-label">Community:</span> <span class="info-value">${clusterLabel}</span></div>`;
  }
  if (node.verified) html += `<div class="info-row" style="color:#2563eb; font-weight: 600;">✓ Verified</div>`;
  if (nodeDetails) nodeDetails.innerHTML = html;
  if (nodeInfo) nodeInfo.style.display = 'block';
}

export function initModalListeners() {
  const modalEl = document.getElementById('node-modal');
  const modalClose = document.getElementById('modal-close');
  const closeInfo = document.getElementById('close-info');

  if (modalClose) modalClose.addEventListener('click', () => { if (modalEl) modalEl.style.display = 'none'; });
  if (modalEl) modalEl.addEventListener('click', (e) => { if (e.target === modalEl) modalEl.style.display = 'none'; });
  if (closeInfo) closeInfo.addEventListener('click', () => { const nodeInfo = document.getElementById('node-info'); if (nodeInfo) nodeInfo.style.display = 'none'; });
}

export function displayMetrics(metrics) {
  const metricsPanel = document.getElementById('metrics-panel');
  const metricsList = document.getElementById('metrics-list');
  if (!metricsPanel || !metricsList) return;

  if (!metrics) {
    metricsPanel.style.display = 'none';
    return;
  }

  const items = [
    { label: 'Nodes', value: metrics.nodes ?? 0 },
    { label: 'Edges', value: metrics.edges ?? 0 },
    { label: 'Density', value: typeof metrics.density === 'number' ? metrics.density.toFixed(4) : '0' },
    { label: 'Avg Degree', value: typeof metrics.avgDegree === 'number' ? metrics.avgDegree.toFixed(2) : '0' },
    { label: 'Max Degree', value: metrics.maxDegree ?? 0 },
    { label: 'Avg Clustering', value: typeof metrics.avgClustering === 'number' ? metrics.avgClustering.toFixed(3) : '0' }
  ];

  // Add modularity if communities are detected
  if (communities && communities.modularity !== undefined) {
    const modularityValue = communities.modularity.toFixed(3);
    const modularityClass = communities.modularity > 0.3 ? 'good-modularity' : '';
    items.push({
      label: 'Modularity',
      value: modularityValue,
      className: modularityClass
    });
  }

  metricsList.innerHTML = items.map(item =>
    `<li><span class="metric-name">${escapeHtml(item.label)}</span><span class="metric-value ${escapeHtml(item.className || '')}">${escapeHtml(String(item.value))}</span></li>`
  ).join('');

  metricsPanel.style.display = 'block';
}
