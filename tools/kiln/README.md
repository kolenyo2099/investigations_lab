# Kiln

Kiln searches satellite imagery by resemblance. Show it one place and it finds others that look like it, compare the same area in two years to see where the land changed, or label some squares and let it learn what to look for. Everything is worked out in your browser, on a computer or a phone.

Every result is a place to check, not a finding.

## Using it

1. Say what you would like to do: **find similar places**, **see what changed**, or **teach Kiln with labels**.
2. Search for a place, then press **Use what the map shows** (at most 40 km across) or draw a box. Kiln says how much it will download before it downloads anything.
3. Click the square that shows what you are looking for, choose the two moments to compare, or label squares, depending on the task.
4. Open a result to see it larger, look at the exact Sentinel-2 scene in the Copernicus Browser, or press **More like this too** to add it to your examples.
5. Save a report with numbers and pictures, a table (CSV), a map file (GeoJSON), or the search itself.

Under *More options* are the lowest score to show, one square through all the years, places that changed in the same way, a fairer test for labels, and exporting every loaded square.

## How it works

An open model, Clay v1.5 from LGND AI, has turned each 1.28 km square of monthly Sentinel-2 imagery into 256 numbers (an embedding). They are public on [Source Cooperative](https://source.coop/clay/lgnd-embeddings). No model runs in the browser.

- **Similar places** ranks squares by cosine similarity to your example, or to the average of several.
- **Change** is the cosine distance between the months, shown as a multiple of what is usual in the area. By default a square is compared with two earlier years and keeps the smaller difference, so one cloudy or odd picture does not pass for a change.
- **Labels** trains a logistic regression in a web worker.

### Small downloads

A month of one tile holds up to 200,000 squares per part, and their embeddings take 100 to 190 MB. The squares are stored in geographic order, so an area needs only a few pages of about 1 MB. The files have no page index, so Kiln estimates where those pages are, finds their headers, and checks eight points along the column to make sure it has not landed on a neighbour. If anything does not add up, the whole column is read instead.

About half the files (51 of 90 in a sample) are written in pages small enough for this. The others hold one page of about 98 MB and are read whole. Typical downloads are 15 to 35 MB and about 126 MB.

## What was measured

All around Phoenix, Arizona, in April 2024, 2,931 squares, against places in OpenStreetMap. Share of the 20 best matches that are of the same kind:

| Kind | By chance | 1 example | 3 examples | 5 examples |
|---|---|---|---|---|
| Golf course | 10% | 50% | 65% | 78% |
| Quarry | 1.4% | 15% | 23% | 25% |
| Landfill | 0.5% | 9% | 7% | 6% |
| Airfield | 0.6% | 5% | 5% | 4% |

Centring and whitening the embeddings did not help consistently, so plain cosine similarity stayed.

For change, 60 squares were swapped for other squares in 2024, and 10% of squares were given one odd picture in 2023. Of the 50 highest scores, 16% were planted changes with one earlier year and 96% with two. This is an artificial test: Kiln has not been measured on real, dated changes.

Not tested: Safari, Firefox, a physical phone, or other regions for the scoring. The quick reader was compared number for number with full reads on seven files from seven tiles.

## Limits

- A building, a small camp or a narrow burn scar is usually too small to stand out in a 1.28 km square.
- Most tiles start in 2017, some later, and months can be missing.
- Clouds, haze and seasons can still look like change.
- The small pictures are current Esri imagery without a date, not the scene that was compared.

## What it contacts

Nothing you do is uploaded. These services see where you look:

| Service | When | What it can see |
|---|---|---|
| Source Cooperative | Choosing and loading an area | The area and months |
| Esri (ArcGIS Online) | Map and result pictures | The places on screen |
| OpenStreetMap Nominatim | Searching for a place name | The name |
| Element 84 Earth Search | Opening *The whole Sentinel-2 scene* | The scene |

The Copernicus Browser and Google Maps are contacted only when you follow their links.

## Source and build

This folder is build output. The source is a Vite and TypeScript project in the private repository kolenyo2099/kiln, and its README explains the build. Replace everything here except this README.

## Credits

Clay v1.5 by the Clay Foundation and LGND AI, data on Source Cooperative on the MajorTOM grid, MapLibre GL JS, hyparquet, Esri World Imagery, OpenStreetMap, Element 84. Made by Guillen Torres with Claude.
