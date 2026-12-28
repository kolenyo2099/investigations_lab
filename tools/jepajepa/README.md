# Jepa! Jepa!, image and video search

A browser tool for investigators who need to sort and search a large pile of photos and video. You add images, videos or a whole folder, and the tool keeps them as one collection.

- **Search** from the bar at the top, with words ("a white truck on a dirt road") or with a picture you choose, paste or drop on the bar. Every picture and video frame is ranked by how well it fits. Results can be listed by video in time order, and an object detector can check the top ones and draw boxes. It looks for each word on its own, so the words of a box are named: a box for “person” says nothing about the vest.
- **Groups** puts look-alike pictures together, one row per group, so you can skim a few thousand quickly.
- **All pictures** shows everything in the order it was added, and **Map** lays the collection out by likeness.
- **Shortlist** holds the pictures you starred or wrote a note on.

Frames that follow one another in a video are stacked as one picture, with a count, while they look nearly the same to the model (0.93 or more on its scale) and still show the same scene. For the scene, each frame is laid over the one before as a small gray picture. The model alone cannot tell, because all scenes of an old black-and-white film are alike to it. Nothing is hidden: the viewer steps through every frame, and stacking can be switched off.

Opening a picture shows the frames around that moment and the most similar pictures from elsewhere. After a search with a picture, that picture stands beside the result, so that the details can be compared. The arrow keys move through the current view and K keeps a picture. A moment can be watched in its video while the file is open in this visit; add the video again after that, and it is not read a second time.

Files are read in the browser and never uploaded. The collection is saved in the browser's private storage (OPFS) and can be downloaded as a `.jjcollection` file and opened on another computer.

## The example

Twelve photos of damaged hospitals in three Ukrainian towns, and a newsreel from 1956. “Learn it step by step” leads through everything in the tool itself: adding photos and a film, what a group is worth, the map, finding the original of a gray copy, what a search with a picture misses, searching with words, checking the boxes of the object detector, finding a moment in the film, the shortlist and saving. It lives in [`../learn/`](../learn/README.md).

