# Censorama

Plays a video with the people who look hurt or dead covered and everything else left visible, so investigators can follow what happens in distressing footage with less exposure. It runs entirely in the browser: the video is read on the device and never uploaded. The models come from Hugging Face and transformers.js comes from jsDelivr, and everything else is served from this folder. It is a viewing aid, not an anonymisation tool, and it cannot save a covered copy.

## The two ways of covering

- **Only people who look hurt or dead** (the default). Grounding DINO tiny finds the people, and a YOLO26 detector trained only on hurt people looks at the whole picture. A DINOv2 classifier then judges each person who was found, and also each place where the detector had only a faint suspicion. Someone is covered if the classifier thinks they may be hurt, or if the detector is sure enough by itself. Each cover follows the outline of the person (SAM 2.1 tiny), and falls back to the plain box when the outline is doubtful. Two settings, which the viewer can switch while watching, decide how sure that must be: the careful one is the default and covers anyone who might be hurt, and the lighter one covers only the people who clearly look hurt. Both use the same models with different cut-offs, so switching does not prepare the video again.
- **Everyone, apart from some postures**. Everyone who is found gets a cover that follows their outline (SAM 2.1 tiny), unless a second DINOv2 classifier is very sure of a posture the viewer has unticked. This is the more careful choice.

The models are too slow to run live, so the page checks the video ahead of the viewer, 4 pictures a second by default. The video itself plays at its own speed, and starts once it should be able to run to the end without waiting. On an Apple M4 Max, a 26-second clip took 50 seconds to prepare in Chrome with the default choices. Pictures with many people take longer, above all with the second way of covering, which can need several seconds for one picture of a large crowd. The page and the browser's graphics process together used about 4 GB of memory on that Mac, and computers with less memory have not been tried.

## How it fails closed

Neither `<video>` element is ever visible. A picture of the video is drawn together with the covers of the checked pictures on both sides of it and of their neighbours, in one step, and only when all of those have been processed. The pictures in between have not been checked themselves. If one looks like neither of the checked pictures around it, for example after a cut, the nearest checked picture is shown in its place. Someone who enters and leaves the picture between two checks, within a quarter of a second, can still be seen. Seeking, changing a detection option, an unusable model result or any other error turns the screen black. The whole picture also starts out blurred. Browsers that cannot blur inside a canvas get the same blur from the page's styling instead.

The page does not open videos in Safari, or in any browser on an iPhone or iPad, because they all share its engine. After about half a minute, that engine still reports every seek as finished but hands over the same old picture (seen in macOS 26.7.3), so a viewer would miss what happens. The models themselves gave nearly the same answers there.

A model can also run without any error on some graphics cards and still return nonsense, which would look just like "nobody here". So each time the page loads, the models first look at `check.png`, a NASA portrait of the astronaut Eileen Collins, and the page refuses to continue unless their answers match the `check` lists in `hurt.json` and `posture.json`. After changing a model, load it in the page, run `(await import("./models.js")).look("hurt")` (or `"most"`) in the console, and put the new answers in that list.

## Limits

The table below was made with plain boxes. With outlines, on the 274 pictures of an earlier test (127 hurt people), 120 people had at least half of their body hidden, against 121 with boxes, and the pictures with someone hurt were 31% hidden instead of 41%. Their real outlines were drawn by the same SAM model, so this comparison is not independent. Outlines leave the ground around a person visible, and any blood on it.

These numbers come from this page's own code, run in Chrome on pictures the models had not seen. Someone counts as covered when at least half of them is hidden.

| Pictures | Setting | Hurt people covered | Pictures with nobody hurt where something was covered | How much of those pictures was hidden |
| --- | --- | --- | --- | --- |
| 322 of falls, protests, Hurricane Maria and the 2017 Mexico earthquake | careful | 93 of 98 | 97 of 235 | 13% |
| The same | lighter | 91 of 98 | 38 of 235 | 5% |
| 98 from Syria, checked by hand | careful | 34 of 37 | 17 of 62 | 10% |
| The same | lighter | 31 of 37 | 7 of 62 | 4% |

