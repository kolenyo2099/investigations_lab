# EmbedScape

EmbedScape takes a mixed pile of material (posts, documents, photos, recordings, video), links the items that are about the same thing, and draws the network. It works across languages and across media. Use it to find your way in a collection: which things belong together, what stands alone, and where a photo, a post and a recording meet. To search only pictures and video frame by frame, use Jepa! Jepa! (`../jepajepa/`).

## What it reads

Drop files or a whole folder, of any mix. More files can be added on the Check screen.

| Material | What becomes a point |
|---|---|
| CSV, TSV, Excel (every sheet), Zeeschuimer NDJSON (Twitter/X, TikTok, Instagram) | each row with text; the text, name and link columns are guessed and can be changed |
| Plain text, Markdown, PDF | each passage of up to about 1,200 characters |
| Scanned PDF pages | each page, read as a picture |
| Photos (JPEG, PNG, WebP, GIF, AVIF, BMP) | each photo |
| Sound | every 30 seconds; parts with no sound at all are left out and named |
| Video | every 20 seconds of picture (four frames), and every 30 seconds of its sound |

Texts that repeat word for word, and identical photo files, become one point that lists its copies, so copies cannot pass for a group. The Check screen says what was read, what was left out and why.

## How it works

1. **Vectors.** [EmbeddingGemma 2](https://huggingface.co/google/embeddinggemma-2) (Google DeepMind, Apache 2.0; `onnx-community/embeddinggemma-2-ONNX` at commit `daa72c5`, 4-bit) turns every text, picture, sound clip and video part into 256 numbers in one shared space. Only the parts a collection needs are downloaded.
2. **Form is taken out.** Such models put photos near photos and Arabic near Arabic, whatever they are about. EmbedScape subtracts from each vector the average of its medium, and for texts the average of its language (a rough guess from the writing system and common words).
3. **Links.** Two items are linked when each is among the other's ten closest *of that medium*, and they are closer than pairs get by chance. Chance is measured, not assumed: the tool makes copies of the collection with the same spread but no structure, and takes the similarity at which those copies give at most a tenth as many links as the real collection. Each pair of media has its own limit. If the collection falls into separate parts, chance is measured within the parts.
4. **Groups.** Communities (Louvain) are looked for 20 times, each time on a random 80% of the items. Links whose two ends stayed together in at least 80% of the reruns make the groups. The number of groups is never chosen, and items can be in none.
5. **Drawing.** UMAP lays out the links, filled up with each item's closest neighbours. The page says what share of each item's closest neighbours the drawing keeps next to it. The lines are the evidence, the distances are not.
6. **Search** ranks each medium separately, because a text always scores higher against a text than against a photo of the same thing.

A medium with fewer than 10 items cannot be compared with chance. Its items are shown and can be searched, but get no links.

The method is in `graph.js`, with tests: `node --test tools/embedscape/tests/graph.test.mjs`.

## What was tested

Quality was measured with the same model files outside the browser, on public data with known answers: photos with captions in English, Arabic and Spanish ([XM3600](https://huggingface.co/datasets/floschne/xm3600)), speech with its transcript ([SIB-Fleurs](https://huggingface.co/datasets/WueNLP/sib-fleurs)) and news sentences sorted by topic ([SIB-200](https://huggingface.co/datasets/Davlan/sib200)). These are small samples, and the settings were chosen on them, so expect somewhat worse on other material.

| Test | Result |
|---|---|
| Collections without structure (56 made-up sets for separate parts; tests of links and groups) | no separate parts, no links, no groups |
| Photo and its caption, in a mix of 340 items | linked in 100 of 120 cases; in 10 of 120 without step 2 |
| Speech and its written sentence, same mix | linked in 126 of 154 |
| Speech and text in the browser itself (12 short recordings, 36 texts) | 17 links, all correct |
| All links across media, same mix | 226 of 292 join an exact pair; others join, for example, a photo and the caption of a similar one |
| News in five languages, no translations | 86 to 88% of links join the same topic; 39 to 41% without step 2, when nearly all links stayed within one language |
| The bundled sample (208 sentences, 4 topics, 4 languages) | 8 groups, each on one topic and in all four languages |

## Limits

- **A link is a similarity, not a finding.** It does not mean that two items share a source, or that one is about the other. Up to about one link in ten may be chance, by the tool's own count.
- **Missing links prove nothing.** In a very varied collection most items stay without links. In the five-language news test, 24 links came out of 204 sentences.
- **A graphics card matters.** Photos, sound and video use it through WebGPU (recent Chrome or Edge). Without one, Chrome and Edge use up to four processor threads. On a test machine with four processor cores, the 208 sample sentences then took 34 seconds, a photo about 4 seconds, a sound clip about 3 and a video part about 30. Browsers that do not allow the threads use one and take two to three times as long. The results are the same. Without a graphics card pictures are also read more coarsely. No real graphics card was available for testing: with a software stand-in, texts were read, but photos and sound were too slow to finish.
- Speech is compared by what the model hears, without a transcript. For the words themselves use HRC Transcribe, and add the transcript here.
- Every item is compared with every other. That took about 10 seconds for 4,000 items and grows with the square of the number.
- The language guess is rough. Small languages count with the other texts, so their items may still cluster by language.

## Privacy and network

Files are read in the browser and never uploaded. The tool contacts jsDelivr for program code (PapaParse 5.4.1, deck.gl 9.4.1, transformers.js 4.3.2, pdf.js 6.2.108 when a PDF is opened, mp4box 0.5.2 for the sound of MP4 files), cdn.sheetjs.com for SheetJS 0.20.3 when an Excel file is opened, and Hugging Face for the model: 207 MB for text, 109 MB more for photos or video, 189 MB more for sound, once. Without a graphics card, two small files that describe the model's wiring come from `sjenit/embeddinggemma-2-ONNX-wasm` at commit `ab555af`, because browsers cannot run two of the original operations on the processor. The weights are the original ones.

A saved map holds the full texts and small copies of the pictures, but not the files, so sound and video cannot be played from it. Handle it like the source material.

## Older maps

A map saved with the earlier, text-only version opens with its texts and tags, and has to be built again: vectors from two models cannot be compared.

## Files

`index.html` (three screens), `app.js` (reading, checks, map, search, tags, saving), `engine/` and `model.js` (the model; `engine/sw.js` lets a hidden frame use several threads, and stores nothing), `graph.js` (the method), `network.js` (runs the method and the drawing off the page), `style.css`, `sample-multilingual.csv`. Sound is decoded with `../transcribe/audio-extractor.js`, and UMAP is in `../jepajepa/vendor/`.

## With the rest of the kit

The items and the links download as spreadsheets. The open, selected or tagged items, or the search results, can be saved to the kit's [case file](../case/README.md), with their time or page.
