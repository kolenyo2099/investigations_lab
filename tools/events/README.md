# Investigations Lab Event Data Explorer

A single-page tool from the UC Berkeley Human Rights Investigations Lab for exploring conflict and human-rights event data. You load a spreadsheet of events, check how its columns were read, and then filter the events across a map, a heat map, a timeline, rankings and a table. You can fix or add events in a sheet, save the work as a project, and turn a selection into a map timeline that can be embedded in an article as one self-contained HTML file.

## Input formats

- UCDP GED, as the event-level CSV download or a `gedevents` API export
- ACLED, event-level exports and weekly aggregate exports
- GDELT event exports, with or without a header row
- GTD (Global Terrorism Database) and AWSD (Aid Worker Security Database) exports
- HXL-tagged CSVs from HDX
- Any other CSV or TSV with a date and coordinates, where you choose the columns
- Project files (`.json`) saved from the explorer, and maps or map timelines exported from it (`.html`)

## Where data goes, and what the page contacts

Files you load are read in your browser and never uploaded. Projects are kept in the browser's IndexedDB and preferences in localStorage, and you can download a project as a JSON file.

The page loads its code (`vendor/`) and fonts (`fonts/`) from its own folder, and its outline basemap is built in. The only outside server it contacts is Esri's, and only if you choose one of the Esri basemaps: the map tiles then come from `server.arcgisonline.com`, which sees which area you are viewing. An exported graphic that uses an Esri basemap makes every reader's browser contact Esri too; one that uses the outline map contacts nothing.

An exported graphic contains every event it shows. Check the redistribution terms of your data source before publishing one; ACLED's terms, for example, restrict redistribution.

## Sample data

The built-in sample is a UCDP GED export of 1,031 events in DR Congo in 2025, and the sample map timeline uses its 15 deadliest events. UCDP data is licensed under CC BY 4.0 (https://ucdp.uu.se/downloads/). UCDP asks users of GED to cite:

- Shawn Davies, Therése Pettersson and Magnus Öberg (2026), Organized violence 1989–2025, and violent political protests, Journal of Peace Research. https://doi.org/10.1093/jopres/xjag046
- Ralph Sundberg and Erik Melander (2013), Introducing the UCDP Georeferenced Event Dataset, Journal of Peace Research 50(4).

## The example

“Learn it step by step” on the start page (`../learn/?events`) asks this table a question: who attacked civilians in DR Congo in July 2025? The steps are in `../learn/steps/events.js`. They use the rows inside `index.html` unchanged, and nothing of the example is kept in the browser. All numbers are UCDP's best estimates.

What comes out:

- The table has 1,031 events and 9,172 deaths (low estimates 8,305, high 29,659). January has 163 of the events and 4,517 of the deaths.
- In 15 rows the low, the best and the high estimate contradict each other. The page says so before the table is opened, and in the details of each of these events.
- 18 events are known for the whole country only (precision level 6). UCDP puts them at one point in the middle of the country, 0.0, 25.0. The page lists them when their mark is pressed.
- One event with 298 deaths (588023, Ruzizi plain, Uvira territory) has the latitude 3.1 instead of -3.1, so its mark is about 690 km too far north. The mistake is in UCDP's own file. In the example the person corrects their copy.
- In July there are 39 attacks on civilians (“one-sided violence”) with 550 deaths. By deaths the AFC is first (380), the alliance that the M23 belongs to. By the number of attacks IS is first (16 to 14), UCDP's name for the ADF.
- The largest of them, 148 deaths in Kiseguru village (589988), adds up to 319 with the six other events of the AFC in Rutshuru territory from 9 to 21 July. That is the [number the UN Human Rights Office gave](https://www.aljazeera.com/news/2025/8/6/m23-rebels-killed-319-civilians-in-east-dr-congo-in-july-un-says) for four villages in those days. So this row is probably what was left of a total, and not one attack.

What is not known: how UCDP divided the UN's number, because the file does not say. Who attacked is what UCDP took from its sources. Wounded, missing and displaced people are not in the table, and neither is what nobody could report. The example explains **Compare with**, but does not use it: no second table of these events with an open licence was found.

## Bundled code and fonts

Leaflet 1.9.4 (BSD 2-Clause), Leaflet.heat 0.2.0 (BSD 2-Clause), Papa Parse 5.4.1 (MIT) and topojson-client 3.1.0 (ISC) are in `vendor/` with their licence files. Public Sans and Red Hat Mono are in `fonts/` under the SIL Open Font License 1.1.

## How to run

There is no build step. Serve the folder with any static web server and open `index.html`, for example:

```
python3 -m http.server 8765 --bind 127.0.0.1
```

Then open http://127.0.0.1:8765/. Exporting a web page of the explorer or a self-contained graphic needs the page served over HTTP, because it puts the code from `vendor/` and the fonts into the file.

## With the rest of the kit

The open event, or up to 200 events that match the filters, can be saved to the kit's [case file](../case/README.md) with date, place and cited sources.
