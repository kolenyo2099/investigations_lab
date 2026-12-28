/**
 * The report (one HTML file, no scripts, contacts no server) and the CSV of accounts.
 * Both give counts and the posts behind them. They do not interpret: no scores, no risk levels, no advice.
 */
import { VERDICTS, verdictFor } from './verdicts.js';
import { escapeHtml as esc, safeMax, safeMin } from './utils.js';
import { postUrl, safeExternalUrl } from './post-utils.js';
import { SIGNALS } from './co-action.js';
import { SIGNAL_INFO, accountIndex, contextLines, fmt, fmtWindow, groupEvidence, plural, readLine, rowsByGroup, rowsFromPosts } from './evidence.js';

const GROUPS = 25, LANES = 40, ROWS = 200, POSTS = 50, TEXT = 240; // the most of each written out; the report says what it leaves out
const iso = (t) => new Date(t * 1000).toISOString();
const when = (t) => (t > 0 ? iso(t).slice(0, 19).replace('T', ' ') : '');
const day = (t) => (t > 0 ? iso(t).slice(0, 10) : ''), dated = (t) => `<span class="nb">${day(t)}</span>`;
const one = (n) => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 1 });
const span = (s) => (s < 120 ? `${fmt(s)} s` : s < 7200 ? `${one(s / 60)} min` : `${one(s / 3600)} h`);
const table = (head, rows, cls = '') => `<div class="tw"><table class="${cls}"><thead><tr>${head.map(h => `<th${h[0] === '#' ? ' class="n"' : ''}>${esc(h.replace(/^#/, ''))}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, i) => `<td${head[i][0] === '#' ? ' class="n"' : ''}>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const left = (total, shown, what) => (total > shown ? `<p class="s">${fmt(total - shown)} more ${what} not listed.</p>` : '');

/** One line of marks per account from the group's first post to its last: its posts, and those posted together. */
function strip(users, rows, evidence, names) {
  const ts = rows.map(r => r.t).filter(t => t > 0), from = safeMin(ts), to = safeMax(ts), label = to - from < 3 * 86400 ? (t) => when(t).slice(0, 16) : day;
  const lanes = users.slice(0, LANES), at = new Map(lanes.map((u, i) => [u, i])), W = 900, L = 170, H = 15;
  const x = (t) => (L + (to > from ? (t - from) / (to - from) : 0.5) * (W - L - 8)).toFixed(1), y = (u) => at.get(u) * H + 10;
  const together = new Set(evidence.moments.flatMap(m => m.posts)), h = lanes.length * H + 24;
  // Many posts fall on the same pixel; one mark is enough.
  const seen = new Set(), mark = (r) => {
    if (!at.has(r.user) || !(r.t > 0)) return '';
    const on = together.has(r), k = `${x(r.t)}|${r.user}|${on}`;
    if (seen.has(k)) return '';
    seen.add(k);
    return on ? `<rect x="${(x(r.t) - 1).toFixed(1)}" y="${y(r.user) - 5}" width="2" height="10" fill="#c8102e"/>` : `<circle cx="${x(r.t)}" cy="${y(r.user)}" r="1.6" fill="#8b94a0"/>`;
  };
  return `<svg viewBox="0 0 ${W} ${h}" role="img" aria-label="Posts of each account over time">
${lanes.map(u => `<line x1="${L}" x2="${W - 8}" y1="${y(u)}" y2="${y(u)}" stroke="#e3e6ea"/><text x="${L - 8}" y="${y(u) + 4}" text-anchor="end">${esc('@' + names.get(u)).slice(0, 60)}</text>`).join('')}
${rows.filter(r => !together.has(r)).map(mark).join('')}${rows.filter(r => together.has(r)).map(mark).join('')}
<text x="${L}" y="${h - 2}">${label(from)}</text><text x="${W - 8}" y="${h - 2}" text-anchor="end">${label(to)}</text></svg>
<p class="s"><i class="k r"></i> posted within the time window of another account in the group <i class="k g"></i> other posts${left(users.length, LANES, 'accounts').replace(/<\/?p[^>]*>/g, ' ')}</p>`;
}

function postList(rows, posts, names) {
  return `<ul class="posts">${rows.slice(0, POSTS).map(r => {
    const url = safeExternalUrl(postUrl(posts[r.i])), text = r.text.length > TEXT ? r.text.slice(0, TEXT) + '…' : r.text;
    return `<li><span class="s">${when(r.t)}</span> <b>@${esc(names.get(r.user) || r.name)}</b> ${esc(text)}${url ? ` <a href="${esc(url)}" rel="noopener noreferrer">post</a>` : ''}</li>`;
  }).join('')}</ul>${left(rows.length, POSTS, 'posts')}`;
}

const folded = (list, posts, names) => `<details><summary>${plural(list.length, 'post')}</summary>${postList(list, posts, names)}</details>`;

function groupSection(g, i, rows, posts, det, authors) {
  const e = groupEvidence(rows, det.window, det.precision.dateOnly), index = accountIndex(det), names = det.names;
  const by = new Map(g.users.map(u => [u, []]));
  rows.forEach(r => by.get(r.user).push(r));
  const users = [...g.users].sort((a, b) => index.get(b).sync - index.get(a).sync || index.get(b).links - index.get(a).links || by.get(b).length - by.get(a).length);
  const accounts = users.map(u => {
    const x = index.get(u), a = authors.get(u) || {}, v = verdictFor(u), times = by.get(u).map(r => r.t).filter(t => t > 0);
    return [`@${esc(names.get(u))}`, fmt(by.get(u).length), dated(safeMin(times)), dated(safeMax(times)), fmt(x.partners.length), fmt(x.sync), fmt(x.links), fmt(x.reposts), dated(a.created), a.followers == null ? '' : fmt(a.followers), v ? `${esc(VERDICTS[v.v])}${v.note ? `: ${esc(v.note)}` : ''}` : ''];
  });
  const shared = (list, title, what, item) => (list.length ? `<h3>${title}</h3>${table(['First time (UTC)', '#Accounts', '#Shortest gap', what], list.slice(0, ROWS).map(x => [`<span class="nb">${when(x.start)}</span>`, fmt(x.accounts), span(x.seconds), `${item(x)}${folded(x.posts, posts, names)}`]))}${left(list.length, ROWS, 'items')}` : '');
  const reposted = (x) => (/^\d+$/.test(x.item) ? `<a href="https://x.com/i/status/${x.item}" rel="noopener noreferrer">${esc(posts[x.posts[0].i]?.data?.repost?.targetName ? '@' + posts[x.posts[0].i].data.repost.targetName : x.item)}</a>` : esc(x.item));
  const also = contextLines(g);
  return `<section id="g${i + 1}"><h2>Group ${i + 1}: ${plural(g.users.length, 'account')}</h2>
<dl class="nums">${[[e.moments.length, 'times together'], [e.links.length, 'links shared'], [e.reposts.length, 'posts reposted together'], [rows.length, 'posts in all']].map(([n, l]) => `<div><dt>${l}</dt><dd>${fmt(n)}</dd></div>`).join('')}</dl>
${strip(users, rows, e, names)}
<h3>Accounts</h3>
${table(['Account', '#Posts', 'First post', 'Last post', '#Linked accounts', '#Times together', '#Same links', '#Same reposts', 'Created', '#Followers', 'Verdict recorded'], accounts)}
<p class="s">Times together, same links and same reposts are the highest count with any one other account.</p>
${e.moments.length ? `<h3>Times together</h3>${table(['First post (UTC)', '#Accounts', '#From first to last post', 'Posts'], [...e.moments].sort((a, b) => b.accounts - a.accounts || a.start - b.start).slice(0, ROWS).map(m => [`<span class="nb">${when(m.start)}</span>`, fmt(m.accounts), span(m.seconds), folded(m.posts, posts, names)]))}${left(e.moments.length, ROWS, 'times')}` : ''}
${shared(e.links, 'Links shared', 'Link', x => `<span class="brk">${esc(x.item)}</span>`)}
${shared(e.reposts, 'Posts reposted', 'Reposted post', reposted)}
${also.length ? `<h3>Also counted</h3><ul>${also.map(l => `<li>${l}.</li>`).join('')}</ul>` : ''}</section>`;
}

/** Posts of different accounts that say nearly the same: every set, with its posts in the order of time. */
function saidSection(s, rows, posts, names) {
  const at = new Map(rows.map(r => [r.i, r])), text = (t) => (t.length > TEXT ? t.slice(0, TEXT) + '…' : t);
  return `<section><h2>Posts that say nearly the same</h2>
<dl class="nums">${[[s.posts, 'posts read'], [s.accounts, 'accounts in sets'], [s.sets.length, 'sets of posts']].map(([n, l]) => `<div><dt>${l}</dt><dd>${fmt(n)}</dd></div>`).join('')}</dl>
${s.sets.length ? table(['First post (UTC)', '#Accounts', '#Posts', '#Wordings', 'What they say'], s.sets.slice(0, ROWS).map(x => { const list = x.posts.map(i => at.get(i)).filter(Boolean); return [`<span class="nb">${when(list[0]?.t)}</span>`, fmt(x.accounts), fmt(x.posts.length), fmt(x.texts), `${esc(text(at.get(x.i)?.text || ''))}${folded(list, posts, names)}`]; })) : ''}${left(s.sets.length, ROWS, 'sets')}</section>`;
}

const CSS = `:root{--ink:#14181f;--mute:#5b6572;--line:#dfe3e8}*{box-sizing:border-box}body{margin:0;font:15px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:var(--ink);background:#fff}main{max-width:1040px;margin:0 auto;padding:32px 20px 64px}h1{font-size:28px;line-height:1.2;margin:0 0 6px}h2{font-size:21px;margin:0 0 12px}h3{font-size:15px;margin:22px 0 6px}section{border-top:2px solid var(--ink);margin-top:36px;padding-top:16px}.s{color:var(--mute);font-size:13px;margin:6px 0}.nums{display:flex;flex-wrap:wrap;gap:12px 36px;margin:14px 0}.nums div{display:flex;flex-direction:column-reverse}.nums dd{margin:0;font-size:26px;font-weight:650;line-height:1.15;font-variant-numeric:tabular-nums}.nums dt{color:var(--mute);font-size:13px}.tw{overflow-x:auto}.nb{white-space:nowrap}table{border-collapse:collapse;width:100%;font-size:13.5px;min-width:640px}th,td{text-align:left;vertical-align:top;padding:6px 10px 6px 0;border-bottom:1px solid var(--line)}th{color:var(--mute);font-weight:600}.n{text-align:right;font-variant-numeric:tabular-nums;padding-right:18px}svg{width:100%;height:auto;display:block;margin-top:8px}svg text{font:11px system-ui,sans-serif;fill:#5b6572}.k{display:inline-block;margin:0 4px 0 10px;vertical-align:middle}.k.r{width:3px;height:11px;background:#c8102e}.k.g{width:5px;height:5px;border-radius:50%;background:#8b94a0}.posts{list-style:none;margin:6px 0;padding:0}.posts li{padding:4px 0;overflow-wrap:anywhere}.brk{overflow-wrap:anywhere}summary{cursor:pointer}a{color:#003262}ul{padding-left:20px}@media print{main{max-width:none;padding:0}section{break-before:page}}`;

/**
 * @param {object} det result of the check
 * @param {Array} posts the posts it was run on
 * @param {{file:string, platform:string, duplicates:number, minEngagement:number, made:Date}} info
 */
export function generateInvestigationReport(det, posts, info) {
  const rows = rowsFromPosts(posts), times = rows.map(r => r.t).filter(t => t > 0), from = safeMin(times), to = safeMax(times);
  const authors = new Map();
  rows.forEach(r => { const f = posts[r.i].data.authorStats?.followerCount, a = authors.get(r.user) || {}; authors.set(r.user, { created: a.created || r.created, followers: f || a.followers }); });
  const w = fmtWindow(det.window), step = det.precision.step, shown = det.groups.slice(0, GROUPS), parts = rowsByGroup(rows, shown);

  const signals = SIGNALS.map(s => {
    const x = det.signals[s], have = s === 'sync' ? det.precision.timed - det.precision.dateOnly : det.used[s];
    const name = `<b>${SIGNAL_INFO[s].name}</b>`;
    if (!have || !det.usable) return [name, fmt(have), 'not checked', '', '', '', '', ''];
    return [name, fmt(have), x.need ? `${fmt(x.need)} or more` : 'not reached', fmt(x.accounts), one(x.chanceAccounts), fmt(x.pairs), one(x.chancePairs), fmt(x.once)];
  });
  const read = det.said && !det.said.failed; // whether a language model compared what the posts say
  const facts = [[posts.length, 'posts'], [det.accounts, 'accounts'], [det.suspiciousUsers.size, 'accounts in groups'], [det.groups.length, det.groups.length === 1 ? 'group' : 'groups']];
  const not = [
    info.duplicates && `${plural(info.duplicates, 'repeated copy', 'repeated copies')} of posts already in the file were left out.`,
    posts.length - rows.length > 0 && `${plural(posts.length - rows.length, 'post')} without an author were left out.`,
    rows.length - times.length > 0 && `${plural(rows.length - times.length, 'post')} without a time were not compared.`,
    det.precision.dateOnly && `${plural(det.precision.dateOnly, 'post')} with a date but no time of day were not compared.`,
    step > 1 && `Times in this file are recorded to the ${step === 60 ? 'minute' : 'half hour'}.`,
    info.minEngagement > 0 && `Only posts with at least ${fmt(info.minEngagement)} likes, comments and shares were in view.`,
  ].filter(Boolean);

  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Accounts posting together: ${esc(info.file || 'report')}</title><style>${CSS}</style></head><body><main>
<h1>Accounts posting together</h1>
<p class="s">${[info.file && esc(info.file), esc(info.platform || ''), times.length && `${day(from)} to ${day(to)}`, `made ${when(info.made / 1000)} UTC with Schuim Surfer`].filter(Boolean).join(' · ')}</p>
<dl class="nums">${facts.map(([n, l]) => `<div><dt>${l}</dt><dd>${fmt(n)}</dd></div>`).join('')}</dl>
<h3>Within ${w} of each other</h3>
${table(['What accounts did', '#Posts compared', 'Repeats needed', '#Accounts', '#By chance', '#Pairs of accounts', '#By chance', '#Accounts seen once only'], signals)}
<p class="s">Not reached: no number of repeats was rare enough by chance. The accounts and pairs are then those seen twice or more, and they are in no group.</p>
${det.groups.length > 1 ? `<h3>Groups</h3>${table(['Group', '#Accounts', '#Posts', '#Times together', '#Links shared', '#Posts reposted'], det.groups.map((g, i) => [i < GROUPS ? `<a href="#g${i + 1}">Group ${i + 1}</a>` : `Group ${i + 1}`, fmt(g.users.length), fmt(g.posts), fmt(g.times), fmt(g.links), fmt(g.reposts)]))}${det.groups.length > GROUPS ? `<p class="s">The first ${GROUPS} groups are written out below.</p>` : ''}` : ''}
${shown.map((g, i) => groupSection(g, i, parts[i], posts, det, authors)).join('\n')}
${read ? saidSection(det.said, rows, posts, det.names) : ''}
<section><h2>How this was counted</h2><ul>
<li><b>Posted at the same time:</b> two accounts posted within ${w} of each other. After each time, both must be ${w} past it before another counts.</li>
<li><b>Posted the same links, reposted the same posts:</b> two accounts did so within ${w} of each other. Each link or post counts once per pair.</li>
<li><b>By chance:</b> the average of ${plural(det.rounds, 'recount')}, each after moving every post by a random amount of up to ${fmtWindow(det.shift)}.</li>
<li><b>Repeats needed:</b> the smallest number, 2 or more, at which chance accounts for at most 1 in 10 of the pairs.</li>
<li><b>Group:</b> accounts connected by pairs that reach the repeats needed. An account can be in a group without being paired with every other account in it.</li>
<li>Usernames, creation dates, wording, meaning and bursts are listed where found. They do not decide who is in a group.</li>
${read ? `<li><b>Nearly the same:</b> the language model paraphrase-multilingual-MiniLM-L12-v2 turned what each post says into 384 numbers, without links, names, and the hashtags before and after the text. Two posts count as nearly the same when these numbers agree to 0.85 or more, where 1 is the same. A set is one post and all the posts that agree with it this closely. A post is in one set at most. The model read ${readLine(det.said)}.</li>` : det.meaning ? '' /* an older project, where only the groups were compared */ : '<li>What the posts mean was not compared.</li>'}
${not.map(n => `<li>${n}</li>`).join('')}
<li>All dates and times are UTC. The counts cover only the posts in this file.</li></ul></section>
</main></body></html>`;
}

/** One row per account in a group. */
export function generateCSVReport(det, posts) {
  const rows = rowsFromPosts(posts), index = accountIndex(det), by = new Map();
  rows.forEach(r => { if (index.has(r.user)) { if (!by.has(r.user)) by.set(r.user, []); by.get(r.user).push(r); } });
  // Text that a spreadsheet would run as a formula gets a leading apostrophe.
  const cell = (v) => { const s = String(v ?? ''); return `"${(typeof v === 'string' && /^[\s]*[=+\-@]/.test(s) ? "'" + s : s).replace(/"/g, '""')}"`; };
  const head = ['group', 'group_accounts', 'account_id', 'username', 'posts', 'first_post_utc', 'last_post_utc', 'linked_accounts', 'most_times_together', 'most_same_links', 'most_same_reposts', 'closest_account', 'created_utc', 'followers', 'verdict', 'verdict_note'];
  const lines = det.groups.flatMap((g, i) => [...g.users].sort((a, b) => index.get(b).sync - index.get(a).sync).map(u => {
    const x = index.get(u), mine = by.get(u) || [], times = mine.map(r => r.t).filter(t => t > 0), v = verdictFor(u);
    return [i + 1, g.users.length, u, det.names.get(u) || u, mine.length, when(safeMin(times)), when(safeMax(times)), x.partners.length, x.sync, x.links, x.reposts, x.partners[0]?.name || '', when(mine.find(r => r.created)?.created), mine.length ? Math.max(...mine.map(r => posts[r.i].data.authorStats?.followerCount || 0)) || '' : '', v ? VERDICTS[v.v] : '', v?.note || ''].map(cell).join(',');
  }));
  return [head.join(','), ...lines].join('\r\n') + '\r\n';
}
