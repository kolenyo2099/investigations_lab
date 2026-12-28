// How sure Whisper was of each word: the chance that it gave to what it then wrote. It is low where the model guesses,
// above all at names. The library does not tell, so this listens in while the model writes. It also stops the model when
// it falls into a loop and repeats the same words up to the limit, which takes minutes.
const loops = (t) => { // the last pieces came round more than three times, in steps of p
    for (let p = 1, n = t.length; p <= 12; p++) { const same = p * Math.max(3, Math.ceil(12 / p)); let i = 0; while (i < same && n >= same + p && t[n - 1 - i] === t[n - 1 - i - p]) i++; if (i === same) return true; }
    return false;
};
export function listenIn(tf, asr) {
    const { model, tokenizer } = asr, generate = model.generate.bind(model), first = tokenizer.timestamp_begin, stop = [model.generation_config.eos_token_id].flat()[0]; let runs = []; // first: from this number on, the pieces that the model writes are times. stop: the one that ends the text
    class Ear extends tf.LogitsProcessor {
        len = Infinity; before = null; text = []; end = 0;
        _call(ids, logits) { // ids: what is written so far. The last of it was chosen from the logits of the call before
            const l = ids[0], d = this.before, now = logits[0].data;
            if (l.length <= this.len) { runs.push([]); this.text = []; this.end = 0; } // the model starts again, from where it had come in the sound
            else {
                const id = Number(l.at(-1)); let max = -Infinity, all = 0; for (const v of d) if (v > max) max = v; for (const v of d) all += Math.exp(v - max); runs.at(-1).push([id, Math.exp(d[id] - max) / all]);
                if (this.end) this.end = 2; else if (id < first) { this.text.push(id); if (loops(this.text)) this.end = 1; }
            }
            this.len = l.length; this.before = Float32Array.from(now);
            if (this.end === 1) now.fill(-Infinity, 0, first); // first the time, then the end
            if (this.end === 2) { now.fill(-Infinity); now[stop] = 0; }
            return logits;
        }
    }
    model.generate = (o) => { const l = new tf.LogitsProcessorList(); l.push(new Ear()); return generate({ ...o, logits_processor: l }); };
    const kept = (run) => { const t = run.map(([id]) => id >= first), pair = t.findLastIndex((x, i) => x && t[i + 1]); return pair < 0 || t.at(-1) && !t.at(-2) ? run : run.slice(0, pair + 1); }; // the library drops what comes after the last complete phrase, and starts again there
    return () => { // the words since the last time: [text, 0 to 1]
        const out = []; let open = [], p = 1, glue = false;
        for (const [id, q] of runs.flatMap(kept)) {
            if (id >= first) { glue = false; continue; }
            open.push(id); const t = tokenizer.decode(open), alone = tokenizer.decode([id]); if (!/^[\s\p{P}\p{S}]+$/u.test(alone)) p = Math.min(p, q); if (t.includes('\uFFFD')) continue; // half a letter. A comma says nothing about the word before it
            const w = out.at(-1); if (glue && w && !/^\s/.test(t) && !/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}\p{Script=Tibetan}][\p{M}]*$/u.test(w[0])) { w[0] += t; w[1] = Math.min(w[1], p); } else out.push([t.trimStart(), p]);
            open = []; p = 1; glue = true;
        }
        runs = []; return out;
    };
}

/** Where the words stand in the lines: each line gets words: [[from, to, 0 to 1], …]. */
export function place(words, lines) {
    let k = 0;
    for (const c of lines) {
        c.text = c.text.trim(); c.words = [];
        for (let at = 0; k < words.length && at < c.text.length; k++) { const i = c.text.indexOf(words[k][0].trim(), at); if (i >= 0 && i - at < 4) c.words.push([i, at = i + words[k][0].trim().length, words[k][1]]); }
    }
    return lines;
}
