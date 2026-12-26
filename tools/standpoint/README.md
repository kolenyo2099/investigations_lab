# Standpoint

Standpoint matches a photo, or one frame of a video, with a map inside the browser. Mark the same building corners in both, and it answers:

- **Where did the camera stand, and which way did it face?**
- **How large are things in the picture?** People, signs, walls, and the distance between two spots on the street.
- **Does a second person get the same answer?** They can repeat it without seeing the first one.

Every answer comes with a range. The camera is only ever worked out from the marks; nobody can push it into place by hand. A good fit is still a lead, not proof: similar streets can fit too.

## How it works

`solver.js` holds the calculations and needs neither a page nor a library.

- **One camera.** A camera is 13 numbers: its spot, its direction, the zoom, the centre and bend of the lens, the slope of the ground, and the height of the street against the feet of the buildings. The solver tries spots all around the marked corners with ten lenses, then improves the best ones step by step (Levenberg-Marquardt).
- **Unknown stays unknown.** Zoom, crop, lens, slope and pavement are never asked for or guessed by AI. Each may vary within limits that are written in `problem()`.
- **300 tries.** Every mark and everything assumed is moved by its likely error, one corner is left out in case it is wrong, and the camera is worked out again. The area on the map and every range hold 95% of those answers. Likely errors: 2 pixels for a click in a 1920 × 1080 picture and more in larger ones, 0.5 m for a corner of a map outline, 1.5 m for a spot set freely, 3 cm for a known size.
- **Wrong corners.** Each corner is left out in turn. If the others then agree with each other, and far better than before, its number is shown. This needs six corners. With four, the page always says that it is not enough.
- **Measuring.** A line of sight is followed through the photo to the street, and up from there. Pull a corner up along its edge and the wall gets a height; the building becomes a simple block.
- **Second look.** The first answer is hidden, also in the saved project, until the second person has finished. Then both are listed side by side.

`model.js` draws the outlines of the map over the photo and writes the 3D file (`.glb`, in metres, with the camera and the photo) for Blender and other programs. `photo.js`, `map.js` and `handles.js` are the two panes, `app.js` the rest of the page.

Files never leave the device. The map asks OpenStreetMap, Nominatim, OpenFreeMap and, for satellite pictures, Esri. They can see which area is looked at. The sample asks nobody. MapLibre is shared with Geolocator.

## How well it works

**Made-up streets**, 100 for each row, marked with the errors above. "Off by" is the middle value.

| Test | Camera off by | 9 in 10 under | Length of the area | True spot inside |
| --- | --- | --- | --- | --- |
| 8 corners, 6 to 70 m away | 1.9 m | 5.2 m | 18 m | 100% |
| 12 corners | 1.4 m | 4.1 m | 9 m | 97% |
| 6 corners | 1.8 m | 6.7 m | 35 m | 100% |
| 8 corners set freely, as on a satellite picture | 5.1 m | 13.5 m | 42 m | 100% |
| Zoomed in, 60 to 700 m away | 4.3 m | 18.2 m | 62 m | 98% |
| From 8 to 30 m up | 1.9 m | 6.3 m | 21 m | 99% |
| Up to 60% of the width cropped off | 3.3 m | 11.2 m | 28 m | 99% |
| Steep ground, slopes around 10% | 1.6 m | 3.9 m | 16 m | 98% |
| 640 × 360 picture | 1.6 m | 5.8 m | 22 m | 98% |

| Known sizes given | Height of a person | Distance between two spots | Truth in the range |
| --- | --- | --- | --- |
| None | ± 86 cm | ± 56% | 100% |
| One | ± 32 cm | ± 29% | 97 to 98% |
| Two | ± 21 cm | ± 20% | 97 to 100% |

Walls pulled up: ± 11%, truth in the range 99%, or 94% when much of the picture was cropped off.

**One wrong corner**, 100 made-up streets for each row.

