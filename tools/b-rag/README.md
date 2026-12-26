# B-RAG

B-RAG searches your own documents inside the browser. You add PDF, DOCX, TXT, Markdown or HTML files, and then:

- **Ask a question** finds the passages that match it, in any of about 100 languages. If you want, a small language model writes an answer from those passages, citing each one.
- **Find every mention** lists and counts every place where a word, name or number appears, per document.

## How documents are prepared

`prep.js` holds this step, and `node --test tests/core.test.mjs` checks it.

- **PDF.** Lines are rebuilt from pdf.js text positions. Running headers, footers and page numbers that repeat across pages are dropped, including the date, title and URL a browser prints on saved web pages. Words hyphenated across a line break are rejoined, and paragraphs come from the vertical gaps between lines. Lines set in a larger font become section headings, and a paragraph can continue across a page break.
- **Word, HTML, text and Markdown.** Paragraphs, headings, list items and table cells are kept apart instead of being run together. Short unpunctuated lines that open a paragraph count as headings.
- **Tables.** Each row is kept whole, and the names of the columns go with every passage that holds rows of that table. This works for Word, HTML and Markdown, not for PDF.
- **Passages.** Passages are about 1,000 characters by default. They end on sentence boundaries (`Intl.Segmenter`, so this works in any language), start afresh at each heading and repeat the last sentence or two of the previous passage.
- **What gets embedded.** Each passage is embedded with its document name, section heading and column names in front, so a passage that never names its subject can still be found.
- **Duplicates.** A file whose contents are already in the library is skipped.

## How passages are found

Each question is scored against every passage in two ways: embedding similarity and BM25 keyword matching. The two rankings are merged by reciprocal rank fusion. Keyword matching catches exact names, numbers, plates and case codes, which small embedding models often blur.

A passage is shown and given to the model only if it passes a relevance test. Either its similarity reaches the threshold (0.42, adjustable under More options), or it contains most of the question's distinctive words, weighted by how rare they are in the library. Words found in more than half the passages don't count as distinctive, and a question needs at least two distinctive words for this second route. If no passage passes, the tool says so, shows the closest ones, and does not ask the model.

The model also gets up to 300 characters of the text around each passage. You can leave documents out of the search under Library.

Libraries made with the earlier search model are converted from the text already stored, the first time you search. Files that are deleted and added again also get exact counts and column names.

### How well it finds them

`tests/quality.mjs` asks 80 public questions (XQuAD, 240 short encyclopedia passages) in each of four settings, through the same code as the page. Measured on 26 December 2026:

| Questions, passages | Right passage among those given to the model | Questions about another subject that still got passages |
|---|---|---|
| English, English | 78 of 80 (before: 79) | 4 of 80 (before: 17) |
| Spanish, Spanish | 79 (80) | 5 (62) |
| Arabic, Arabic | 76 (78) | 6 (52) |
| English, Arabic | 57 (12) | 2 (0) |

"Before" is multilingual-e5-small with a threshold of 0.80. The new threshold was chosen on the English and Spanish questions. In the last setting the right passage is among the five most similar for 78 of 80 questions, so lowering the threshold helps when you ask in another language than the documents. Real files are messier than this test, so expect lower numbers.

## How answers are checked

`check.js` compares each sentence of an answer with the passages it cites: numbers, names (words with a capital inside a sentence) and quotes. It lists what is not there, sentences that cite nothing, and citations of passages the model never got. It compares words only. It cannot tell whether a sentence means what its passage says, whether the answer is complete, or whether the document is right. Names are not compared when the passage is in another script, and not in text where most words have capitals, such as German.

## How mentions are counted

Capitals, accents, hyphens and other punctuation make no difference. Sentences repeated between passages count once, and headings count too. Repeated page headers and footers, page numbers and scanned pages are not part of the text, so they are not counted. Spellings must be given: it finds the words you write, not other names for the same person.

## What happens to your files

Files are read in the browser and never uploaded. Passages and their embeddings are stored in this browser's IndexedDB (database `lmp_rag_db`), unencrypted, until you choose "Delete all local data" on the Check screen. The page contacts two servers: jsDelivr, for the code libraries, and Hugging Face, for the model files. The browser caches both after the first download.

## Models

| Role | Model | Licence | Download | Revision |
|---|---|---|---|---|
| Search | `hotchpotch/bekko-embedding-v1-a8m`, about 100 languages | MIT | 130 MB, and 34 MB for its word list | `c721113` |
| Answers (default) | `onnx-community/granite-4.0-1b-ONNX-web` (IBM Granite 4.0 1B instruct, 12 languages) | Apache 2.0 | 1.78 GB (q4, on WebGPU or WASM) | `d65b1a4` |
| Answers (optional) | Chrome's built-in model (Gemini Nano) through the Prompt API | Chrome's terms | Managed by Chrome | Not visible to the page |

Libraries: transformers.js 4.3.2, pdf.js 4.10.38 and mammoth 1.8.0, all from jsDelivr with exact versions. Model revisions are pinned in `app.js`.

The q4f16 file of this revision is smaller (1.25 GB) but produces only exclamation marks on WebGPU, so the tool uses q4.

Chrome's built-in model is offered only when `LanguageModel` reports it as available, and only as a faster alternative. The page cannot tell which version of the model Chrome runs, and every answer says which model wrote it.

## Limits

- Small models can be wrong even when they cite a source. Open each cited passage before relying on it.
- Scanned PDFs have no text layer. Their pages are reported on the Check screen; run OCR first. Tables in PDF files lose their column names.
- Every search scans every passage, and the whole library is held in memory. That is fine for some thousands of passages and slow beyond about 20,000.
- An answer rests on a few passages, so it can leave things out. Use Find every mention to count or list.
- Without WebGPU, Granite runs on the processor through WASM and takes much longer to answer.

## Run locally

Serve the repository root, because the page loads `../shared/toolkit.css`:

```bash
cd "apps production v1"
python3 -m http.server 8000
# open http://localhost:8000/b-rag/
```

## With the rest of the kit

Every search of a visit can be downloaded with its passages, its answer and what the check found. The list is kept in memory only. The passages, with their pages, can be saved to the kit's [case file](../case/README.md). Scanned PDFs need the [Text Reader](../ocr/README.md) first.

## Tests

    node --test tests/core.test.mjs      # reading, searching, counting, checking
    node tests/b-rag.e2e.cjs             # in a real browser; see the top of the file
    node tests/quality.mjs               # the table above; see the top of the file
