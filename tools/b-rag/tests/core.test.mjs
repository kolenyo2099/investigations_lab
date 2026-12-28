import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { createHash } from 'node:crypto'; import { createRequire } from 'node:module';
import { textBlocks, chunkBlocks, contextual, buildLex, lexScores, fuse, around, mentions, allMentions, ROW } from '../prep.js';
import { checkAnswer, numbers, split } from '../check.js';

test('passages end on sentences, repeat nothing when folded, and lose no heading', () => {
  const body = Array.from({ length: 30 }, (_, i) => `Sentence number ${i} is about the bridge.`).join(' ');
  const c = chunkBlocks(textBlocks(`# Title\n\n# First part\n\n${body}\n\n# Last words`, { guess: false }), { size: 400, overlap: 100 });
  assert.equal(c[0].section, 'Title / First part'); assert.ok(c[0].opens && !c[1].opens); assert.ok(c[1].rep > 0);
  assert.equal(c.at(-1).text, 'Last words');
  const all = c.map((x) => x.text.slice(x.rep)).join(' ');
  for (let i = 0; i < 30; i++) assert.equal(all.split(`number ${i} is`).length, 2, `sentence ${i} is there once`);
});
test('a table row keeps the names of its columns', () => {
  const md = chunkBlocks(textBlocks('Losses\n\n| Date | Place | Dead |\n|---|---|---|\n| 3 March | Kessa | 4 |\n| 5 March | Oru | 2 |'))[0];
  assert.match(md.text, /3 March \| Kessa \| 4/); assert.equal(md.columns, 'Date | Place | Dead'); assert.match(contextual(md, 'a.md'), /Date \| Place/);
  const row = textBlocks(`${ROW}Date | Place${ROW}3 March | Kessa`)[0]; assert.deepEqual([row.text, row.columns], ['3 March | Kessa', 'Date | Place']);
});
test('mentions: accents, capitals, hyphens, other scripts, whole words', () => {
  const n = (t, q, o) => mentions(t, [].concat(q), o).length;
  assert.equal(n('José met JOSE in San José.', 'jose'), 3); assert.equal(n('Al-Karam, al karam and Karama', 'Al Karam'), 2);
  assert.equal(n('Karama', 'Karam'), 0); assert.equal(n('Karama', 'Karam', { whole: false }), 1);
  assert.equal(n('قصف مُستشفى الكرم', 'مستشفى'), 1); assert.equal(n('他在北京大学工作', '北京'), 1);
  assert.equal(n('Al-Karam', ['Karam', 'Al-Karam']), 1); assert.equal(n('abc', '...'), 0);
  const t = 'He said: José, there.', [m] = mentions(t, ['jose']); assert.equal(t.slice(m.start, m.end), 'José');
});
test('a repeated sentence and a heading are each counted once', () => {
  const text = `# Kessa\n\n${Array.from({ length: 12 }, (_, i) => `Kessa was seen on day ${i} by the driver of the truck.`).join(' ')}`;
  const c = chunkBlocks(textBlocks(text), { size: 300, overlap: 150 }).map((x) => ({ ...x, docId: 'd' }));
  assert.ok(c.length > 2); assert.equal(allMentions(c, ['Kessa']).length, 13);
  assert.equal(allMentions(c.map(({ rep, opens, ...x }) => x), ['Kessa']).length, 13, 'libraries from before this version');
});
test('the text around a passage does not repeat it', () => {
  const p = { docId: 'd', section: null, text: 'Two. Three.' }, a = around(p, { docId: 'd', section: null, text: 'One. Two.' }, { docId: 'd', section: null, text: 'Three. Four.' });
  assert.deepEqual(a, { before: 'One.', after: 'Four.' }); assert.equal(around(p, { docId: 'x', section: null, text: 'No.' }).before, '');
});
test('numbers in any notation', () => { assert.deepEqual(numbers('1,200 and 1.200 and 7,5 and ٢٠٢٤ and 02:00'), ['1200', '1200', '7.5', '2024', '2:00']); });
const P = [{ cid: 'D1-C1', seen: 'The board met on 4 May 2021 in Accra. Nine members came.' }, { cid: 'D1-C2', seen: 'Dana Haddad said the bridge was closed at 06:30.' }];
const kinds = (a, p = P) => checkAnswer(a, p, 'The documents do not answer this question.').issues.map((i) => [i.kind, i.what]);
test('an answer that keeps to its passages has nothing to look at', () => {
  assert.deepEqual(kinds('The board met in Accra on 4 May 2021 [D1-C1]. There were 9 members. [D1-C1] "The bridge was closed", Haddad said [D1-C2].'), []);
  assert.deepEqual(kinds('The documents do not answer this question.'), []); assert.deepEqual(kinds('The document does not answer this question.'), []);
});
test('made-up numbers, names and quotes, and sentences without a passage', () => {
  assert.deepEqual(kinds('They met on 5 May in Lagos [D1-C1].'), [['number', '5'], ['name', 'Lagos']]);
  assert.deepEqual(kinds('It rained. She said "the bridge was destroyed" [D1-C2]. Yes [D9-C9].'), [['uncited', ''], ['quote', 'the bridge was destroyed'], ['unknown', 'D9-C9']]);
  assert.deepEqual(checkAnswer('It closed, says Haddad [D1-C1].', P).issues[0].other, ['D1-C2']);
});
test('names are not compared across scripts, numbers are', () => {
  const r = checkAnswer('The strike hit Kessa on 3 March [D1-C1].', [{ cid: 'D1-C1', seen: 'وقع القصف في ٣ مارس' }]); assert.deepEqual(r.issues, []); assert.equal(r.skippedNames, 1);
});
test('sentences keep the citation that follows them', () => { assert.deepEqual(split('One came. [D1-C1] Two left [D1-C2].'), ['One came. [D1-C1]', 'Two left [D1-C2].']); });
test('a passage is relevant by meaning or by its distinctive words', () => {
  const lex = buildLex(['the red kiln at Oru', 'the blue river', 'the road', 'the sky', 'the sea']), l = lexScores(lex, 'kiln Oru');
  const r = fuse(l.map((x, i) => ({ i, score: i === 3 ? 0.5 : 0.1, ...x })), { minScore: 0.42 }); assert.deepEqual(r.filter((x) => x.relevant).map((x) => x.i).sort(), [0, 3]);
});
test('words that are nowhere in the library count against a passage', () => {
  const lex = buildLex(['a dog in the yard', 'the blue river', 'people take the road', 'the sky', 'the sea']); assert.ok(lexScores(lex, 'people take')[2].cover > 0.9);
  assert.ok(lexScores(lex, 'people take their passports to Lagos airport')[2].cover < 0.6);
});
test('a repeated sentence stays apart from the next paragraph', () => {
  const c = chunkBlocks(textBlocks(`${'One long paragraph about the bridge over the river near the town. '.repeat(3)}The end of it.\n\nThe next paragraph ${'goes on about the road to the camp and '.repeat(4)}ends.`), { size: 220, overlap: 60 });
  assert.ok(c.some((x) => /^The end of it\.\n\nThe next paragraph/.test(x.text)), JSON.stringify(c.map((x) => x.text)));
});
test('the example brings a vector for each of its passages', () => {
  const at = (f) => readFileSync(new URL(`../samples/${f}`, import.meta.url), 'utf8'), j = JSON.parse(at('papers.json')), have = new Set(j.keys), { PAPERS } = createRequire(import.meta.url)('./record.cjs'); assert.equal(Buffer.from(j.vectors, 'base64').length, j.keys.length * j.dim * 4);
  for (const [f, name] of Object.entries(PAPERS)) for (const c of chunkBlocks(textBlocks(at(f)))) assert.ok(have.has(createHash('sha256').update(contextual(c, name)).digest('hex').slice(0, 16)), `${name} has changed, or how it is read. Run tests/record.cjs again: ${c.text.slice(0, 60)}`);
});
