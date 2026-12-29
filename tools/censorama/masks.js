// Picture and mask arithmetic with no browser dependencies, so `node test_masks.mjs` can check it.

const iou = (a, b) => {
  const iw = Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0]));
  const ih = Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
  const I = iw * ih, U = (a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - I;
  return U > 0 ? I / U : 0;
};
export function nms(boxes, iouMax) {
  boxes.sort((a, b) => b.s - a.s);
  const keep = [];
  for (const d of boxes) if (keep.every((k) => iou(k.b, d.b) < iouMax)) keep.push(d);
  return keep;
}

// One person's shape, stored as a cropped bitmap with one bit per pixel. `on(p)` says whether pixel p is covered.
export function pack(on, w, h) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1, n = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (on(y * w + x)) {
    n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  if (!n) return { x: 0, y: 0, w: 0, h: 0, n, bits: new Uint8Array(0) };
  const cw = x1 - x0 + 1, ch = y1 - y0 + 1, bits = new Uint8Array(Math.ceil((cw * ch) / 8));
  for (let y = 0, i = 0; y < ch; y++) for (let x = 0; x < cw; x++, i++) if (on((y + y0) * w + x + x0)) bits[i >> 3] |= 1 << (i & 7);
  return { x: x0, y: y0, w: cw, h: ch, n, bits };
}
export const packBox = ([x0, y0, x1, y1], w, h) => {
  const L = Math.max(0, Math.floor(x0)), T = Math.max(0, Math.floor(y0)), R = Math.min(w, Math.ceil(x1)), B = Math.min(h, Math.ceil(y1));
  return pack((p) => { const x = p % w, y = (p / w) | 0; return x >= L && x < R && y >= T && y < B; }, w, h);
};
export function addTo(mask, m, w) {
  for (let y = 0, i = 0; y < m.h; y++) for (let x = 0; x < m.w; x++, i++) if (m.bits[i >> 3] & (1 << (i & 7))) mask[(y + m.y) * w + x + m.x] = 1;
}

// Grow the mask by about 1.2% of the short side so the edges of bodies stay covered.
export function dilate(mask, w, h, r = Math.max(2, Math.round(0.012 * Math.min(w, h)))) {
  const tmp = new Uint8Array(w * h), out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    let last = -1e9;
    for (let x = 0; x < w; x++) { if (mask[y * w + x]) last = x; if (x - last <= r) tmp[y * w + x] = 1; }
    last = 1e9;
    for (let x = w - 1; x >= 0; x--) { if (mask[y * w + x]) last = x; if (last - x <= r) tmp[y * w + x] = 1; }
  }
  for (let x = 0; x < w; x++) {
    let last = -1e9;
    for (let y = 0; y < h; y++) { if (tmp[y * w + x]) last = y; if (y - last <= r) out[y * w + x] = 1; }
    last = 1e9;
    for (let y = h - 1; y >= 0; y--) { if (tmp[y * w + x]) last = y; if (last - y <= r) out[y * w + x] = 1; }
  }
  return out;
}

/* The shape that covers one hurt person, from SAM's three guesses at the outline (`on[j](p)`: does guess j cover pixel p?)
   and how good SAM thinks each one is. The largest guess that is nearly as good as the best is used, inside the box and a
   tenth around it. A doubtful outline (a poor score, or less than 30% of the box) is not trusted: then the box itself
   is the cover, as it was before outlines were used. A NaN keeps the box, too. */
export function outline(on, scores, b, w, h) {
  const m = 0.1 * Math.max(b[2] - b[0], b[3] - b[1]), box = packBox(b, w, h);
  const wide = [Math.max(0, b[0] - m), Math.max(0, b[1] - m), Math.min(w, b[2] + m), Math.min(h, b[3] + m)];
  const inWide = (p) => { const x = p % w, y = (p / w) | 0; return x >= wide[0] && x < wide[2] && y >= wide[1] && y < wide[3]; };
  const inBox = (p) => { const x = p % w, y = (p / w) | 0; return x >= b[0] && x < b[2] && y >= b[1] && y < b[3]; };
  const best = Math.max(...scores), size = (j) => { let n = 0; for (let p = 0; p < w * h; p++) if (on[j](p)) n++; return n; };
  const good = scores.map((s, j) => ({ s, j })).filter(({ s }) => s >= best - 0.15).map((g) => ({ ...g, n: size(g.j) })).sort((a, c) => c.n - a.n)[0];
  if (!good || !(good.s >= 0.6)) return box;
  const shape = pack((p) => on[good.j](p) && inWide(p), w, h);
  let inside = 0;
  for (let p = 0; p < w * h; p++) if (inBox(p) && on[good.j](p)) inside++;
  return inside >= 0.3 * box.n ? shape : box;
}

/* Two pictures shrunk to the same few grey pixels: the average difference, 0 to 255. While the video plays, this tells
   whether the picture on its way to the screen still looks like the checked pictures around it. */
export const unlike = (a, b) => { let d = 0; for (let i = 0; i < a.length; i++) d += Math.abs(a[i] - b[i]); return d / a.length; };

