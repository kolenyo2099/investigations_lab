// Run: node audio-extractor.test.mjs
import assert from 'node:assert/strict';
import { gateSilence, ungate, quietest, speechPieces } from './audio-extractor.js';

const R = 16000, tone = (s) => Float32Array.from({ length: s * R }, (_, i) => 0.2 * Math.sin(i / 3));
const join = (...a) => { const o = new Float32Array(a.reduce((n, x) => n + x.length, 0)); let p = 0; for (const x of a) { o.set(x, p); p += x.length; } return o; };

// 5 s silence, 2 s speech, 10 s silence, 3 s speech
const g = gateSilence(join(new Float32Array(5 * R), tone(2), new Float32Array(10 * R), tone(3)));
assert.equal(g.segs.length, 2);
assert.ok(g.keptSec > 5 && g.keptSec < 6.5, `kept ${g.keptSec}`);
assert.ok(Math.abs(ungate(0.3, g.segs) - 5) < 0.05);                 // first speech starts at 5 s
assert.ok(Math.abs(ungate(g.segs[1].at + 0.3, g.segs) - 17) < 0.05);   // second at 17 s

assert.equal(gateSilence(new Float32Array(10 * R)).audio.length, 0);   // pure silence: nothing to transcribe
assert.equal(gateSilence(tone(10)).droppedSec, 0);                     // continuous speech: untouched
// a time inside the joining gap snaps to the edges of the speech around it
const gap = g.segs[1].at - 0.2;
assert.ok(Math.abs(ungate(gap, g.segs, true) - (g.segs[0].from + g.segs[0].len)) < 1e-9);
assert.ok(Math.abs(ungate(gap, g.segs) - g.segs[1].from) < 1e-9);
assert.ok(Math.abs(ungate(1.2, gateSilence(tone(3)).segs) - 1.2) < 1e-9);   // ungated audio: identity

// Quiet speech, far below the loud, is kept, and the steady noise of a room is not. "Speech": syllables of 0.12 s with short pauses
const talk = (s, v) => Float32Array.from({ length: s * R }, (_, i) => (i / R % 0.2 < 0.12 ? v : 0) * Math.sin(i / 3)), hiss = (x, v) => x.map((y, i) => y + v * Math.sin(i * i % 6283));   // the same each time
const low = gateSilence(hiss(join(talk(10, 0.4), new Float32Array(20 * R), talk(10, 0.002), new Float32Array(20 * R)), 0.0002));
assert.deepEqual(low.segs.map((s) => [Math.round(s.from), Math.round(s.from + s.len)]), [[0, 10], [30, 40]]);
assert.equal(gateSilence(hiss(new Float32Array(30 * R), 0.003)).audio.length, 0);

// Pieces for Whisper: 5 minutes of "words" of 4 s with pauses of 0.5 s, in windows of two minutes that split a word
const words = Array.from({ length: 67 }, () => [tone(4), new Float32Array(R / 2)]).flat(), all = join(...words), cutUp = async (x, o) => {
  const out = []; async function* windows() { yield { meta: true }; for (let i = 0; i * 120 * R < x.length; i++) yield { audio: x.slice(i * 120 * R, (i + 1) * 120 * R), offsetSec: i * 120 }; }
  for await (const p of speechPieces(windows(), o)) if (!p.meta) out.push(p); return out;
};
assert.ok(Math.abs(quietest(all, 12 * R, 28 * R) / R - 26.75) < 0.1);   // the last pause before 28 s, in its middle
for (const gate of [true, false]) {
  const ps = await cutUp(all, { gate }), secs = ps.map((p) => p.audio.length / R);
  assert.ok(secs.every((s) => s <= 29) && Math.abs(secs.reduce((a, b) => a + b, 0) - all.length / R) < 1);   // everything is there once
  for (const [i, p] of ps.entries()) { const inWord = (p.time(0) % 4.5); if (i) assert.ok(inWord > 3.9, `piece ${i} begins ${inWord} s into a word`); }   // and no word is split
  assert.ok(ps.every((p, i) => !i || Math.abs(p.time(0) - ps[i - 1].time(ps[i - 1].audio.length / R, true)) < 0.1));   // one follows the other
}
const far = await cutUp(join(tone(3), new Float32Array(300 * R), tone(3)));   // three seconds, five minutes of silence, three seconds
assert.ok(far.map((p) => p.audio.length / R).reduce((a, b) => a + b, 0) < 8 && Math.abs(far.filter((p) => p.audio.length).at(-1).time(0.3) - 303) < 0.05);
console.log('ok');
