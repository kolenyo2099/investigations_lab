// Text preparation and keyword scoring for B-RAG. Pure functions with no DOM or
// network access, so tests/core.test.mjs can run them in Node.
//
// A document becomes a list of blocks, {text, page, heading, columns}, then passages that
// follow sentence and section boundaries. Questions are matched two ways: by
// embedding similarity (in app.js) and by BM25 keyword scoring (here), because
// small embedding models are weak at exact names, numbers and dates.

const SENT = new Intl.Segmenter('und', { granularity: 'sentence' });
const WORD = new Intl.Segmenter('und', { granularity: 'word' });

export function normalize(s) {
  return (s || '').normalize('NFKC')
    .replace(/\r\n?/g, '\n')
    .replace(/[­​‌‍﻿]/g, '') // soft hyphens, zero-width characters
    .replace(/[ \t  -  　]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// Join two wrapped lines: "informa-" + "tion" becomes "information".
function joinLines(a, b) {
  if (/\p{L}-$/u.test(a) && /^\p{Ll}/u.test(b)) return a.slice(0, -1) + b;
  return a + ' ' + b;
}

const LIST = /^([-*•▪◦·–]|\d{1,3}[.)]|\(?[a-z]\))\s/i;
// A table row written by app.js: ROW, the names of the columns if known, ROW, the cells.
export const ROW = '\u241e';
const PAGE_NO = /^(page|p\.|pág\.?|seite|página)?\s*\d{1,4}(\s*(of|\/|de|von|sur)\s*\d{1,4})?$/i;

// Plain text, Markdown, or HTML and DOCX already turned into text. Blank lines
// separate paragraphs and "# " lines are headings. With `guess`, for plain text,
// short unpunctuated lines that open a paragraph are taken as headings too.
export function textBlocks(text, { guess = true } = {}) {
  const page = null;
  const blocks = [];
  for (const para of normalize(text).split(/\n{2,}/)) {
    const lines = para.split('\n').map((l) => l.trim()).filter(Boolean);
    if (para.startsWith(ROW)) {
      const [, columns, text] = para.replace(/\n/g, ' ').split(ROW);
      if (text?.trim()) blocks.push({ text: text.trim(), page, heading: false, columns: columns.trim() || null });
      continue;
    }
    // A Markdown table: rows of | cells |, with a line of dashes under the names of the columns.
    const rule = lines.findIndex((l) => /^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?$/.test(l));
    if (rule > 0 && lines[rule - 1].includes('|')) {
      const cells = (l) => l.replace(/^\||\|$/g, '').split('|').map((c) => c.trim()).join(' | ');
      const columns = cells(lines[rule - 1]);
      if (rule > 1) blocks.push({ text: lines.slice(0, rule - 1).reduce(joinLines), page, heading: false });
      blocks.push({ text: columns, page, heading: false });
      for (const l of lines.slice(rule + 1)) blocks.push({ text: cells(l), page, heading: false, columns: l.includes('|') ? columns : null });
      continue;
    }
    let cur = '';
    const flush = () => { if (cur) blocks.push({ text: cur, page, heading: false }); cur = ''; };
    lines.forEach((line, i) => {
      const md = line.match(/^#{1,6}\s+(.+)$/);
      const next = lines[i + 1];
      // A short unpunctuated line that opens a paragraph, followed by a new sentence
      // or by nothing, reads as a heading; a line wrapped mid-sentence does not.
      const short = guess && i === 0 && line.length <= 80 && line.split(' ').length <= 12 && !line.includes('|') && !/[-.!?;:,]$/.test(line) && !LIST.test(line)
        && /^[\p{Lu}\d]/u.test(line) && (!next || /^[\p{Lu}\d"“'(]/u.test(next));
      if (md || short) {
        flush();
        blocks.push({ text: (md ? md[1] : line).replace(/[*_`]+/g, '').trim(), page, heading: true });
      } else if (LIST.test(line)) {
        flush(); cur = line;
      } else {
        cur = cur ? joinLines(cur, line) : line;
      }
    });
    flush();
  }
  return blocks;
}

// pdf.js text content, reduced to [{page, items: [{str, y, h, eol}]}].
// Rebuilds paragraphs from line positions, drops running headers, footers and
// page numbers, and marks lines set in a larger font as headings.
export function pdfBlocks(pages) {
  const pageLines = pages.map(({ page, items }) => {
    const lines = [];
    let cur = null;
    for (const it of items) {
      // pdf.js does not always mark the end of a line, so a jump in height starts one too.
      if (cur && it.str.trim() && Math.abs(it.y - cur.y) > Math.max(2, (cur.h || it.h || 0) * 0.6)) { lines.push(cur); cur = null; }
      if (!cur) cur = { text: '', y: it.y, h: 0 };
      cur.text += it.str;
      if (it.str.trim()) cur.h = Math.max(cur.h, it.h || 0);
      if (it.eol) { lines.push(cur); cur = null; }
    }
    if (cur) lines.push(cur);
    return { page, lines: lines.map((l) => ({ ...l, text: normalize(l.text) })).filter((l) => l.text) };
  });

  // Running headers and footers: lines at the top or bottom of the page, or
  // first or last in the content stream (where printed web pages put them),
  // that repeat on at least half the pages once digits are ignored.
  const n = pageLines.length;
  const key = (t) => t.toLowerCase().replace(/\d+/g, '#');
  const edges = (lines) => {
    const byY = [...lines].sort((a, b) => b.y - a.y);
    return new Set([...lines.slice(0, 2), ...lines.slice(-2), ...byY.slice(0, 2), ...byY.slice(-2)]);
  };
  const seen = new Map();
  for (const { lines } of pageLines) for (const k of new Set([...edges(lines)].map((l) => key(l.text)))) seen.set(k, (seen.get(k) || 0) + 1);
  const repeated = (t) => n >= 3 && (seen.get(key(t)) || 0) >= Math.max(3, n / 2);

  const allH = pageLines.flatMap((p) => p.lines.map((l) => l.h)).filter((h) => h > 0).sort((a, b) => a - b);
  const bodyH = allH[Math.floor(allH.length / 2)] || 0;

  const blocks = [];
  for (const { page, lines } of pageLines) {
    const edge = edges(lines);
    const kept = lines.filter((l) => !(edge.has(l) && l.text.length <= 300 && (repeated(l.text) || PAGE_NO.test(l.text))));
    const gaps = [];
    for (let i = 1; i < kept.length; i++) { const g = kept[i - 1].y - kept[i].y; if (g > 0) gaps.push(g); }
    gaps.sort((a, b) => a - b);
    const lineGap = gaps[Math.floor(gaps.length / 2)] || 0;
    let cur = null;
    const flush = () => { if (cur) blocks.push(cur); cur = null; };
    kept.forEach((l, i) => {
      const heading = bodyH > 0 && l.h >= bodyH * 1.25 && l.text.length <= 120;
      const prev = kept[i - 1];
      const gap = prev ? prev.y - l.y : 0;
      // New paragraph: a larger vertical gap than usual, a jump up (next column), or a list item.
      const breaks = !prev || !lineGap || gap > lineGap * 1.45 || gap < 0 || LIST.test(l.text);
      if (heading) {
        if (cur?.heading && !breaks) { cur.text += ' ' + l.text; return; }
        flush(); cur = { text: l.text, page, heading: true }; return;
      }
      if (!cur || cur.heading || breaks) { flush(); cur = { text: l.text, page, heading: false }; return; }
      cur.text = joinLines(cur.text, l.text);
    });
    flush();
  }
  return blocks;
}

// Split long text at sentence boundaries, and very long sentences at spaces.
export function sentences(text, max = 1e4) {
  const out = [];
  for (const { segment } of SENT.segment(text)) {
    let s = segment.trim();
    while (s.length > max) {
      let cut = s.lastIndexOf(' ', max);
      if (cut < max / 2) cut = max;
      out.push(s.slice(0, cut).trim());
      s = s.slice(cut).trim();
    }
    if (s) out.push(s);
  }
  return out;
}

// Pack blocks into passages of about `size` characters that end on sentence
// boundaries, start a new passage at each heading, and repeat up to `overlap`
// characters of trailing sentences at the start of the next passage. `rep` is the
// number of characters repeated that way, `opens` marks the first passage under a
// heading, and `columns` holds the column names of the tables in the passage.
export function chunkBlocks(blocks, { size = 1000, overlap = 150 } = {}) {
  size = Math.max(200, size);
  overlap = Math.max(0, Math.min(overlap, Math.floor(size / 2)));
  const out = [];
  let units = [], len = 0, rep = 0, section = null, opens = false, bare = false;
  const lenOf = (us) => us.reduce((s, u) => s + u.text.length + 1, 0);
  const emit = (keepOverlap) => {
    if (!units.length) return;
    out.push({ text: units.map((u) => u.text).join(' ').replace(/ \n\n /g, '\n\n'), page: units[0].page, pageEnd: units[units.length - 1].page, section, rep, opens, columns: [...new Set(units.map((u) => u.columns).filter(Boolean))].join(' ; ') || null });
    opens = false;
    const carry = [];
    for (let i = units.length - 1, l = 0; keepOverlap && i > 0; i--) {
      if (units[i].text === '\n\n') continue;
      if (l + units[i].text.length > overlap) break;
      l += units[i].text.length; carry.unshift(units[i]);
    }
    units = carry; len = lenOf(carry); rep = carry.map((u) => u.text).join(' ').length;
  };

  for (const b of blocks) {
    if (b.heading) {
      emit(false);
      // A title directly followed by a heading: keep both, so that no text is lost.
      section = bare ? `${section} / ${b.text}` : b.text;
      opens = bare = true;
      continue;
    }
    bare = false;
    if (units.length && units[units.length - 1].text !== '\n\n') units.push({ text: '\n\n', page: b.page });
    for (const s of sentences(b.text, size)) {
      if (len + s.length > size && units.some((u) => u.text !== '\n\n')) {
        const gap = units[units.length - 1].text === '\n\n';
        while (units.length && units[units.length - 1].text === '\n\n') units.pop();
        emit(true);
        if (gap && units.length) units.push({ text: '\n\n', page: b.page }); // what is repeated stays a paragraph of its own
      }
      units.push({ text: s, page: b.page, columns: b.columns });
      len += s.length + 1;
    }
  }
  emit(false);
  if (bare) out.push({ text: section, page: blocks.at(-1).page, pageEnd: blocks.at(-1).page, section: null, rep: 0, opens: false, columns: null });

  // Fold a short last passage of a section into the one before it.
  for (let i = out.length - 1; i > 0; i--) {
    const a = out[i - 1], b = out[i];
    if (b.text.length < size * 0.25 && a.section === b.section && !b.opens && a.text.length + b.text.length <= size * 1.3) {
      a.text = `${a.text} ${b.text.slice(b.rep).trim()}`; a.pageEnd = b.pageEnd; a.columns ||= b.columns; out.splice(i, 1);
    }
  }
  return out.filter((c) => c.text.trim());
}

// The text that gets embedded: the passage with its document, section and column names
// in front, so a passage that never repeats its subject can still be found.
export function contextual(chunk, docName) {
  const title = docName.replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[_-]+/g, ' ');
  return `${title}${chunk.section ? ` | ${chunk.section}` : ''}${chunk.columns ? ` | ${chunk.columns}` : ''}\n${chunk.text}`;
}

// ---------- keyword scoring ----------

export function tokenize(s) {
  const out = [];
  for (const { segment, isWordLike } of WORD.segment((s || '').toLowerCase())) {
    if (!isWordLike) continue;
    const t = segment.normalize('NFD').replace(/\p{M}+/gu, '');
    if (t.length > 1 || /\d|[^\x00-\x7f]/.test(t)) out.push(t);
  }
  return out;
}

export function buildLex(texts) {
  const df = new Map(), docs = [];
  let total = 0;
  for (const text of texts) {
    const tf = new Map();
    const toks = tokenize(text);
    for (const t of toks) tf.set(t, (tf.get(t) || 0) + 1);
    for (const t of tf.keys()) df.set(t, (df.get(t) || 0) + 1);
    docs.push({ tf, len: toks.length });
    total += toks.length;
  }
  return { df, docs, N: texts.length, avgdl: total / Math.max(1, texts.length) };
}

const idf = (lex, t) => Math.log(1 + (lex.N - (lex.df.get(t) || 0) + 0.5) / ((lex.df.get(t) || 0) + 0.5));

// BM25 score per passage, and the share of the question's distinctive words
// (weighted by rarity) that each passage contains. Words found in more than
// half of the passages are too common to count toward that share, and a
// question needs at least two distinctive words for the share to count.
// Words that are nowhere in the library count too: a passage does not have them.
export function lexScores(lex, question, { k1 = 1.2, b = 0.75 } = {}) {
  const all = [...new Set(tokenize(question))], terms = all.filter((t) => lex.df.has(t));
  const distinct = all.filter((t) => lex.N < 4 || (lex.df.get(t) || 0) <= lex.N / 2);
  // One distinctive word is too little evidence on its own to admit a passage.
  const wsum = distinct.length >= 2 ? distinct.reduce((s, t) => s + idf(lex, t), 0) : 0;
  return lex.docs.map(({ tf, len }) => {
    let score = 0, got = 0;
    for (const t of terms) {
      const f = tf.get(t);
      if (!f) continue;
      score += idf(lex, t) * (f * (k1 + 1)) / (f + k1 * (1 - b + b * len / lex.avgdl));
      if (distinct.includes(t)) got += idf(lex, t);
    }
    return { bm25: score, cover: wsum ? got / wsum : 0 };
  });
}

// Merge the similarity ranking and the keyword ranking by reciprocal rank
// fusion. A passage counts as relevant when its similarity reaches the
// threshold, or when it contains most of the question's distinctive words.
export function fuse(items, { minScore, k = 5, cover = 0.6 }) {
  const rank = (key) => {
    const r = new Map();
    [...items].sort((a, b) => b[key] - a[key]).forEach((it, i) => r.set(it, it[key] > 0 ? i : Infinity));
    return r;
  };
  const rd = rank('score'), rl = rank('bm25');
  for (const it of items) {
    it.fused = 1 / (60 + rd.get(it)) + 1 / (60 + rl.get(it));
    it.relevant = it.score >= minScore || it.cover >= cover;
  }
  return [...items].sort((a, b) => b.fused - a.fused);
}

// Sentences just before and after a passage in the same section, up to `max` characters each side,
// without what the passage already repeats.
export function around(p, prev, next, max = 300) {
  const take = (list) => { const out = []; let n = 0; for (const s of list) { if ((n += s.length) > max) break; out.push(s); } return out; };
  const near = (c) => (c && c.docId === p.docId && c.section === p.section ? sentences(c.text).filter((s) => !p.text.includes(s)) : []);
  return { before: take(near(prev).reverse()).reverse().join(' '), after: take(near(next)).join(' ') };
}

// ---------- every mention ----------

// Lower case, without accents, with every run of spaces and punctuation as one space.
// `at` gives the place in the original of each character.
export function fold(s) {
  let out = '', i = 0; const at = [];
  for (const ch of s) {
    const t = ch.normalize('NFKD').replace(/\p{M}+/gu, '').toLowerCase();
    if (/[\p{L}\p{N}]/u.test(t)) for (const c of t) { if (/[\p{L}\p{N}]/u.test(c)) { out += c; for (let k = 0; k < c.length; k++) at.push(i); } }
    else if (!/^[\p{M}\u0640\u00ad\u200b-\u200f]$/u.test(ch) && !out.endsWith(' ')) { out += ' '; at.push(i); }
    i += ch.length;
  }
  return { text: out, at };
}
const UNSPACED = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;

// Places where one of the terms stands in `text`, from `from` on: [{start, end, term}].
// Where two terms overlap, the longer one counts.
export function mentions(text, terms, { whole = true, from = 0 } = {}) {
  const f = fold(text), hits = [];
  for (const term of terms) {
    const t = fold(term).text.trim(); if (!t) continue;
    for (let i = f.text.indexOf(t); i >= 0; i = f.text.indexOf(t, i + 1)) {
      const j = i + t.length, edge = (c) => c === undefined || c === ' ';
      if (whole && !UNSPACED.test(t) && !(edge(f.text[i - 1]) && edge(f.text[j]))) continue;
      if (f.at[i] < from) continue;
      const last = f.at[j - 1]; let end = last + String.fromCodePoint(text.codePointAt(last)).length;
      while (/^\p{M}/u.test(text.slice(end))) end++;
      hits.push({ start: f.at[i], end, term });
    }
  }
  hits.sort((a, b) => a.start - b.start || b.end - a.end);
  const out = []; for (const h of hits) if (!out.length || h.start >= out.at(-1).end) out.push(h);
  return out;
}

// Mentions in a whole library. `chunks` are in reading order; repeated sentences count once, headings count too.
export function allMentions(chunks, terms, opt) {
  const out = [];
  chunks.forEach((c, i) => {
    const prev = chunks[i - 1]?.docId === c.docId ? chunks[i - 1] : null;
    if (c.section && (c.opens ?? prev?.section !== c.section)) for (const m of mentions(c.section, terms, opt)) out.push({ ...m, c, text: c.section, heading: true });
    let from = c.rep ?? 0;
    if (c.rep === undefined && prev) for (let n = Math.min(prev.text.length, c.text.length); n >= 20; n--) if (prev.text.endsWith(c.text.slice(0, n))) { from = n; break; }
    for (const m of mentions(c.text, terms, { ...opt, from })) out.push({ ...m, c, text: c.text });
  });
  return out;
}
