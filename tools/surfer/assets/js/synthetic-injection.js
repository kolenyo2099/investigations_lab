/**
 * Synthetic injection validation (Session 7). Pure, seeded, Node-testable.
 *
 * Generates a configurable cluster of accounts that post in step and share the
 * same links, with templated captions, patterned usernames and clustered
 * creation dates. Injecting it into a real dataset, running detection, and reporting which
 * detectors caught the plant teaches detector sensitivity and doubles as an
 * end-to-end regression check. Posts are tagged `platform: 'synthetic'` so they
 * can be stripped byte-for-byte afterward.
 */
import { mulberry32 } from './graph-algorithms.js';
import { SIGNALS } from './co-action.js';
import { accountIndex } from './evidence.js';

const TEMPLATE_CAPTIONS = [
  'BREAKING: everyone needs to see this right now, share before it is gone {tag}',
  'I cannot believe what is happening, this changes everything {tag}',
  'The truth they do not want you to know, wake up and look {tag}',
];

const PARAPHRASE_POOL = [
  ['huge', 'massive', 'enormous', 'giant'],
  ['news', 'update', 'report', 'story'],
  ['everyone', 'everybody', 'all of you', 'folks'],
  ['must', 'need to', 'have to', 'should'],
  ['see', 'watch', 'view', 'look at'],
];

function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

/**
 * @param {object} options
 * @returns {{ posts: Array, accountIds: string[], options: object }}
 */
export function generateCoordinatedCluster(options = {}) {
  const {
    seed = 1,
    size = 5,                       // number of coordinated accounts
    postsPerAccount = 8,
    baseTime = 1_700_000_000,       // campaign start (unix sec)
    syncIntervalSec = 3600,         // accounts post in lockstep every hour…
    syncJitterSec = 20,             // …within this jitter (tight → sync fires)
    captionStrategy = 'templated',  // 'verbatim' | 'templated' | 'paraphrase'
    usernamePrefix = 'patriot_bot_',
    sharedHashtags = ['stopthesteal2026', 'wakeupnow7'],
    sharedUrls = ['evil.example/promo-9931', 'evil.example/promo-9932', 'evil.example/promo-9933'],
    creationClustered = true,
    creationBase = 1_690_000_000,
    idPrefix = 'syn_',
  } = options;

  const rng = mulberry32(seed);
  const posts = [];
  const accountIds = [];

  for (let a = 0; a < size; a++) {
    const id = `${idPrefix}${a}`;
    accountIds.push(id);
    const uniqueId = `${usernamePrefix}${String(a + 1).padStart(3, '0')}`;
    // Clustered creation: all within a ~6h window (well under 24h).
    const authorCreateTime = creationClustered
      ? creationBase + Math.floor(rng() * 21600)
      : creationBase + Math.floor(rng() * 31_536_000);

    for (let k = 0; k < postsPerAccount; k++) {
      // Synchronized timing: every account posts around the same instants.
      const jitter = Math.floor((rng() - 0.5) * 2 * syncJitterSec);
      const createTime = baseTime + k * syncIntervalSec + jitter;

      let desc;
      if (captionStrategy === 'verbatim') {
        desc = TEMPLATE_CAPTIONS[0];
      } else if (captionStrategy === 'paraphrase') {
        desc = `This is ${pick(rng, PARAPHRASE_POOL[0])} ${pick(rng, PARAPHRASE_POOL[1])} ${pick(rng, PARAPHRASE_POOL[2])} ${pick(rng, PARAPHRASE_POOL[3])} ${pick(rng, PARAPHRASE_POOL[4])} this important coordinated message about the campaign today`;
      } else {
        // templated: same skeleton, rotating slot — high n-gram overlap
        const tpl = TEMPLATE_CAPTIONS[k % TEMPLATE_CAPTIONS.length];
        desc = tpl.replace('{tag}', `#${sharedHashtags[0]}`);
      }

      posts.push({
        platform: 'synthetic',
        synthetic: true,
        item_id: `${id}_p${k}`,
        data: {
          author: {
            id,
            uniqueId,
            nickname: uniqueId,
            verified: false,
            createTime: authorCreateTime,
          },
          createTime,
          desc,
          challenges: sharedHashtags.map(h => ({ id: h, title: h })),
          urls: sharedUrls.length ? [{ url: sharedUrls[k % sharedUrls.length], domain: sharedUrls[k % sharedUrls.length].split('/')[0] }] : [],
          repost: null,
          stats: { diggCount: 0, commentCount: 0, shareCount: 0, playCount: 0 },
          authorStats: { followerCount: 10 + Math.floor(rng() * 50) },
        },
      });
    }
  }

  return { posts, accountIds, options: { size, postsPerAccount, captionStrategy } };
}

/** Which planted accounts the check found, by which signal, and how many real accounts it listed as well. */
export function buildDetectionReportCard(plantedIds, det) {
  const planted = new Set(plantedIds), index = accountIndex(det);
  const caught = plantedIds.filter(id => index.has(id));
  const hits = SIGNALS.map(s => [s, caught.filter(id => det.signals[s].need && index.get(id)[s] >= det.signals[s].need).length]);
  return { caught: caught.length, planted: planted.size, others: index.size - caught.length, hits: hits.filter(([, n]) => n) };
}
