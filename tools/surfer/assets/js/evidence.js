/**
 * What a result says, in numbers. Pure: the screen, the account window, the report, the CSV and the
 * case file all read a result through this module, so they cannot disagree.
 */
import { METHOD, SIGNALS, momentsOf } from './co-action.js';

export const fmt = (n) => Number(n || 0).toLocaleString('en-US');
export const plural = (n, one, many = one + 's') => `${fmt(n)} ${Number(n) === 1 ? one : many}`;
export const about = (n) => (n < 0.05 ? 'none' : n < 1 ? 'fewer than 1' : `about ${fmt(Math.round(n))}`);
export const fmtWindow = (s) => (s % 60 ? plural(s, 'second') : plural(s / 60, 'minute'));

/** The signals, in the words used everywhere. */
export const SIGNAL_INFO = {
  sync: { name: 'Posted at the same time', unit: 'time', color: '#c8102e' },
  links: { name: 'Posted the same links', unit: 'link', color: '#0072b2' },
  reposts: { name: 'Reposted the same posts', unit: 'post', color: '#e69f00' },
};

/** Normalized posts -> the few fields the check uses. */
export function rowsFromPosts(posts) {
  const rows = [];
  posts.forEach((p, i) => {
    const d = p?.data, a = d?.author;
    if (!a?.id) return;
    // Old exports and some CSVs hold only "RT @name: text": the start of the text stands in for the post's ID.
    const old = /^RT @(\w+): ?([\s\S]*)/.exec(d.desc || '');
    const retweet = !!old || d.repost?.kind === 'retweet';
    rows.push({
      user: String(a.id), name: String(a.uniqueId || a.nickname || a.id), t: Number(d.createTime) || 0,
      // A retweet carries the links of the post it repeats; counting both would count one act twice.
      links: retweet ? [] : (d.urls || []).map(u => u?.url).filter(Boolean),
      repost: d.repost?.postId ? String(d.repost.postId) : old ? `RT @${old[1]}: ${old[2].slice(0, 80)}` : null,
      text: d.desc || '', own: !retweet, created: Number(a.createTime) || 0, i,
    });
  });
  return rows;
}

/** The rows of each group, in the order of det.groups. */
export function rowsByGroup(rows, groups) {
  const at = new Map(), out = groups.map(() => []);
  groups.forEach((g, i) => g.users.forEach(u => at.set(u, i)));
  for (const r of rows) { const i = at.get(r.user); if (i !== undefined) out[i].push(r); }
  return out;
}

/** When two accounts acted together, counted as in co-action.js: after each time, a full window has to pass. */
function occasions(rows, window) {
  const s = rows.filter(r => r.t > 0).sort((x, y) => x.t - y.t), out = [];
  let free = -Infinity, lo = 0;
  s.forEach((r, i) => {
    while (lo < i && s[lo].t < Math.max(free, r.t - window)) lo++;
    for (let j = lo; j < i; j++) if (s[j].user !== r.user) { const start = s[j].t; out.push({ start, seconds: r.t - start, accounts: 2, posts: s.filter(o => o.t >= start && o.t <= r.t) }); free = r.t + window; break; }
  });
  return out;
}

/** When a group acted together, and which links and posts its accounts shared within the window. */
export function groupEvidence(all, window, dateOnly = 0) { // dateOnly: posts at midnight have a date and no time, so they are not compared
  const rows = dateOnly ? all.filter(r => r.t % 86400 !== 0) : all;
  const shared = (itemsOf) => {
    const by = new Map();
    for (const r of rows) for (const it of new Set(itemsOf(r))) { if (!by.has(it)) by.set(it, []); by.get(it).push(r); }
    const out = [];
    by.forEach((list, item) => {
      const ms = momentsOf(list, window);
      if (!ms.length) return;
      const posts = ms.flatMap(m => m.posts);
      out.push({ item, accounts: new Set(posts.map(p => p.user)).size, posts, start: ms[0].start, seconds: Math.min(...ms.map(m => m.seconds)) });
    });
    return out.sort((a, b) => b.accounts - a.accounts || a.start - b.start);
  };
  return { moments: new Set(rows.map(r => r.user)).size === 2 ? occasions(rows, window) : momentsOf(rows, window), links: shared(r => r.links), reposts: shared(r => (r.repost ? [r.repost] : [])) };
}

/** account -> { group, partners, sync, links, reposts }: its highest count with any one other account. */
const cache = new WeakMap();
export function accountIndex(det) {
  if (!det) return new Map();
  if (cache.has(det)) return cache.get(det);
  const out = new Map();
  det.groups.forEach((g, i) => g.users.forEach(u => out.set(u, { group: i, partners: [], sync: 0, links: 0, reposts: 0 })));
  for (const p of det.pairs) for (const [me, other] of [[p.a, p.b], [p.b, p.a]]) {
    const x = out.get(me);
    x.partners.push({ id: other, name: det.names.get(other) || other, sync: p.sync, links: p.links, reposts: p.reposts });
    for (const s of SIGNALS) x[s] = Math.max(x[s], p[s]);
  }
  out.forEach(x => x.partners.sort((a, b) => b.sync - a.sync || b.links - a.links || b.reposts - a.reposts));
  cache.set(det, out);
  return out;
}

