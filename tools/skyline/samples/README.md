# The photos of Skyline Finder

## `manzanar.jpg`, for “Learn it step by step”

[Manzanar monument - panoramio.jpg](https://commons.wikimedia.org/wiki/File:Manzanar_monument_-_panoramio.jpg)
by Jason Hickey on Wikimedia Commons, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
This is the copy from the Google Landmarks Dataset v2, made smaller to 800 × 533 pixels. It holds
no camera data.

The monument stands in the cemetery of Manzanar in California, where the United States held people
of Japanese ancestry from 1942 to 1945. Behind it rises the Sierra Nevada, with Mount Williamson
near the middle.

The example traces 35 points and searches 5 km around the Manzanar National Historic Site, toward
the west, give or take 90°. It finds:

- **The place.** 36.72450, −118.16500, looking toward 240° with a 68 mm lens. The skyline from there
  misses the points by 1.3 pixels on average, that of the next place by 2.6.
- **How far off that is.** The monument is at 36.72535, −118.16277, 220 m to the north-east. The
  camera stood about 30 m in front of it, so the best place is about 250 m from the true one.

These numbers come from the Terrain Tiles on Amazon's servers, because Mapterhorn could not be
reached when the example was made. With Mapterhorn they can differ a little.

Not known: when the photo was taken. The page on Wikimedia Commons could not be opened either, so
the name of the author and the licence come from the list of the dataset.

## `../sample-tancama.jpg`, the sample with a traced skyline

Nobody wrote down who took this photo, where it comes from and under which licence. If you know,
add it here.

## “In our test with made-up skylines”

The page says how often the best place is right. That comes from a test: 50 skylines, worked out
from the terrain at known spots in ten mountain areas, with 25 points each that miss the ridge by
about 1.5 pixels in a photo 1,000 pixels wide. Each was searched for twice within 5 km, once with
the direction, give or take 45°, and once without.

| Other places that fit nearly as well (up to 1.25 times the error of the best) | Searches | The best place was within 1 km of the true spot |
| --- | --- | --- |
| None | 32 | 29 |
| One or more | 68 | 16 |

The skylines and the search used the same terrain data. In a real photo, haze, trees or a cropped
edge make it harder.
