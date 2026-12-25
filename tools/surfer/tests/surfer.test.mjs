// Run: node --test tools/surfer/tests/surfer.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
// Some modules look at the page on loading; nothing here draws.
globalThis.window = globalThis; globalThis.HTMLElement = globalThis.Node = class {}; globalThis.addEventListener ||= () => {};
const at = (f) => new URL(`../assets/js/${f}.js`, import.meta.url);
const { findCoAction, timePrecision, momentsOf, createdTogether, METHOD } = await import(at('co-action'));
const { rowsFromPosts, groupEvidence, accountIndex, networkOf, packDetection, unpackDetection } = await import(at('evidence'));
const { normalizeRawData, dropRepeats } = await import(at('normalization'));
const { parseTimestamp, convertCSVToUnified } = await import(at('data-loader'));
const { generateInvestigationReport, generateCSVReport } = await import(at('report-generator'));
const { generateCoordinatedCluster, buildDetectionReportCard } = await import(at('synthetic-injection'));
const { mulberry32 } = await import(at('graph-algorithms'));
const { setVerdicts } = await import(at('verdicts'));

const T0 = 1772323200 + 37; // 1 March 2026
const row = (user, t, o = {}) => ({ user, t: T0 + t, links: [], repost: null, ...o });
const crowd = (users, posts, days, seed = 1) => { const r = mulberry32(seed); return Array.from({ length: users * posts }, (_, i) => row(`u${i % users}`, Math.floor(r() * days * 86400))); };
const check = (rows, window = 60) => findCoAction(rows, { window });

// The real worker, run in this thread.
globalThis.self = globalThis; let answer; globalThis.postMessage = (m) => { if (m.type === 'complete' || m.type === 'error') answer(m); };
await import(at('cib-worker'));
const detect = (posts, window = 60) => new Promise((ok, no) => { answer = (m) => (m.error ? no(new Error(m.error)) : ok(unpackDetection(m.result))); globalThis.onmessage({ data: { type: 'detect', rows: rowsFromPosts(posts), window, meaning: false } }); });
const sample = readFileSync(new URL('../assets/samples/sample-x-export.ndjson', import.meta.url), 'utf8').trim().split('\n').map(l => JSON.parse(l));

test('one coincidence counts once, however many posts it holds', async () => {
  const once = async (rows) => (await check([...rows, ...crowd(30, 2, 20)])).signals.sync;
  assert.equal((await once([row('a', 100), row('b', 90), row('b', 110)])).need, null, 'one post against two');
  assert.equal((await once([row('a', 0), row('a', 5), row('b', 3), row('b', 8)])).need, null, 'two short threads');
  const r = await check([row('a', 0), row('b', 5), row('a', 90000), row('b', 90020), ...crowd(30, 2, 20)]);
  assert.deepEqual(r.pairs.map(p => [p.a, p.b, p.sync]), [['a', 'b', 2]], 'two separate days do count');
});

test('unrelated accounts are left alone, a planted group is found', async () => {
  let false_ = 0;
  for (let s = 1; s <= 5; s++) false_ += (await check(crowd(800, 5, 7, s))).groups.flat().length;
  assert.ok(false_ <= 8, `${false_} of 4,000 unrelated accounts were grouped`);
  const r = mulberry32(5), ring = Array.from({ length: 48 }, (_, i) => row(`ring${i % 8}`, Math.floor(i / 8) * 90000 + 500 + Math.floor(r() * 40)));
  const g = (await check([...crowd(800, 5, 7), ...ring])).groups[0];
  assert.equal(g.filter(u => u.startsWith('ring')).length, 8);
});

test('the same data gives the same answer', async () => {
  const rows = crowd(300, 6, 5); assert.deepEqual((await check(rows)).signals, (await check(rows)).signals);
});

test('one shared link or repost is not enough, two different ones are', async () => {
  const push = (link, t) => ['a', 'b', 'c'].map((u, i) => row(u, t + i * 10, { links: [link] })), rest = crowd(40, 3, 20);
  let r = await check([...push('x.org/1', 0), ...rest]);
  assert.equal(r.groups.length, 0); assert.equal(r.signals.links.once, 3);
  r = await check([...push('x.org/1', 0), ...push('x.org/1', 200000), ...rest]);
  assert.equal(r.signals.links.need, null, 'the same link twice is one link');
  r = await check([...push('x.org/1', 0), ...push('x.org/2', 200000), ...rest]);
  assert.equal(r.signals.links.need, 2); assert.deepEqual(r.groups, [['a', 'b', 'c']]);
  r = await check([row('a', 0, { repost: '1' }), row('b', 9, { repost: '2' }), ...rest]);
  assert.equal(r.signals.reposts.once, 0, 'two different posts of one account are not the same post');
});

