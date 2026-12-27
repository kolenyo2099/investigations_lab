# Videologue

A browser tool for investigators who need to know what appears in a set of videos. It goes through each video picture by picture, finds people, faces, vehicles, flags and other things, and makes a catalogue in which every entry shows the thing, the file it came from and the moment it appears. You can then:

- **Check what was found.** Filter by video or kind, open an entry to see the whole frame and the video around it, mark a label as right or wrong, or give it your own label.
- **Add what the tool missed.** Stop a video, draw a box, and say what it is. The entry works like any other, look-alikes and exports included, and is marked as added by hand. You can also add videos without searching them and catalogue them entirely by hand.
- **Correct the grouping.** Merge entries that show the same thing in one video, or open an entry and take out an appearance that does not belong. Each appearance keeps its own frame and box, so a merge can be undone.
- **Search again.** Look for something else in a video that is already in the catalogue. New finds are added and nothing you did is changed.
- **Follow subjects.** Say that entries from any of your videos show the same person, vehicle, place or symbol. The subject's page shows where it appears in each video and which other subjects are on screen at the same time, and can list look-alikes that may belong to it.
- **Find look-alikes.** Pick one entry and order the whole catalogue, across all videos, by how much it looks like it.
- **Build collections.** Gather entries from any video, put them in order, and write notes on each one.
- **Make contact sheets.** Export a collection as A4 pages (PNG, 300 dots per inch) or as a web page to print or save as PDF. Every picture carries its source file, its time and whether a person has checked it.
- **Take the material with you.** Download a ZIP with the pictures, the full frames and a table (`items.csv`), or a `.videologue` file that opens in this tool on another computer.

Videos are read in the browser and never uploaded. The catalogue is saved in the browser's own storage (IndexedDB) until you delete it. The videos themselves are not saved.

## What the results mean, and what they do not

- **Labels are suggestions.** The models give things the wrong name and miss things, above all when they are small, blurred, partly hidden or in the dark.
- **Nothing found does not mean nothing there.** The tool looks at one picture every half second unless you change that, so anything briefer can be missed.
- **Scores are not probabilities.** They only rank guesses from the same model.
- **One entry is not always one thing.** The tool follows a thing by its place in the picture and can switch from one person to another when they cross. It also groups later appearances that look alike. The opposite happens more often: one person listed several times. The grouping is set to prefer that mistake, because a duplicate is visible and a hidden second person is not.
- **Faces are found, not recognised.** Nothing here identifies anyone. A subject is a person's own decision that several pictures show the same thing, and is only as good as that decision. "On screen at the same time" compares the times of the sightings and says nothing about whether people know each other.
- **A search again can list something twice.** A find counts as already known only if it is the same kind of thing, in the same place, at the same moments. Otherwise it is listed, because a duplicate is visible and a hidden second person is not. Finer intervals find new, separate sightings of the same things.
- **A mark can be lost in a merge.** If the merged entries were not all marked the same way, the result counts as not checked. If any of them was an unvalidated lead, so is the result.
- **Times count from the start of the file.** They say nothing about when the events took place.

## The example

[`../learn/?videologue`](../learn/) goes step by step through three short films and one question: which cars leave this car park? `samples/car-park-1.mp4` to `car-park-3.mp4` are 7 seconds long each and have no sound. The second begins 3 minutes and 13 seconds after the first, the third 1 minute and 38 seconds after that.

