// What Esri says about its satellite pictures: when each was taken, how fine it is, and which older ones it has kept ("World Imagery Wayback").
// A picture goes by a short name: 'now' for the one Esri shows today, or the number of a version in its archive.
const NOW = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer', OLD = 'https://wayback.maptiles.arcgis.com/arcgis/rest/services/World_Imagery', LIST = 'https://s3-us-west-2.amazonaws.com/config.maptiles.arcgis.com/waybackconfig.json';
export const name = (v) => v === true ? 'now' : /^(now|\d{1,7})$/.test(v) ? String(v) : false; // of a picture, or false for anything else
export const tiles = (id) => id === 'now' ? `${NOW}/tile/{z}/{y}/{x}?blankTile=false` : `${OLD}/WMTS/1.0.0/default028mm/MapServer/tile/${id}/{z}/{y}/{x}`;
const level = (zoom) => Math.min(19, Math.round(zoom + 1)), json = (u) => fetch(u).then(r => { if (!r.ok) throw new Error(`${r.status} from ${new URL(u).host}`); return r.json(); }).then(j => { if (j.error) throw new Error(`${j.error.message} from ${new URL(u).host}`); return j; }), known = new Map(), once = (k, ask) => { if (!known.has(k)) known.set(k, ask().catch(e => { known.delete(k); throw e; })); return known.get(k); };
const versions = () => once('list', async () => Object.entries(await json(LIST)).map(([id, v]) => ({ id, out: /\d{4}-\d\d-\d\d/.exec(v.itemTitle)?.[0], about: v.metadataLayerUrl })).filter(v => v.out && /^https:\/\/metadata\.maptiles\.arcgis\.com\//.test(v.about)).sort((a, b) => b.out.localeCompare(a.out))); // the archive, newest version first. The day a version came out is not the day its pictures were taken

async function record(id, [x, y], zoom) { // when the picture that is shown here at this zoom was taken, how fine it is and how exactly it is placed, as Esri states it. Asked once per 100 m
  const [from, top] = id === 'now' ? [NOW, 28] : [(await versions()).find(v => v.id === id)?.about, 23]; if (!from) return null; // every level of the pictures has a record of its own, in layer 28 - level, or 23 - level in the archive
  [x, y] = [+x.toFixed(3), +y.toFixed(3)]; const k = `${x},${y}`, d = .0005, more = (v) => +v > 0 && +v < 9999 ? +v : null; // 99999 stands for not known
  const l = await once(`${id},${k}`, async () => ((await json(`${from}/identify?f=json&geometry=${k}&geometryType=esriGeometryPoint&sr=4326&layers=all:${[19, 18, 17, 16, 15].map(z => top - z)}&tolerance=0&mapExtent=${x - d},${y - d},${x + d},${y + d}&imageDisplay=800,800,96&returnGeometry=false`)).results || []).sort((a, b) => a.layerId - b.layerId));
  const q = l.find(q => q.layerId >= top - level(zoom)), a = q?.attributes, t = /^((?:19|20)\d\d)(\d\d)(\d\d)$/.exec(a?.SRC_DATE); if (!t) return null; // there is no record where there is no picture, and the map then shows the next coarser one
  return { date: t.slice(1).join('-'), fine: Math.max(more(a.SRC_RES), 156543 * Math.cos(y * Math.PI / 180) / 2 ** (top - q.layerId)), within: more(a.SRC_ACC), by: String(a.NICE_DESC || '').slice(0, 60) };
}
export const facts = (...a) => record(...a).catch(e => { console.warn(e); return null; });
// The different pictures that Esri has shown of this place since 2014: [{ id, date, fine, within, by }], the last one taken first.
// Esri finds the date of most in a second or two and of some in half a minute, so tell(pictures so far, how many dates are still to come, how many could not be had) is called each time.
export async function older([x, y], zoom, tell = () => {}) {
  const l = await versions(), found = new Map(), spot = (z) => [(1 - Math.asinh(Math.tan(y * Math.PI / 180)) / Math.PI) / 2, (x + 180) / 360].map(v => Math.floor(v * 2 ** z)).join('/'), parts = 6;
  await Promise.all(Array.from({ length: parts }, async (_, k) => { // each answer names the version in which this spot last changed, so the ones in between need not be asked for
    for (let i = Math.round(k * l.length / parts), z = level(zoom); i < Math.round((k + 1) * l.length / parts) && z > 14;) { const r = await json(`${OLD}/MapServer/tilemap/${l[i].id}/${z}/${spot(z)}`); if (!r.data?.[0]) { z--; continue; } const id = String(r.select?.[0] || l[i].id); found.set(id, z); z = level(zoom); i = Math.max(i, l.findIndex(v => v.id === id)) + 1; } // nothing this fine in that version: the map then shows a coarser one, so ask for that
  }));
  const got = [], at = (p) => l.findIndex(v => v.id === p.id), sofar = () => got.sort((a, b) => b.date.localeCompare(a.date) || at(a) - at(b)).filter((p, i) => !i || p.date !== got[i - 1].date); let left = found.size, lost = 0; tell([], left, 0); // the same picture often comes back in later versions, placed better
  await Promise.all([...found].map(async ([id, z]) => { const ask = () => record(id, [x, y], z - 1), f = await ask().catch(ask).catch(e => { console.warn(e); lost++; }); if (f) got.push({ id, ...f }); tell(sofar(), --left, lost); })); return sofar();
}