test('groups on different days stay apart', async () => {
  const pair = (a, b, t) => [0, 1, 2].flatMap(k => [row(a, t + k * 9000, { links: [`x.org/${k}`] }), row(b, t + k * 9000 + 20, { links: [`x.org/${k}`] })]);
  const r = await check([...pair('a', 'b', 0), ...pair('c', 'd', 950000)]);
  assert.deepEqual(r.groups.map(g => [...g].sort()), [['a', 'b'], ['c', 'd']]);
});

test('dates without a time of day are not compared', async () => {
  const days = Array.from({ length: 50 }, (_, i) => ({ user: `u${i % 10}`, t: 1772323200 + 86400 * (i % 5), links: [], repost: null }));
  const r = await check(days);
  assert.equal(r.groups.length, 0); assert.equal(r.precision.dateOnly, 50);
  assert.equal(timePrecision(Array.from({ length: 50 }, (_, i) => 1772323200 + 60 * (i + 1))).step, 60);
});

test('moments, creation dates, evidence', () => {
  const m = momentsOf([row('a', 0), row('b', 30), row('a', 500), row('a', 520), row('c', 9000), row('b', 9001)], 60);
  assert.deepEqual(m.map(x => [x.accounts, x.seconds, x.posts.length]), [[2, 30, 2], [2, 1, 2]]);
  assert.equal(createdTogether([10, 20, 90000, 90005, 90010, 0]), 5 - 2); assert.equal(createdTogether([10, 900000]), 0);
  const e = groupEvidence([row('a', 0, { links: ['x'] }), row('b', 5, { links: ['x'] }), row('c', 90000, { links: ['x'] })], 60);
  assert.deepEqual([e.links[0].accounts, e.links[0].seconds], [2, 5], 'an account that posted the link days later is not counted');
});

test('X posts: older exports, wrapped posts, long posts, reposts', () => {
  const user = { rest_id: '7', legacy: { screen_name: 'old', name: 'Old', created_at: 'Mon Mar 02 10:00:00 +0000 2020' } };
  const tweet = (legacy, more = {}) => ({ source_platform: 'twitter.com', data: { rest_id: '99', core: { user_results: { result: user } }, legacy: { full_text: 'hi', created_at: 'Sun Mar 01 10:00:00 +0000 2026', ...legacy }, ...more } });
  const [a, b, c, d] = normalizeRawData([
    tweet({}), { source_platform: 'twitter.com', data: { __typename: 'TweetWithVisibilityResults', tweet: tweet({}).data } },
    tweet({ full_text: 'short…' }, { note_tweet: { note_tweet_results: { result: { text: 'the whole text https://a.org/x' } } } }),
    tweet({ full_text: 'RT @z: hello https://b.org/y', retweeted_status_result: { result: { tweet: { rest_id: '55', core: { user_results: { result: { rest_id: '3', legacy: { screen_name: 'z' } } } } } } } }),
  ]).map(p => p.data);
  assert.equal(a.author.uniqueId, 'old'); assert.equal(a.author.createTime, 1583143200); assert.equal(b.author.id, '7');
  assert.equal(c.desc, 'the whole text https://a.org/x'); assert.equal(c.urls[0].url, 'a.org/x');
  assert.equal(d.repost.postId, '55'); assert.equal(d.repost.targetName, 'z');
  const [r] = rowsFromPosts([{ data: d }]); assert.equal(r.repost, '55'); assert.deepEqual(r.links, [], 'a retweet does not also count as sharing its link');
  assert.equal(dropRepeats(normalizeRawData([tweet({}), tweet({})])).length, 1);
});