**Material.** The films are from [MEVA](https://mevadata.org/) (Multiview Extended Video with Activities), which Kitware Inc. recorded for IARPA to test programs that read surveillance video, licence [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The people in it are about 100 actors who [agreed to be filmed](https://arxiv.org/abs/2012.00914). They were cut from a [ten-minute selection of MEVA recordings](https://huggingface.co/datasets/Jordan8717/agentic-vbench-meva-activity-ledgers) (`meva_activity_montage.mp4`, from 60.4, 433.3 and 591.6 seconds), made smaller (from 1920 to 1280 pixels wide) and saved again. No face and no license plate can be read in them. One camera turns from view to view and comes back to this car park.

**What comes out.** Counted by eye, film 1 shows ten cars and an orange lift, film 2 the same ten cars, one of them driving out of the picture, and four people, and film 3 seven cars.

| Lowest score | Film 1 | Film 2 | Film 3 |
|---|---|---|---|
| 0.40, as set at the start | 7 of 10 cars | 8 of 10 cars, 16 entries for the four people | 6 of 7 cars |
| 0.25, as in the example | 10 of 10 cars | 10 of 10 cars, 19 entries for the four people | 7 of 7 cars |

The cars that are missing at 0.40 are dark and score 0.26 to 0.32 in film 1. At 0.25 the tool still loses the dark red one in film 2, from 3.5 to 6 seconds, although it does not move. Compared with the light silver car of film 1, the same car in the same place in film 2 scores 0.91, a different silver car beside it 0.76 to 0.81, and the same car seen from the side in film 3 only 0.63. So a different car comes before the right one. That is why the example lets a person choose.

**What is not known.** These are bright, steady pictures from one camera on one day. 0.25 is right for them and says nothing about other footage. That the car driving in film 3 is the one whose place is empty was decided by eye. The full recording supports it: the car stands there until the camera turns away, and is backing out when it turns back.

**What the example brings along.** `samples/answers.json` holds what the larger detector (D-FINE M) and the model that compares pictures said about these three films, so that nobody has to download 150 MB for the example. `node videologue/tests/record.cjs` makes the file by running the tool with its real models, on the processor instead of the graphics card, and then checks that the films give the same catalogue with the answers alone, for seven settings of the lowest score. The page reads the file only with `?learn` in its address, and uses it only for these three files, which it knows by their SHA-256. Everything else is worked out while the example runs. With `?learn` the catalogue is kept apart, in a database called `videologue-learn`.

## Weapons and victims: unvalidated leads

These detectors have not been validated on footage from investigations. They are off by default, their results carry an "Unvalidated lead" mark in the catalogue, the table and the contact sheets, and the mark stays until a person has checked the entry.

We ran one rough check in December 2026 on 749 photographs from the Open Images V7 validation set: 249 labelled as showing a firearm or other weapon, 250 showing people without one, and 250 showing neither. It asks only whether the detector reported something anywhere in the picture, not whether the box was in the right place. Some pictures without a label may still show a weapon.

| Detector, at the score used | Weapon pictures noticed | False alarms, people | False alarms, no people |
|---|---|---|---|
| Possible firearms: D-FINE M, class "Gun", 0.20 | 67% | 4.8% | 0.4% |
| Earlier Lab model (`war-c2yrn_detector.tflite`), any weapon label, 0.50 | 31% | 3.2% | 5.6% |
| The same model, label "victim", 0.50 | not measured | 5.2% | 1.6% |
| Not used any more: `weapon_detector.tflite`, 0.50 | 63% | 20.0% | 24.8% |

Expect worse on real footage. These are clear photographs, and published tests show weapon detectors losing much of their accuracy on footage they were not trained on: in the [CCTV-Gun benchmark](https://arxiv.org/html/2303.10703v3), models that reached 43 to 57 average precision on one CCTV set fell to between 4 and 12 when trained on other sets. How often the "victim" label misses real victims is unknown. The training data of the Lab's model is not documented here; its label list mixes several naming schemes ("Pistol" and "pistol", "Long guns" and "long gun"), which suggests merged data sets.

The YOLO26 and RF-DETR options of the earlier version are gone because their labels were wrong. The files were general COCO models, but the page renamed their first classes to weapon names, so an ordinary person would have been reported as a "pistol" or "handgun" and most other things as a "victim". **Any result made with those two options should be thrown away.**

## Models and servers contacted

| What | Model | Licence | Download | When |
|---|---|---|---|---|
| Things | [D-FINE](https://github.com/Peterande/D-FINE) M, Objects365 (`onnx-community/dfine_m_obj365-ONNX` at `f78e6984`) with WebGPU, or S in 8-bit (`dfine_s_obj365-ONNX` at `a61e4cdf`) without | Apache-2.0 code; see below | 79 or 11 MB | first video |
| Look-alikes | [DINOv2 small with registers](https://huggingface.co/facebook/dinov2-with-registers-small) (`onnx-community/dinov2-with-registers-small` at `ec7abea1`) | Apache-2.0 | 44 or 24 MB | first video |
| Faces | [YuNet](https://huggingface.co/opencv/face_detection_yunet) 2023mar, in `models/yunet/` | MIT | 0.2 MB, from this site | if chosen |
| Things you describe | [Grounding DINO tiny](https://huggingface.co/IDEA-Research/grounding-dino-tiny) (`onnx-community/grounding-dino-tiny-ONNX` at `ff690b0a`) | Apache-2.0 | 360 or 204 MB | if chosen |
| Earlier weapon and victim model | `exported_model 2/war-c2yrn_detector.tflite`, run with MediaPipe Tasks Vision 1.5.0 | The Lab's own; MediaPipe is Apache-2.0 | 11 MB from this site, 14 MB from jsDelivr | if chosen |

Models come from Hugging Face, and transformers.js 4.3.2 and its runtime (about 27 MB) from jsDelivr. They are fetched when a video is searched for the first time, not when the page opens, so a catalogue can be read, sorted and extended by hand without a connection. The browser caches them. No other server is contacted.

The D-FINE weights were trained on [Objects365](https://www.objects365.org/download.html), whose terms allow academic use only, and the authors of D-FINE warn that these weights should not be assumed to be cleared for commercial use.

Two things to know before changing a model:

- **Do not use the fp16 files of D-FINE with WebGPU.** They run without an error and find nothing. The fp32 files work.
- **SigLIP 2, which the image and video search tool uses, cannot tell people apart here.** On our test clip, crops of different people scored 0.92 to 0.98 and crops of the same person 0.96 to 0.98. DINOv2 gave 0.32 to 0.78 and 0.48 to 0.82, which leaves room for a threshold.

## How it works

- `index.html` holds the markup and layout; colours, type and components come from `../shared/toolkit.css`.
- `app.js` reads the videos, runs the models, stores the catalogue and draws the views and exports.
- `core.js` holds the parts that need no page: following boxes, noticing cuts, merging and splitting entries, comparing a repeat search with the catalogue, reading YuNet's output, times, the table and the ZIP file.
- `tests/core.test.mjs` checks `core.js`: `node --test tools/videologue/tests/core.test.mjs` from the repository root.
- `samples/` holds the films of the example and what the models said about them, made by `tests/record.cjs`. The steps are in `../learn/steps/videologue.js`.

## Running it

Serve the repository root with any static server and open `/tools/videologue/`:

```
python3 -m http.server 8000
```

It needs a recent Chrome, Edge, Firefox or Safari and has been tested in Chromium only. With WebGPU, a 12-second clip took about 6 seconds with the default choices on the development Mac. Without it, expect a few seconds for every picture, and about 12 seconds more for each thing you describe.

## Known limits

- The browser must be able to play the video. Convert other formats to MP4 (H.264) first.
- The SHA-256 of a video is recorded only for files up to 512 MB, because the browser has to hold the whole file to compute it.
- Reading runs on the page's main thread, so the page can feel slow while it works, especially without WebGPU.
- A ZIP holds at most 4 GB.
- Every appearance keeps its own frame, so long videos with many repeats take more browser storage than before.
- Catalogues from before December 2026 open as they are, but only the best appearance of each entry has a frame. The others cannot be opened or taken out, and a search again may list them a second time.
- Collection files are now version 2. This version also opens version 1 files, but older copies of the tool cannot open the new ones.
- `*.onnx` and `*.tflite` are in the repository's `.gitignore`. `models/yunet/onnx/model.onnx` and `exported_model 2/war-c2yrn_detector.tflite` are needed, so add them with `git add -f`.
- These older files are kept but not used: `weapon_detector.tflite`, `exported_model copy/`, `models/yolo26/`, `models/rf-detr-seg/`, and the `float_ckpt` and `metadata.json` files in `exported_model 2/`.

## With the rest of the kit

The open entry, the ticked ones, the open collection or subject, or everything in view can be saved to the kit's [case file](../case/README.md), with the picture, the time in the video, your note and the subject's name.