// How many separate covered areas there are, the way someone looking at the picture would count them.
export function countAreas(mask, w) {
  const seen = new Uint8Array(mask.length), todo = [];
  let n = 0;
  for (let p = 0; p < mask.length; p++) {
    if (!mask[p] || seen[p]) continue;
    n++; seen[p] = 1; todo.push(p);
    while (todo.length) {
      const q = todo.pop(), x = q % w;
      for (const r of [x ? q - 1 : -1, x < w - 1 ? q + 1 : -1, q - w, q + w]) if (mask[r] && !seen[r]) { seen[r] = 1; todo.push(r); }
    }
  }
  return n;
}

// Someone is left uncovered only when the unticked postures add up to near certainty; a doubt or a NaN covers them.
export const leaveUncovered = (probs, classes, unticked, sure) =>
  probs.reduce((a, p, i) => a + (unticked.has(classes[i]) ? p : 0), 0) >= sure;

/* When only hurt people are covered, each box has the chance `p` that the person in it is hurt. A box from the detector
   for hurt people also has its own score `s`. Either one is enough to cover the box, and a NaN covers it, too. */
export const isHurt = ({ p, s = 0 }, cut) => !(p < cut.sureHurt && s < cut.yoloHurt);

// A picture may be shown only once it and the `hold` pictures on each side of it have all been covered.
export function isReady(samples, k, hold = 1) {
  for (let i = Math.max(0, k - hold); i <= Math.min(samples.length - 1, k + hold); i++) if (!samples[i]) return false;
  return k >= 0 && k < samples.length;
}

// The next picture to work on: from just before the playhead to the end, then whatever is left at the start.
export function nextSample(samples, playhead) {
  const n = samples.length, start = Math.max(0, playhead - 1);
  for (let i = 0; i < n; i++) if (!samples[(start + i) % n]) return (start + i) % n;
  return -1;
}

/* What a classifier sees of each box: a square crop 1.5x its longer side, resized to N x N, with everything outside
   the box dimmed, as in training. The browser's own scaling moved scores by up to 0.34, so this repeats Pillow's
   bilinear resize: across first, then down, rounding each time. Outside the picture is black. */
function weights(size, N) {
  const sc = size / N, r = Math.max(1, sc), K = 2 * Math.ceil(r) + 1;
  const lo = new Int32Array(N), n = new Int32Array(N), w = new Float64Array(N * K);
  for (let i = 0; i < N; i++) {
    const c = (i + 0.5) * sc;
    lo[i] = Math.max(0, Math.floor(c - r + 0.5));
    n[i] = Math.min(size, Math.floor(c + r + 0.5)) - lo[i];
    let z = 0;
    for (let j = 0; j < n[i]; j++) z += w[i * K + j] = Math.max(0, 1 - Math.abs((lo[i] + j + 0.5 - c) / r));
    for (let j = 0; j < n[i]; j++) w[i * K + j] /= z;
  }
  return { lo, n, w, K };
}
export function crops(rgba, W, H, boxes, { size: N, context, dim, mean, std }) {
  const out = new Float32Array(boxes.length * 3 * N * N), sum = new Float64Array(3 * N);
  const lut = [1, dim].map((k) => mean.map((m, c) => Float32Array.from({ length: 256 }, (_, v) => ((v / 255) * k - m) / std[c])));
  const rint = (v) => (Math.abs(v % 1) === 0.5 ? 2 * Math.round(v / 2) : Math.round(v)); // halves to even, like Python
  boxes.forEach(([x0, y0, x1, y1], b) => {
    const s = context * Math.max(x1 - x0, y1 - y0, 2), hw = ((x1 - x0) / s) * N / 2, hh = ((y1 - y0) / s) * N / 2;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, L = rint(cx - s / 2), T = rint(cy - s / 2);
    const cw = Math.max(1, rint(cx + s / 2) - L), ch = Math.max(1, rint(cy + s / 2) - T);
    const X = weights(cw, N), Y = weights(ch, N), rows = new Uint8Array(ch * N * 3);
    for (let y = Math.max(0, -T); y < Math.min(ch, H - T); y++) for (let i = 0, o = y * N * 3; i < N; i++) {
      const at = L + X.lo[i], end = Math.min(X.n[i], W - at);
      let r = 0.5, g = 0.5, bl = 0.5;
      for (let j = Math.max(0, -at), p = ((y + T) * W + at + j) * 4, q = i * X.K + j; j < end; j++, p += 4, q++) {
        const w = X.w[q];
        r += w * rgba[p]; g += w * rgba[p + 1]; bl += w * rgba[p + 2];
      }
      rows[o++] = r; rows[o++] = g; rows[o++] = bl;
    }
    for (let k = 0; k < N; k++) {
      sum.fill(0.5);
      for (let j = 0; j < Y.n[k]; j++) {
        const w = Y.w[k * Y.K + j], o = (Y.lo[k] + j) * N * 3;
        for (let i = 0; i < 3 * N; i++) sum[i] += w * rows[o + i];
      }
      const inY = Math.abs(k + 0.5 - N / 2) <= hh;
      for (let i = 0; i < N; i++) for (let c = 0, l = lut[inY && Math.abs(i + 0.5 - N / 2) <= hw ? 0 : 1]; c < 3; c++)
        out[((b * 3 + c) * N + k) * N + i] = l[c][sum[i * 3 + c] | 0];
    }
  });
  return out;
}
