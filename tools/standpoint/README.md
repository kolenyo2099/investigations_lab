# Standpoint

Standpoint matches a photo, or one frame of a video, with a map or a satellite picture inside the browser. It needs no Street View. Mark the same spots in both, and it answers:

- **Where did the camera stand, and which way did it face?**
- **How large are things in the picture?** People, signs, walls, and the distance between two spots on the ground.
- **Does a second person get the same answer?** They can repeat it without seeing the first one.
- **What does the scene look like in 3D?** An extra step after the answer, for those who want it: the photo on the ground and on the walls of the buildings, to be turned and looked at from all sides. Cars, vans, lorries and buses in the photo can be added to it as ready-made shapes that are fitted to them, other objects as shapes that a model guesses, and people as plain figures in the pose that they have there. What the photo does not show can be put there by hand, as a ready-made shape, from another picture or from a 3D file, in a colour of its own.

Every answer comes with a range. The camera is only ever worked out from the marks; nobody can push it into place by hand. A good fit is still a lead, not proof: similar places can fit too.

It is meant for people who have never done this. The page asks for one thing at a time, in plain words, and shows only the buttons that are of use at that moment.

## The example

The regional hospital in Chernihiv, Ukraine, was [hit by artillery fire on 3 March 2022](https://www.pbs.org/wgbh/frontline/interactive/ap-russia-war-crimes-ukraine/event/chernihiv-hospital-hit-by-artillery-fire-at-least-). The example asks where the person stood who took [this photo](https://commons.wikimedia.org/wiki/File:Chernihiv_regional_hospital.jpg) on 11 April 2022. “Learn it step by step” leads through everything that was done, in the tool itself: finding the place, all 14 marks, reading and checking the answer, the four buildings in 3D, a car, an object and a person in front of them, measuring and saving. It lives in [`../learn/`](../learn/README.md) and uses the marks of the finished example, so it ends with the same numbers. “Try it on your own” opens the photo at the right place; “See it finished” opens it with 14 marks, and “3D scene” then shows the hospital as four buildings, with the car, the flower box and the photographer. The photo is by Star61, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), made smaller. It is also in the picture of this tool in `images/tools/`, under the same licence.

The marks lie on Esri's picture of 23 August 2018 (0.31 m a pixel), taken from a fixed version of its archive, so that the example stays as it is. Five are on the ground. Nine are on the building, whose foot is hidden by rubble, bushes and a wall; eight of these share a height with others. The camera stood within 7.9 × 3.3 m, which counts as medium: ± 9.5% of the 42 m to the marks. Where the photographer really stood is not known, so this is not a test of the tool. Three things can be checked. Each mark was left out in turn and looked for with the others: half of them were found to within 0.58 m, the farthest to within 2.01 m. The lens worked out from the stripes of the crossing alone, without any map, is 25.5 mm (24.8 to 26.4), at the lower end of the range of the finished example (25 to 32 mm). And the heights: the roof of the low wing, one storey on a raised basement, comes out at 6.5 m (5.9 to 7.4), the top corner of the main building, three storeys and an attic on such a basement, at 16.9 m (15.7 to 18.5). For the 3D scene the building was outlined again, on its own, and six corners of its roofs were put in place in the photo, which moved the outlines by 0.2 to 0.4 m: the main building comes out at 16.6 m (15.4 to 18.4), the three low wings at 6.5 to 6.6 m (5.8 to 7.6). The marks and outlines were set during development, not by an independent person.

Four parts of the lesson add something to the scene, each in another way, and the finished example holds the result:

- **A car**, as a ready-made vehicle that is put there by hand. At the left edge of the photo stands a dark car, of which only the rear can be seen. Its badge, lamps and spoiler say that it is a VW Tiguan of the first series. By its data sheets that is 4.43 × 1.81 × 1.70 m large ([carsized](https://www.carsized.com/en/cars/volkswagen-tiguan-2011-suv/), [auto-data.net](https://www.auto-data.net/en/volkswagen-tiguan-facelift-2011-generation-3790)). Less than a quarter of what the camera would have seen of it is in the photo, and that says little about which way it points. But it stands at the kerb. So it was laid along the road, whose direction the lines on the street give, and moved until its edge lay on the car in the photo. That is 27.2 m from the camera. Within the photo the two then share 84% of their area.
- **An object**, with a shape that a model guesses from this photo: the left one of the concrete flower boxes at the kerb, for which there is no ready-made shape. It came out 0.37 m high (0.26 to 0.51 m), 1.6 m long (0.9 to 3.0) and 1.0 m wide (0.5 to 2.0), 20.3 m from the camera (13.9 to 28.4). Its true size is not known.
- **A person**, in a ready-made pose that is changed by hand. Nobody can be seen in the photo, but somebody took it. So a figure stands at the most likely spot of the camera and looks the same way. The camera was 1.5 to 3.4 m above the marked ground, so most likely they stood and did not kneel. How tall they were is not known. The 1.70 m are an assumption, and the table says so.
- **A pose from a photo**, for the same person: that of [somebody who takes a photo](https://www.flickr.com/photos/ben_salter/3169822713) by Ben Salter, [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/), made smaller and cut. The finished example has this pose.

The models for the flower box are a download of 275 MB. So that nobody needs it for the lesson, what the models said about the flower box and about the other picture comes along: `samples/answers.json`, and the shapes in the example itself. `tests/record.cjs` makes both by running the tool itself, and nothing in them is edited. The lesson uses it only for exactly these two files and for what its steps ask about them. Everything else goes to the models as usual, also when somebody looks around there on their own.

## How it works

`solver.js` holds the calculations and needs neither a page nor a library.

- **One question at a time.** The line above the pictures says what to do now: find the place, mark a spot in the photo, mark the same spot from above, say whether it is on the ground and, if not, whether it is level with another mark. A click while a question about a mark is open corrects that mark and does not start another one. From the fourth mark on a frame shows the part of the photo, one of nine, where one more should shorten the area most. Parts in which nothing was found, or that have three marks already, are left out, and where the difference is small, a part without marks comes first. The frame never shows where a mark belongs, since that is for a person to see, and a spot outside it counts just as much. When a mark does not fit the others, the page says which one and asks to look at it again. With eight marks and an answer that is at least medium, or when someone presses “Show the result”, the numbers appear, and it turns to checking, measuring and saving. As long as the answer counts as low, the page says what is missing for medium, mostly how short the area has to be. `guide()` in `app.js` holds all of this.
- **Finding the way around.** Nobody has to zoom. Once a spot is marked in both pictures, roughly is enough, both glide to it, and a click on the right spot corrects the mark. The mark is drawn with an open middle, so that the spot stays in sight. After the answer both show everything again, or go back to where someone had moved and zoomed them. As soon as the direction of the camera is known to within 90°, the satellite picture is turned like the photo. If someone has already turned it by hand, it stays as it is, unless it is clearly turned the wrong way. On a phone the photo makes room for the satellite picture while a spot is looked for there; a small cut-out shows the spot. A mark can only be dragged once it has been picked, so nobody moves one while moving the picture. A click near the corner of a building on the map takes that corner; on a satellite picture only a click right on it does. While a spot is looked for on a map that is far out, the other marks are small dots, so that their numbers do not hide it.
- **Looking again.** Before saving, the page suggests two checks: the photo laid on the map, and going through the marks one by one, the one that fits the others least first, with how far away they put it. A mark that someone is not sure of counts as three times less exact, and is listed as such. If the photo does not line up with the map, the answer counts as low until a mark is changed.
- **One camera.** A camera is 13 numbers: its spot, its direction, the zoom, the centre and bend of the lens, the slope of the ground, and the height of the street against the feet of the buildings. Each satellite picture that was marked on adds two, for how far it lies from the map or from the other picture. When roofs are marked on it, it adds two more: how far roofs are shifted there, to the east and to the north, for each metre of height. Marks that are level with each other add one, their height. The solver tries spots all around the marks with ten lenses, then improves the best ones step by step (Levenberg-Marquardt).
- **Unknown stays unknown.** Zoom, crop, lens, slope and pavement are never asked for or guessed by AI. Each may vary within limits that are written in `problem()`.
- **300 calculations.** Every mark and everything assumed is moved by its likely error, one mark is left out in case it is wrong, and the camera is worked out again. The area on the map and every range hold 95% of those answers. Likely errors: 2 pixels for a click in a 1920 × 1080 picture and more in larger ones, 0.5 m for a corner of a map outline, 0.75 m for a spot set by hand and more when zoomed out or on a coarse picture, 3 cm for a known size.
- **A poor map, or a wrong mark?** Neither is known beforehand. So every case is worked out: the errors of the map as above, twice and four times as large, and, with six marks or more, each mark in turn being on the wrong spot. The 300 calculations are shared out by how well the marks support each case. If more than 60% go to one mark being wrong, or to one of two, the page shows its number. With four marks nothing would show that one is wrong. From five on the tool allows for one wrong mark, and the area often gets longer at first, see “Where one more mark helps”. So the area appears on the map with the sixth mark, or when someone asks for the result.
- **Satellite pictures.** Spots can be marked on the picture alone, or together with corners of the map; the shift between the two is then worked out as well. With the picture alone, the place found is as far off as the picture is. What Esri states about that stands beside the coordinates; it [explains the figure](https://github.com/Esri/wayback) as the distance from the true location that things in the picture stay within. That does not hold for everything: a terrace at the edge of a cliff lies up to 4 m apart on three pictures stated as 0.1 to 0.15 m. The date and the size of a pixel are shown too, as Esri gives them for the zoom on screen. Where the finest version is missing, the next coarser one is shown, and marks on it count as less exact. Of 44 built-up places in 19 countries with little or no Street View, 25 had 0.3 to 0.5 m a pixel, 14 had 0.5 to 0.6 m and 5 had 1.0 to 1.2 m; 37 of the pictures were taken in 2024 or later.
- **Older pictures.** Press the date above the map. Esri keeps every version of its map since 2014 in an [archive](https://livingatlas.arcgis.com/wayback/). The day a version came out says little about the day its pictures were taken, so the list shows each picture of this place once, by the day it was taken, and names the one closest to the date in the file of the photo. Esri finds most of these days within seconds and a few only after a minute; what is known can be used at once. Each mark remembers the picture it was set on. Two pictures of the same place can lie metres apart. So marks may be spread over several of them, and the shifts between them are worked out together with the camera.
- **Roofs.** A satellite hardly ever looks straight down, so on its pictures roofs lie beside their own walls: the higher the further, and all in the same direction. That shift is worked out together with the camera. A mark that is not on the ground can be at any height from a step to a tower block: it is expected 8 m up, give or take 16, and never below the ground. This is what makes it possible to use a photo in which rubble, cars or bushes hide the foot of every wall.
- **Same height.** The corners of one flat roof are level with each other. The page asks about it as soon as a second mark is not on the ground, and shows the whole photo to compare them. Marks that are level share one height. This makes the answer much more exact, see the table.
- **How sure.** Half the length of the area is compared with the distance to the marks: that of the middle one, or the average of the two in the middle. Up to 15% counts as medium. More than that counts as low, and so do fewer than six marks, marks that do not agree, and a photo that does not line up by eye. High needs 5% or less, and a second person whose answer lies within 5% too. The limits come from [Blender Visual Investigation](https://blendervisualinvestigation.com/knowledge-base/docs/techniques/foundation-preparation/scale-estimation/), which sets them for the size of a scene; here they are used for the place of the camera. As its [guide to camera matching](https://blendervisualinvestigation.com/knowledge-base/docs/techniques/foundation-preparation/camera-matching/) advises, the answer is also tested on what was not used for it: every mark is left out in turn and looked for with the others.
- **Photo on the map.** At the press of a button, the photo is laid on the ground as seen from above. Where the map has no outlines to compare, kerbs, paths and road markings should line up.
- **Measuring.** A line of sight is followed through the photo to the street, and up from there. Pull a mark up along the edge of a wall and the wall gets a height; a building on the map becomes a simple block.
- **The scene in 3D.** Someone clicks the corners of a building from above, or the building itself where the map shows it, and then its top edge in the photo. The line of sight through that spot is followed to the wall, which gives the height. Yellow lines then show in the photo where the building would stand, and the question is whether they follow it. If not, their corners can be dragged in the photo. One corner takes the building along sideways, a second one also nearer or farther, and each stays where it was put. That matters most where no roof was marked on the satellite picture, since nothing tells then how far roofs are shifted there. The photo is laid on the ground and on every wall that the camera could see; what it does not show stays grey, and nothing is made up. Roofs and surroundings come from the satellite picture, with its date, since it can be older than what the photo shows. “From the camera” always looks like the photo, because the photo was laid on the scene from that spot, so the page says that it proves nothing. A thing that stands in front, like a tree, a car or a person, is painted flat on what lies behind it, and so is the sky where a wall is gone. Each building has a height, a distance and a range for both, and the table says how its outline was made. That follows the advice of Blender Visual Investigation to [give every dimension as a range, with what it rests on](https://blendervisualinvestigation.com/knowledge-base/docs/techniques/foundation-preparation/uncertainty-and-error-ranges/).
- **Objects in the scene.** A car, a container or another object can be added as a 3D shape. Someone drags a box around it in the photo, a model (SAM 2.1 tiny) follows its edge, and a click adds or takes away a part; or they draw the outline themselves. Then they say where its shape comes from. For vehicles there are ready-made ones, see the next point. For anything else a second model, TripoSR, guesses it from this photo or from another one, or they open a 3D file (`.glb`) made elsewhere. Only the shape comes from there. Where the object stands, how large it is and which way it is turned comes from the camera and the outline:
  1. The model is shown the object alone, on grey, as this very camera would have shown it in the middle of the picture, held level, and so large that it covers a ninth of the picture. So it is known from where its answer is seen, and with that how it is turned. If the shape comes out small all the same, it has hardly any details. Then the model is asked once more, with the object shown larger.
  2. The shape is set on its feet on the street.
  3. Five numbers are changed until its edge, seen through the camera, follows the outline: how far east and north it stands, its turn, its size, and how far it reaches away from the camera, since a photo says little about that. A yellow line shows that edge, the page states how much of its area both share, and the question is whether the line follows the object.
  4. This is repeated with the 300 other cameras, with outline, street, turn and depth moved as well. That gives the ranges of height, length, width and distance. For a guessed shape, length and width get a wider range, as wide as such shapes were wrong in the test below.

  The camera is worked out from the marks alone. An object never changes it, since a guess must not move the evidence. In 3D, what the photo shows of an object keeps its colours, and everything else is violet. In the 3D file the two are separate parts, and their names say so. Blender Visual Investigation calls a generated shape [“an inference, not a measurement”](https://blendervisualinvestigation.com/knowledge-base/docs/techniques/acquisition-generation/ai-mesh-generation/) and asks to state that it was made by AI, and how it was checked. So the table, the CSV, the picture sheet and the 3D file all say where each shape is from.
- **Ready-made vehicles.** For a car, a van, a lorry or a bus no large model is needed. There are twelve plain shapes: hatchback, saloon, estate car, coupe, SUV, off-roader, people carrier, small van, van, pickup, box lorry and bus. Each is built from its own sizes, such as its length and height, its wheelbase and the spot where the windscreen begins. So it can be changed in a simple way and still looks like such a vehicle. Others have used [one shape that adapts to many cars](https://mlanthology.org/cvpr/2009/leotta2009cvpr-predicting) since 2009, for surveillance cameras.
  1. Someone picks the type from small pictures. The page does not recognise vehicles. Another type often fits nearly as well, and nothing may tell that it is the wrong one. So the type is a claim of whoever chose it, and the table says so. If it could be one of two, try both, and give a range that covers both.
  2. The spot, the direction and the sizes are changed until the edge of the shape, seen through the camera, follows the outline. Sizes that are unusual for the type count against it. How large each type is, and how its sizes go together, comes from two public registers, see below. So the photo decides as far as it can, and what such vehicles usually measure does the rest.
  3. Yellow lines show its edge, its windows and its wheels in the photo. An outline hardly tells the front from the back. So one click turns it round, and other directions that fit nearly as well are on offer.
  4. Who knows make and model types length, width and height from the data sheet. That is better than what is usual for a type: Blender Visual Investigation asks to [“identify the exact make, model, and trim specs rather than using a generic car length”](https://blendervisualinvestigation.com/knowledge-base/docs/techniques/foundation-preparation/scale-estimation/). The sizes then count as typed in and not as measured. The distance gets only a little better from that.
  5. For the ranges this is repeated with the 300 other cameras. Those with which no ordinary vehicle of this type fits the outline count less. That holds for this vehicle alone: the camera still comes from nothing but the marks.

  If the two share less than 88% of their area, or if the sizes are unusual for the type, the page says so. Then the type, the outline or the camera is wrong, or something hides a part. Below 30% it has no place at all.
- **People in the scene.** Someone drags a box close around a person, and a model, BlazePose, looks for their joints. It was made for people who stand upright, and does not say so when it is wrong about one who lies. So it looks from twelve angles, each time twice more around what it found, and the body that most of these looks agree on counts, above all if it fills the box. If hardly any agree, the page says that nobody was found, or that the model is not sure. Then the question is whether every joint is in the right place. Each can be dragged, and left and right can be swapped. The rest is calculation:
  1. A body of ordinary proportions is bent until the camera would see its joints just there. How far each joint reaches towards the camera comes from the model too, so it counts less than what the photo shows.
  2. Whatever is lowest, feet, knees or back, rests on the street. That says how far away the person is, and so how tall. Somebody on a bicycle or a roof does not touch the ground. Once someone says so, they are taken to be 1.70 m tall, and their distance follows from that.
  3. This is repeated with the 300 other cameras, with joints, depths, proportions and street moved as well. That gives the ranges of height and distance, and of the way that they face.

  The table says whether they stand, sit, kneel, crouch or lie, and on which side. The figure is the same plain body for everybody, without a face or clothes: it shows where somebody was and in which pose, not who. So all of it is violet.
- **Ready-made poses.** The model can fail, and nobody has to rely on it. There are 17 poses to start from: standing, walking, running, bending down, sitting, crouching, kneeling, on hands and knees, lying and others.
  1. Someone drags a box around the person and picks a pose from small pictures, then which of eight directions they face. Both are claims of theirs, and the table says so.
  2. The figure is put on the street where it fills the box.
  3. Then its 15 joints can be dragged to where the photo shows them, or clicked where they are right already, and the page counts them. What was put in place stays there. The rest follows, and keeps to the picked pose as far as it can, so each drag does a lot. Limbs bend but keep their length, and what is out of reach is only reached for. A joint can also be dragged in the 3D scene, nearer to the camera or farther from it. The round arrow turns the whole body, and left and right can be swapped.
  4. Height, distance and direction follow as they do with the model. A joint that nobody put in place is still a guess. So the ranges are wider, and become smaller with every joint that is in place.
- **What the photo does not show.** A car that was gone when the photo was taken, or somebody who stood just outside of it, can be put into the scene too. A vehicle can be a ready-made one. The shape of any other thing comes from a picture of it, or of the same kind of thing, or from a 3D file. The pose of a person is a ready-made one, or comes from any photo of somebody in that pose, and can be bent in the 3D scene. Someone clicks the spot, drags and turns it, and types the size if it is known. A person who is put where the camera stood looks the same way as the camera at first, and has no line in the photo, since no camera sees the one who holds it. Until then the page takes an adult to be 1.70 m tall, a ready-made vehicle to have the usual sizes of its type, and a car from a picture to measure 4.5 × 1.8 × 1.5 m, and says so. Nothing in the photo says that it stood there, so the camera gives no range for it. It is orange in 3D and a broken orange line in the photo and on the map. The table, the CSV, the picture sheet and the 3D file all say “put there by hand”, with the reason that someone typed. This keeps apart [what was observed, what was inferred and what is speculation](https://blendervisualinvestigation.com/knowledge-base/docs/courses/foundation/methodology-and-data/validate-report/), as Blender Visual Investigation asks.
- **Second look.** The first answer is hidden, also in the saved project, until the second person has finished. Then both are listed side by side.

`model.js` draws the outlines of buildings over the photo, works out which piece of the photo belongs on which wall, and writes the 3D file for Blender and other programs: a `.glb` in metres, with the camera, the buildings and the photo laid on them. The satellite picture is only shown on the page and in pictures of it, with its credit; it is not in the file. `scene.js` shows the scene in 3D without any library. `objects.js` holds the calculations about objects and `figure.js` those about people. `vehicles.js` builds the ready-made vehicles and `fit.js` fits them, `manikin.js` holds the ready-made poses and bends them, and `surface.js` makes a surface of what the model for shapes says. `objects-worker.js` runs all of these beside the page, `shape-worker.js` runs the three models, and `glb.js` reads 3D files. `photo.js`, `map.js` and `handles.js` are the two panes, `app.js` the rest of the page.

Files never leave the device. The map asks OpenStreetMap, Nominatim, OpenFreeMap and, for satellite pictures and their dates, Esri. They can see which area is looked at. Esri is asked once someone wants to see the place from above, its archive once someone presses the date or opens the example. The list of versions lies on a server of Amazon, which does not learn the place. MapLibre is shared with Geolocator.

The models for objects and people run in the browser too. The two for objects are fetched from Hugging Face when someone needs them for the first time: the small one to trace an edge, the large one only to guess a shape. It learns nothing about the photo, and the browser keeps them for the next time. Ready-made vehicles and poses need neither of the two if the outline is drawn by hand. They come with the page, and together they are smaller than a photo. The one for people is so small that it lies beside the page, in `pose/`.

| Model | For | Size | Licence |
| --- | --- | --- | --- |
| [SAM 2.1 tiny](https://github.com/facebookresearch/sam2) by Meta | the edge of an object | 34 MB | Apache 2.0 |
| [TripoSR](https://github.com/VAST-AI-Research/TripoSR) by Stability AI and Tripo AI | its shape | 241 MB | MIT |
| [BlazePose](https://huggingface.co/litert-community/MediaPipe-PoseLandmarker-Full) (full) by Google | the joints of a person | 6 MB | Apache 2.0 |

`triposr/convert.py` turned TripoSR into the two files that are loaded here. It changes nothing about the model but the size of its numbers, 4 bits instead of 32, which makes it seven times smaller. On six objects its shapes had 91 to 97% of their volume in common with those of the original. With a graphics card that supports WebGPU a shape should take seconds, but this has not been tried on a real card yet. Without one it takes a few minutes. `pose/convert.py` made the file for the joints and compares it with Google's own: no joint moved by more than about a hundredth of a pixel. It needs about three seconds for a person, without a graphics card.

The usual sizes of the ready-made vehicles come from these two, half from each, since one alone would be too European or too American:

| Source | What it has | Licence |
| --- | --- | --- |
| [Vehicle register of the Netherlands](https://opendata.rdw.nl/d/m9d7-ebf2), by RDW | length, width, height and wheelbase of more than 5 million vehicles | [CC0](https://creativecommons.org/publicdomain/zero/1.0/) |
| [Canadian Vehicle Specifications](https://open.canada.ca/data/en/dataset/913f8940-036a-45f2-a5f2-19bde76c1252), by Transport Canada, as given out by [NHTSA](https://vpic.nhtsa.dot.gov/) | ten measures of 1,301 model lines since 1990, such as where the windows begin | contains information licensed under the [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada) |

`tests/sizes.py` asks both and turns the answers into the table in `vehicles.js`. Only what is usual for each type is kept, and how its sizes go together; no single make or model is in there. Lorries and buses are in the first one only, and so are most small vans. The cab of the lorry is in neither, and its size was judged by eye.

## How well it works

**Made-up streets**, 100 for each row, marked with the errors above unless the row says otherwise. "Off by" is the middle value.

| Test | Camera off by | 9 in 10 under | Length of the area | True spot inside |
| --- | --- | --- | --- | --- |
| 8 corners of the map, 6 to 70 m away | 1.5 m | 4.5 m | 18 m | 100% |
| 12 corners | 1.1 m | 2.8 m | 9 m | 98% |
| 6 corners | 1.7 m | 8.0 m | 47 m | 100% |
| 8 spots on a satellite picture, each about 0.8 m off | 2.5 m | 6.9 m | 27 m | 100% |
| 12 such spots | 1.8 m | 4.7 m | 15 m | 99% |
| 8 spots on a satellite picture, each about 1.2 m off | 3.8 m | 10.6 m | 34 m | 99% |
| 8 spots on a coarse picture (1.2 m a pixel), each about 1.6 m off | 5.2 m | 14.7 m | 41 m | 99% |
| 12 such spots | 4.4 m | 10.9 m | 28 m | 99% |
| 8 corners of roofs on a satellite picture, nothing on the ground | 7.0 m | 39.3 m | 88 m | 100% |
| 12 such corners | 4.8 m | 12.4 m | 37 m | 100% |
| 8 spots on a satellite picture, about half of them on roofs | 3.1 m | 13.3 m | 45 m | 100% |
| 12 such spots | 2.4 m | 6.4 m | 18 m | 98% |
| Half on the map, half on a picture that lies about 5 m off | 3.2 m | 10.6 m | 43 m | 100% |
| 8 spots, half on each of two satellite pictures about 5 m apart | 2.6 m | 7.3 m | 30 m | 100% |
| 12 such spots | 1.6 m | 3.8 m | 13 m | 100% |
| 8 corners, but the outlines are 1 m off | 3.2 m | 8.2 m | 28 m | 97% |
| Zoomed in, 60 to 700 m away | 4.2 m | 19.6 m | 87 m | 99% |
| From 8 to 30 m up | 1.8 m | 4.2 m | 24 m | 100% |
| Up to 60% of the width cropped off | 3.1 m | 12.6 m | 39 m | 100% |
| Steep ground, slopes around 10% | 1.5 m | 5.5 m | 19 m | 100% |
| 640 × 360 picture | 2.0 m | 5.6 m | 27 m | 98% |

In the rows with roofs each spot was about 0.8 m off, the roofs were 3 to 8 m high, each at a height of its own, and the satellite looked 5 to 30° from the side.

**Corners of the same roof.** Made-up places with one or two flat roofs, six marks on them and four on the ground (middle values), each about 0.6 m off on a satellite picture that looked up to 19° from the side.

| Roofs | Heights | Places | Area | Camera off by | 9 in 10 under | True spot inside | True height and lens in their ranges |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 3 to 12 m high | each mark its own | 120 | 37.9 × 7.8 m | 3.4 m | 25.0 m | 100% | 97% and 100% |
| 3 to 12 m high | same height | 120 | 16.9 × 5.8 m | 1.8 m | 4.4 m | 100% | 99% and 99% |
| 12 to 30 m high | each mark its own | 80 | 40.3 × 8.9 m | 3.3 m | 18.9 m | 100% | 92% and 94% |
| 12 to 30 m high | same height | 80 | 17.3 × 6.3 m | 2.1 m | 5.6 m | 100% | 100% and 100% |

**Where one more mark helps.** 32 made-up places for each row, almost half of the spots on roofs. In each part of the photo one more spot was marked, and the length of the area compared with what it was before (middle values):

| Marks so far | In the part that the page names | Anywhere | In the part it would name last |
| --- | --- | --- | --- |
| 4 | 115% | 126% | 122% |
| 5 | 66% | 72% | 96% |
| 6 | 51% | 79% | 87% |
| 7 | 42% | 73% | 90% |

**What “medium” is worth.** 493 made-up streets with marks near the camera and far from it, each set about 0.8 m off on a satellite picture, after six, seven, eight, nine and ten marks: 2,465 answers.

| Half the length of the area, of the distance to the marks | Answers | True spot outside the area | Camera off by, 95 in 100 under | Distance to the middle mark off by, 95 in 100 under |
| --- | --- | --- | --- | --- |
| Up to 15%, medium | 193 | 2 | 3.5 m | 9% |
| 15 to 30%, low | 604 | 6 | 4.5 m | 14% |
| More than 30%, low | 1,619 | 13 | 21.6 m | 65% |

In the other 49 the marks did not agree. None came to 5% or less.

| Known sizes given | Height of a person | Distance between two spots | Truth in the range |
| --- | --- | --- | --- |
| None | ± 90 cm | ± 53% | 99 to 100% |
| One | ± 28 cm | ± 31% | 96 to 99% |
| Two | ± 22 cm | ± 24% | 95 to 98% |

Walls pulled up: ± 13% with 8 corners of the map (truth in the range: 100%) and ± 17% with 8 spots 0.8 m off (98%). Where the map or the marks were 1.2 to 1.6 m off, the truth was in the range in 90 to 96%.

**Buildings in the 3D scene.** Made-up places with buildings 14 to 60 m away, 3 to 12 m high, and up to 30 m in the rows with a satellite picture. Each corner of an outline was about 0.4 m off on the map and 0.6 m on a satellite picture that looked up to 19° from the side. There were ten marks on the ground, or eight and four on roofs.

| Outlined on | Corners put in place in the photo | Buildings | Height off by | 95 in 100 under | Range | True height in the range | Yellow lines beside the corner they miss most, of the width of the photo |
| --- | --- | --- | --- | --- | --- | --- | --- |
| The map | none | 309 | 2% | 8% | ± 9% | 99% | 1.0% |
| The map | two | 309 | 1% | 5% | ± 8% | 100% | 0.2% |
| A satellite picture, with marks on roofs | none | 485 | 3% | 13% | ± 18% | 99% | 1.8% |
| A satellite picture, with marks on roofs | two | 487 | 3% | 12% | ± 17% | 99% | 0.2% |
| A satellite picture, all marks on the ground | none | 485 | 5% | 16% | ± 23% | 99% | 3.0% |
| A satellite picture, all marks on the ground | two | 486 | 4% | 13% | ± 21% | 99% | 0.2% |

**Objects whose shape a model guesses.** 103 things from [KITTI](https://www.cvlibs.net/datasets/kitti/eval_object.php), 7 to 29 m away, whose size and place were taken from laser scans. They were drawn by lot from all those that nothing covers; some of the vans and trucks are the same one in another picture. The box around each came with the data, everything after that was done as on the page. The camera was the recorded one, moved by a small error (12 cm, 0.1°, and 4 cm in height), so this tests the objects, not the camera. “Off by” is the middle value, and in brackets what 9 in 10 stay under.

| | Number | Height off by | Distance off by | Length off by | Width off by | Truth in the range: height, distance, length, width |
| --- | --- | --- | --- | --- | --- | --- |
| Cars | 42 | 4% (9%) | 4% (9%) | 9% (26%) | 14% (29%) | 42, 41, 42 and 42 |
| Vans | 15 | 3% (9%) | 2% (8%) | 11% (33%) | 15% (30%) | 15, 15, 15 and 15 |
| Trucks and buses | 10 | 10% (29%) | 6% (17%) | 16% (36%) | 19% (45%) | 7, 9, 10 and 10 |
| People on foot | 24 | 5% (8%) | 4% (8%) | 32% (49%) | 32% (53%) | 24, 24, 20 and 17 |
| Cyclists | 12 | 4% (13%) | 3% (10%) | 46% (63%) | 37% (123%) | 11, 11, 9 and 8 |
| **All** | 103 | 4% (10%) | 4% (9%) | 15% (47%) | 19% (49%) | **96%, 97%, 93% and 89%** |

So height and distance can be used. Length and width follow the guess, and their ranges say so: they reach from about 40% less to 80% more. How much wider they have to be was set with these same objects, when they were still shown to the model in another size; set with one half of them, it held for 94 to 95% of the other half. Cars and vans come out about 15% too wide. In part that is because their mirrors are in the outline but not in the data, and because the boxes of the laser scans are a little too narrow (see below). Trucks and buses come out 15% too short. The long side of a vehicle pointed 3° off (9 in 10 under 9°). Where a person faces cannot be told from a shape like this, so people are added as figures.

How large the model gets to see an object matters a lot, for its proportions and for its details. In the example by its makers, an object is 85% as long as the picture is wide. Shown like that, cars seen from the front or the back came out at a third of their length, compared with their width (middle of 7), and cars seen from a corner at 42% (14). At half the length of the picture they came out at 97 and 99% (14 each), but then 10 of the 14 cars seen from the side became only a third as large as shapes of this model usually are. That leaves little room for details, so they looked like lumps. What matters is the area and not the length. So each object is now shown so large that it covers a ninth of the picture: cars seen from the end then come out at 114% and from a corner at 100%, and 13 of the 14 cars seen from the side have their full size. The last one got it from the second look. All this makes the shapes look sharper. It hardly makes the length and width of a car more exact.

**Ready-made vehicles.** Two draws of cars, vans, trucks and buses from the same data. The 117 of the first one, which include the 67 above, were used while this was being made. The 89 of the second one were run once after everything was fixed. Two things were changed after that: how much each camera counts, and that a vehicle has to look about as large as its outline. Together they moved the numbers of the second draw by 0.5 points at most, with one vehicle in or out of each range. For vehicles the boxes of the laser scans turned out about 7% too short and 6% too narrow. So length, width and height are compared with data sheets, for the 120 whose make and model can be read from the picture. The type was picked by looking at the picture, as someone on the page would.

| | Number | Height off by | Distance off by | Length off by | Width off by | Truth in the range: height, distance, length, width |
| --- | --- | --- | --- | --- | --- | --- |
| First draw | 59 | 3% (8%) | 3% (9%) | 3% (7%) | 3% (7%) | 57, 55, 58 and 53 |
| Second draw | 61 | 3% (8%) | 5% (9%) | 4% (9%) | 3% (6%) | 60, 60, 57 and 57 |

Their ranges are far shorter than those of guessed shapes: about 10% to each side for length and distance, 8% for the height and 7% for the width. The long side pointed 3° off (9 in 10 under 9°). But an outline is nearly the same from the front and from the back: 25 of the 206 first pointed the wrong way, and the right way was on offer for all but 1 of these. So look at the windows and wheels, and turn it if need be.

The same with the 59 of the first draw that have a data sheet, when something is not as it should be:

| | Number | Height off by | Distance off by | Length off by | Width off by | Truth in the range: height, distance, length, width |
| --- | --- | --- | --- | --- | --- | --- |
| As above, first draw | 59 | 3% (8%) | 3% (9%) | 3% (7%) | 3% (7%) | 57, 55, 58 and 53 |
| Another type picked than the right one | 59 | 4% (10%) | 3% (8%) | 5% (13%) | 3% (6%) | 47, 55, 51 and 54 |
| Outline clicked by hand: 14 corners, each about 1.5% of the size of the vehicle off | 59 | 4% (9%) | 3% (10%) | 4% (9%) | 2% (7%) | 55, 56, 58 and 55 |
| Length, width and height typed in from the data sheet | 59 | typed in | 2% (9%) | typed in | typed in | 57 for the distance |
| The camera badly known | 58 | 10% (27%) | 13% (33%) | 7% (23%) | 5% (13%) | 57, 57, 54 and 53 |
| The camera badly known, sizes typed in | 56 | typed in | 12% (29%) | typed in | typed in | 56 for the distance |

A wrong type is the likeliest mistake, and little in the numbers tells. Here a hatchback was taken for an MPV, a van for a small van, an estate for a saloon, an SUV for an estate, and so on. The distance stayed as good, but the true height was outside of its range for 12 of the 59, by up to 7%, and once by 23%, and for that one the page said that something is wrong. So if it could be one of two types, try both, and give a range that covers both.

With sizes from a data sheet, the shape is as large as it really was. The distance hardly gets better from them when the camera is well known.

The badly known camera was 0.7 m off to the sides, 0.3 m in height, 1.1° in its direction, 0.7° in its tilt and 5% in its lens (one standard deviation each). A vehicle is then placed wrong by about as much, since it stands on a street that is seen wrong. But its range grows, and it held. For 1 of the 59, and for 3 with sizes typed in, the page found no place at all and said so. The vehicle also tells something about the camera: cameras for which it would have an unusual size, or would not fit its outline, count less. So the middle of all likely cameras came closer to the truth than the best one, 5% (16%) off, and 4% (15%) with sizes typed in. The page names that distance when the sizes are unusual or do not go with the outline.

Of the 67 vehicles in the table of guessed shapes, 24 have a data sheet. The guessed shapes were 7% (17%) off in their length and 7% (27%) in their width, the ready-made ones 4% (7%) and 3% (6%). Their code is 46 kB, the model that guesses is 241 MB.

**Vehicles that the edge of the photo cuts off.** What is left of their outline fits in many directions. So they are looked for from more sides and for longer, and the range of the direction comes from trying one direction after the other. This was made with the first draw. Here are the 61 of the second draw that have a data sheet, run once after everything was fixed. Each photo was cut so that a part of the vehicle lay beyond its right edge:

| Cut off | Number | Height off by | Distance off by | Length off by | Width off by | Truth in the range: height, distance, length, width | Long side more than 15° wrong | Its true direction in the range |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 30% | 61 | 3% (7%) | 4% (9%) | 4% (13%) | 3% (8%) | 61, 60, 56 and 55 | 10 | 60 |
| 50% | 61 | 3% (7%) | 4% (12%) | 5% (15%) | 3% (8%) | 60, 58, 55 and 55 | 17 | 58 |
| 70% | 57 | 3% (9%) | 6% (19%) | 6% (19%) | 4% (8%) | 55, 49, 50 and 49 | 38 | 56 |

So place and size stay usable, but which way such a vehicle points is often wrong. The range says so: it is about 105° wide with a third or half cut off, and 150° with 70%, and it held for 174 of the 179. Before this was made, with half cut off, 29 pointed more than 15° wrong, the range held for 33, and 3 got no place. With the first draw only 4, 3 and 16 point more than 15° wrong, which is too good: it was made with them. With 70% cut off, 4 of the 61 got no place, and the ranges of distance, length and width are a little too short: they held for 86 to 88%. The page names the directions that are possible, and offers to go on by hand from there, for somebody who can tell how the vehicle stood.

**People made from their joints.** The same 24 people on foot and 12 cyclists, with the same small errors of the camera, and with the joints as the model found them. Nobody corrected any.

| | Number | Height off by | Distance off by | Direction that they face off by | Truth in the range: height, distance, direction |
| --- | --- | --- | --- | --- | --- |
| On foot | 24 | 2% (6%) | 5% (7%) | 8° (18°) | 23, 24 and 24 |
| On foot, but as if they did not touch the ground | 24 | 5% (13%) | 8% (13%) | 9° (18°) | 22, 24 and 24 |
| Cyclists, who do not touch the ground | 12 | | 11% (17%) | 8° (21°) | 12 and 11, height not known |
| Cyclists, if nobody says that | 12 | | 17% (25%) | 8° (21°) | 5 and 11, height not known |

On foot, the range of the height was about ± 12%. It is wider where the place of the camera is less certain than it was here.

**People who lie** are the hard case. 46 photos from [Open Images](https://storage.googleapis.com/openimages/web/index.html) were drawn by lot from those in which one person lies, on something level and visible from head to feet. Babies, paintings and people in water were left out. Every joint was judged by eye, during development and not by an independent person, but without knowing which of two versions of the search had found it. In the one that is used, all of the body was in the right place for 33 of the 46, a leg or an arm was wrong for 11, and 2 were altogether wrong. The page said for one of them that nobody was found, and for 12 that the model is not sure. So look at every joint. Pictures of lying people that a computer made are no measure: there, 97% of the joints were right.

Shown 97 boxes without a person, two in three of them around a car, van or truck, the page said 84 times that nobody was found and 13 times that the model is not sure. These limits were set with the same boxes and people.

**Ready-made poses.** The same 24 people on foot once more, now without what the model says about their pose. A program stood in for someone at the page. It took the box that came with the data, picked standing or walking and the nearest of the eight directions, in one of five cases the one beside it. Then it dragged the joint that was farthest off to where the model had found it, and the next one, until all were within 5% of the size of the person. So this tests the way of working, and not how well people see where a joint is.

| | Height off by | Distance off by | Direction that they face off by |
| --- | --- | --- | --- |
| Only the box and the pose | 4% (9%) | 4% (7%) | 17° (25°) |
| 3 joints dragged | 4% (12%) | 5% (8%) | 17° (41°) |
| 6 joints dragged | 4% (9%) | 5% (8%) | 17° (37°) |
| All in place, mostly after 11 drags | 3% (9%) | 4% (8%) | 15° (25°) |
| For comparison: pose and joints by the model | 2% (6%) | 5% (7%) | 8° (18°) |

With all in place the truth was in the range of the height for 24 of them, of the distance for 23 and of the direction for 22. For the 12 cyclists, who do not touch the ground, the distance was 23% (29%) off with the box alone and 7% (16%) with all joints in place, and then it was in the range for all 12.

So on people who stand or walk the box and the pose already give height and distance. Dragging joints is for the pose itself, and it matters more the more unusual that is. Real photos with a known truth were not at hand for that. So 100 people were put into made-up streets in poses that real people had taken in front of the cameras of a [motion capture laboratory](https://mocap.cs.cmu.edu/): standing, walking, running, throwing, kicking, sitting, crouching, lying, crawling and others. Each joint was marked about 1 to 2% of the size of the person off, half as far as different people were apart in the COCO dataset, and the camera was not known exactly. In brackets again what 9 in 10 stay under.

| Joints in place | Height off by | Distance off by | Direction off by | Joints off in 3D, of the height | Truth in the range: height, distance, direction |
| --- | --- | --- | --- | --- | --- |
| None, only the box and the pose | 5% (10%) | 3% (6%) | 16° (36°) | 8% (14%) | 96, 95 and 96 |
| 4 | 3% (10%) | 3% (6%) | 12° (27°) | 7% (11%) | 96, 99 and 98 |
| 8 | 3% (8%) | 3% (5%) | 9° (23°) | 5% (8%) | |
| All, mostly 13 drags | 3% (8%) | 2% (6%) | 7° (20°) | 4% (7%) | 93, 99 and 96 |
| For comparison: joints with the errors of the model | 4% (9%) | 2% (6%) | 4° (14°) | 4% (5%) | |

Those who sat, lay or crawled were the hardest: with all joints in place, the height was still 12 to 16% off for the worst of them.

Bending a figure that stands by itself in the 3D scene was tried with 240 such poses. After 6 drags the joints were 2.8% of the height from where they belonged, after 10 drags 2.0% (middle values). After 12 drags not one joint was more than 4% off in half of the poses; 11 poses did not get there within 40 drags. The recordings are not in this repository. The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.

In another photo the camera is not known, so nothing but the body tells which way is down. 35 of the 36 people above, on foot or on a bicycle, came out upright. Seen from above, lying looks just like standing, so the page asks which it is.

**One wrong mark**, 100 made-up streets for each row.

| Marked | Wrong by | Right one named | Another one named | General warning | No warning | **No warning, and the true spot outside the area** |
| --- | --- | --- | --- | --- | --- | --- |
| 8 corners | 3 m | 8 | 3 | 37 | 52 | **1** |
| 8 corners | 6 m | 50 | 2 | 29 | 19 | **0** |
| 8 corners | 12 m | 74 | 1 | 18 | 7 | **0** |
| 12 corners | 6 m | 70 | 1 | 1 | 28 | **0** |
| 6 corners | 12 m | 56 | 11 | 27 | 6 | **0** |
| 8 spots, each 1.2 m off | 6 m | 13 | 3 | 64 | 20 | **1** |
| 8 spots, each 1.2 m off | 12 m | 54 | 5 | 37 | 4 | **0** |
| 12 spots, each 1.2 m off | 6 m | 20 | 5 | 28 | 47 | **2** |

**How sure, tested.** 600 made-up places with 8 or 12 spots on a satellite picture, each about 0.8 m off. In a third of them one spot lay 6 to 20 m off, in another third two spots, both by the same step, as when two corners are marked on the wrong house.

| Spots | Wrong ones | Places | One of them named | Counted as medium | True spot outside the area | **Medium, and the true spot outside** |
| --- | --- | --- | --- | --- | --- | --- |
| 8 | none | 100 | | 11 | 0 | **0** |
| 8 | 1 | 100 | 76 | 4 | 1 | **0** |
| 8 | 2 | 100 | 53 | 1 | 6 | **0** |
| 12 | none | 100 | | 60 | 0 | **0** |
| 12 | 1 | 100 | 72 | 16 | 2 | **0** |
| 12 | 2 | 100 | 60 | 0 | 4 | **0** |

In the first table, with every mark right, one was still named in 0 to 5 of 100 streets, and in 6 to 10 where the map, or spots set by hand on it, were 1.5 m off. Mirrored photos got a warning in all of 237 streets.

**Real places, marked on the satellite picture only.** Six photos taken by a car around Toronto in August and September 2025, from [Boreas](https://github.com/utiasASRL/pyboreas), which recorded its place within centimetres. They were matched in the tool itself with Esri's picture of 16 May 2025 (0.5 m a pixel, up to 8.5 m off as Esri states). The marks are ends of lane dashes, bars of crossings, stop lines, kerbs and cracks. They were set before the recorded places were looked at, but during development, not by an independent person.

| Marks | Their distance | Camera off by | Off within the picture | Area |
| --- | --- | --- | --- | --- |
| 11 | 11 to 54 m | 3.5 m | 0.3 m | 22.2 × 3.8 m |
| 10 | 7 to 35 m | 4.7 m | 1.4 m | 9.1 × 3.1 m |
| 10 | 6 to 19 m | 2.7 m | 2.0 m | 11.1 × 5.2 m |
| 9 | 12 to 34 m | 4.3 m | 1.0 m | 16.9 × 5.2 m |
| 7, none of them near | 25 to 31 m | 2.1 m | 2.5 m | 51 × 38 m, shown as "not enough to tell yet" |
| 5, all far away | 47 to 62 m | 34 m | 33 m | 73 × 29 m, shown as "not enough to tell yet" |

Most of the error came from the picture: it lay 3.8 m from the true positions, and the area on the map does not include that. "Off within the picture" leaves this shift out, as measured with the other photos. The true spot was then inside the area each time, and the true direction and lens were inside their ranges.

**Away from roads, marked on the satellite picture only.** Five photos by a walking robot at four places in Switzerland in October and November 2024, from [GrandTour](https://huggingface.co/datasets/leggedrobotics/grand_tour_dataset), which recorded its place within centimetres. They were straightened to the view of a phone, 66° wide, and matched in the tool with Esri's pictures of April 2024 to March 2025 (0.2 m a pixel). All marks were set before the recorded places were looked at, but not by an independent person.

| Place | Marks | Camera off by | Area | Recorded spot |
| --- | --- | --- | --- | --- |
| Terrace of a large building | 10 | 3.1 m | 21.4 × 4.5 m | inside |
| Gravel plot in a training village for rescuers | 12 | 3.7 m | 10.2 × 2.7 m | **just outside** |
| Mountain path, above a house | 10 | 1.3 m | 45.9 × 9.7 m, shown as "not enough to tell yet" | inside |
| The same path, 10 m further on | 11 | 4.7 m | 33.3 × 7.4 m, shown as "not enough to tell yet" | inside |
| Steps below a mountain top | 9 | 6.9 m | 60.2 × 15.1 m, shown as "not enough to tell yet" | inside |

The true lens was inside its range for the same four. On both photos of the path the tool first named a mark that was wrong: one sat on a terrace beside the corner it was meant for and was moved, the other was the foot of a wall that the roof hides from above and was removed. Before that the camera was 4.6 and 1.7 m off, inside the area as well. Photos from forests, a meadow and a railway yard were left out, since too little could be recognised in both pictures.

**The same with older pictures.** Two of these photos were marked again on older pictures from Esri's archive, this time with the recorded places known.

| Place | Picture taken | Marks | Camera off by | Area | Recorded spot |
| --- | --- | --- | --- | --- | --- |
| Terrace of a large building | 18 May 2022 | 12 | 4.8 m | 13.3 × 3.5 m | **just outside** |
| Steps below a mountain top | 10 September 2021 | 12 | 5.5 m | 27.3 × 8.2 m | inside |

Below the mountain top the marks, some of them on other spots, fitted to within 0.7 m, against 4.6 m on the picture of August 2024. The true lens was inside its range both times.

**A village without Street View.** One photo taken from a car in Shan State, Myanmar, in December 2022, from [OpenStreetView-5M](https://huggingface.co/datasets/osv5m/osv5m), was matched with Esri's picture of February 2023 (0.55 m a pixel). Hardly anything on the ground could be seen in both, so the marks are nine corners of roofs and the feet of two walls, 28 to 125 m away. The area was 27.4 × 9.1 m. The place stored with such a photo is too rough to judge this: here it lies 23 m further back along the road, and for two other photos by the same driver it lies beside the road. So the edges of the road, which had not been marked, served as a check: with them added, the camera comes out 6 m from the best spot, inside the area. Marks and check were made during development too. To find such a photo, 155 from 24 countries were looked through; most show tracks, bare roads or trees, with too little to mark.

**Real streets, marked on corners of the map.** Five pictures from [KITTI](https://www.cvlibs.net/datasets/kitti/), where the car also recorded its place within centimetres, matched in the tool with the outlines it loads from OpenStreetMap. These corners were marked during development too. No pictures of either set are in this repository.

| Corners marked | Camera off by | Area |
| --- | --- | --- |
| 10 | 0.7 m | 20.4 × 5.2 m |
| 9 | 0.7 m | 24.5 × 7.9 m |
| 8 | 0.6 m | 8.5 × 6.7 m |
| 7 | 0.8 m | 24.3 × 8.8 m |
| 4, all in one part of the picture | 8.3 m | 138 × 27 m, shown as "not enough to tell yet" |

The recorded spot, direction, height and lens were inside the ranges each time. Then the tool got random choices of the corners in the first four:

| Corners chosen | Choices | True spot inside | Camera off by | 1 in 10 over |
| --- | --- | --- | --- | --- |
| 4 | 138 | 90% | 4.8 m | 81 m |
| 5 | 138 | 99% | 1.8 m | 42 m |
| 6 | 136 | 99% | 1.1 m | 19 m |
| 7 or 8 | 224 | 100% | 0.8 m | 2 m |

And in 348 tries, one corner was moved to a wrong building corner 3 to 19 m away. The tool named the right one in 59%, another one in 7%, and gave a general warning in 6%. There was no warning in 27%, and in one of these tries the true spot was outside the area.

In one of these streets parked cars hid the feet of most walls. A person measured by laser at 1.72 m came out as 1.79 m (1.59 to 1.99) once the height of the person beside them was given, as 1.87 m (0.82 to 4.35) with the height of a car 4 m further off, and as 1.67 m (0.01 to 7.04) with nothing given.

**Tried by beginners.** Four times a test person who did not know the tool was asked to find out where the photographer of the example stood, with nothing but the page to go by. These test persons were AI models that played a student, saw only the screen and clicked on it, up to 90 times. So this shows where the page is unclear, not how well people do. The page was changed after each run, and the next one used the new version. A fifth test person rebuilt the hospital in 3D from the finished example without its buildings: three blocks in 73 steps, 16.4, 6.6 and 6.5 m high, where the example has 16.6, 6.6 and 6.5 m. The wording, a few faults with names and views, and the colour of walls that the photo does not show were changed after that.

| Run | Actions | Of these to move, zoom and turn the pictures | Marks | Area | How sure | Best spot, away from that of the finished example |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 90 | 41 | 9 | 20.7 × 5.5 m | low | 1.7 m |
| 2 | 88 | 42 | 9 | 31.9 × 7.7 m | low | 2.1 m |
| 3 | 90 | 31 | 9 | 12.6 × 3.7 m, and 34.4 × 6.9 m once two marks were called “not sure” | low | about 2 m |
| 4 | 88 | 41 | 7 | 16.3 × 5.3 m, and 31.1 × 10.1 m once two marks were called “not sure” | low | less than 1 m |

All four got to an answer and saved the picture sheet, and all four answers counted as low. The finished example took 14 marks to get to medium.

Untested: phone and CCTV pictures, and people who have never seen the tool.

## What it cannot do

- Give a useful height without a known size. Use something close to what you measure.
- Notice every wrong mark. See the tables, and mark eight or more. When two marks are wrong in the same way, one of them is named only a little more than half of the time.
- Tell apart places that look the same.
- Find spots where there are none. On country roads with only gravel, trees and fields, nothing could be marked in both pictures, and the same goes for forests and meadows. Haze, deep shadow and trees over the road hide spots as well.
- See what changed between the photo and the satellite picture. Paint, kerbs and paths are redone; pick a picture from close to the day of the photo.
- Say how high the camera was above its own feet on a slope. The height counts from the level of the ground that was marked: on the mountain path it said 4 and 6 m for a robot about a metre tall.
- Correct the map or the picture. Outlines can be out of date or shifted, and a satellite picture, or a part of it, can lie metres off.
- Handle fisheye lenses, panoramas, and streets that bend up or down.
- Show in 3D what the photo does not show, unless someone puts it there by hand. Everything else comes from one photo and a few clicks: the backs of buildings stay grey, each building is a block with a flat top, and what stands in front of a wall is painted on it.
- Know the far side of an object. A model makes it up from what such things usually look like, so it is violet and proves nothing. Do not measure it, and do not show it as a fact. The same goes for the details of a ready-made vehicle: it has the shape that is usual for its type, not the shape of this one.
- Recognise a vehicle or a pose. The type of a ready-made vehicle and the pose of a ready-made figure are what someone took them to be. A wrong type still gives about the right height and distance, and nothing may tell that it is wrong. Trams, tractors, articulated lorries, motorbikes and tiny two-seaters are not among the ready-made ones.
- Say who somebody is, or what they looked like. Every figure has the same body, and a child is only a small adult.
- Find the joints of everybody. For people who lie, curl up or are partly hidden, expect to drag some, or start from a ready-made pose. Seen from the side, the two legs are easily mixed up. When somebody bends over a person who lies, the model may take the wrong one of them.
- Show that something put there by hand was there. That has to come from elsewhere: another picture, a witness, a track.
- Make a good shape of everything. Bicycles and other thin things come out as lumps, and long trucks too short. For a vehicle a ready-made shape is closer, and the real model of it, as a 3D file, is better than both.
- Place an object whose feet or wheels are hidden, or that does not stand on the street. The lowest part of its outline counts as the spot where it touches the ground.
- Reach centimetres. That needs a 3D model of the place made from many photos or a scan. One study came [within 9 cm on average](https://pmc.ncbi.nlm.nih.gov/articles/PMC13139784/) that way.

## Why it is built this way

- A calculated height, distance or speed [must come with a margin of error](https://pmc.ncbi.nlm.nih.gov/articles/PMC13285715/) (Interpol's review of the field, 2022 to 2025).
- A model can [agree perfectly with itself and still be metres off](https://arxiv.org/abs/2607.24852). So the page shows the area, and does not call a good fit "accurate".
- On cropped and stretched pictures, AI estimates of the zoom were [15 to 22% off](https://arxiv.org/abs/2611.36291) (middle values of two methods on three sets of pictures). So the zoom stays open.
- Building outlines that machines traced from satellite pictures are not used. Where they were compared with the marked corners, the nearest traced corner was mostly 2 to 6 m away, and up to 24 m.
- The second look hides the first answer, so that it cannot steer the second person.
- TripoSR is from 2024, and newer models make finer shapes. It is used here because it may be used for everything, also for journalism that earns money, because it is small enough for a browser, and because it answers in the view of the photo, which the placing rests on. Apple's [FLiTo](https://github.com/apple-aiml-research/ml-flito), for one, is newer, but its weights are for non-commercial research only, and about 8 GB large. Shapes from such models can be opened as a 3D file.
- Vehicles are ready-made shapes, since these are closer than guessed ones, as the tables show, need no large download, and can be changed by hand in a way that everybody understands: three sizes. What is assumed is also easy to state: the type, and what is usual for it.
- BlazePose is not the newest model for poses either. It may be used for everything, is small, and also says roughly how far each joint reaches towards the camera, without which a pose in a photo could be many poses in the scene. People are not made with TripoSR, since it gives them a surface that looks like a likeness and is not one.
- Measuring from one picture follows [Single View Metrology](https://www.microsoft.com/en-us/research/publication/single-view-metrology-4/).

## Tests

```
node --test tests/*.test.mjs             # the calculations, also those for objects, and the list of older pictures
node tests/e2e.cjs                       # the whole tool; needs Playwright and a local server
node tests/record.cjs                    # asks the models again what the lesson brings along; see the top of the file
python3 tests/sizes.py get FOLDER        # asks the two registers again for the usual sizes of vehicles, and with make instead of get turns them into the table
```

The second test uses a stand-in for the map servers, for Esri's archive and for the two models for objects, also for a place without a single building on the map and with only a coarse satellite picture; the model for joints is the real one, and the real places above were matched with the real servers. Name parts to run only those, such as `node tests/e2e.cjs satellite phone`. Both also use a street that does not exist, drawn by `tests/street/make.py`. Its true answers are known, so the tests check against them.
