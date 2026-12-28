# Schuim Surfer

Schuim Surfer looks for groups of social media accounts that act together. You open an export made with the Zeeschuimer browser extension (X/Twitter, TikTok or Instagram) or a CSV of posts, and Surfer checks which accounts repeatedly post at the same time, post the same links or repost the same posts, more often than chance explains. It also maps who mentions, tags and amplifies whom, so you can see where those accounts sit in the wider conversation.

Surfer finds groups to investigate, not proof of coordination. Fan communities, newsrooms, campaigns with volunteers and people reacting to the same breaking news all act together without anything being inauthentic. Read the posts of any account Surfer lists before you draw a conclusion, and never publish a name on the strength of a count alone.

## What happens to your data

Your file is read in this browser and is never uploaded. Surfer is a static page with no server of its own. It contacts other servers only if you ask it to find posts that say nearly the same: the first time, the browser downloads a 135 MB language model from huggingface.co and the model runtime from cdn.jsdelivr.net, and keeps both in its cache. No posts or results are sent to either. Otherwise Surfer makes no network requests at all.

Exported reports are single HTML files with everything inside and no scripts, so they open offline and contact no server.

## Getting started

1. Open the tool and drop a file on the first screen. "Learn it step by step" goes through a real case instead, and "Open the sample" opens an invented dataset.
2. The second screen says what Surfer understood: how many posts and accounts, the date range, and what the file can support. A file without links cannot show shared links, and only X/Twitter exports contain retweets.
3. Choose "Open the explorer". The network appears, with a timeline of posts above it.
4. Choose "Look for coordination". The headline says how many accounts act together and how many would by chance, and the card below lists the groups.
5. Below that card, choose "Compare all posts by meaning" to find posts that say nearly the same, also in other words or in another language. You can do this whether or not there is a group.
6. Click a name in a group, a dot in the network or a row in the table to open the account: with whom it acts and how often, all its posts in the order of time, and which other accounts posted the same words. Choose one of the accounts it acts with to see the two side by side, with every time and every link they had in common.
7. Switch "Connect accounts by" to "Accounts that act together" to see only those accounts and what links them.

## The example

