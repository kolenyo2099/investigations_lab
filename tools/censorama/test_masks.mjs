// Run with: node test_masks.mjs
import assert from "node:assert/strict";
import { nms, pack, packBox, addTo, dilate, countAreas, leaveUncovered, isHurt, crops, isReady, nextSample } from "./masks.js";

const w = 13, h = 9, src = Uint8Array.from({ length: w * h }, (_, i) => +(i % 7 === 3 || i % 11 === 5));
const back = new Uint8Array(w * h);
addTo(back, pack((p) => src[p], w, h), w);
assert.deepEqual(back, src, "a packed shape unpacks to itself");
assert.equal(pack(() => false, w, h).n, 0);
assert.equal(packBox([-3, 1.2, 4.5, 99], w, h).n, 5 * 8, "boxes round outwards and stop at the picture edge");

const dot = new Uint8Array(w * h); dot[4 * w + 6] = 1;
assert.equal(dilate(dot, w, h, 2).reduce((a, b) => a + b), 25);

const classes = ["standing", "lying"], un = new Set(["standing"]);
assert.equal(leaveUncovered([0.9, 0.1], classes, un, 0.8), true);
assert.equal(leaveUncovered([0.7, 0.3], classes, un, 0.8), false, "doubt covers");
assert.equal(leaveUncovered([NaN, NaN], classes, un, 0.8), false, "a broken score covers");
assert.equal(leaveUncovered([1, 0], classes, new Set(), 0.8), false, "everything ticked covers everyone");

const cut = { sureHurt: 0.3, yoloHurt: 0.6 };
assert.deepEqual([{ p: 0.9 }, { p: 0.1 }, { p: 0.1, s: undefined }].map((d) => isHurt(d, cut)), [true, false, false], "only the hurt person is covered");
assert.deepEqual([{ p: 0.1, s: 0.7 }, { p: 0.3, s: 0.1 }, { p: 0.1, s: 0.1 }].map((d) => isHurt(d, cut)), [true, true, false], "either model is enough on its own");
assert.deepEqual([{ p: NaN }, { p: 0.1, s: NaN }].map((d) => isHurt(d, cut)), [true, true], "a broken score covers");
assert.throws(() => isHurt({ p: 0.1 }, undefined), "an unknown setting stops the page instead of leaving someone visible");

// A flat grey picture: full strength inside the box, dimmed around it, and black beyond the picture's edge.
const flat = new Uint8ClampedArray(40 * 30 * 4).fill(100), seen = crops(flat, 40, 30, [[0, 5, 10, 25]], { size: 30, context: 1.5, dim: 0.4, mean: [0, 0, 0], std: [1, 1, 1] });
const at = (x, y) => Math.round(seen[y * 30 + x] * 255);
assert.deepEqual([at(15, 15), at(24, 15), at(2, 15)], [100, 40, 0]);

const s = [1, 1, 1, , 1]; s.length = 5;
assert.deepEqual([0, 1, 2, 3, 4, 5].map((k) => isReady(s, k)), [true, true, false, false, false, false]);
assert.equal(countAreas([1, 1, 0, 1,  0, 1, 0, 0,  1, 0, 0, 1], 4), 4, "touching corners, and the end of one row next to the start of another, are separate areas");
assert.deepEqual([0, 1, 2].map((k) => isReady(s, k, 2)), [true, false, false], "a longer hold needs more pictures");
assert.equal(nextSample(s, 0), 3);
assert.equal(nextSample([, 1, 1], 2), 0);
assert.equal(nextSample([1, 1], 0), -1);
assert.equal(nms([{ s: 0.5, b: [0, 0, 10, 10] }, { s: 0.9, b: [0, 0, 10, 9] }, { s: 0.2, b: [20, 0, 30, 9] }], 0.5).length, 2);
console.log("ok");
{
  const W = 20, H = 10, B = [2, 2, 12, 8], on = (x0, x1) => (p) => { const x = p % W, y = (p / W) | 0; return x >= x0 && x < x1 && y >= 2 && y < 8; }, none = () => false;
  const { outline, unlike } = await import("./masks.js"), n = (g, s) => outline(g, s, B, W, H).n;
  assert.equal(n([on(4, 9), none, none], [0.9, 0.2, 0.2]), 30, "a good outline is used");
  assert.equal(n([on(4, 9), on(3, 11), none], [0.9, 0.8, 0.2]), 48, "the larger of two good ones");
  assert.equal(n([on(0, 20), none, none], [0.9, 0, 0]), 72, "never much wider than its box");
  assert.equal(n([on(4, 5), none, none], [0.9, 0, 0]), 60, "next to nothing keeps the box");
  assert.equal(n([on(4, 9), none, none], [0.5, 0, 0]), 60, "a doubtful outline keeps the box");
  assert.equal(n([on(4, 9), none, none], [NaN, NaN, NaN]), 60, "a broken score keeps the box");
  assert.equal(unlike([0, 10], [10, 10]), 5);
  console.log("outlines ok");
}
