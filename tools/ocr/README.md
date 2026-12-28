# Text Reader

Reads printed text in photos, screenshots and scanned PDFs, beside the picture, so a person can check and correct it. The text can then go to the Translator, B-RAG or a case.

It runs [Tesseract](https://github.com/tesseract-ocr/tesseract) (Apache-2.0) through [tesseract.js](https://github.com/naptha/tesseract.js) 6.0.1 in the browser. The page downloads the reader (about 4 MB) and one file per language (about 1 to 13 MB, once) from jsDelivr. PDFs are drawn with PDF.js. Files are never uploaded, and nothing is kept after the tab closes.

Text and picture stay together: a strip above the text shows the line of the picture where the cursor is, a click on a word in the picture finds it in the text, and “Next marked word” leads from one doubtful word to the next. Several parts of a page can be read one after the other and added to the same text, also from the picture turned another way.

If the reader is unsure of more than a quarter of the words, the tool reads a cleaned copy too (the grain smoothed, the background evened out) and, if the picture is small, one twice the size. It keeps the reading with the most sure and the fewest unsure words, and says so. On the second page of the example the share of right words rose from 64% to 84%, and in six small screenshots of the kit the number of words that the reader was sure of rose from about 400 to about 1,200. It costs time, but only where the first reading is poor.

Limits: printed text only; blurred, curved, slanted or decorated text comes out wrong or not at all; columns and tables may be read in the wrong order; the reader can be sure and wrong. Words below 70 out of 100 on its own confidence scale are marked on the picture. That is a hint about where to look first, not a measure of accuracy.

## The example

`learn/?ocr` leads through the tool with a real document: the letter that John J. Muccio, US ambassador in Korea, wrote to Dean Rusk at the State Department on 26 July 1950. It reports what American and Korean officials had decided the evening before about refugees who come near the American lines. The Associated Press [reported on it in 2006](https://www.post-gazette.com/news/nation/2006/05/30/u-s-policy-condoned-shootings/stories/200605300135), after the historian Sahr Conway-Lanz had found it in the National Archives.

| File in `samples/` | What it is |
| --- | --- |
| `letter-1950-page-1.png`, `letter-1950-page-2.png` | The two pages, from Wikimedia Commons: [page 1](https://commons.wikimedia.org/wiki/File:No_Gun_Ri_06a_-_Muccio_letter_26_July_-_Decision_to_shoot_refugees.png), [page 2](https://commons.wikimedia.org/wiki/File:No_Gun_Ri_06b_-_Muccio_letter_26_July_-_Decision_to_shoot_refugees.png). Author: US Embassy, South Korea. Public domain, as a work of the US government. Made smaller, to 1920 pixels across and four shades of grey. Nothing else was changed. |
| `letter-1950-read.json` | What the tool itself read in the four boxes of the example, unchanged. Only people who jump to a later part get it. Everyone else sees the reading happen. |

What comes out: 269 words on the first page, 49 of them marked as unsure. Under the stamps the reader writes “dhan@il” for “warning” and “Hired” for “fired”. It also writes “agerts” for “agents” and is 91 of 100 sure of it, so nothing marks that mistake. The file number at the edge, 795.00/7-2650, comes out as “795 . 06 / 7 - 25”. On the second page the hour of the curfew, 9 p.m., becomes a “¢”.

What is not known: a stamp covers the word between “Director” and “National Police”, so it is written as [of]. The last figures of the file number are nearly black. They are read as 2650 because the State Department put the date behind the slash (7-26-50), as in [795.00/6–2650](https://history.state.gov/historicaldocuments/frus1950v07/d87) for a telegram of 26 June 1950. The handwritten notes are not read at all. The letter says what was decided. What happened afterwards has to be shown from other sources.