"Learn it step by step" on the first screen goes through a real file: 6,463 posts on Twitter from the week of Thanksgiving 2015, 23 to 29 November, by 150 accounts that Twitter linked to the Internet Research Agency in Russia. On the evening of 26 November dozens of these accounts said that turkeys from "Koch Farms", sold by Walmart, had poisoned people in New York. The US agriculture department and New York health officials found no such cases, as [Food Processing](https://www.foodprocessing.com/home/news/11313975/before-meddling-in-us-elections-the-russians-picked-on-food) wrote in 2018 after reporting by the Wall Street Journal.

**Where the posts come from.** [FiveThirtyEight published](https://github.com/fivethirtyeight/russian-troll-tweets) close to 3 million posts of 2,848 such accounts in 2018. Darren Linvill and Patrick Warren of Clemson University collected them. The accounts are on the lists that Twitter gave to the US Congress in November 2017 and June 2018. That repository has no licence file. FiveThirtyEight's [data repository](https://github.com/fivethirtyeight/data) lists the data set and says that its data sets are under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) unless noted otherwise.

**What is in the file.** All posts in English that the accounts wrote themselves in that week. Left out were reposts, because the source does not say whose post was repeated; the accounts that the researchers class as right or left trolls (1,364 posts by 60 accounts), because many of their posts insult people; 283 posts with swear words; and 47 posts about religion, skin color, origin or sexuality by accounts that are not news accounts.

**What was changed.** The names of other people were replaced by "@…". Short t.co links were taken out of the texts, and the addresses behind them are in the column `links`. Characters that the source had broken were removed.

**What comes out.** Within one minute, 62 accounts in two groups act together, and chance would give about 12. Two are news accounts that posted within a minute of each other 334 times, mostly the same headlines. Each of the other 60 posted at least four different links within a minute of one of the others. All 60 are among the 107 accounts that the researchers had put in one class, "Fearmonger"; the other 47 of that class are in no group. With five minutes it is 59 accounts, 57 of them the same, and about 13 by chance. With 30 minutes it is 75, and about 39 by chance. In the three days before the story only the two news accounts act together.

**What is not known.** How Twitter recognised the accounts cannot be checked from the file. And every account in it is on Twitter's list, so it cannot show how often Surfer names an ordinary account.

## How it counts

Surfer looks at three things two accounts can do within a short time of each other, one minute unless you change it. The approach follows the Coordination Network Toolkit and CooRTweet.

- **Posted at the same time.** Each separate occasion counts once. After one, both accounts must be a full time window past it before another counts, so two threads posted side by side are one occasion, not many.
- **Posted the same links.** Each different link counts once per pair. Tracking codes in the link are ignored. Links inside a plain retweet are not counted here, because the retweet already is.
- **Reposted the same posts.** Each different post counts once per pair. Two accounts that quote different posts by the same person have not reposted the same post. This needs an X/Twitter export.

**Once is never enough.** A pair must do the same thing at least twice. Accounts that did so once are counted on the card and in the report, but are in no group.

**The chance check.** On a busy day, people who have never heard of each other post within the same minute again and again. So Surfer moves every post by a random amount, up to an hour either way, and counts again, 20 times. That keeps how much each account posts, when it is awake and how a story builds over the day, and removes only the exact timing. For each of the three, the repeats needed is then the smallest number, two or more, at which chance accounts for at most 1 in 10 of the pairs. If no number gets there, Surfer says that nobody stands out from chance and lists no group. You never set a threshold yourself.

**Groups** are accounts connected by such pairs. An account can be in a group without being paired with every other account in it.

### What is added about each group

Surfer also counts, inside each group, how many accounts were created within a day of each other, have similar usernames, wrote similar texts, or posted in bursts. These never put an account in a group. Ordinary accounts share them all the time, and anyone can have a language model reword each post.

Similar wording means that two texts have at least 30% of their five-word sequences in common. Reposts are left out, because they repeat somebody else's words. If all posts were compared by meaning, as described next, Surfer also says how many accounts of the group wrote nearly the same as another one in it.

### Posts that say nearly the same

"Compare all posts by meaning", on the card below the groups, has a language model read every post in view. Surfer then lists the posts of different accounts that say nearly the same, in the same words, in other words or in another language. The box "Also find posts that say nearly the same" in the settings does the same with every check. The list does not change who is in a group. People who react to the same news or wish each other a happy holiday also say nearly the same.

**What is read.** What each post says by itself: without links, without the names of other accounts, and without the hashtags before and after the text, because those make all posts on one topic look alike. Of a long post the first 500 characters are read. Reposts are left out, and so are posts with fewer than five words of their own. The card says how many posts were read and how many were left out.

**What a set is.** The model turns each text into 384 numbers, and two texts count as nearly the same when these numbers agree to 0.85 or more, where 1 is the same. Every text is compared with every other. The text with the most others like it becomes the middle of the first set, together with all that agree with it, then the next one, and so on. A post is in one set at most, and a set has posts of at least two accounts.

**How well it works.** The model is `Xenova/paraphrase-multilingual-MiniLM-L12-v2`, pinned to one revision, which covers about 50 languages. In a test with the 30 articles of the Universal Declaration of Human Rights in six languages, 172 of the 180 texts came into a set with their own article in other languages, one into a wrong set and seven into none. In the example described above it puts posts of 119 accounts into 781 sets. Most of those posts repeat a sentence with another word or hashtag in front. 40 pairs with less than half of their words in common were drawn at random and read: 32 said the same, 6 did so partly, and 2 said something else, such as "Happy Thanksgiving and God bless" and "Happy Thanksgiving That's one hell of a Thanksgiving". On 870 sentence pairs in English, Arabic and Spanish that people had scored ([STS17](https://huggingface.co/datasets/mteb/sts17-crosslingual-sts)), that limit found 62% of the pairs with the same meaning and wrongly matched 1% of the unlike ones. Newer compact models were compared in December 2026 and not adopted: at 1% wrong matches this model found 63%, Granite Embedding 97M R2 47% and multilingual E5 small 41%. EmbeddingGemma 2 found 74%, a difference within the margin of error, for a larger download and slower reading.

### There is no score

Earlier versions gave each account a score from 0 to 100 and flagged accounts on weak signals such as similar names combined with similar text. In tests on invented crowds with nobody coordinating, that version flagged between 16% and 78% of the accounts. Projects saved with it still open, with their posts and verdicts, but the old results are dropped and the check has to be run again.

## Settings

"Within how long of each other" sets the time window for all three. One minute suits most data. Around breaking news, or in very large files, 10 or 30 seconds tells more apart, because fewer unrelated accounts coincide. Longer windows catch groups that post minutes apart, but there chance explains more too.

## Test the check

"Test the check" plants a made-up group of accounts in your data, runs the check and reports how many of them were found, and how many other accounts. Planted posts are marked and can be removed with one click. Nothing can be exported while they are in the data.

## Saving and exporting

- **Save the project** writes one compressed .json.gz file with the data, the results and your settings. Open it on the first screen to continue. Surfer also keeps a recovery copy in the browser while a long check runs, and offers to resume after a crash.
- **Download the report** writes a single HTML file of counts: what was compared, how often it happened and how often it would by chance, and for each group its accounts, a timeline of their posts, every time they posted together, the links and posts they shared, and the posts themselves with links to the originals. It says how each number was counted. It gives no score, no interpretation and no advice; the only judgements in it are the verdicts you wrote. Times are UTC. You can also download it when no group was found.
- **Download the accounts** writes a CSV with one row per account in a group: its group, posts, first and last post, how many accounts it is linked to, its highest counts with any one other account, and your verdict.
- **Download the network** writes the current network as JSON.

## File formats

**Zeeschuimer exports** (.ndjson, one post per line, or .json) from X/Twitter, TikTok and Instagram. Surfer recognises the platform from each post.

**CSV files** with one post per row. Surfer guesses which column holds the author, time, text and other fields, and shows you its guesses to correct. See [CSV_IMPORT_GUIDE.md](CSV_IMPORT_GUIDE.md).

**Saved projects** (.json.gz or .json) made by Surfer.

## Large datasets

Reading, parsing and indexing a file run in a background worker, and so do the coordination check, community detection and network measures, so the page stays responsive and shows progress. In a test with an invented 50,000-post X export of about 8,700 accounts, reading took about a second, and the check about 2 seconds with a one-minute window and 6 seconds with a five-minute one. The page paused for up to 0.8 seconds while it stored a recovery copy. Reading what the posts say is slower. On the laptop used for the tests it took about 50 seconds for the 5,512 posts of the example, which is about 70 different texts a second; posts with the same words are read once. So 10,000 different texts take two to three minutes, and 50,000 about twelve, plus about two to compare them with one another. Surfer shows how much is left, you can cancel, and when you look again with other settings it does not read the same posts twice. Keep the page in front while it reads, because a browser can slow down or stop pages in the background. Very dense files with long windows can hold more pairs than a browser can keep; Surfer then asks for a shorter window or fewer dates.

## Limits

- Surfer only sees what is in the file. A Zeeschuimer export is whatever the browser happened to load, not a sample of the platform.
- The link and repost checks need links and reposts in the data. TikTok and Instagram exports rarely have reposts.
- The language model makes mistakes, mostly with short sentences that begin alike. It can also miss posts that a person would put together. Only the text of a post is read, not its pictures or videos.
- Posts with a date but no time of day are not compared in time. If times are recorded only to the minute, windows shorter than a minute mean "in the same minute".
- A group that takes turns, for example posting at a steady ten-minute offset, is missed by a shorter window.
- Small or loose groups can be missed. In invented crowds of 1,000 accounts over two weeks, with a one-minute window, a group of 8 that posted together 6 times was found in 40 of 40 runs, and a group of 5 that did so 3 times in 29 of 40. During an invented news surge the group of 8 was found in 25 of 40 runs, and in 34 of 40 with a 30-second window.
- A few unrelated accounts can be listed. With nobody coordinating, 4 of 40 runs listed any account, and 7 of 40 during a surge, usually a single pair. When a real group is present, one to four unrelated accounts were listed beside it on average, as small groups of their own.
- The numbers in the last two points come from invented data. On the real posts of the example the check found 60 of the 107 accounts of one class. A group of 6 planted into the same file, which posted together 8 times, was not found, nor was a group of 12 that did so 20 times: on such a busy evening chance brings many accounts together, so the check asks for more repeats from everybody. If you look for a small group, choose the days on which it was active and the rest was quiet.
- On accounts that are not known to act together, the posts of 100 US senators ([FiveThirtyEight](https://github.com/fivethirtyeight/data/tree/master/twitter-ratio), CC BY 4.0) in 42 weeks of 2017, each week checked on its own within one minute, three weeks listed one pair and none a larger group. Their links could not be compared, because that file only holds shortened ones.

## For developers

There is no build step: serve the folder with any static server and open `index.html`. `node --test tests/surfer.test.mjs` runs the tests, including the check on the invented sample and on the posts of the example. `node tests/e2e.cjs` tests the comparison by meaning in the page itself, with a small stand-in for the language model or, with `ONLINE=1`, the first case with the real one. The steps of the example are in `../learn/steps/surfer.js`. With `?learn` in the address Surfer keeps no recovery copy, and hands its parts to the example as `window.kitLearn`.

Main files in `assets/js/`: `app.js` wires the page; `import-worker.js` reads files; `co-action.js` holds the whole method, counting and chance check, and `cib-worker.js` runs it off the page; `evidence.js` turns a result into the numbers that the screen, report, CSV and case file show; `cib-algorithms.js` normalizes links and compares names, wordings and meanings; `graph-worker.js` runs community detection and network measures from `graph-algorithms.js`; `visualization.js` draws the network with cosmos.gl 2.5.0, vendored in `vendor/`; `report-generator.js` writes the HTML and CSV reports. `transformers.min.js` is a vendored copy of `@xenova/transformers` 2.17.2. The page uses the toolkit's shared stylesheet, `../shared/toolkit.css`.

## With the rest of the kit

Each account's window has a place for a person's verdict (looks coordinated, cannot tell, ruled out) and the reason. Verdicts are kept in the project file and appear in the report and the CSV. They can be saved to the kit's [case file](../case/README.md); an account ruled out with a reason arrives there as dismissed.
