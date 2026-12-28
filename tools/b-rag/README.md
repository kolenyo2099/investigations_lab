# B-RAG

B-RAG searches your own documents inside the browser. You add PDF, DOCX, TXT, Markdown or HTML files, and then:

- **Ask a question** finds the passages that match it, in any of about 100 languages. If you want, a small language model writes an answer from those passages, citing each one.
- **Find every mention** lists and counts every place where a word, name or number appears, per document.

## The example

In 1942 the United States took some 120,000 people of Japanese ancestry from their homes and held them in camps. The example searches six official papers about it. “Learn it step by step” leads through everything in the tool itself: adding the papers, checking how they were read, asking in one's own words and in another language, reading a passage in its document, finding every mention of a name in all its spellings, leaving a document out, what to do when nothing is found, and what a written answer is worth. It lives in [`../learn/`](../learn/README.md).

| File in `samples/` | What it is | Printed original |
|---|---|---|
| `1942-executive-order-9066.txt` | Order of President Roosevelt, 19 February 1942, whole | [National Archives](https://www.archives.gov/milestone-documents/executive-order-9066), 7 Fed. Reg. 1407 |
| `1944-korematsu-v-united-states.txt` | Judgment of the Supreme Court, 18 December 1944, all five opinions, without footnotes | [Library of Congress](https://www.loc.gov/item/usrep323214/), 323 U.S. 214 |
| `1949-acheson-v-murakami.txt` | Judgment of a Court of Appeals, 26 August 1949, parts A and B of the opinion, without footnotes | 176 F.2d 953, text from the [Caselaw Access Project](https://static.case.law/f2d/176/cases/0953-01.json) |
| `1976-proclamation-4417.txt` | Proclamation of President Ford, “An American Promise”, 19 February 1976, whole | [American Presidency Project](https://www.presidency.ucsb.edu/documents/proclamation-4417-american-promise) |
| `1988-civil-liberties-act.txt` | Public Law 100-383, sections 1 and 2 and title I, as they stand in the United States Code, title 50, sections 4201, 4202 and 4211 to 4220 | [Cornell Law School](https://www.law.cornell.edu/uscode/text/50/4211), 102 Stat. 903 |
| `2022-day-of-remembrance.txt` | Proclamation 10341 of President Biden, 18 February 2022, whole | [Federal Register](https://www.govinfo.gov/content/pkg/FR-2022-02-24/pdf/2022-04103.pdf), 87 FR 10677 |

**Licence.** Works of the United States government are in the public domain. The Caselaw Access Project gives its texts of the two judgments free under CC0.

**How exact the texts are.** They are transcripts and machine readings, taken from public collections and not from the printed pages. The order was compared in five copies, the proclamation of 1976 in two, and the judgment of 1944 word by word with a second reading, which led to about 35 corrections. The judgment of 1949 exists here in one reading only. A fraction that could not be read stands in it as “1[?] square miles”. For a quotation the printed original counts.

**What comes out.** “What did prisoners earn in a month?” finds “the prison wage of $12 a month to the unskilled and $16 to those skilled”, in which the word “earn” does not appear. “DeWitt” is found 12 times in one paper, with “De Witt” 15 times in two. The papers give four numbers for the people who were taken away: 112,000 (1944), 110,000 (1949), over one hundred thousand (1976) and some 120,000 (2022). The tool can't tell which one is right. Asked how many people were removed, the answer model wrote one sentence, nearly word for word from the proclamation of 1976. It left out the number of 2022, which was in a passage it had been given.

**What comes with it.** The search model is a download of 165 MB and the answer model of 1.8 GB. So that nobody needs them for the example, `samples/papers.json` holds what the two models made of these texts and questions. `tests/record.cjs` makes it by running the tool itself; nothing in it is edited, and the page says so where it shows the answer. The page uses it only with `?learn` and only for exactly the same text. Any other text or question goes to the models as usual. The example has a library of its own (`lmp_rag_learn`) and does not touch yours.

The second example on the start page, a field report about a flooded district, is invented.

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

A passage is shown and given to the model only if it passes a relevance test. Either its similarity reaches the threshold (0.40, adjustable under More options), or it contains most of the question's distinctive words, weighted by how rare they are in the library. Words found in more than half the passages don't count as distinctive, words found in none count as missing, and a question needs at least two distinctive words for this second route. If no passage passes, the tool says so, shows the closest ones, and does not ask the model.

The model also gets up to 300 characters of the text around each passage. You can leave documents out of the search under Library.

Libraries made with the earlier search model are converted from the text already stored, the first time you search. Files that are deleted and added again also get exact counts and column names.

### How well it finds them

`tests/quality.mjs` asks 80 public questions (XQuAD, 240 short encyclopedia passages) in each of four settings, through the same code as the page. Measured on 27 December 2026:

| Questions, passages | Right passage among those given to the model | Questions about another subject that still got passages |
|---|---|---|
| English, English | 79 of 80 (before: 79) | 4 of 80 (before: 17) |
| Spanish, Spanish | 80 (80) | 8 (62) |
| Arabic, Arabic | 77 (78) | 4 (52) |
| English, Arabic | 62 (12) | 4 (0) |

"Before" is multilingual-e5-small with a threshold of 0.80. In the last setting the right passage is among the five most similar for 78 of 80 questions, so lowering the threshold helps when you ask in another language than the documents.

Real files are messier than this test. Of 32 questions about the six papers of the example, in everyday words, 16 brought the right passage. For 14 nothing counted as relevant, but in 12 of these the right passage was among the closest, which the page then shows. Of 16 questions about other subjects, none got passages.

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
    node tests/record.cjs                # makes samples/papers.json for the example; see the top of the file
