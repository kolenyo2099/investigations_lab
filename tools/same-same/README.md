# Same Same

Same Same compares videos, photos and sound recordings inside the browser. It answers two questions:

- **Which files are copies of one recording, and what was changed?** Trimmed, cut, cropped, mirrored, sped up, covered, or with other sound.
- **Which recordings were made at the same moment?** It lines them up by their sound, plays them in step, and once you know the real time in one of them, it gives the time in the others.

It does not say whether something is real or which copy came first. Every match is a lead until a person has listened or looked and said it is right.

## The example

A film is posted again and again: cropped to the shape of a phone, mirrored, with a caption, with other music. The example asks which of four files belong together and what was changed. “Learn it step by step” leads through everything in the tool itself: opening the files, checking each match by ear and by eye, refusing one, lining up two cameras, noting a moment and saving. It lives in [`../learn/`](../learn/README.md), and its numbers are worked out there and then.

- **The newsreel** is “France Digs In for Total Algerian War”, Universal Newsreel, 21 May 1956, in the public domain ([source page](https://commons.wikimedia.org/wiki/File:1956-05-21_France_Digs_in_For_Total_War_in_Algeria.ogv)). `newsreel-1956.mp4` is 22 of its 74 seconds, made smaller. It ends before the scene in which men are searched and guarded. The film tells the war as it was told in the United States in 1956. Who filmed the scenes, where and on which days is not known here.
- **The two copies** were made for the example from a part in which nobody can be seen. `posted-with-caption.mp4` is the middle of the picture with a red bar on top, `posted-mirrored.mp4` is mirrored, 1.15 times as fast and has other music.
- **The street** is Rue de Châteaudun in Paris, filmed by madlag on 10 June 2012, [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) ([source page](https://commons.wikimedia.org/wiki/File:Rue_de_Ch%C3%A2teaudun,_Paris_June_2012.ogv)). `street-same-voice.mp4` is 16 seconds of it, made smaller, with the voice of the newsreel in place of its own silent track. It shows how the same sound on two unrelated films misleads the tool.
- **The two cameras** at one event, `drawn-near.mp4` and `drawn-far.mp4`, are drawn, and the example says so. No free recordings of one event by several people were found. In a drawing the right answer is known: the far camera starts 3.20 s after the near one and stands 100 m farther from the bang.

The tool finds that the street and the newsreel share their sound (strength 37.9) and leaves it to a person to refuse the match. It finds both copies: of the first, 42% of the picture is left and its red bar is marked. For the second, with no sound to go by, it says 1.17 times as fast. The two cameras are lined up at 2.90 s by their sound, and 0.3 s are added by eye, with the flash. `samples/newsreel.py` cuts the films and makes the copies, `samples/make.py cameras` draws the two cameras.

## How it works

`engine.js` holds the matching and needs neither a page nor a library.

- **By sound.** Sound is brought to 8,000 samples a second and split into 32 bands from 200 to 3,800 Hz. For each band only sudden rises are kept, 100 times a second, and no single rise may count for more than a set amount. One recording is slid along the other at every shift. The strength of a match is how far the best shift stands above the average one, in standard deviations. Matches are reported from 7.
- **Cuts.** A copy is followed through the longer file. Where the shift changes and stays changed, something was cut out or put in.
- **By picture, when sound gives nothing.** Each video is reduced to one number ten times a second: how much the picture changed. Two copies share that rhythm even when cropped or mirrored. Speeds from 0.75 to 1.35 are tried. Everything that stands out by at least 4, and the best match of each file from 3, goes on to the next check.
- **Copy or other camera?** `picture-worker.js` compares four moments. Points found in both pictures (AKAZE) have to agree on one shift and size, and the whole shared area has to look alike too. Without that second check, two cameras in one room can pass as copies. And what gets lighter or darker from one of the four moments to the next has to do so in both. Without that third check, two clips that one fixed camera made at different times can pass as copies.
- **What was added or covered.** The copy is laid over the fuller picture and its brightness is fitted. Blocks that still differ, or that lost their detail, are marked.
- **Playing in step.** All videos follow one clock. Small drifts are corrected by playing slightly faster or slower, larger ones by a jump.

Files are read piece by piece and never leave the device. There is no AI model. OpenCV (10 MB, shared with Geolocator) is loaded only when pictures are compared.

## How well it works

Measured on [EgoLife](https://huggingface.co/datasets/lmms-lab/EgoLife) recordings (six people wearing cameras in one house) and on altered copies made from them. These numbers come from tests during development; the recordings are not in this repository.

| Test | Result |
| --- | --- |
| Pairs of cameras at one moment, 10 to 20 s clips | 115 of 120 found, none at a wrong time |
| Pairs of clips that do not overlap | None of 702 matched; the highest strength was 6.1 |
| 20 s clips within a 28-minute recording | 20 of 20 found |
| Music on one of the clips, as loud as the scene | 41 of 45 found |
| Music ten times stronger (10 dB) / a hundred times (20 dB) | 21 of 45 / 2 of 45 |
| **The same song on two unrelated clips** | **45 of 45 matched, wrongly** |
| Altered videos / altered photos | 8 of 8 / 5 of 5 recognised, other cameras never |
| Silent copies of 7 and 12 s (cropped, mirrored, other speed) of a 20 s film | 11 of 16 recognised |
| Silent clips of one fixed camera at different times, 16 pairs whose pictures change alike | None called a copy |

The last two rows were measured on the two films of the example, outdoors, and all others indoors. Crowds outdoors are untested. If hardly anything moves in a silent clip, the third check has nothing to go by, and two clips of a fixed camera can still pass as copies.

## What it cannot do

- Say exactly how much was covered. The share is rough: a black bar over a dark floor counts only in part (17% of the picture was reported as 8%), and strong compression can add a few blocks. Look at the marked areas.
- Tell apart two unrelated clips that carry the same song or voice-over. That is why it asks you to listen.
- Correct for distance. Sound needs about 0.3 seconds for 100 metres. Use *Shift by hand* and something visible, such as a flash.
- Recognise a copy that zooms or moves within the picture, or that was turned.
- Call a sound-only file a copy. It is lined up like any other recording.
- Read formats the browser cannot. HEVC video from phones depends on the computer.

## Tests

```
node --test tests/engine.test.mjs        # the matching
node tests/e2e.cjs                       # the whole tool on the sample; needs Playwright and a local server
node ../learn/tests/learn.e2e.cjs same-same   # the example, step by step
```

The sample is drawn by `samples/make.py`. Nothing in it was filmed, and its true answers are known, so the second test checks against them.

`vendor/mediabunny.min.mjs` is [Mediabunny](https://mediabunny.dev) 1.66.8 (MPL-2.0).
