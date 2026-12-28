# HRC Transcribe

Transcribes interviews, hearings and video evidence with OpenAI's Whisper, running in the browser. The recording is read on the device and never uploaded. The page contacts two servers: cdn.jsdelivr.net for the transcription library (transformers.js 4.3.2) and the MP4 reader (mp4box 0.5.2), and huggingface.co for the model weights. Both are cached by the browser after the first run, so later runs work offline.

This replaces the earlier `transcriber/` (Whisper tiny/base/small on the main thread) and `HRC transcribe v2/`. The model selector from the old tool lives under More options on the Check screen.

## Use

Serve the `tools` folder over HTTP and open `/transcribe/`. A `file://` page cannot start the module worker.

```
python3 -m http.server 8803 --bind 127.0.0.1
```

The flow has three screens. On **File** you drop a recording or open the example. **Check** shows the length, how the file will be read, whether a GPU is used and whether the model still needs downloading, and lets you set the language and timestamps. **Transcript** shows the text as it arrives, with clickable timestamps that play the recording from that point.

Once the transcript is finished, a person goes through it:

- Words that the model was unsure of are marked. **Next to check** goes from one line with a mark to the next and plays it. **Play this line** plays it again, **Slower** at 0.7 times the speed.
- A click on a marked word selects it, so that the right one can be typed at once. Every line can be corrected. **This line is right** takes the marks off a line that needs no correction.
- Enter says that a line is right, goes to the next one and plays it. That is the quickest way through a whole recording.
- A speaker's name goes on the line where a turn begins.

The text downloads as TXT, SRT and VTT. Each file begins with the model, the date, the language, the SHA-256 of the recording, how many lines a person has corrected or confirmed, and how many still have words that the model was unsure of.

## Models

| Model | Download with WebGPU (fp16, q4f16 for turbo) | Download on the CPU | Use |
|---|---|---|---|
| `onnx-community/whisper-large-v3-turbo_timestamped` (default) | 564 MB | 865 MB | Most accurate across 99 languages; use for testimony |
| `onnx-community/whisper-small_timestamped` | 486 MB | 223 MB | Faster, weaker outside major languages |
| `onnx-community/whisper-base_timestamped` | 146 MB | 72 MB | Low-memory machines |
| `onnx-community/whisper-tiny_timestamped` | 77 MB | 40 MB | Rough English drafts only |

WebGPU is used only when the adapter supports `shader-f16`, because the fp16 and q4f16 weights need it. Otherwise everything runs on the CPU through WebAssembly, on one processor core. There the encoder, the part that listens, is the one in 4 bits, and the decoder, the part that writes, the one in 8 bits. Both were in 8 bits before.

## How the recording is cut

Whisper hears 30 seconds at a time. `speechPieces()` in `audio-extractor.js` cuts the recording into pieces of 12 to 29 seconds, each time in the quietest 0.3 seconds, which is nearly always a pause. Before, the pieces were exactly 30 seconds long and overlapped, so words were cut in two, and the library had to guess how the pieces fit together.

Whisper sometimes stops early or leaves out a sentence, and nothing in its text shows that. So the page looks for stretches of 4 seconds and more that have sound but no words, and lets the model hear each of them again on its own. If nothing comes of it then either, the transcript says “[no words recognized]” at that time.

If the model falls into a loop and writes the same words again and again, `sure.js` stops it, and the rest of the piece is heard again.

## How sure the model was

For every piece of a word, Whisper chooses from about 50,000. `sure.js` listens in and notes the chance that the model gave to what it then wrote. A word is as sure as its least sure piece. Words below 50 of 100 are marked, and so is a line that repeats the one before, because a model in a loop is sure of itself.

The trial: five recordings of one to two minutes, compared with the right wording, in a browser on the CPU. The table has the wrong words for every 100 words. Words left out and words made up count too, so it can be more than 100.

| Recording | tiny | base | small | large-v3-turbo |
|---|---|---|---|---|
| English, the speech of the example | 9 | 6 | 4 | 2 |
| The same speech with three other voices behind it | 44 | 13 | 6 | 5 |
| Ukrainian, sentences read aloud | 79 | 53 | 30 | 15 |
| Arabic, sentences read aloud | 68 | 51 | 33 | 18 |
| Swahili, sentences read aloud, some very quiet | 105 | 97 | 71 | 32 |
| Marked words that were wrong, of 100 | 83 | 76 | 69 | 67 |
| Lines with a wrong word that had a mark, of 100 | 95 | 97 | 85 | 63 |

So the marks find most mistakes of the small models. The default model makes fewer, but more of them have no mark: 15 of its 41 lines with a wrong word. That is why the page says that the model can also be sure and wrong. Before the changes to the cutting and to the encoder, the smallest model got 122 of the 181 words of the speech wrong, now 16.

