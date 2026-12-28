# Keepsake

Keepsake keeps a web page as evidence. A button in the bookmarks bar runs inside the page that you are looking at, so it sees what you see, also on sites that turn archiving services away. It takes a picture of the whole page, copies its text, code, pictures and videos, writes down who kept it, when and how, and seals everything with fingerprints and two independent time stamps.

There is nothing to install, and the copy stays on your computer.

## Using it

1. Drag the **Keepsake** button to your bookmarks bar. You only do this once.
2. Open the page and make it look the way you want to keep it: close cookie notices and login windows, open the comments, unfold text that was cut off. For a video, open its own post or page.
3. Press the button. Choose the whole page or only what is on the screen, and allow the browser to see the tab. Keepsake then scrolls through the page, photographs it, copies its files, and offers to record videos that the site only streams.
4. Press **Open it in Keepsake**, look at the copy, and add your name, why the page matters, and what you know about when, where and by whom the content was made.
5. Press **Seal and save the archive**. With a [case](../case/README.md) open, you can save it to your case as well.

Drop an archive on the tool to check it later. A PDF, a screenshot or a page that you saved yourself can be sealed in the same way, also from a phone.

## What is in an archive

| File | What it is |
|---|---|
| `report.html` | The collection form of the Berkeley Protocol (annex IV), filled in |
| `screenshot-1.png`, … | The page from top to bottom, with its address and the time above it |
| `original/source.html.txt` | The HTML as the site sent it |
| `original/dom.html.txt` | The HTML as the browser had it, untouched |
| `original/scrolled.html.txt` | Parts of a long list that the page took out again while it was scrolled |
| `files/` | Pictures, videos, sound and style sheets, exactly as the site sent them, and recordings of streamed video |
| `added/` | What you added yourself |
| `text.txt` | The words on the page |
| `page.html` | A copy to look at, without scripts and without a connection to the internet |
| `record.json` | Everything that the report says, for programs |
| `hashes.txt` | The SHA-256 fingerprint of every file above except the report, which shows the fingerprint of this list |
| `seal/` | The time stamps (RFC 3161) and how to check the archive by hand |

## What the standards ask for