test('CSV times and IDs', async () => {
  assert.equal(parseTimestamp('2026-03-01 10:00:05', 'iso'), 1772359205); assert.equal(parseTimestamp('2026-03-01T10:00:05+01:00', 'iso'), 1772355605);
  assert.equal(parseTimestamp('01/03/2026 10:00:05', 'eu'), 1772359205); assert.equal(parseTimestamp('3/1/2026 10:00:05 PM', 'us'), 1772402405);
  assert.equal(parseTimestamp('01/03/2026', 'eu') % 86400, 0); assert.equal(parseTimestamp('1.77E+09', 'unix'), null); assert.equal(parseTimestamp('nonsense', 'iso'), null);
  assert.equal(parseTimestamp('1772359205', 'unix'), 1772359205); assert.equal(parseTimestamp('1772359205000', 'unix-ms'), 1772359205);
  const map = { authorId: 'i', authorUsername: 'n', postId: 'p', timestamp: 't', text: 'x' }, rows = [['1.2E+18', 'ann', '1', '2026-03-01 10:00', 'a'], ['1.2E+18', 'bob', '2', '2026-03-01 10:00', 'b'], ['1.2E+18', 'bob', '2', '2026-03-01 10:00', 'b']];
  const out = await convertCSVToUnified({ headers: ['i', 'n', 'p', 't', 'x'], rows }, map, 'iso');
  assert.deepEqual(out.map(p => p.data.author.id), ['ann', 'bob'], 'rounded IDs do not merge accounts, repeated rows are dropped');
});

test('the sample: its twelve planted accounts and nobody else', async () => {
  const posts = dropRepeats(normalizeRawData(sample)), det = await detect(posts);
  assert.equal(det.suspiciousUsers.size, 12); assert.ok([...det.names.values()].every(n => n.startsWith('civic_voice_')));
  assert.equal(det.groups[0].context.created, 12); assert.equal(det.groups[0].context.names, 12);
  assert.equal(accountIndex(det).size, 12); assert.equal(networkOf(det, posts).links.length, det.pairs.length);
  assert.deepEqual(unpackDetection(JSON.parse(JSON.stringify(packDetection(det)))), det);
  assert.equal(unpackDetection({ suspiciousUsers: ['1'], userScores: [['1', 80]] }), null, 'results of the older method are dropped'); assert.equal(METHOD, 2);
});

test('planted test posts are found', async () => {
  const { posts, accountIds } = generateCoordinatedCluster({ size: 6, postsPerAccount: 8, baseTime: 1772400000 });
  const card = buildDetectionReportCard(accountIds, await detect([...normalizeRawData(sample), ...posts]));
  assert.equal(card.caught, 6); assert.deepEqual(card.hits.map(h => h[0]), ['sync', 'links']);
});

test('the report and CSV give counts, escape what platforms send, and pass no judgement', async () => {
  const evil = '=cmd<script>alert(1)</script>';
  const posts = [0, 1, 2].flatMap(k => ['1', '2'].map((id, i) => ({ platform: 'csv', data: { id: `${k}${id}`, createTime: T0 + k * 90000 + i * 9, desc: `${evil} ${k}`, urls: [{ url: `x.org/${k}"><img src=x>` }], author: { id, uniqueId: id === '1' ? evil : 'bob' }, authorStats: { followerCount: 5 }, _csv: { url: 'javascript:alert(1)' } } })));
  const det = await detect(posts); assert.equal(det.groups.length, 1);
  setVerdicts([['2', { v: 'unsure', note: 'Read <b>all</b>' }]]);
  const html = generateInvestigationReport(det, posts, { file: '<i>.csv', platform: 'CSV', duplicates: 2, minEngagement: 0, made: new Date(0) });
  assert.ok(!/<script|<img|<i>\.csv|javascript:|<b>all/.test(html)); assert.ok(html.includes('Read &lt;b&gt;all&lt;/b&gt;')); assert.ok(html.includes('2 repeated copies'));
  assert.ok(!/score|risk|suspicious|coordinated|recommend|likely|finding/i.test(html.replace(/<style>[\s\S]*?<\/style>/, '')), 'no judgement words');
  assert.ok(!/(src|href)="http/.test(html), 'loads nothing');
  const csv = generateCSVReport(det, posts).trim().split('\r\n');
  assert.equal(csv.length, 3); assert.ok(csv.some(l => l.includes(`"'${evil}"`))); assert.ok(csv.some(l => l.includes('"Cannot tell"')));
  const none = await detect(posts.slice(0, 2)); assert.equal(none.groups.length, 0);
  assert.ok(generateInvestigationReport(none, posts.slice(0, 2), { file: 'x', made: new Date(0) }).includes('not reached'), 'a report with no groups still opens');
});
