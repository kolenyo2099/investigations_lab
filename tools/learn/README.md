# Learn it step by step

`learn/?standpoint` opens the real tool in a frame, with a guide beside it that leads through one example from beginning to end. A yellow ring shows what to press, and a short text says why. People do each step themselves, have it done for them, or press “Play” and watch. While the guide runs, only what the step is about reacts, so nobody gets lost. Each part can be opened on its own: `learn/?standpoint#5` starts with the fifth. `learn/` without a tool lists all examples.

Nothing is filmed: the steps use the tool as a person would, so what they show is what the tool does today. Where a model would be a large download, the example brings along what that model made of its material, unchanged, and the step says so.

| File | What it is |
| --- | --- |
| `examples.js` | The tools that have an example. The Lab page, the kit's home page and the strip above each tool take their links from it. |
| `steps/<tool>.js` | The steps of one example. The file is loaded only when that example is opened. |
| `guide.js` | Shows the steps, notices when one is done, and keeps everything else still. The comment at its top describes what a step can hold. |
| `tool.js` | Helpers for the steps: find a button by its text, fill in a field, give the tool a file, click and drag. |
| `tests/learn.e2e.cjs` | Goes through an example in Chrome, on a computer and on a phone, with real clicks, taps and typing. |

An example that leads through several tools changes the page in the frame with `page` in a step, as `steps/case.js` does. The example of HRC Share needs two people, so it puts a second frame beside the first and uses that one in the colleague's place.

What the examples save goes to a practice case. `?learn` gives the tools a case storage of its own, apart from people's own cases, and `?learn=2` one more. `toCase()` in `tool.js` returns the steps with which most examples end.

## Adding an example

1. Write `steps/<tool>.js` and add a line to `examples.js`. `<tool>` is the folder of the tool.
2. If the tool keeps something in the browser, it has to keep that of the example apart. `?learn` in its address tells it that it runs in here.
3. If clicks on a map or a picture have to be exact, let the tool hand out what the steps need when it sees `?learn`, as the last lines of `standpoint/app.js` do.
4. Run the test on both devices, for every part and once from the first to the last step. A step can depend on how the part before left the tool, and only the whole run shows that:

```sh
cd tools && python3 -m http.server 8790 &
BASE=http://localhost:8790 node learn/tests/learn.e2e.cjs standpoint 1 c        # the whole example on a computer, with real clicks
BASE=http://localhost:8790 ONE=1 node learn/tests/learn.e2e.cjs standpoint 5 p  # only part 5, on a phone, with real taps
BASE=http://localhost:8790 node learn/tests/learn.e2e.cjs standpoint 1 c own    # with “Do it for me”
BASE=http://localhost:8790 node learn/tests/learn.e2e.cjs standpoint 1 c odd    # wrong presses, back, play, pause, jumping, looking around
```

What makes a good example: real material that can be shown openly, with its source; everything the tool can do, from the first file to the saved result; one action per step, in one plain sentence; and the reason for it rather than praise for the tool.
