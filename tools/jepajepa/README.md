# Jepa! Jepa!, image and video search

A browser tool for investigators who need to sort and search a large pile of photos and video. You add images, videos or a whole folder, and the tool keeps them as one collection.

- **Search** from the bar at the top, with words ("a white truck on a dirt road") or with a picture you choose, paste or drop on the bar. Every picture and video frame is ranked by how well it fits. Results can be listed by video in time order, and an object detector can check the top ones and draw boxes.
- **Groups** puts look-alike pictures together, one row per group, so you can skim a few thousand quickly.
- **All pictures** shows everything in the order it was added, and **Map** lays the collection out by likeness.
- **Shortlist** holds the pictures you starred or wrote a note on.

Frames that follow one another in a video and look nearly the same (0.93 or more on the model's scale) are stacked as one picture, with a count. Nothing is hidden: the viewer steps through every frame, and stacking can be switched off.

Opening a picture shows the frames around that moment and the most similar pictures from elsewhere. The arrow keys move through the current view and K keeps a picture. A moment can be watched in its video while the file is open in this visit; add the video again after that, and it is not read a second time.

Files are read in the browser and never uploaded. The collection is saved in the browser's private storage (OPFS) and can be downloaded as a `.jjcollection` file and opened on another computer.

## What the results mean, and what they do not

- A **group** means the model sees the pictures as visually alike: the same scene, angle, colours or layout. It is not a finding. Pictures of the same thing can land in different groups, and the number of groups is a choice you make.
- A **search** always returns a ranking of the whole collection. The similarity number only compares items within that one search; it is not a confidence or a probability.
- **No match does not mean absence.** The model can miss things that are small, cropped, mirrored, re-filmed, covered by text or seen from another angle, and video is only sampled every so many seconds. The object detector misses things too. Check the material before concluding that something is not there.

The interface says all of this where the results appear.

## Models and servers contacted

| What | Model | Licence | Download | When |
|---|---|---|---|---|
| Pictures | [SigLIP 2 base, patch 16, 224 px](https://huggingface.co/google/siglip2-base-patch16-224), vision tower, 8-bit (`onnx-community/siglip2-base-patch16-224-ONNX` at commit `ba1f3b08`) | Apache-2.0 | about 95 MB | first time files are added |
| Descriptions | The same model's text tower, 8-bit, plus its tokenizer | Apache-2.0 | about 318 MB | first description search |
| Detector | [Grounding DINO tiny](https://huggingface.co/IDEA-Research/grounding-dino-tiny) (`onnx-community/grounding-dino-tiny-ONNX` at commit `ff690b0a`), fp16 on WebGPU or 8-bit on the processor | Apache-2.0 | about 360 MB or 204 MB | first "Check with the object detector" |

The models come from Hugging Face; the transformers.js library and the ONNX runtime's WebAssembly file (about 27 MB) come from the jsDelivr CDN. The browser caches all of them, so after the first use the tool works offline. No other server is contacted; the fonts are self-hosted in `../shared/fonts/`.

SigLIP 2 replaced CLIP ViT-B/32 because it is markedly better at matching descriptions to pictures and its text tower is multilingual. The cost is size: its text tower carries a 256,000-word vocabulary, which is why it is downloaded only when you first search by description. The earlier I-JEPA mode was removed: its 634 MB weights were the largest file in the repository, it had no text search and it was the weakest at finding the same scene.

## How it works

- `index.html` holds the markup and the tool's own layout CSS; colours, type and components come from `../shared/toolkit.css`.
- `app.js` reads files, runs the model with [transformers.js](https://github.com/huggingface/transformers.js) 4.3.2 (loaded from jsDelivr at that exact version), stores the collection and draws the views. It uses WebGPU when the browser has it and the processor otherwise.
- `worker.js` groups the collection (spherical k-means with a fixed seed) and lays out the map with [UMAP](https://github.com/PAIR-code/umap-js) 1.4.0 (vendored), off the main thread. The same collection gives the same groups and map every time.
- Each picture becomes a 768-number vector, stored as 8-bit integers. Searches compare the query with every item in the collection; there is no approximate index, so nothing is skipped.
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
- The map lays out at most 4,000 evenly spaced items; the other views include every item. Pictures on it are pushed apart and spread to fill the space, so distances are rough.
- Removing an item does not shrink the thumbnail file until the collection is deleted.
- Collections made by the earlier version (CLIP or I-JEPA) cannot be searched with the new model. The tool offers to remove them; the files have to be added again.

## With the rest of the kit

Any picture can be put on a shortlist with a note. The shortlist has its own view, downloads as a page, and is what gets saved to the kit's [case file](../case/README.md).