Most of the hurt people in the first set, 88 of 98, are people who fell, and its labels are the ones on which two separate passes of an AI reviewer (Claude Sonnet) agreed. That set was kept aside and used only once, after the models and cut-offs had been chosen on other pictures from the same sources, so footage that looks very different may give worse results. In a video, each person also keeps the covers from the pictures a quarter of a second before and after, which these tests on single pictures do not count.

Blood, injuries and remains on their own are not looked for, and neither way of covering finds everyone.

## The example

`../learn/?censorama` goes through the page step by step with 22 seconds of a real newsreel: "France Digs In for Total Algerian War", Universal Newsreel, 21 May 1956, [public domain](https://commons.wikimedia.org/wiki/File:1956-05-21_France_Digs_in_For_Total_War_in_Algeria.ogv), the file `../same-same/samples/newsreel-1956.mp4`. It shows soldiers on a road, a fire, smoke and debris. Nobody is hurt in it. The models do not run there: `models.js` was run once on its 87 checked pictures, on a processor instead of a graphics card, and the answers are kept unchanged. The film, the covers and the settings work as they do with any other video.

## Notes

While watching you can write notes on moments, so that nobody has to watch them again. They are kept until the tab closes, download as a spreadsheet, and can be saved to the kit's [case file](../case/README.md). No picture is saved with them.

## Files

- `index.html`, `styles.css`, `app.js`: the page. `models.js`: the pipeline. `masks.js`: mask and picture arithmetic, checked by `node test_masks.mjs`.
- `example.js`, `example.json.gz`: what the models found in the film of the step-by-step example. The steps are in `../learn/steps/censorama.js`.
- `check.png`: the picture for the check described above. NASA's portrait is in the public domain; this copy comes from the scikit-image package, upright on the left and turned on its side on the right.
- `vendor/`: onnxruntime-web 1.31.1 (MIT, Microsoft), which runs the models.
- transformers.js 4.3.2 (Apache-2.0, Hugging Face) is loaded from jsDelivr. The import map in `index.html` names the version and its checksum, so browsers refuse any other file. It is not kept in `vendor/`, because GitHub's secret scanning mistakes one of its class names for an API key and declines the push.
- `LICENSE.txt`: the licence of this folder.

## Models

The weights are in [kolenyo/censorama-2](https://huggingface.co/kolenyo/censorama-2) on Hugging Face, and `MODELS` at the top of `models.js` pins them to one commit. The browser keeps them after the first visit. The page there also describes the training pictures, and it holds the training scripts.

| Model | What it is for | Size | Licence |
| --- | --- | --- | --- |
| `people`: Grounding DINO tiny, fine-tuned | finds the people, with both ways of covering | 141 MB | CC BY-NC 4.0 |
| `hurt/yolo.onnx`: YOLO26s, trained on hurt people | looks for hurt people in the whole picture | 38 MB | AGPL-3.0 |
| `hurt/hurt.onnx`: DINOv2 base, the average of three trainings | judges whether someone looks hurt or dead | 50 MB | CC BY-NC-SA 4.0 |
| `posture`: DINOv2 base | estimates postures, for the second way of covering | 50 MB | CC BY-NC 4.0 |
| `sam2.1-tiny`: SAM 2.1 tiny, unchanged | traces outlines, for the second way of covering | 34 MB | Apache-2.0 |

`hurt/hurt.json` holds the cut-offs of both settings. To try a changed model, upload it to that repository and put the new commit in `MODELS`.

## Licence

The YOLO26 detector is under the AGPL-3.0, which asks a site that serves it to publish its source, so everything written for this folder is under the [AGPL-3.0](LICENSE.txt) too. The first screen of the page links to this source and to the models. Some of the pictures that trained the models in `hurt` come from CrisisMMD, which is for non-commercial use, so please keep to non-commercial use of the models.

## Running it

Serve the parent folder, for example `python3 -m http.server 8774`, and open `/censorama/`. It needs Chrome or Edge on a computer, and WebGPU is strongly recommended. It has been tested in Chrome's engine on a Mac, and not yet in Firefox or on Windows.

Tests, from the folder with the tools: `node censorama/test_masks.mjs`, `node learn/tests/learn.e2e.cjs censorama`, and `MODELS=1 VIDEO=<a video> node shared/tests/tools.e2e.cjs censorama`, which needs the models.
