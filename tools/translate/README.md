# Translate

Translate pasted text, PDFs and Word documents in the browser. The text is never uploaded: a translation model runs inside the page, in a web worker. Part of the Investigations Lab toolkit.

## How it works

1. **Bring in.** Paste text, drop a PDF or `.docx` file, open the example, or test the tool in one of 160 languages. PDFs are read with pdf.js and Word files with mammoth, both in the browser. Scanned PDFs have no text layer and cannot be read; run them through the [Text Reader](../ocr/README.md) first.
2. **Check.** The tool reports the length of the text and its script, and sets the source language from the script where it can (Arabic, Cyrillic, Devanagari and so on). Latin script is shared by many languages, so the source language has to be set by hand. The model starts loading on this screen. When either language has little training data, a note says that the translation needs checking with a speaker.
3. **Translation.** Source and translation sit side by side. The source can be edited and translated again, the translation can be corrected. Above the translation stands the source of the sentence that the cursor is in, its numbers in digits that everyone can read, and what is odd about the sentence. **Next to check** leads from one odd sentence to the next.

### What counts as odd

- **The model was unsure.** For each sentence NLLB gives a number from 0 to 100, the mean chance that it gave to what it wrote. Sentences below 50 are on the list. The line was drawn after a trial, see below. TranslateGemma gives no such number.
- **The numbers differ.** Every number of the source has to be in the translation and the other way round. Digits of all scripts count, and in English also numbers written as words.
- **A term is missing** that the person has put under “Names and terms”. A click on a word above the translation, or on the first and the last word of a term, puts it there without typing.
- **Nothing came out, or the model got stuck** and repeated itself.

A sentence that a person has corrected is off the list for the first two reasons. The model can also be sure and wrong. In the example, a signature came out as “Millions of gold” with 59 of 100.

The trial: 104 articles of the Universal Declaration of Human Rights in Burmese, Amharic, Khmer, Somali, Southern Pashto, Haitian Creole, Swahili, Hausa, Uyghur, Arabic, Ukrainian and Spanish, each translated to English and compared with the official wording (chrF, 100 is the same text). An article counts as sure as its least sure sentence.

| How sure | below 40 | 40 to 49 | 50 to 59 | 60 to 69 | 70 and more |
|---|---|---|---|---|---|
| Articles | 9 | 12 | 17 | 29 | 37 |
| Likeness to the official wording, mean | 40 | 38 | 51 | 60 | 82 |

Of the 21 articles below 50, nearly every one had something wrong in it. Above, some still had: “No one can be arbitrarily deprived of his king” was 60.

### How the text is given to NLLB

One sentence at a time, because the model learned from single sentences and leaves things out of longer texts. The browser finds the end of a sentence; `text.js` puts back together what it cuts too often, such as after a Burmese comma, an initial or the number of a section.

- The number or letter of a section, such as “3.” or “(b)”, is kept and not translated. If the model is unsure of the sentence, it gets a second try with the number, and the surer result counts.
- A heading, a date or a signature has no full stop, and the model often invents something for it. So it gets one, and a line in capitals is written in small letters first. The title of the Declaration was tried in 55 languages: it came out right or nearly right in 45 of them instead of 35, and in 13 instead of 4 of the 18 that write it in capitals.
- Digits of other scripts are given as 0 to 9.
- When the model repeats itself, it is stopped.

TranslateGemma translates groups of sentences of up to about 600 tokens, as they are. A part that fails twice is left in the output, marked “untranslated”.

## Models

| Model | Languages | Download | Runs on | Licence |
|---|---|---|---|---|
| `Xenova/nllb-200-distilled-600M` (default) | about 200 | about 912 MB (8-bit) | WASM, any current browser | CC-BY-NC-4.0, non-commercial use only |
| `onnx-community/translategemma-text-4b-it-ONNX` | 55 language variants | about 3.1 GB (4-bit) | WebGPU only | Gemma Terms of Use |

The model is chosen under "More options" on the check screen. Both are downloaded once from Hugging Face and kept in the browser's cache. If the download fails, the check screen says so and offers to try again. If a kept file is broken, only the files of this model are cleared; the other tools keep their models in the same cache.

Machine translation drops clauses, reverses negation and gets names and numbers wrong, more often for languages with little training data. Do not rely on it for evidence without a human translator.

