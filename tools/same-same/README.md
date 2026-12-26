# Same Same

Same Same compares videos, photos and sound recordings inside the browser. It answers two questions:

- **Which files are copies of one recording, and what was changed?** Trimmed, cut, cropped, mirrored, sped up, covered, or with other sound.
- **Which recordings were made at the same moment?** It lines them up by their sound, plays them in step, and once you know the real time in one of them, it gives the time in the others.

It does not say whether something is real or which copy came first. Every match is a lead until a person has listened or looked and said it is right.

## How it works

`engine.js` holds the matching and needs neither a page nor a library.

- **By sound.** Sound is brought to 8,000 samples a second and split into 32 bands from 200 to 3,800 Hz. For each band only sudden rises are kept, 100 times a second, and no single rise may count for more than a set amount. One recording is slid along the other at every shift. The strength of a match is how far the best shift stands above the average one, in standard deviations. Matches are reported from 7.
- **Cuts.** A copy is followed through the longer file. Where the shift changes and stays changed, something was cut out or put in.
- **By picture, when sound gives nothing.** Each video is reduced to one number ten times a second: how much the picture changed. Two copies share that rhythm even when cropped or mirrored. Speeds from 0.75 to 1.35 are tried.
- **Copy or other camera?** `picture-worker.js` compares four moments. Points found in both pictures (AKAZE) have to agree on one shift and size, and the whole shared area has to look alike too. Without that second check, two cameras in one room can pass as copies.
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

All of this was indoors. Crowds outdoors, and steady cameras with no sound, are untested.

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
```

The sample is drawn by `samples/make.py`. Nothing in it was filmed, and its true answers are known, so the second test checks against them.

`vendor/mediabunny.min.mjs` is [Mediabunny](https://mediabunny.dev) 1.66.8 (MPL-2.0).
