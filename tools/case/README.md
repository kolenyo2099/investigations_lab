# Case file

One record of what every tool in the kit finds. A **source** is a file (known by its SHA-256) or a link, with where it came from. A **finding** points into a source: a moment in a video, a passage, a place, an account, a search. A **subject** is a person, vehicle, place or thing that findings concern. Every finding starts as a **lead**; a person marks it **checked** or **dismissed** and must write how or why.

The page shows what is still open, a timeline, a map, candidate places side by side, and a write-up that is compared with the findings it cites. The report it saves links each claim to a finding and each finding to its source.

## Example

[Learn it step by step](../learn/README.md) leads through a small case about the regional hospital in Chernihiv, Ukraine, which was hit on 3 March 2022: the question, two sources (a photo of 11 April 2022 and a published report of the attack), two findings from [Standpoint](../standpoint/README.md), one checked and one written by hand, timeline, map, write-up, a colleague’s copy that is merged, and locking. It is a real, encrypted case, in a storage of its own (`?learn=2`), so people's own cases are not touched. It is deleted when the example starts again. `samples/hospital-findings.json` holds the two findings as Standpoint hands them over, for people who jump to a later part.

## Files

- `../shared/case-core.js` stores and encrypts. `../shared/case-bar.js` draws the controls every tool shows and passes files between tools. `../shared/kit-context.js` loads both.
- `core.js` holds the pure functions (dates, citations, tables, photo metadata, the report). `app.js` is the page.
- `countries.json` is the outline map from the Event Data Explorer (Natural Earth, public domain).

A tool takes part by setting `window.kitCase = { offer, file, receive }`; the comment at the top of `case-bar.js` describes each. AutoBolt, Kiln and Ch-Ch-Changes exist in this repository only as built bundles, so `case-bar.js` reads their results from the page or from Kiln's GeoJSON export. If their markup changes, those adapters must change too.

## From the Sidekick extension

Sidekick saves what it read as a `.sidekick.zip`: the text, the page, a screenshot, and `sidekick.json`, which lists them with their SHA-256 and the findings. Choose it with **Add files**. The files are compared with their SHA-256, become sources with a copy in the case, and the findings come in as leads. The zip itself is not encrypted, so delete it once it is in the case.

## What the encryption does and does not do

Each case has its own random AES-256-GCM key, wrapped by a key made from the passphrase (PBKDF2-SHA-256, 600,000 rounds). Findings, sources, subjects, the write-up and file copies are sealed with it. The `.kitcase` file holds the same sealed rows, so it is as strong as the passphrase.

It does not cover:

- **The name of the case**, its dates, and how many records and bytes it holds. These can be read without the passphrase.
- **An open case.** Its key is in the tab's session storage, which a browser may write to disk while the tab is open. Anyone at the computer, and any script running on the same web address, can read it. Everything under `hrcberkeley.github.io` shares one address. For sensitive work, publish the kit on an address of its own.
- **What the tools store themselves.** Videologue, B-RAG, QueryForge, Geolocator and others keep their own unencrypted data in the browser, as each says.
- **A weak passphrase**, a compromised computer, or a report, spreadsheet or picture once it is saved outside the case.

The history of decisions is a working record, not proof: someone who has the passphrase could alter it.

## Tests

    node --test tools/case/tests/core.test.mjs tools/shared/tests/case-core.test.mjs
    cd tools && python3 -m http.server 8790      # then, in another terminal, with Playwright installed
    node tools/shared/tests/case.e2e.cjs
