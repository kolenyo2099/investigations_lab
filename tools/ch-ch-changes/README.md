# Ch-Ch-Changes

Ch-Ch-Changes finds where and when the land changed. Say what changed in your own words, such as "desert" before and "solar farm" after, choose an area, and it looks for that change in yearly Sentinel-2 satellite pictures. The search runs in your browser, on a computer or a phone.

Every result is a place to check, not a finding.

## Using it

1. Search for a place, then press **Use what the map shows** (the middle 15 km at most) or draw a box.
2. Press a ready-made change, such as *New solar farm*, or write your own words. If you are not sure what was there before, leave that box empty, because a wrong guess can hide a real change.
3. Choose the years, and a month with few clouds. The app takes one picture a year, always from that month.
4. Press **Search this area**. The first search also downloads the model, about 150 MB, which the browser then keeps.
5. Open a result to compare its two pictures, try other dates, see Esri's sharper pictures of the place, or open the place in other maps.
6. Save a report with numbers and pictures, a table (CSV) or a map file (GeoJSON).

Under *More options* are the lowest strength to show and three other ways of ordering the results. Searches are saved in the browser, and one that you stopped can be continued.

## The example

“Learn it step by step” looks for the time at which a detention center near Dabancheng, in Xinjiang, China, was built. In October 2018 the BBC reported on [a huge site behind walls](https://bbc.in/2ytNBMY) there, on ground that had been empty sand in July 2015. In 2021 the Associated Press [was shown the place from inside](https://religionnews.com/2021/07/22/room-for-10000-inside-chinas-largest-detention-center/).

The area has 48 squares, and the years are 2017 to 2023. With the words *large buildings* the first four results are all parts of the site. With *prison* the third is the town and the fourth is a village where nothing was built, and the example uses that to show how to find false results.

The search was recorded with the app itself on 28 December 2026, so nobody has to download the model to learn. `samples/pictures.bin` holds the pictures (contains modified Copernicus Sentinel data, 2017 to 2023) and `samples/search.json` says how well each of them fits 24 words. The list is worked out from that in the browser, in the same way as after a real search. Words that were not recorded start a real one. The example keeps its searches apart from your own.

## How it works

The area is divided into squares of up to 1.28 km. For each square and year the app reads one picture of 144 by 144 pixels, at about 9 metres per pixel, from the public Sentinel-2 archive, and skips pictures in which more than 8% is cloud, shadow or snow, or in which a part is missing.

A compressed GeoRSCLIP model (ViT-B/32) compares every picture with your words, as a whole and in nine parts. The app then follows both descriptions through the years with the formulas of [ChangeScan](https://arxiv.org/abs/2612.13564), ported from the authors' code and tested against it.

The app puts first the squares where all the years fit your words best. For every possible moment, it compares all the pictures taken before it with all the pictures taken after it: the *Before* words should be there and fade, and the *After* words should appear and stay. One odd picture therefore does not pass for a change. ChangeScan's own two orders are under *More options*, and so is the fit of just two pictures. When even the strongest result fits your words poorly, the app says that the search has probably found nothing.

## What was measured

We tested the ready-made changes on 33 areas of 12.7 by 12.7 km in 13 countries, in which one of these changes is known to have happened between 2018 and 2023. A square counts as right when at least a tenth of it changed.

| Search | Areas | Right by chance | Right among the first ten | First result right | Real changes in the list |
|---|---|---|---|---|---|
| New solar farm | 8 | 7% | 43% | 8 of 8 | 62% |
| Forest to farmland | 10 | 19% | 64% | 9 of 10 | 68% |
| New houses | 9 | 22% | 37% | 6 of 9 | 33% |
| New reservoir | 6 | 28% | 97% | 6 of 6 | 69% |
| All | 33 | 19% | 57% | 29 of 33 | 57% |

- **Dates.** The year of the change lay between the two dates in 59% of the right results, and was at most one year off in 80%.
- **Changes that did not happen.** In 99 searches for a change that had not happened in that area, the list was empty or came with the warning in 70. The warning never appeared where the change was real.
- **ChangeScan's own orders.** They put 50% and 55% right among the first ten, and the first result was right in 20 and 25 of the 33 areas.

The words, the order and the limits of the warning were chosen on these same areas, so expect somewhat less elsewhere. Other words have not been measured. The check was made before the app began to skip every picture with a missing part. Until then, up to 8% could be missing. The solar farms were picked at random in the United States, the forests in ten regions where much forest is cleared, and the houses around large cities; the reservoirs lie behind dams known to have been closed in those years, because there are few. What changed there comes from the US Large-Scale Solar Photovoltaic Database, Hansen Global Forest Change, and the yearly land cover of Impact Observatory and Esri.

## Limits

- Pictures of 10 metres show fields, forests, water, large sites and neighbourhoods. A single house, a road or a small camp is usually too small.
- One picture a year says between which two dates something changed, not on which day.
- Haze, light and seasons can still look like change.
- An area of more than 144 squares is searched in parts and needs a browser that can use the graphics card. On a fast computer, 180 squares with three pictures each took half a minute, but a slower computer or connection can need many times as long.
- Without a graphics card a search still works, but it takes ten minutes to an hour, or more for a large area.
- Esri's sharper pictures carry the date on which they were taken. If Esri's date service does not answer within 15 seconds, the app only knows when a picture was published, and says for example “before 27 Feb 2017”.

## What it contacts

Your words and your results stay in your browser. These services see where you look:

| Service | When | What it can see |
|---|---|---|
| Element 84 Earth Search and its picture storage | Searching | The area, the years and the month |
| Esri (ArcGIS Online) | The map, and *Sharper pictures* | The places on screen |
| Open-Meteo | Searching for a place name | The name |
| Hugging Face and jsDelivr | The first search | That the model and its code are downloaded |

Google Maps, the Copernicus Browser and the other maps under *Open in* are contacted only when you follow their links.

## Source and build

This folder is build output. The source is a Vite and TypeScript project in the private repository kolenyo2099/ch-ch-changes, which also holds the accuracy check. Replace `index.html`, `assets/` and `samples/` with those of `npm run build:lab`.

## Credits

ChangeScan by Christopoulos and colleagues (MIT), GeoRSCLIP by Zhang and colleagues, Copernicus Sentinel-2 data through Element 84 Earth Search, Esri World Imagery and its Wayback archive, the reference data named above, Open-Meteo and GeoNames for place names, MapLibre GL JS, geotiff.js, transformers.js and ONNX Runtime Web. Made by Guillen Torres with Claude.