| File in `samples/` | Photo on Wikimedia Commons | Taken | By | Licence |
|---|---|---|---|---|
| `chernihiv-heart.jpg` | [Chernihiv cardiology hospital 1](https://commons.wikimedia.org/wiki/File:Chernihiv_cardiology_hospital_1.jpg) | 10 April 2022 | Star61 | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| `chernihiv-regional.jpg` | [Chernihiv regional hospital](https://commons.wikimedia.org/wiki/File:Chernihiv_regional_hospital.jpg) | 11 April 2022 | Star61 | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| `chernihiv-dental-1.jpg` | [Зруйнована дитяча поліклініка у Чернігові](https://commons.wikimedia.org/wiki/File:%D0%97%D1%80%D1%83%D0%B9%D0%BD%D0%BE%D0%B2%D0%B0%D0%BD%D0%B0_%D0%B4%D0%B8%D1%82%D1%8F%D1%87%D0%B0_%D0%BF%D0%BE%D0%BB%D1%96%D0%BA%D0%BB%D1%96%D0%BD%D1%96%D0%BA%D0%B0_%D1%83_%D0%A7%D0%B5%D1%80%D0%BD%D1%96%D0%B3%D0%BE%D0%B2%D1%96.jpg) | 3 April 2022 | Star61 | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| `chernihiv-dental-2.jpg` | [Зруйнована дитяча стоматполіклініка](https://commons.wikimedia.org/wiki/File:%D0%97%D1%80%D1%83%D0%B9%D0%BD%D0%BE%D0%B2%D0%B0%D0%BD%D0%B0_%D0%B4%D0%B8%D1%82%D1%8F%D1%87%D0%B0_%D1%81%D1%82%D0%BE%D0%BC%D0%B0%D1%82%D0%BF%D0%BE%D0%BB%D1%96%D0%BA%D0%BB%D1%96%D0%BD%D1%96%D0%BA%D0%B0.jpg) | 3 April 2022 | Star61 | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| `balakliia-1.jpg` | [Balakliia Central District Hospital after fighting (2022-11-12) 01](https://commons.wikimedia.org/wiki/File:Balakliia_Central_District_Hospital_after_fighting_%282022-11-12%29_01.jpg) | 12 November 2022 | Kharkiv Regional State Administration | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `balakliia-2.jpg` | [Balakliia Central District Hospital after fighting (2022-11-12) 02](https://commons.wikimedia.org/wiki/File:Balakliia_Central_District_Hospital_after_fighting_%282022-11-12%29_02.jpg) | 12 November 2022 | Kharkiv Regional State Administration | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `balakliia-3.jpg` | [Balakliia Central District Hospital after fighting (2022-11-12) 03](https://commons.wikimedia.org/wiki/File:Balakliia_Central_District_Hospital_after_fighting_%282022-11-12%29_03.jpg) | 12 November 2022 | Kharkiv Regional State Administration | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `balakliia-4.jpg` | [Balakliia Central District Hospital after fighting (2022-11-12) 10](https://commons.wikimedia.org/wiki/File:Balakliia_Central_District_Hospital_after_fighting_%282022-11-12%29_10.jpg) | 12 November 2022 | Kharkiv Regional State Administration | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `izium-1.jpg` | [Izium Central City Hospital after Russian shelling (2023-06-04) 01](https://commons.wikimedia.org/wiki/File:Izium_Central_City_Hospital_after_Russian_shelling_%282023-06-04%29_01.jpg) | 4 June 2023 | Дмитро Зубков (Dmytro Zubkov) / Kharkiv Regional State Administration | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `izium-2.jpg` | [Izium Central City Hospital after Russian shelling (2023-06-04) 02](https://commons.wikimedia.org/wiki/File:Izium_Central_City_Hospital_after_Russian_shelling_%282023-06-04%29_02.jpg) | 4 June 2023 | Дмитро Зубков (Dmytro Zubkov) / Kharkiv Regional State Administration | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `izium-3.jpg` | [Izium Central City Hospital after Russian shelling (2023-06-04) 03](https://commons.wikimedia.org/wiki/File:Izium_Central_City_Hospital_after_Russian_shelling_%282023-06-04%29_03.jpg) | 4 June 2023 | Дмитро Зубков (Dmytro Zubkov) / Kharkiv Regional State Administration | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `izium-4.jpg` | [Izium Central City Hospital after Russian shelling (2023-07-11) 01](https://commons.wikimedia.org/wiki/File:Izium_Central_City_Hospital_after_Russian_shelling_%282023-07-11%29_01.jpg) | 11 July 2023 | Kharkiv Regional State Administration | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |

**The film** is [“France Digs In for Total Algerian War”](https://commons.wikimedia.org/wiki/File:1956-05-21_France_Digs_in_For_Total_War_in_Algeria.ogv), Universal Newsreel, 21 May 1956, in the public domain. The example takes the 22 seconds that already lie in [`../same-same/samples/`](../same-same/README.md).

**What was changed.** The photos were made smaller. `posted-again.jpg` was made for this example from the photo of the regional hospital: a part of it, gray, 360 pixels wide and saved with low quality, as pictures are after they were passed on. It stands under the same licence as the photo.

**What comes out.** Four groups at first: all twelve photos in one, the film in the other three. With six groups the four photos of Balakliia are alone, and another group mixes Chernihiv with Izium. The search with the gray copy brings the original first, with 0.84. The next picture, another hospital, has 0.83. The search with the entrance of the dental clinic brings the other side of the same building only ninth. “Yellow vest” brings the two photos with yellow vests first (0.039 and 0.031), then soldiers in the black-and-white film (0.030). The object detector drew a box in 14 of the 20 best pictures, and only these two show a yellow vest. It gave a yellow cloth 0.80, as much as a real vest. “Soldiers” brings both scenes with soldiers first, then the title of the film, which only speaks of war.

**What is not known.** Places, days and causes are those that the authors give with their photos. They were not checked here. That two photos show the two sides of one dental clinic comes from their file details, which name the same place 76 seconds apart, and from their descriptions. The tool does not find it.

**What comes with it.** The models are downloads of 95, 318 and 205 MB. So that nobody needs them for the example, `samples/known.json` holds what they made of these photos, this film, the gray copy and the two searches, and the boxes of the detector. `tests/record.cjs` makes it by running the tool itself; nothing in it is edited, and the tool says so after the files were added. The page uses it only with `?learn`, and only for exactly the same file or the same words. Everything else goes to the models as usual. Groups, map and rankings are worked out in the browser each time. The example keeps its collection in a folder of its own (`jepajepa-learn`), which is emptied at every start, and does not touch yours.

## What the results mean, and what they do not

- A **group** means the model sees the pictures as visually alike: the same scene, angle, colors or layout. It is not a finding. Pictures of the same thing can land in different groups, and the number of groups is a choice you make.
- A **search** always returns a ranking of the whole collection. The similarity number only compares items within that one search; it is not a confidence or a probability.
- **No match does not mean absence.** The model can miss things that are small, cropped, mirrored, re-filmed, covered by text or seen from another angle, and video is only sampled every so many seconds. The object detector misses things too. Check the material before concluding that something is not there.

The interface says all of this where the results appear.

## Models and servers contacted

| What | Model | Licence | Download | When |
|---|---|---|---|---|
| Pictures | [SigLIP 2 base, patch 16, 224 px](https://huggingface.co/google/siglip2-base-patch16-224), vision tower, 8-bit (`onnx-community/siglip2-base-patch16-224-ONNX` at commit `ba1f3b08`) | Apache-2.0 | about 95 MB | first time files are added |
| Descriptions | The same model's text tower, 8-bit, plus its tokenizer | Apache-2.0 | about 318 MB | first description search |
| Detector | [Grounding DINO tiny](https://huggingface.co/IDEA-Research/grounding-dino-tiny) (`onnx-community/grounding-dino-tiny-ONNX` at commit `ff690b0a`), fp16 on WebGPU or 8-bit on the processor | Apache-2.0 | about 361 MB or 205 MB | first "Check with the object detector" |

The models come from Hugging Face; the transformers.js library and the ONNX runtime's WebAssembly file (about 27 MB) come from the jsDelivr CDN. The browser caches all of them, so after the first use the tool works offline. No other server is contacted; the fonts are self-hosted in `../shared/fonts/`.

SigLIP 2 replaced CLIP ViT-B/32 because it is markedly better at matching descriptions to pictures and its text tower is multilingual. The cost is size: its text tower carries a 256,000-word vocabulary, which is why it is downloaded only when you first search by description. The earlier I-JEPA mode was removed: its 634 MB weights were the largest file in the repository, it had no text search and it was the weakest at finding the same scene.

## How it works

- `index.html` holds the markup and the tool's own layout CSS; colors, type and components come from `../shared/toolkit.css`.
- `app.js` reads files, runs the model with [transformers.js](https://github.com/huggingface/transformers.js) 4.3.2 (loaded from jsDelivr at that exact version), stores the collection and draws the views. It uses WebGPU when the browser has it and the processor otherwise.
- `worker.js` groups the collection (spherical k-means with a fixed seed) and lays out the map with [UMAP](https://github.com/PAIR-code/umap-js) 1.4.0 (vendored), off the main thread. The same collection gives the same groups and map every time.
- Each picture becomes a 768-number vector, stored as 8-bit integers. On the processor the model reads one picture at a time, so a picture always gets the same numbers. On a graphics card it reads eight at once, which is faster. In an 8-bit model, pictures that are read together can change each other's numbers a little: with four at a time on the processor, the same picture reached only 0.98 to 0.99 with itself. Searches compare the query with every item in the collection; there is no approximate index, so nothing is skipped.
- Videos are sampled at a fixed interval (one frame a second by default, at most 600 frames per video; change it under "How video is read"). Each sampled frame becomes its own item with its time.
- Full-size images and frames are kept in the browser's storage so they open at full size and can be checked by the detector. A collection file holds only thumbnails and vectors.

## Running it

Serve the repository root with any static server and open `/jepajepa/`:

```
python3 -m http.server 8000
```

It needs a recent Chrome, Edge, Firefox or Safari. WebGPU makes adding files several times faster but is not required.

## Known limits

- Adding files runs on the page's main thread, so the page can feel slow while a large folder is read, especially without WebGPU.
- A search with a picture compares whole pictures. A small part of a photo, or a building seen from its other side, can come far down in the ranking.
- The map lays out at most 4,000 evenly spaced items; the other views include every item. Pictures on it are pushed apart and spread to fill the space, so distances are rough.
- Removing an item does not shrink the thumbnail file until the collection is deleted.
- Collections made by the earlier version (CLIP or I-JEPA) cannot be searched with the new model. The tool offers to remove them; the files have to be added again.

## With the rest of the kit

Any picture can be put on a shortlist with a note. The shortlist has its own view, downloads as a page, and is what gets saved to the kit's [case file](../case/README.md).