## The example

`../learn/?translate` goes through a law step by step: the People’s Military Service Law of Myanmar, of 4 November 2010. The military began to call people up with it in February 2024 ([UN](https://news.un.org/en/story/2024/02/1146802), [PBS](https://www.pbs.org/newshour/world/myanmar-says-newly-activated-conscription-law-will-draft-5000-people-a-month-some-think-of-fleeing)). First the example tests the tool in Burmese with a text whose English wording is known.

| File in `samples/` | What it is |
|---|---|
| `military-service-law-2010.docx` | The beginning, parts of sections 1 to 4 and 24, and the signature of the law in Burmese. “…” stands where something is left out. From the [Burmese Wikipedia](https://my.wikipedia.org/?curid=47710), version of 1 November 2023, CC BY-SA 4.0, shortened and saved as a Word document. |
| `udhr.json` | Articles 5, 9, 13, 17 and 20 of the Universal Declaration of Human Rights in 160 languages. The texts are those of the [UN Human Rights Office](https://www.ohchr.org/en/human-rights/universal-declaration/universal-declaration-human-rights/about-universal-declaration-human-rights-translation-project), which does not vouch for every translation, from the [collection of the Unicode Consortium](https://github.com/unicode-org/udhr). |
| `recorded.json` | What this tool and NLLB wrote for the two texts, unchanged, with how sure the model was. |

The model is 900 MB, so the example does not download it. With `?learn`, `replay.js` takes the place of `worker.js` and sends the recorded sentences, faster than the model wrote them (it took one minute for the articles and three for the law). The example keeps its settings apart from those of the person and clears them each time.

What comes out: of the 8 sentences of the Declaration, 3 are below 50, and 2 of these say something else than the original. Of the 20 sentences of the law, 8 are below 50. The number and the date of the law become a sentence about India and one about the Bible, and the heading of a chapter becomes a Bible verse. The ages and years in the sections are right. The model writes “civil service” for military service in the title and four more sentences. It is sure enough of most of them that nothing warns you, until the term is put under “Names and terms”. The first line, “Union of Myanmar”, becomes “The Federal Republic of Myanmar” with 51 of 100. Nothing marks that, so the example names it as something that only a speaker of the language would notice.

What is not known: the translation of the sections was compared with English reports about the law ([overview](https://en.wikipedia.org/wiki/People%27s_Military_Service_Law)), not checked by someone who reads Burmese. The end of the chapter heading stays open, and so do the rank and the office under the signature.

## Privacy

- Text and documents stay in the browser.
- The page contacts jsDelivr (transformers.js 4.3.2, pdf.js 6.2.108, mammoth 1.12.1, all pinned exactly) and Hugging Face (model weights).
- Translation history is **off** by default. When the user turns it on, translations are stored unencrypted in the browser's `localStorage` (key `hrc_translate_history`, last 50). Turning it off, or "Clear history", deletes them. The chosen model is also remembered.

## Files

- `index.html`: the three screens. Styles come from `../shared/toolkit.css` plus `styles.css`.
- `app.js`: file reading, script detection, screens, what is odd about a sentence, and history.
- `text.js`: sentences, numbers and headings, for the page and the worker.
- `worker.js`: loads the model with transformers.js and translates in parts.
- `replay.js`: stands in for `worker.js` in the step-by-step example.
- `languages.json`, `gemma-languages.json`: language codes for each model.
- `samples/`: see above.

## Run locally

The worker is an ES module, so the page must be served over HTTP. From the repository root:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000/translate/.

## Known limits

- The low-resource note uses a rough split: NLLB languages outside about 40 well-resourced ones, and about a dozen TranslateGemma languages, count as low-resource.
- Multi-column PDFs come out in pdf.js reading order, which may mix the columns.
- Language detection only looks at the script, not the language.

## Licence

The code in this folder is MIT-licensed. The models keep their own licences, listed above.

## With the rest of the kit

A translation can be corrected directly and marked as checked by someone who speaks the language; the side-by-side download says both. Names and terms: the model cannot be told to follow a glossary, so the tool looks for each term afterwards and says which are missing. The match is on plain text, so an inflected form counts as missing. The list is kept in the open [case file](../case/README.md), or else until the tab closes.
