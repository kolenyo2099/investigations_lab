// Sentences, section numbers and digits, for the worker and for the page.

/* ─── Sentences ─── */
// The browser's own splitter knows the full stop of most scripts, but it also cuts where no sentence ends: after the
// Burmese comma, after “Dr.” or an initial, and after the number of a section. Such a piece belongs to what follows it:
// a translation model that gets it on its own makes something up.
const OPEN = /(?:၊|(?:^|[\s(“"'‘])(?:\p{Lu}|Mr|Mrs|Ms|Dr|Prof|St|Gen|Col|Lt|Maj|Capt|Sgt|Rev|Hon|No|Nos|Art|Sec|vs|cf|approx|Sr|Sra|Mme|Mlle)\.)$/u;
export const letters = (t) => /\p{L}/u.test(t);
export const UNSURE = 50; // how sure the model is of a sentence, of 100. Below that nearly every sentence had gone wrong when this was tried (see the README)
export function sentences(text) {
  const cut = typeof Intl !== 'undefined' && Intl.Segmenter ? Array.from(new Intl.Segmenter(undefined, { granularity: 'sentence' }).segment(text), s => s.segment) : text.match(/[^.!?။።।]+(?:[.!?။።।]+\s*|$)/g) || [text];
  const all = cut.reduce((l, s) => { if (l.length && (OPEN.test(l.at(-1).trim()) || !letters(l.at(-1)))) l[l.length - 1] += s; else l.push(s); return l; }, []);
  if (all.length > 1 && !letters(all.at(-1))) all[all.length - 2] += all.pop(); // such as a closing bracket
  return all.map(s => s.trim()).filter(Boolean);
}

/* ─── Numbers ─── */
export const digits = (t) => t.replace(/\p{Nd}/gu, (c) => { let k = c.codePointAt(0), n = 0; while (n < 9 && /\p{Nd}/u.test(String.fromCodePoint(k - 1))) { k--; n++; } return n; }); // the digits of every script as 0 to 9
export const numbers = (t) => [...new Set((digits(t).replace(/(?<!\d)\d{1,3}(?:(?:[.,'’\s]\d{3})+|(?:,\d\d)+,\d{3})(?!\d)/g, (m) => m.replace(/\D/g, '')).match(/\d+/g) || []).map(n => n.replace(/^0+(?=\d)/, '')))]; // 1,234 and 1 234 are the same number

// The number or letter of a section, “3.”, “(b)” or “၂၃။”, is not part of the sentence. It is kept as it is, with digits
// that everyone can read.
const MARK = /^(?:\(\s*[\p{L}\p{M}\p{Nd}]{1,4}\s*\)|\p{Nd}{1,3}\s*[.)။]|\p{L}\p{M}*\))\s*/u;
export function mark(s) { let m = '', r; while ((r = s.match(MARK)) && letters(s.slice(r[0].length))) { m += `${digits(r[0]).replace('။', '.').trim()} `; s = s.slice(r[0].length); } return [m, s]; }

// The model learned from sentences. It often invents something for what is written differently: a heading, a date or a
// signature without a full stop, or a line in capitals. So it gets them as a sentence, with the usual digits.
const STOP = { Mymr: '။', Khmr: '។', Deva: '।', Beng: '।', Guru: '।', Orya: '।', Ethi: '።', Tibt: '།', Armn: '։', Hans: '。', Hant: '。', Jpan: '。' }, ENDS = /[.!?…:;。！？：；।॥။។៖؟؛۔።፣༎།։՞]["'”’»)\]]*$/u;
export function plainly(s, lang) { // lang: ends with the script, such as “mya_Mymr”. Returns the sentence, and what turns its translation back into a heading
  const inner = s.match(/^[([（]([^()[\]（）]+)[)\]）]$/)?.[1]; let t = digits(inner ?? s).trim(); const caps = /\s/.test(t) && t === t.toUpperCase() && t !== t.toLowerCase(), ends = ENDS.test(t);
  if (caps) { const l = /^(tur|azj|crh)/.test(lang) ? 'tr' : 'en'; t = t.toLocaleLowerCase(l).replace(/\p{L}/u, c => c.toLocaleUpperCase(l)); } if (!ends) t += STOP[lang.slice(-4)] || '.';
  return [t, (r) => { if (!ends) r = r.replace(/\s*[.。।။]$/u, ''); return inner == null ? r : `(${r})`; }];
}

const list = (t) => t.split(' '), SMALL = list('zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'), NTH = list('- first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth'), TENS = list('- - - thirty forty fifty sixty seventy eighty ninety'), MONTH = list('- January February March April May June July August September October November December');
const inWords = (t, n) => [SMALL[n], NTH[n], MONTH[n], n % 10 ? null : TENS[n / 10]].some(w => w && w !== '-' && new RegExp(`\\b${w}`, 'i').test(t));
// The numbers of a that b lacks. In English they may be written as words. Of other languages the page does not know the
// words, so there it leaves out small numbers, which are often written that way.
export function lacks(a, b, english) { const B = numbers(b); return numbers(a).filter(n => !B.includes(n) && (english ? !inWords(b, +n) : +n > 12)); }
