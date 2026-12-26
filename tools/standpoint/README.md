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
- **300 tries.** Every mark and everything assumed is moved by its likely error, and the camera is worked out again. The area on the map and every range hold 95% of those answers. Likely errors: 2 pixels for a click in a 1920 × 1080 picture and more in larger ones, 0.5 m for a corner of a map outline, 1.5 m for a spot set freely, 3 cm for a known size.
- **Wrong corners.** Each corner is left out in turn. If the others then agree with each other, and far better than before, its number is shown.
- **Measuring.** A line of sight is followed through the photo to the street, and up from there. Pull a corner up along its edge and the wall gets a height; the building becomes a simple block.
- **Second look.** The first answer is hidden, also in the saved project, until the second person has finished. Then both are listed side by side.

`model.js` draws the outlines of the map over the photo and writes the 3D file (`.glb`, in metres, with the camera and the photo) for Blender and other programs. `photo.js`, `map.js` and `handles.js` are the two panes, `app.js` the rest of the page.

Files never leave the device. The map asks OpenStreetMap, Nominatim, OpenFreeMap and, for satellite pictures, Esri. They can see which area is looked at. The sample asks nobody. MapLibre is shared with Geolocator.

## How well it works

**Made-up streets**, 100 for each row, marked with the errors above. "Off by" is the middle value.

| Test | Camera off by | 9 in 10 under | Length of the area | True spot inside |
| --- | --- | --- | --- | --- |
| 8 corners, 6 to 70 m away | 1.5 m | 5.8 m | 13 m | 100% |
| 12 corners | 1.4 m | 3.8 m | 8 m | 94% |
| 5 corners | 2.6 m | 8.5 m | 21 m | 99% |
| 8 corners set freely, as on a satellite picture | 4.4 m | 11.1 m | 36 m | 100% |
| Zoomed in, 60 to 700 m away | 4.5 m | 20.0 m | 44 m | 95% |
| From 8 to 30 m up | 2.0 m | 6.2 m | 14 m | 95% |
| Up to 60% of the width cropped off | 3.0 m | 10.8 m | 21 m | 95% |
| Steep ground, slopes around 10% | 1.4 m | 4.2 m | 12 m | 95% |
| 640 × 360 picture | 1.5 m | 5.8 m | 14 m | 95% |

| Known sizes given | Height of a person | Distance between two spots | Truth in the range |
| --- | --- | --- | --- |
| None | ± 77 cm | ± 49% | 99 to 100% |
| One | ± 27 cm | ± 25% | 94 to 99% |
| Two | ± 21 cm | ± 19% | 96 to 99% |

Walls pulled up: ± 8%, truth in the range 98%, but only 89% when much of the picture was cropped off.

**One wrong corner**, 100 streets for each row.

| Marked | Wrong by | Right corner named | Another corner named | General warning | **No warning** |
| --- | --- | --- | --- | --- | --- |
| 8 | 3 m | 26 | 2 | 7 | **65**, camera 2 m off |
| 8 | 6 m | 62 | 3 | 8 | **27**, camera 2 m off |
| 8 | 12 m | 79 | 3 | 4 | **14**, camera 4 m off |
| 12 | 6 m | 79 | 0 | 0 | **21**, camera 1 m off |
| 6 | 12 m | 65 | 4 | 13 | **18**, camera 3 m off, once 20 m with a small area |

**Real streets.** Five pictures from [KITTI](https://www.cvlibs.net/datasets/kitti/), where the car recorded its place within centimetres, matched with OpenStreetMap outlines. The pictures are not in this repository, and the corners were marked during development, not by an independent person.

| Corners marked | Camera off by | Area |
| --- | --- | --- |
| 10 | 2.1 m | 10.5 × 2.3 m |
| 9 | 0.3 m | 15.2 × 4.1 m |
| 8 | 0.7 m | 6.4 × 5.6 m |
| 7 | 0.9 m | 9.4 × 4.3 m |
| 4, all in one part of the picture | **63 m** | 172 × 12 m, shown as "not enough to tell yet" |

The recorded spot was inside the area each time, and in 99% of 1,116 random choices of 4 to 8 of these corners. With 4 corners one answer in ten was more than 30 m off, with 6 more than 4 m, with 8 more than 2 m.

In one of these streets parked cars hid the feet of most walls. A person measured by laser at 1.72 m came out as 1.79 m (1.57 to 1.99) once the height of the person beside them was given, as 1.87 m (0.92 to 4.10) with the height of a car 4 m further off, and as 1.61 m (0.01 to 6.73) with nothing given.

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

The second test uses a stand-in for the map servers. The sample is drawn by `samples/make.py`. The street does not exist, and its true answers are known, so both tests check against them.
