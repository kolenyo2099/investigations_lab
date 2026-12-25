# Text Reader

Reads printed text in photos, screenshots and scanned PDFs, beside the picture, so a person can check and correct it. The text can then go to the Translator, B-RAG or a case.

It runs [Tesseract](https://github.com/tesseract-ocr/tesseract) (Apache-2.0) through [tesseract.js](https://github.com/naptha/tesseract.js) 6.0.1 in the browser. The page downloads the reader (about 4 MB) and one file per language (about 1 to 13 MB, once) from jsDelivr. PDFs are drawn with PDF.js. Files are never uploaded, and nothing is kept after the tab closes.

Limits: printed text only; blurred, curved, slanted or decorated text comes out wrong or not at all; columns and tables may be read in the wrong order; the reader can be sure and wrong. Words below 70 out of 100 on its own confidence scale are marked on the picture. That is a hint about where to look first, not a measure of accuracy.
