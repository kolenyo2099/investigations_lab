// What phones write into MP4 and MOV files besides the pictures: when, where, and with what.
const text = (d, o, n) => new TextDecoder().decode(new Uint8Array(d.buffer, d.byteOffset + o, Math.max(0, n))).replace(/\0/g, '').trim();
const name = (d, o) => String.fromCharCode(d.getUint8(o), d.getUint8(o + 1), d.getUint8(o + 2), d.getUint8(o + 3));
export async function readMoov(file) {
  for (let at = 0, i = 0; at + 8 <= file.size && i < 200; i++) { // the top-level boxes, without reading what is in them
    const d = new DataView(await file.slice(at, at + 16).arrayBuffer()); let size = d.getUint32(0), head = 8; const type = name(d, 4); if (i === 0 && !['ftyp', 'moov', 'wide', 'mdat', 'free', 'skip'].includes(type)) return null;
    if (size === 1 && d.byteLength >= 16) { size = Number(d.getBigUint64(8)); head = 16; } else if (size === 0) size = file.size - at; if (size < head) return null;
    if (type === 'moov') return size > 64e6 ? null : parseMoov(new DataView(await file.slice(at + head, at + size).arrayBuffer())); at += size;
  }
  return null;
}
export function parseMoov(d) {
  const out = {}, walk = (from, to, path) => { for (let o = from; o + 8 <= to;) { const n = d.getUint32(o), t = name(d, o + 4), e = Math.min(to, o + n); if (n < 8) break; const p = o + 8;
    if (t === 'mvhd') { const v = d.getUint8(p), s = v === 1 ? Number(d.getBigUint64(p + 4)) : d.getUint32(p + 4), ms = (s - 2082844800) * 1000; if (ms > 0 && ms < 4e12) out.when = `${new Date(ms).toISOString().slice(0, 19).replace('T', ' ')} UTC`; } // counted from 1904
    else if (t === 'udta' && path === '') walk(p, e, 'udta');
    else if (path === 'udta' && t.charCodeAt(0) === 0xa9 && e - p > 4) { const s = text(d, p + 4, Math.min(d.getUint16(p), e - p - 4)); if (t.endsWith('xyz')) out.place = s; if (t.endsWith('mak')) out.make = s; if (t.endsWith('mod')) out.model = s; }
    o += n; } };
  walk(0, d.byteLength, ''); return out;
}
// "+37.8716-122.2590+052.000/"
export const readPlace = (s) => { const m = /^([+-]\d+(?:\.\d+)?)([+-]\d+(?:\.\d+)?)/.exec(s || ''); return m && Math.abs(+m[1]) <= 90 && Math.abs(+m[2]) <= 180 && (+m[1] || +m[2]) ? { lat: +m[1], lng: +m[2] } : null; };
