// The map: streets or satellite, the outlines of buildings, snapping to their corners, the photo laid on the ground, and the 3D view.
import { handles } from './handles.js';
import { open } from './model.js';
const VENDOR = '../geolocator/assets/vendor/maplibre-gl/', empty = { type: 'FeatureCollection', features: [] };
const poly = (rings, properties = {}) => ({ type: 'Feature', properties, geometry: { type: 'Polygon', coordinates: rings.map(r => [...open(r), r[0]]) } });
const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer', OSM = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'; // the map shows a credit once when a longer one holds it
const STYLE = () => ({ version: 8,
  sources: {
    map: { type: 'raster', tileSize: 256, maxzoom: 19, tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'], attribution: OSM },
    satellite: { type: 'raster', tileSize: 256, maxzoom: 19, tiles: [`${ESRI}/tile/{z}/{y}/{x}?blankTile=false`], attribution: 'Imagery &copy; Esri' },
    houses: { type: 'vector', url: 'https://tiles.openfreemap.org/planet', attribution: OSM + ', <a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">&copy; OpenMapTiles</a>' },
    own: { type: 'geojson', data: empty }, blocks: { type: 'geojson', data: empty }
  },
  layers: [
    { id: 'ground', type: 'background', paint: { 'background-color': '#e9ebe8' } },
    { id: 'map', type: 'raster', source: 'map' }, { id: 'satellite', type: 'raster', source: 'satellite', layout: { visibility: 'none' } },
    { id: 'own', type: 'fill', source: 'own', paint: { 'fill-color': ['coalesce', ['get', 'color'], 'rgba(0,0,0,0)'] } },
    { id: 'own-line', type: 'line', source: 'own', filter: ['!=', ['get', 'flat'], true], paint: { 'line-color': '#1747a6', 'line-width': 1.6 } },
    { id: 'houses', type: 'line', source: 'houses', 'source-layer': 'building', minzoom: 14, paint: { 'line-color': '#1747a6', 'line-width': ['interpolate', ['linear'], ['zoom'], 15, .5, 18, 1.8] } },
    { id: 'blocks', type: 'fill-extrusion', source: 'blocks', layout: { visibility: 'none' }, paint: { 'fill-extrusion-color': ['get', 'color'], 'fill-extrusion-height': ['get', 'top'], 'fill-extrusion-base': ['get', 'base'], 'fill-extrusion-opacity': .95 } }
  ] });

const known = new Map(); export async function facts([x, y], zoom) { // when the satellite picture that is shown here at this zoom was taken, how fine it is and how exactly it is placed, as Esri states it. Asked once per 100 m
  [x, y] = [+x.toFixed(3), +y.toFixed(3)]; const k = `${x},${y}`, d = .0005, more = (v) => +v > 0 && +v < 9999 ? +v : null; // 99999 stands for not known
  if (!known.has(k)) known.set(k, fetch(`${ESRI}/identify?f=json&geometry=${k}&geometryType=esriGeometryPoint&sr=4326&layers=all:9,10,11,12,13&tolerance=0&mapExtent=${x - d},${y - d},${x + d},${y + d}&imageDisplay=800,800,96&returnGeometry=false`).then(r => r.json()).then(j => (j.results || []).sort((a, b) => a.layerId - b.layerId)).catch(() => { known.delete(k); return []; }));
  // every level of the pictures has a record of its own, in layer 28 - level: 9 for the finest. There is none where there is no picture, and the map then shows the next coarser one
  const q = (await known.get(k)).find(q => q.layerId >= 28 - Math.min(19, Math.round(zoom + 1))), a = q?.attributes, t = /^(\d{4})(\d\d)(\d\d)$/.exec(a?.SRC_DATE);
  return t ? { date: t.slice(1).join('-'), fine: Math.max(more(a.SRC_RES), 156543 * Math.cos(y * Math.PI / 180) / 2 ** (28 - q.layerId)), within: more(a.SRC_ACC), by: String(a.NICE_DESC || '').slice(0, 60) } : null;
}
export async function mapPane(box, on, view, plain) { // on: { click(lnglat, exact), start(), moved(h), done(h, went), draw(), rest(), found(), waits(), trouble(text) }; plain: a drawn street without a background map
  const gl = await import(new URL(VENDOR + 'maplibre-gl.mjs', import.meta.url).href); if (!document.getElementById('gl-css')) { const l = document.createElement('link'); l.id = 'gl-css'; l.rel = 'stylesheet'; l.href = new URL(VENDOR + 'maplibre-gl.css', import.meta.url).href; document.head.append(l); }
  const style = STYLE(); if (plain) { for (const s of ['map', 'satellite', 'houses']) delete style.sources[s]; style.layers = style.layers.filter(l => !['map', 'satellite', 'houses'].includes(l.id)); }
  const svg = box.querySelector('svg'), map = new gl.Map({ container: box.querySelector('.gl'), style, center: view.c, zoom: view.z, maxZoom: 22, maxPitch: 75, renderWorldCopies: false, attributionControl: false, canvasContextAttributes: { preserveDrawingBuffer: true, antialias: true } });
  map.addControl(new gl.AttributionControl({ compact: box.clientWidth < 700 })); map.dragRotate.disable(); map.touchZoomRotate.disableRotation(); map.keyboard.disableRotation(); map.doubleClickZoom.disable();
  const at = (q) => { const p = map.project(q); return [p.x, p.y]; }, to = (x, y) => map.unproject([x, y]).toArray(), from = (e) => { const r = box.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  let blocks = [], spots = [];
  // Every tile reaches a little into the next one, and outlines are cut off where it ends. So a house can come twice, and only corners inside the tile's own square are real.
  const inside = ([x, y], t) => { const n = 2 ** t.z, a = (x + 180) / 360 * n - t.x, b = (1 - Math.asinh(Math.tan(y * Math.PI / 180)) / Math.PI) / 2 * n - t.y; return a >= 0 && a <= 1 && b >= 0 && b <= 1; };
  const seen = new Map(), add = (rings, more = {}, tile) => {
    const l = [180, 90, -180, -90]; for (const [x, y] of rings[0]) { l[0] = Math.min(l[0], x); l[1] = Math.min(l[1], y); l[2] = Math.max(l[2], x); l[3] = Math.max(l[3], y); } const k = l.map(v => v.toFixed(6)).join() + rings[0].length; if (seen.has(k)) return 0;
    const spots = rings.flatMap(open).filter(q => !tile || inside(q, tile)); if (!spots.length) return 0; seen.set(k, { rings, ...more, spots }); return 1;
  };
  const keep = () => { blocks = [...seen.values()]; spots = blocks.flatMap(b => b.spots); on.found(); };
  const read = new Set(), gather = () => { // the outlines loaded so far are kept, so that looking elsewhere on the map does not lose them; every tile is read once
    if (plain || map.getZoom() < 14 || !map.getSource('houses')) return; let n = 0; const now = new Set();
    for (const f of map.querySourceFeatures('houses', { sourceLayer: 'building' })) { const t = f.tile, k = `${t.z}/${t.x}/${t.y}`; if (t.z < 14 || read.has(k)) continue; now.add(k); if (f.properties.render_min_height > 0) continue; const g = f.geometry; for (const r of g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []) n += add(r, {}, t); }
    now.forEach(k => read.add(k)); if (n) keep();
  };
  const snap = (x, y, r = 14) => { const [w, s] = to(x - r, y + r), [e, n] = to(x + r, y - r); let best = null, d = r; for (const q of spots) if (q[0] > w && q[0] < e && q[1] > s && q[1] < n) { const p = at(q), k = Math.hypot(p[0] - x, p[1] - y); if (k < d) { d = k; best = q; } } return best; };
  const tap = (x, y, e) => { const q = snap(x, y, e.pointerType === 'touch' ? 24 : 14); on.click(q || to(x, y), !!q); };
  const H = handles(svg, { from, start: on.start, moved: on.moved, done: on.done, beside: tap, waits: on.waits });
  svg.addEventListener('pointerdown', (e) => { const g = e.target.closest?.('.h'); if (!g || e.button) return; const h = H.near(...from(e), e.pointerType === 'mouse' ? 15 : 26) || H.now(g.dataset.id); e.preventDefault(); e.stopPropagation(); if (h.move) H.hold(h, e); }); // or by its number
  svg.addEventListener('wheel', (e) => { e.preventDefault(); map.zoomTo(map.getZoom() - e.deltaY * (e.deltaMode ? .06 : .002), { around: map.unproject(from(e)), animate: false }); }, { passive: false });
  map.on('click', (e) => { if (e.originalEvent.target.closest?.('.h')) return; tap(e.point.x, e.point.y, e.originalEvent); });
  const ring = svg.querySelector('.snap'); map.on('mousemove', (e) => { const q = map.getPitch() < 1 && snap(e.point.x, e.point.y); ring.style.display = q ? '' : 'none'; if (q) { const [x, y] = at(q); ring.setAttribute('transform', `translate(${x} ${y})`); } }); map.on('mouseout', () => { ring.style.display = 'none'; });
  map.on('render', on.draw); map.on('idle', () => { gather(); on.rest(); }); map.on('moveend', on.rest); map.on('sourcedata', (e) => { if (e.sourceId === 'houses' && e.isSourceLoaded) gather(); });
  let told = false; map.on('error', (e) => { if (e.sourceId === 'satellite') map.setPaintProperty('satellite', 'raster-opacity', 1); /* no picture this fine: drawing again makes the map ask for the next coarser one */ if (e.sourceId === 'houses' && !told) { told = true; on.trouble('The outlines of buildings could not be loaded. You can still mark spots by hand, on the map or on the satellite picture.'); } });
  await new Promise(ok => map.once('styledata', ok));
  const go = (c, z, still) => map[still || Math.abs(z - map.getZoom()) > 3 || !map.getBounds().contains(c) ? 'jumpTo' : 'easeTo']({ center: c, zoom: z, duration: 600 }); // over a longer way the map jumps: gliding would ask the servers for hundreds of pictures nobody looks at
  let laid = null; const lay = (url, [w, s, e, n] = []) => { if (laid) { map.removeLayer('laid'); map.removeSource('laid'); URL.revokeObjectURL(laid); } laid = url; if (url) { map.addSource('laid', { type: 'image', url, coordinates: [[w, n], [e, n], [e, s], [w, s]] }); map.addLayer({ id: 'laid', type: 'raster', source: 'laid', paint: { 'raster-opacity': .85, 'raster-fade-duration': 0 } }, 'own-line'); } }; // the photo as seen from above
  const line = ([a, b], w) => { const [x, y] = [b[0] - a[0], b[1] - a[1]], c = Math.cos(a[1] * Math.PI / 180), l = Math.hypot(x * c, y) || 1, d = w / 111320 / l; return [[a[0] - y * d / c, a[1] + x * c * d], [b[0] - y * d / c, b[1] + x * c * d], [b[0] + y * d / c, b[1] - x * c * d], [a[0] + y * d / c, a[1] - x * c * d]]; };
  return {
    map, svg, at, to, snap, lay, sync: H.sync, focus: H.focus, get blocks() { return blocks; }, view: () => ({ c: map.getCenter().toArray(), z: map.getZoom() }), bare: () => { if (plain || map.getZoom() < 16 || !map.isSourceLoaded('houses')) return false; const b = map.getBounds(); return !spots.some(q => b.contains(q)); }, // close enough to see buildings, and none is drawn
    own(l, extra = []) { map.getSource('own').setData({ type: 'FeatureCollection', features: [...extra.map(b => poly(b.rings, { color: b.color, flat: true })), ...l.map(b => poly(b.rings, { color: b.color }))] }); for (const b of l) add(b.rings, b); keep(); }, // outlines that come with a sample or a saved project
    base(id) { if (plain) return; for (const k of ['map', 'satellite']) map.setLayoutProperty(k, 'visibility', k === id ? 'visible' : 'none'); map.setPaintProperty('houses', 'line-color', id === 'satellite' ? '#ffe26a' : '#1747a6'); },
    go, fit(l, still) { const b = new gl.LngLatBounds(), r = box.getBoundingClientRect(), side = (s) => box.querySelector(s).getBoundingClientRect(); l.forEach(q => b.extend(q)); // all of it in view, and no mark under a button
      const v = map.cameraForBounds(b, { padding: { top: side('.tl').bottom - r.top + 36, bottom: r.bottom - side('.br').top + 36, left: 45, right: 45 }, maxZoom: 20, bearing: map.getBearing(), pitch: map.getPitch() }); if (v) go(v.center, v.zoom, still); },
    tilt(on3, bearing) { for (const l of plain ? ['own-line'] : ['own-line', 'houses']) map.setPaintProperty(l, 'line-opacity', on3 ? .35 : 1); map.setLayoutProperty('blocks', 'visibility', on3 ? 'visible' : 'none'); on3 ? (map.dragRotate.enable(), map.touchZoomRotate.enableRotation()) : (map.dragRotate.disable(), map.touchZoomRotate.disableRotation()); map.easeTo({ pitch: on3 ? 62 : 0, bearing: on3 ? bearing : 0, duration: 700 }); },
    solid(l) { map.getSource('blocks').setData({ type: 'FeatureCollection', features: l.map(b => poly(b.line ? [line(b.line, b.w)] : b.rings, { color: b.color, top: b.top, base: b.base || 0 })) }); },
    frame: () => new Promise(ok => { map.once('render', () => ok(map.getCanvas())); map.triggerRepaint(); }), away: () => map.remove()
  };
}