/** What two accounts did together: every time that was counted, and each link and repost both posted. */
export const pairEvidence = (rows, a, b, det) => groupEvidence(rows.filter(r => r.user === a || r.user === b), det.window, det.precision.dateOnly);

/** The other accounts that posted the same words, leaving out names, hashtags, links and punctuation. Retweets are the same by nature. */
const words = (t) => t.toLowerCase().replace(/https?:\/\/\S+|[@#][\p{L}\p{M}\p{N}_…]+/gu, ' ').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
const told = new WeakMap(), SHORT = 15;
export function sameWords(posts, post) {
  const own = (p) => (p?.data?.desc && p.data.repost?.kind !== 'retweet' && !/^RT @\w+:/.test(p.data.desc) ? words(p.data.desc) : ''), name = (p) => String(p?.data?.author?.uniqueId || '');
  if (!told.has(posts)) {
    const by = new Map();
    for (const p of posts) { const w = own(p); if (w.length < SHORT) continue; if (!by.has(w)) by.set(w, new Set()); by.get(w).add(name(p)); }
    told.set(posts, by);
  }
  return [...told.get(posts).get(own(post)) || []].filter(n => n && n !== name(post));
}

/** "together 6 times, 2 shared links" */
export const countsText = (c) => [
  c.sync && `together ${plural(c.sync, 'time')}`, c.links && plural(c.links, 'shared link'), c.reposts && plural(c.reposts, 'shared repost'),
].filter(Boolean).join(', ');

/** What else is known about a group. Context only: none of it decides who is in the group. */
export function contextLines(g) {
  const c = g.context || {}, n = g.users.length, out = [];
  if (c.created) out.push(`${fmt(c.created)} of ${fmt(c.createdKnown)} accounts with a creation date were created within 24 hours of each other`);
  if (c.names) out.push(`${fmt(c.names)} of ${fmt(n)} accounts have a username at least 80% the same as another's`);
  if (c.text) out.push(`${fmt(c.text)} of ${fmt(n)} accounts posted text with wording similar to another's`);
  if (c.meaning !== undefined) out.push(c.meaning ? `${fmt(c.meaning)} of ${fmt(n)} accounts posted text with nearly the same meaning as another's` : 'No account posted text with nearly the same meaning as another\'s');
  if (c.bursts) out.push(`${fmt(c.bursts)} of ${fmt(n)} accounts posted 5 or more times within the time window`);
  return out;
}

/** Posts that say nearly the same: what was read, and what is in a set. */
export const readLine = (s) => `${plural(s.posts, 'post')} for this${s.left ? ` and left out ${fmt(s.left)}, which are reposts or have fewer than five words of their own` : ''}`;
export const setLine = (x) => `${plural(x.accounts, 'account')}, ${plural(x.posts.length, 'post')} ${x.texts > 1 ? `in ${fmt(x.texts)} wordings` : 'in the same words'}`;

/** Whether any post has a time precise enough to compare. */
export const canCompare = (det) => det.usable && det.precision.timed > det.precision.dateOnly;

/** One line per signal: what was seen, and what chance would give. */
export function signalLine(det, s) {
  const x = det.signals[s], w = fmtWindow(det.window), what = s === 'sync' ? 'separate time' : `different ${SIGNAL_INFO[s].unit}`;
  if (s !== 'sync' && !det.used[s]) return { value: s === 'links' ? 'no links in this data' : 'no reposts in this data', hint: '', off: true };
  if (!canCompare(det)) return { value: 'cannot be checked', hint: 'The posts have no usable times.', off: true };
  if (x.need) return { value: plural(x.accounts, 'account'), hint: `Within ${w} of each other, at least ${plural(x.need, what)}. Chance alone would give ${about(x.chanceAccounts)}.`, off: false };
  if (x.accounts) return { value: 'no more than chance', hint: `${plural(x.accounts, 'account')} did so at least twice; chance alone would give ${about(x.chanceAccounts)}.`, off: true };
  return { value: 'none', hint: x.once ? `${plural(x.once, 'account')} did so once, which is not counted.` : '', off: true };
}

export function packDetection(det) {
  return det ? { ...det, suspiciousUsers: [...det.suspiciousUsers], names: [...det.names] } : null;
}
/** From a saved project or the worker. Results of the older, score-based method are dropped: null. */
export function unpackDetection(d) {
  return d?.method === METHOD ? { ...d, suspiciousUsers: new Set(d.suspiciousUsers), names: new Map(d.names) } : null;
}

/** The accounts that act together as a network: one line per pair, coloured by its first signal. */
export function networkOf(det, posts) {
  if (!det) return { nodes: [], links: [] };
  const known = new Map();
  for (const p of posts) {
    const id = String(p?.data?.author?.id ?? '');
    if (!det.suspiciousUsers.has(id)) continue;
    const k = known.get(id) || { count: 0 };
    known.set(id, { count: k.count + 1, followers: p.data.authorStats?.followerCount || k.followers || 0, verified: !!p.data.author.verified });
  }
  return {
    nodes: [...det.suspiciousUsers].map(id => ({ id, label: det.names.get(id) || id, type: 'user', ...known.get(id) })),
    links: det.pairs.map(p => ({ source: p.a, target: p.b, weight: p.sync + p.links + p.reposts, signals: p.by, color: SIGNAL_INFO[p.by[0]].color })),
  };
}