The sentences in Ukrainian, Arabic and Swahili are from [FLEURS](https://huggingface.co/datasets/google/fleurs), CC BY 4.0. They are not part of the kit.

## How it avoids invented text

Whisper writes fluent sentences over silence. Before a stretch of two minutes is cut into pieces, `gateSilence()` in `audio-extractor.js` measures energy in 30 ms frames, sets a threshold from the noise floor of that stretch (at least -50 dBFS, 10 dB over the quietest tenth, and no more than 20 dB below the loudest tenth), and keeps only the louder parts, padded by 0.3 s and merged across gaps shorter than 1 s. Timestamps are mapped back to the original recording. You can turn this off under More options.

Quiet speech is not silence, for example when somebody sits far from the microphone. The level of speech goes up and down within nearly every second, that of steady noise does not. So the parts under -50 dBFS are looked at once more, second by second, and kept where most seconds do that, down to -66 dBFS. Before, they were cut as silence: 56 of 128 seconds of a test recording in Swahili with three very quiet passages, and 82 of 84 seconds of the speech in the example when it was made 35 dB quieter. Now it is 8 and 5 seconds, which are pauses.

It is an energy gate, not a trained voice detector, so music, generators, crowd noise, or quiet sounds that come and go, such as steps, pass through and can still produce invented text. In a test with 50 seconds of quiet background sounds between two passages of speech, the smallest model wrote “Oh” and “Hmm” there, and Whisper small “Thank you for watching!”. All these lines were marked, because the model was unsure or repeated itself. Every export starts with "Machine transcript: check quotes against the audio."

## The example

`../learn/?transcribe` goes through a speech step by step. A member of the European Parliament speaks for 84 seconds in the debate on the crackdown on protests in Iran, on 18 December 2019. The smallest model writes a draft. The person listens where it was unsure, takes the default model, corrects what is left, names the speakers and saves the result.

| File in `samples/` | What it is |
|---|---|
| `speech-2019-12-18.m4a` | The whole speech, and before it the chair who calls the speaker. © European Union, 2019, source: European Parliament. From the [VoxPopuli](https://huggingface.co/datasets/facebook/voxpopuli) collection, CC0, where it is cut into six pieces (`20191218-0900-PLENARY-en_20191218-20:59:25`, 0 to 5). They were joined and saved as M4A (AAC, 64 kbit/s). |
| `recorded.json` | What this tool wrote for the speech with the smallest and with the default model, unchanged, with how sure the model was of each word. |

The smallest model, 40 MB, is downloaded and runs in the example. If it does not load, the recorded text takes its place, and the example says so. The default model would be 865 MB, so with `?learn` the tool takes the recorded text for this one recording. The model needed 8 minutes for it on one processor core. With `?learn` the tool always uses the CPU, so that everyone sees the same text.

What comes out. The smallest model gets 16 of 181 words wrong: “Mr. International” for “Mr President, Amnesty International”, “to host him” for “to oust him”, “Nazanens Agari Rakhlif on Trump-Tapcharges” for “Nazanin Zaghari-Ratcliffe on trumped-up charges”. It marks these. It does not mark “dissent in opposition” for “dissent and opposition”, because it was sure of it. The default model gets 4 of 181 wrong. It leaves out “Mr President” and one “the”, and writes “Zagarai Ratcliffe”, the only words that it marks.

The speaker says that over 300 people were killed and over 7,000 arrested. [Amnesty International](https://www.amnesty.org/en/latest/news/2019/12/iran-thousands-arbitrarily-detained-and-at-risk-of-torture-in-chilling-post-protest-crackdown/) counted at least 304 killed by 16 December 2019, the [UN Human Rights Office](https://news.un.org/en/story/2019/12/1052911) at least 7,000 arrested by 6 December.

What is not known: the full name of the speaker. The chair says “Mrs Ward”, and the collection has only a number for the speaker. The wording to compare with is the one in the collection, with two changes: the words of the chair were added, and “over 7 activists” became “over 7,000”, which is what all four models heard. The official record of the sitting was not compared.

## Memory and long files

- MP4, M4A and MOV files are demuxed with mp4box.js and decoded with WebCodecs two minutes at a time, so decoded audio is never held in full. The encoded audio track is still read into memory, which is tens of MB per hour.
- Everything else, and MP4 in browsers without WebCodecs, is decoded whole with `decodeAudioData`. That holds the file plus about 230 MB per hour of audio. The Check screen estimates the memory needed and warns above an hour or 1.5 GB. To transcribe a long WAV or MP3, convert it first, for example `ffmpeg -i in.wav -c:a aac -b:a 64k out.m4a`.
- If streaming fails, the tool falls back to whole-file decoding and says so in the result.

## Limits

- transformers.js does not detect the spoken language, so it must be chosen. It defaults to English, and other speech left on English comes out garbled or roughly translated.
- Speakers are not identified. A person can name them.
- Speed varies a lot. With a fast GPU the default model runs faster than real time; on the CPU it takes four to six times the recording's length.
- How sure the model was is known for timestamps by phrase, the default, not for timestamps by word.

## Files

- `index.html`: the page. It uses `../shared/toolkit.css` for the look.
- `transcriber-worker.js`: loads transformers.js and runs Whisper in a module worker.
- `sure.js`: how sure the model was of each word, and where the words stand in the lines. It also stops loops.
- `audio-extractor.js`: streaming and whole-file decoding, the silence gate, and the cutting in pauses.
- `audio-extractor.test.mjs`, `sure.test.mjs`: checks of the silence gate, the cutting and the certainty. Run them with `node audio-extractor.test.mjs` and `node sure.test.mjs`.
- `samples/`: the example, see above.
- `sample.m4a`: the former example, an 18-second computer voice. The page does not use it any more.

## With the rest of the kit

The whole transcript, single lines or a selected quote can be saved to the kit's [case file](../case/README.md), with the time in the recording, the speaker's name, and whether a person has corrected or confirmed it. Corrections are not kept after the tab closes unless you download or save them.
