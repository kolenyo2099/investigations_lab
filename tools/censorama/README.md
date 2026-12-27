# Censorama

Censorama plays a video with every person it detects covered by a solid shape, so investigators can follow what happens in distressing footage with less exposure to injuries and bodies. It runs entirely in the browser: the video is read on the device and never uploaded.

It is a viewing aid, not an anonymisation or redaction tool, and it cannot save a masked copy.

## Limits

The model misses people. It does worst with people lying on the ground, in unusual poses, partly hidden, very small in the frame, or in poor light, and it does not mask blood, injuries or remains on their own. Masking therefore lowers exposure but does not remove it. The "Blur the whole picture" option blurs every frame as well as masking people, for footage where a miss would be harmful.

## How the masking fails closed

The `<video>` element is hidden and is never painted to the screen. For each step the app copies the current video picture into an offscreen canvas once, runs the model on that copy, and only then draws that same copy with its own mask onto the visible canvas. When the model is slower than the video, fewer pictures are shown per second; the pictures in between are skipped rather than shown with an old mask. Until the first mask is ready, after every seek, after a model change and after any error, the visible canvas is painted black. Masks are grown by about 1% of the picture width to cover edges the coarse mask cuts off.

A YOLO shape is only valid around the place where its person was found, so it is used only there, with a margin of half the person's height on every side. Without that limit the shapes also put patches on cars, walls, smoke and ground: in six pictures of a car park with one to three people found, 4 to 8% of the picture was black, and now it is 0.3 to 1.5%. The margin is wide on purpose. A shape often reaches over to somebody close by whom the model has not found, and they should stay covered. Somebody farther away who was hidden by such a patch is seen now.

## The example

`../learn/?censorama` goes through the tool step by step with 22 seconds of a real newsreel: "France Digs In for Total Algerian War", Universal Newsreel, 21 May 1956, [public domain](https://commons.wikimedia.org/wiki/File:1956-05-21_France_Digs_in_For_Total_War_in_Algeria.ogv). It is the file `../same-same/samples/newsreel-1956.mp4`, cut and made smaller for Same Same, so it is not stored twice. It shows soldiers on a road, a fire, smoke and debris. Nobody is hurt in it. Other parts of the newsreel show people under arrest; they were left out.

The example loads the model for real (12 MB, and 24 MB for the program that runs it) and masks every picture there and then. What comes out with YOLO11n:

| Moment | Confidence 0.35 | Confidence 0.10 |
|---|---|---|
| 0:06.54, a road, one soldier in front and a group behind | the one in front | the group too |
| 0:06.42, a soldier leaves the picture on the left | not found | not found |
| 0:16.34, four soldiers in smoke | all four | all four |
| 0:20.02, debris, nobody | nothing | the debris, as a person |

These moments were chosen because the result is the same in the pictures before and after, and the scores are not close to the limits, so that another browser or computer should show the same. In 39 pictures of the road (every 0.08 s from 4.64 to 7.68 s) YOLO11n found 2.5 people on average at 0.35 and 4.5 at 0.10, YOLO11s 2.3 and 6.4. At 0.35 the larger model found more people in 11 of these pictures and fewer in 15.

Not known: how many people walk in the group behind, so this is no rate of misses. The numbers hold for this film only. They were made with WebAssembly; WebGPU was not tested.

## Models

| Model | Where it comes from | Size | Licence |
|---|---|---|---|
| YOLO11n-seg (default) | `yolo11n-seg.onnx` in this folder | 12 MB | AGPL-3.0 (Ultralytics) |
| YOLO11s-seg | `yolo11s-seg.onnx` in this folder | 41 MB | AGPL-3.0 (Ultralytics) |
| YOLO26n-seg, YOLO26s-seg | Hugging Face `AXERA-TECH/yolo26-seg`, pinned to commit `a77ff1c` | 11 / 42 MB | AGPL-3.0 (Ultralytics) |
| RF-DETR Seg Nano, Small | Hugging Face `PierreMarieCurie/rf-detr-onnx`, pinned to commit `94f9197` | 123 MB each | Apache-2.0 (Roboflow) |

The YOLO weights are AGPL-3.0, so a site that serves them should publish its source under the AGPL. RF-DETR has a permissive licence but takes seconds per picture in a browser. `yolo11s-seg.onnx` is larger than the 25 MiB per-file limit of Cloudflare Pages, so it needs hosting elsewhere (for example a lab-owned Hugging Face repository pinned by commit) before deployment there. The YOLO26 and RF-DETR files sit in personal Hugging Face accounts; moving them to a lab-owned repository would remove that dependency.

## Files

- `index.html`, `styles.css`, `app.js`: the app, with the shared look from `../shared/toolkit.css`. The steps of the example are in `../learn/steps/censorama.js`.
- `ort.all.min.mjs` and `wasm/ort-wasm-simd-threaded.jsep.{mjs,wasm}`: onnxruntime-web 1.23.2 (MIT), the only runtime files the app loads. It tries WebGPU, then WebAssembly. WebGL is left out because it cannot report the model's input size, which the app needs.
- `yolo11n-seg.onnx`, `yolo11s-seg.onnx`: model weights.

## Running it

Serve the repository root with any static server, for example `python3 -m http.server 8000`, and open `/censorama/`. There is no build step.

Tests, from the folder with the tools: `node learn/tests/learn.e2e.cjs censorama` goes through the example, and `MODELS=1 VIDEO=<a video> node shared/tests/tools.e2e.cjs censorama` opens a video, writes a note and saves it to a case.

## With the rest of the kit

While watching you can write notes on moments, so that nobody has to watch them again. They are kept until the tab closes, download as a spreadsheet, and can be saved to the kit's [case file](../case/README.md). No picture is saved with them.
