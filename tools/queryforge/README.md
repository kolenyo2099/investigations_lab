# QueryForge

QueryForge builds precise Google searches for investigators. You describe what you are looking for in plain questions (terms that must all appear, interchangeable terms, an exact phrase, a period), and it assembles the Google query, explains it in plain words, and can limit it to a list of sites: your own list, or the news outlets, universities or government sites of one country.

Two features make a search defensible in a methodology note:

- **Date sweep.** A long period is split into windows of days, weeks or months, and the query runs once per window. A long site list is also split into passes, because Google reads only the first 32 words of a query. Progress is tracked per pass and per window, and the sweep reports complete only when every pass has run in every window. It begins with the period of the query. Dates changed in the sweep stay until those of the query change.
- **Search ledger.** Every query you save or run is recorded, by project, in a hash-chained ledger in this browser. It can be verified and exported as JSONL or CSV.

## Running it

It is one static file, `index.html`, plus `data/`. Serve the folder over HTTP (opening the file directly blocks the local data fetches), for example from the folder `tools`:

    python3 -m http.server 8000

and open `http://localhost:8000/queryforge/`. It links `../shared/toolkit.css` for the toolkit look.

## The example

“Learn it step by step” on the start page opens [the guide](../learn/README.md) with a question about a documented event: who warned about the two dams above Derna, Libya, before they broke in the night of 10 to 11 September 2023? The steps are in `../learn/steps/queryforge.js`. They build the search from nothing, in about 60 steps.

What comes out:

- Six terms, three in English and three in Arabic. They use 12 of the 32 words that Google reads.
- One search for PDF files on the whole web, before 11 September 2023.
- 28 sites: 16 of the 17 that Media Cloud has for Libya, 11 of the 64 that GDELT adds, and one typed by hand. They need 2 passes.
- A sweep of the 12 months before the flood, which makes 24 searches. Two of them are run in the example, without opening Google, and stand in the ledger with a note.

What is known: the study in the note is real. A. Ashoor, “Estimation of the surface runoff depth of Wadi Derna Basin”, Sebha University Journal of Pure & Applied Sciences 21(2), 2022, [doi.org/10.51984/JOPAS.V21I2.2137](https://doi.org/10.51984/JOPAS.V21I2.2137). It calls for regular maintenance of the dams, and reporters named it after the flood.

What is not known: what Google shows for these searches, because that changes from day to day and from place to place. Whether an outlet in Libya warned before the flood is open. None was found while the example was made, which does not mean that there is none. That hizbaltahriralmasry.org belongs to a party in Egypt is read from its address alone.

## What leaves the browser

Terms, projects, the ledger and work in progress (kept in `localStorage` and IndexedDB) never leave the browser. QueryForge contacts other servers only on request:

- **query.wikidata.org**, when you choose the Wikidata database: the kind of source and the country, never your search terms.
- **raw.githubusercontent.com**, when you choose the official registries: the Hipo world universities list and the CISA US .gov domain list.
- **The link you paste**, when you load your own published sheet.
- **google.com**, when you open a query, because that is where the search runs.

## Data and its limits

- `data/mediacloud-*`: Media Cloud outlets by country, the default database. Rebuild with `build-mediacloud.sh`, which copies the output of a separate pipeline (`../mediacloud_explorer`, not in this repository). Media Cloud publishes [its collections by country](https://doi.org/10.5281/zenodo.18189311) under CC0 1.0. The list here is an older export of the same collections.
- Every list has mistakes. In the Media Cloud list three Libyan sites (libyaherald.com, libyaobserver.ly, libyatimes.net) were filed under Liberia. They are put right here and in `build-mediacloud.sh`. Of the 9,811 sites whose address ends in the letters of a country, 119 are filed under another one. Some of these are right, such as a paper in exile. Others are not: 1tv.ru, the first channel of Russian television, stands under Albania.
- `data/gdelt-*`: GDELT's 2015 to 2021 outlet list. Countries are inferred from coverage, so sites from elsewhere that write about a country stand under it, and some domains are dead (`check-gdelt-sources.py` lists them). Rebuild with `build-gdelt.sh`. GDELT data may be used and passed on freely if the [GDELT Project](https://www.gdeltproject.org/about.html) is named with a link.
- The country table inside `index.html` is generated from Wikidata by `build-countries.sh`.

Google dates pages from its own index, so window edges are approximate; check the date on the page before relying on it. A source list is only as complete as its database, and the coverage note under the list says which kind of evidence each source rests on.

## Storage compatibility

Projects and the ledger live in the IndexedDB database `query-forge-search-ledger`, the same one the old `query-forge-v4.html` used, so existing projects and entries load unchanged. Work in progress is saved under `qf-session`; a session left by the old v5 page (`qf-session-v5`) is picked up once.

With `?learn` in the address, which the example uses, none of this is read or written. The ledger is then a database of its own, `query-forge-search-ledger-learn`, and starts empty every time.

## With the rest of the kit

Each search in the ledger can be saved to the kit's [case file](../case/README.md) with its notes. *Found nothing* seals a note that a search was read through without result, which is part of the record too.