The [Berkeley Protocol](https://www.ohchr.org/en/publications/policy-and-methodological-publications/berkeley-protocol-digital-open-source) (2022) lists in paragraph 155 what to collect from a web page. Keepsake covers each point: the address, the HTML source, a picture of the full page with date and time, embedded media, embedded metadata, contextual data such as comments that are open, data about the collection (collector, account, internet addresses, times, a check of the clock), and a hash value made at the moment of collection.

The [Leiden Guidelines](https://leiden-guidelines.com) (2022) describe how international courts have weighed photos, videos, audio and other digital evidence. They do not cover web pages or social media posts. They show that courts want to know the date, the place, the author and the chain of custody. Only an investigator can find out the first three, so the record has room for them.

Neither standard certifies tools, and no tool can promise that a court will accept a page. Storage is up to you as well: the protocol advises to keep several copies in different places and to check the fingerprints regularly.

## How it works

- **The button** is a bookmark that carries all of `capture.js`, so sites with strict rules cannot block it as an outside script. It takes the browser functions it needs from an empty frame of its own, because a page can replace its own.
- **The picture** is put together from the tab as the browser shows it. Pictures of a busy tab can arrive late or get lost, so a small mark in the corner has to be seen, and then seen gone, before a screen counts. Each screen is lined up by things that were on the one before.
- **Long lists**, such as the posts of an account, take out what is off the screen. Keepsake keeps every part that is taken out, and the copy to look at puts it back in its place.
- **Files** are fetched again with the visitor's own access, mostly from the browser's store. If a site refuses this, the browser's own “Webpage, Single File” can fill the gaps: drop it on the copy, and Keepsake takes the missing pictures out of it. Those are the original files. Style sheets in it were written anew by the browser.
- **Streamed video** is recorded from the player while it plays, with its sound. A recording is not the original file, and the report says so.
- **The hand-over** goes from the page straight to the tool. If a site cuts that connection, the button saves a `.keepsake` file, which you open in the tool.
- **The seal** sends only the fingerprint of `hashes.txt` to two time services, DigiCert (through `rfc3161.ai.moda`) and Sigstore. If you leave the boxes ticked, Cloudflare is asked for the internet addresses of your computer and the site, and `rdap.org` for the holder of the domain.

## What it was tested on

Public pages of NASA and NASASpaceflight.com on 28 December 2026, in Chrome 159. “Signed in” means that the test used an account.

| Page | Posts kept | Pictures copied | Video |
|---|---|---|---|
| X, profile, signed in | 98, on 60 screens | 135 of 136 | 48 seconds recorded, complete |
| X, one post and its replies, signed in | 15 of 15 | 25 of 25 | |
| Instagram, profile, signed in | 120 of 120 | 140 of 140 | |
| Instagram, one video, signed in | | 29 of 29 | 40 seconds recorded, complete |
| Facebook, page, signed in | 35 of 36 | 215 of 215 | 6 seconds recorded, then stopped |
| LinkedIn, page, signed in | not counted | 43 of 43 | |
| YouTube, one video, signed in | | 269 of 269 | 61 seconds recorded, complete |
| TikTok, profile | 78 of 78 | 104 of 104 | |
| TikTok, one video | | 12 of 12 | 144 seconds recorded, complete |
| Threads, profile | 19 of 19 | 34 of 34 | 1 of 1, as a file |
| Bluesky, profile | 116 of 116 | 57 of 112 | |

Bluesky does not let a page read its pictures. In another run, the button copied 44 of 82, and 79 of 82 with the browser's single file.

The photograph was tested without an account, in a Chrome that allows it by itself: X, Instagram, Facebook, Threads, YouTube, Bluesky, Mastodon, Wikipedia, BBC News and GitHub. The tests in `tests/` compare 3,069 spots of a page whose screens arrive late or get lost, and the sound and picture of a recording that stalls (less than 0.15 seconds apart).

In Safari's engine everything works except the photograph, which you add as a PDF. Reddit, Firefox and Edge have not been tested.

## Limits

- The photograph needs Chrome, Edge or Brave on a computer.
- A page without an end is kept up to 60 screens, and a file of more than 1 GB is not copied.
- What is not open is not kept: folded text, further comments, the next picture of a series.
- Video with copy protection cannot be recorded.
- On a page that you visit with an account, the archive shows that account, and the code can hold keys to your visit. Use a research account, and sign out before you share the archive.
- The site can see that the page is loaded and that some of its files are loaded again.
- The time stamps prove that the archive already existed at that moment. They do not prove that the page was genuine: somebody could change a page in their own browser before keeping it. That is why the report names a person who can explain how it was done.

## The example

“Learn it step by step” and the sample use an invented notice about a closed footbridge (`samples/bridge.html`), kept with the button itself. The dates, the place and the people in it are not real, but the time stamps are.

## Files

- `capture.js` is the button. It runs inside other people's pages, so it uses no `innerHTML`, no outside scripts and no style attributes. Comments must stand on lines of their own, because `app.js` removes those lines when it makes the bookmark.
- `core.js` reads the copy, makes and reads ZIP files and time stamps, and makes the copy to look at, the report and the check. `app.js` is the page.

## Tests

    node --test tools/keepsake/tests/core.test.mjs
    cd tools && python3 -m http.server 8790      # then, in another terminal, with Playwright installed
    BASE=http://localhost:8790 node keepsake/tests/e2e.cjs
    BASE=http://localhost:8790 node keepsake/tests/picture.cjs
    BASE=http://localhost:8790 node keepsake/tests/video.cjs

`ONLINE=1` lets the first one ask the real time services, and `SAMPLE=1` makes the sample again. People who put the button in their bookmarks keep the version they had, so change the number of the format in `capture.js` and `core.js` when an old copy can no longer be read.