| Marked | Wrong by | Right corner named | Another corner named | General warning | No warning | **No warning, and the true spot outside the area** |
| --- | --- | --- | --- | --- | --- | --- |
| 8 | 3 m | 34 | 4 | 15 | 47 | **3** |
| 8 | 6 m | 68 | 4 | 8 | 20 | **1** |
| 8 | 12 m | 77 | 5 | 5 | 13 | **1** |
| 12 | 6 m | 79 | 0 | 0 | 21 | **1** |
| 6 | 12 m | 68 | 1 | 15 | 16 | **3** |

With every corner right, one was still named in 0 to 5 of 100 streets. Mirrored photos got a warning in 165 of 166 streets with 8 corners, and in 183 of 187 with 6.

**Real streets.** Five pictures from [KITTI](https://www.cvlibs.net/datasets/kitti/), where the car recorded its place within centimetres, matched in the tool itself with the outlines it loads from OpenStreetMap. The pictures are not in this repository, and the corners were marked during development, not by an independent person.

| Corners marked | Camera off by | Area |
| --- | --- | --- |
| 10 | 0.9 m | 12.4 × 3.8 m |
| 9 | 0.7 m | 20.0 × 6.1 m |
| 8 | 0.6 m | 7.6 × 6.7 m |
| 7 | 0.8 m | 14.2 × 5.7 m |
| 4, all in one part of the picture | 2.8 m | 102 × 11 m, shown as "not enough to tell yet" |

The recorded spot, direction, height and lens were inside the ranges each time. Then the tool got random choices of the corners in the first four:

| Corners chosen | Choices | True spot inside | Camera off by | 1 in 10 over |
| --- | --- | --- | --- | --- |
| 4 | 332 | 89% | 4.6 m | 62 m |
| 5 | 307 | 99% | 1.5 m | 12 m |
| 6 | 341 | 99% | 1.0 m | 4 m |
| 7 or 8 | 560 | 100% | 0.8 m | 3 m |

And in 348 tries, one corner was moved to a wrong building corner 3 to 19 m away. The tool named the right one in 77%, another one in 2%, and gave a general warning in 4%. There was no warning in 17%; in 2% the true spot was also outside the area.

In one of these streets parked cars hid the feet of most walls. A person measured by laser at 1.72 m came out as 1.79 m (1.56 to 2.01) once the height of the person beside them was given, as 1.87 m (0.84 to 4.27) with the height of a car 4 m further off, and as 1.67 m (0.01 to 7.61) with nothing given.

Untested: phone and CCTV pictures, and marks made by other people.

## What it cannot do

- Give a useful height without a known size. Use something close to what you measure.
- Notice every wrong corner. See the table, and mark eight or more.
- Tell apart places that look the same.
- Correct the map. Outlines can be out of date or shifted, and roofs on satellite pictures lie several metres off. Mark where walls meet the ground, and do not mix outlines with the satellite picture.
- Handle fisheye lenses, panoramas, and streets that bend up or down.
- Reach centimetres. That needs a 3D model of the place made from many photos or a scan. One study came [within 9 cm on average](https://pmc.ncbi.nlm.nih.gov/articles/PMC13139784/) that way.

## Why it is built this way

- A calculated height, distance or speed [must come with a margin of error](https://pmc.ncbi.nlm.nih.gov/articles/PMC13285715/) (Interpol's review of the field, 2022 to 2025).
- A model can [agree perfectly with itself and still be metres off](https://arxiv.org/abs/2607.24852). So the page shows the area, and does not call a good fit "accurate".
- On cropped and stretched pictures, AI estimates of the zoom were [15 to 22% off](https://arxiv.org/abs/2611.36291) (middle values of two methods on three sets of pictures). So the zoom stays open.
- The second look hides the first answer, so that it cannot steer the second person.
- Measuring from one picture follows [Single View Metrology](https://www.microsoft.com/en-us/research/publication/single-view-metrology-4/).

## Tests

```
node --test tests/solver.test.mjs        # the calculations
node tests/e2e.cjs                       # the whole tool; needs Playwright and a local server
```

The second test uses a stand-in for the map servers; the real streets above were matched with the real ones. The sample is drawn by `samples/make.py`. The street does not exist, and its true answers are known, so both tests check against them.
