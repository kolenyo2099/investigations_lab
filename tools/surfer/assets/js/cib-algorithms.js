/**
 * Links and likeness: normalizing URLs, and comparing usernames and texts. Pure and dependency-free.
 * Who acts together is decided in co-action.js; the comparisons here only add context to a group.
 */

// =========================
// Links
// =========================

// Tracking / attribution params that don't change the destination resource;
// stripped so the same link with different campaign tags collapses to one URL.
const URL_TRACKING_PARAMS = new Set([
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'utm_id',
  'utm_name', 'utm_reader', 'utm_social', 'utm_brand',
  'fbclid', 'gclid', 'gclsrc', 'dclid', 'msclkid', 'mc_cid', 'mc_eid',
  'igshid', 'igsh', 'ref', 'ref_src', 'ref_url', 'source', 's', 't',
  'spm', 'cmpid', 'yclid', 'twclid', '_ga', 'mkt_tok',
]);

/**
 * Normalize a single URL for coordination comparison:
 *  - lowercase host, strip a leading "www."
 *  - drop the fragment and tracking query params
 *  - sort remaining query params so order doesn't create false distinctions
 * Returns { url, domain } or null if the input isn't a usable http(s) URL.
 */
export function normalizeUrl(raw) {
  if (!raw || typeof raw !== 'string') return null;
  let candidate = raw.trim();
  if (!candidate) return null;
  if (!/^https?:\/\//i.test(candidate)) {
    // Only accept bare hosts that at least look like a domain.
    if (!/^[\w-]+(\.[\w-]+)+/.test(candidate)) return null;
    candidate = 'http://' + candidate;
  }
  let parsed;
  try {
    parsed = new URL(candidate);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;

  let host = parsed.hostname.toLowerCase();
  if (host.startsWith('www.')) host = host.slice(4);
  if (!host.includes('.')) return null;

  const kept = [];
  for (const [k, v] of parsed.searchParams.entries()) {
    if (URL_TRACKING_PARAMS.has(k.toLowerCase())) continue;
    kept.push([k, v]);
  }
  kept.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  const query = kept.map(([k, v]) => (v === '' ? k : `${k}=${v}`)).join('&');

  let path = parsed.pathname || '';
  if (path.length > 1 && path.endsWith('/')) path = path.slice(0, -1);

  const url = host + path + (query ? `?${query}` : '');
  return { url, domain: host };
}

/**
 * Extract and normalize all URLs found in free text (captions/tweets).
 * De-duplicates within the text so one post counts a URL once.
 */
export function extractUrlsFromText(text) {
  if (!text || typeof text !== 'string') return [];
  const matches = text.match(/https?:\/\/[^\s<>"')]+/gi) || [];
  const seen = new Set();
  const out = [];
  for (const m of matches) {
    const norm = normalizeUrl(m);
    if (norm && !seen.has(norm.url)) {
      seen.add(norm.url);
      out.push(norm);
    }
  }
  return out;
}

// =========================
// N-grams & template detection
// =========================

export function getNGrams(text, n = 5) {
  const words = text.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, '').split(/\s+/);
  const ngrams = [];

  for (let i = 0; i <= words.length - n; i++) {
    ngrams.push(words.slice(i, i + n).join(' '));
  }
  return ngrams;
}

/**
 * Overlap between two precomputed n-gram Sets (same formula as ngramOverlap).
 */
export function ngramSetOverlap(setA, setB) {
  if (!setA.size || !setB.size) return 0;
  let overlap = 0;
  const [small, large] = setA.size <= setB.size ? [setA, setB] : [setB, setA];
  small.forEach(ngram => {
    if (large.has(ngram)) overlap++;
  });
  return overlap / Math.max(setA.size, setB.size);
}

/**
 * Find all caption pairs whose n-gram overlap >= threshold, using an
 * inverted index for candidate generation. EXACT for threshold > 0:
 * a pair with no shared n-gram has overlap 0 and cannot qualify, so only
 * pairs sharing at least one n-gram are scored. Every qualifying pair is
 * found — nothing is sampled.
 *
 * @param {Array<{text: string}>} items - captions (any extra fields preserved)
 * @param {number} threshold - minimum overlap (must be > 0 for indexing; if
 *   <= 0 the function falls back to comparing all pairs, which is required
 *   for exactness in that degenerate configuration)
 * @param {number} n - n-gram size
 * @param {Function} [shouldPair] - optional (i, j) => boolean filter applied
 *   before scoring (e.g. skip same-account pairs)
 * @param {Function} [yieldFn] - optional async function awaited periodically
 * @param {Function} [onProgress] - optional (done, total) progress callback
 * @returns {Promise<Array<{i: number, j: number, overlap: number}>>}
 */
export async function findTemplatePairs(items, threshold, n = 5, shouldPair = null, yieldFn = null, onProgress = null) {
  const ngramSets = items.map(item => new Set(getNGrams(item.text, n)));
  const results = [];
  const count = items.length;

  if (threshold <= 0) {
    // Degenerate configuration: every pair qualifies for scoring.
    for (let i = 0; i < count; i++) {
      for (let j = i + 1; j < count; j++) {
        if (shouldPair && !shouldPair(i, j)) continue;
        const overlap = ngramSetOverlap(ngramSets[i], ngramSets[j]);
        if (overlap >= threshold) results.push({ i, j, overlap });
      }
      if (yieldFn && i % 50 === 0) await yieldFn();
      if (onProgress && i % 200 === 0) onProgress(i, count);
    }
    return results;
  }

  // Inverted index: n-gram -> caption indices containing it
  const index = new Map();
  for (let i = 0; i < count; i++) {
    ngramSets[i].forEach(ngram => {
      let list = index.get(ngram);
      if (!list) {
        list = [];
        index.set(ngram, list);
      }
      list.push(i);
    });
    if (yieldFn && i % 2000 === 0) await yieldFn();
  }

  // Candidate pairs: share at least one n-gram. Deduplicate via per-i Set.
  for (let i = 0; i < count; i++) {
    const candidates = new Set();
    ngramSets[i].forEach(ngram => {
      const list = index.get(ngram);
      for (let k = 0; k < list.length; k++) {
        if (list[k] > i) candidates.add(list[k]);
      }
    });

    candidates.forEach(j => {
      if (shouldPair && !shouldPair(i, j)) return;
      const overlap = ngramSetOverlap(ngramSets[i], ngramSets[j]);
      if (overlap >= threshold) results.push({ i, j, overlap });
    });

    if (yieldFn && i % 200 === 0) await yieldFn();
    if (onProgress && i % 500 === 0) onProgress(i, count);
  }

  return results;
}

// =========================
// Levenshtein / username similarity
// =========================

/**
 * Levenshtein distance with an upper bound. Returns the exact distance when
 * it is <= maxDist, otherwise any value > maxDist (early exit). Two-row DP
 * with row-minimum cutoff — exact for threshold decisions.
 */
export function levenshteinWithin(a, b, maxDist) {
  const lenA = a.length;
  const lenB = b.length;
  if (Math.abs(lenA - lenB) > maxDist) return maxDist + 1;
  if (lenA === 0) return lenB;
  if (lenB === 0) return lenA;

  let prev = new Array(lenA + 1);
  let curr = new Array(lenA + 1);
  for (let j = 0; j <= lenA; j++) prev[j] = j;

  for (let i = 1; i <= lenB; i++) {
    curr[0] = i;
    let rowMin = i;
    const charB = b.charCodeAt(i - 1);
    for (let j = 1; j <= lenA; j++) {
      const cost = a.charCodeAt(j - 1) === charB ? 0 : 1;
      const val = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      curr[j] = val;
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > maxDist) return maxDist + 1; // distance can only grow
    [prev, curr] = [curr, prev];
  }
  return prev[lenA];
}

/**
 * Disjoint-set (union-find) for transitive grouping.
 */
export class UnionFind {
  constructor() {
    this.parent = new Map();
  }
  find(x) {
    if (!this.parent.has(x)) this.parent.set(x, x);
    let root = x;
    while (this.parent.get(root) !== root) root = this.parent.get(root);
    // Path compression
    let node = x;
    while (this.parent.get(node) !== root) {
      const next = this.parent.get(node);
      this.parent.set(node, root);
      node = next;
    }
    return root;
  }
  union(a, b) {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) this.parent.set(ra, rb);
  }
  groups() {
    const out = new Map();
    this.parent.forEach((_, x) => {
      const root = this.find(x);
      if (!out.has(root)) out.set(root, []);
      out.get(root).push(x);
    });
    return Array.from(out.values());
  }
}

/**
 * Group users with similar usernames (Levenshtein similarity >= threshold)
 * into TRANSITIVE groups via union-find. This fixes the previous pair-keyed
 * grouping where every "group" had exactly 2 members and could never reach
 * a minimum group size of 3.
 *
 * ALL pairs are considered. Exact pruning only:
 *  - usernames are sorted by length; a pair (short, long) can only qualify
 *    if long.length <= short.length / threshold, so the inner loop breaks
 *    as soon as candidates get too long — no qualifying pair is skipped.
 *  - levenshteinWithin early-exits once the edit budget is exceeded.
 *
 * @param {Array<[string, string]>} usernameEntries - [userId, username] pairs
 * @param {number} threshold - similarity in (0, 1]
 * @param {Function} [yieldFn] - optional async yield
 * @param {Function} [onProgress] - optional (done, total) callback
 * @returns {Promise<Array<Array<string>>>} groups of userIds (size >= 2)
 */
export async function groupSimilarUsernames(usernameEntries, threshold, yieldFn = null, onProgress = null) {
  const entries = usernameEntries
    .filter(([, name]) => typeof name === 'string' && name.length >= 4)
    .sort((a, b) => a[1].length - b[1].length);

  const uf = new UnionFind();
  const total = entries.length;
  const safeThreshold = Math.max(threshold, 1e-9);

  for (let i = 0; i < total; i++) {
    const [idA, nameA] = entries[i];
    const lenA = nameA.length;
    // Longest possible partner length that can still reach the threshold:
    // similarity = 1 - dist/maxLen >= t requires dist <= (1-t)*maxLen and
    // dist >= |lenB - lenA|, so lenB <= lenA / t. The 1e-9 epsilon guards
    // against float rounding making the bound too tight (pruning must never
    // exclude a qualifying pair; the exact similarity check below protects
    // against false positives).
    const maxLenB = lenA / safeThreshold + 1e-9;

    for (let j = i + 1; j < total; j++) {
      const [idB, nameB] = entries[j];
      const lenB = nameB.length;
      if (lenB > maxLenB) break; // sorted by length — no further j can qualify

      const maxLen = Math.max(lenA, lenB);
      const maxDist = Math.floor((1 - safeThreshold) * maxLen + 1e-9);
      const distance = levenshteinWithin(nameA, nameB, maxDist);
      if (distance <= maxDist) {
        // Verify with the exact original similarity formula
        const similarity = 1 - distance / maxLen;
        if (similarity >= threshold) uf.union(idA, idB);
      }
    }

    if (yieldFn && i % 100 === 0) await yieldFn();
    if (onProgress && i % 250 === 0) onProgress(i, total);
  }

  return uf.groups().filter(group => group.length >= 2);
}

// =========================
// What posts say
// =========================

const MIN_WORDS = 5, MOST = 500; // the model was made for short texts, so of a long one it gets the beginning
const TAG = String.raw`[^\p{L}\p{M}\p{N}#]*#[\p{L}\p{M}\p{N}_…]+`, ASIDE = /https?:\/\/\S+|@[\p{L}\p{M}\p{N}_…]+/gu;
const BEFORE = new RegExp(`^(?:${TAG})+`, 'u'), AFTER = new RegExp(String.raw`\s*#[\p{L}\p{M}\p{N}_…]+(?:${TAG})*[^\p{L}\p{M}\p{N}#]*$`, 'u');
let words = null;
/** What a post itself says: without links, names, and the hashtags before and after it, which make all posts on a topic look alike. Empty if fewer than five words are left. */
export function said(text) {
  const t = String(text || '').slice(0, 2000).replace(ASIDE, ' ').replace(BEFORE, ' ').replace(AFTER, ' ').replace(/[#_\s]+/g, ' ').trim().slice(0, MOST);
  let n = 0;
  words ||= new Intl.Segmenter('und', { granularity: 'word' }); // also counts words in languages that do not put spaces between them
  for (const w of words.segment(t)) if (w.isWordLike && ++n === MIN_WORDS) return t;
  return '';
}

const HEAD = 96; // of the 384 numbers of a text: enough to rule out 19 of 20 pairs
/**
 * Which texts say nearly the same. Every pair is compared, and none is kept in memory: a large campaign has millions.
 * @param {Float32Array} m a row of `dims` numbers for each text, each row of length 1, so that the product of two is their similarity
 * @param {Set<string>[]} users the accounts that posted each text
 * @returns {Promise<{like: Uint32Array, sets: number[][]}>} like: how many texts of other accounts agree with each one, and for
 *   words that several accounts posted, those accounts. sets: a text and all that agree with it, beginning with the text that
 *   agrees with the most. A text is in one set at most, and each set has two accounts or more.
 */
export async function saySame(m, users, dims, limit, yieldFn = null, onProgress = null) {
  const n = users.length, rest = new Float32Array(n), like = Uint32Array.from(users, u => u.size - 1), taken = new Uint8Array(n), sets = [];
  for (let i = 0; i < n; i++) { let s = 0; for (let d = HEAD; d < dims; d++) s += m[i * dims + d] ** 2; rest[i] = Math.sqrt(s) + 1e-6; }
  const agree = (i, j) => {
    const x = i * dims, y = j * dims; let s = 0, d = 0;
    for (; d < HEAD && d < dims; d++) s += m[x + d] * m[y + d];
    if (s + rest[i] * rest[j] < limit) return false; // whatever the other numbers are, they cannot add enough
    for (; d < dims; d++) s += m[x + d] * m[y + d];
    return s >= limit;
  };
  const others = (i, j) => users[i].size > 1 || users[j].size > 1 || [...users[i]][0] !== [...users[j]][0];
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) if (agree(i, j) && others(i, j)) { like[i]++; like[j]++; }
    if (i % 64 === 0) { onProgress?.(1 - (1 - i / n) ** 2); await yieldFn?.(); }
  }
  for (const i of Array.from(like.keys()).filter(i => like[i]).sort((a, b) => like[b] - like[a] || a - b)) {
    if (taken[i]) continue;
    const set = [i];
    for (let j = 0; j < n; j++) if (j !== i && !taken[j] && agree(i, j)) set.push(j);
    if (new Set(set.flatMap(k => [...users[k]])).size < 2) continue;
    set.forEach(k => { taken[k] = 1; });
    sets.push(set);
    if (sets.length % 64 === 0) await yieldFn?.();
  }
  return { like, sets };
}
