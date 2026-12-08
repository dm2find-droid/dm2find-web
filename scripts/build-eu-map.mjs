// Bouwt src/data/map/europe.json: de vaste ondergrond voor de bronnenkaart op /platform.
//
// Draai (zelden nodig, alleen om de kaart te vergroten of een regio toe te voegen):
//   npm i topojson-server topojson-client           (in een lege tempmap)
//   node build-eu-map.mjs <ne_50m_admin_0_countries.geojson> <ne_10m_admin_1_states_provinces.geojson> <uit.json>
// Bron: Natural Earth (publiek domein), laagpunt 50m landen en 10m provincies.
// Projectie: Lambert equal-area azimutaal, middelpunt 10°O 52°N (ETRS89-LAEA, bolvormig).
// Welke regio met welke bron gekleurd wordt, staat NIET hier maar in src/data/source-map.json.
import fs from 'node:fs';
import { topology } from 'topojson-server';
import { merge } from 'topojson-client';

const [, , countriesFile, adm1File, outFile] = process.argv;
const W = 760;                      // breedte van de viewBox
const TOL = 0.55;                   // vereenvoudiging in viewBox-eenheden
const MIN_AREA = 0.9;               // eilandjes kleiner dan dit (px²) vallen weg
const LON0 = 10, LAT0 = 52;
const rad = (d) => (d * Math.PI) / 180;

/* ---- projectie (zelfde formules staan in src/components/SourcesMap.astro) ---- */
function laea(lon, lat, lon0 = LON0, lat0 = LAT0) {
  const l = rad(lon - lon0), p = rad(lat), p0 = rad(lat0);
  const k = Math.sqrt(2 / (1 + Math.sin(p0) * Math.sin(p) + Math.cos(p0) * Math.cos(p) * Math.cos(l)));
  return [k * Math.cos(p) * Math.sin(l), k * (Math.cos(p0) * Math.sin(p) - Math.sin(p0) * Math.cos(p) * Math.cos(l))];
}
// uitsnede van Europa (lon/lat-hoeken) bepaalt schaal en viewBox
const corners = [[-11, 34.6], [-11, 70.5], [32, 70.5], [32, 34.6], [10, 71], [10, 34.6], [-5, 36], [27, 59]];
const raw = corners.map(([lo, la]) => laea(lo, la));
const minX = Math.min(...raw.map((r) => r[0])), maxX = Math.max(...raw.map((r) => r[0]));
const minY = Math.min(...raw.map((r) => r[1])), maxY = Math.max(...raw.map((r) => r[1]));
const S = W / (maxX - minX);
const EXTRA = 104;                  // vrije strook onderaan voor het kader met de Canarische Eilanden
const H0 = Math.round((maxY - minY) * S);
const H = H0 + EXTRA;
const tx = -minX * S, ty = maxY * S;
const proj = (lon, lat) => { const [x, y] = laea(lon, lat); return [x * S + tx, -y * S + ty]; };

/* ---- meetkunde ---- */
const inEurope = (ring) => {   // zwaartepunt van de buitenring binnen de uitsnede?
  let sx = 0, sy = 0; for (const [x, y] of ring) { sx += x; sy += y; }
  const lo = sx / ring.length, la = sy / ring.length;
  return lo > -12 && lo < 33 && la > 35 && la < 72;
};
const area = (r) => { let a = 0; for (let i = 0; i < r.length; i++) { const [x1, y1] = r[i], [x2, y2] = r[(i + 1) % r.length]; a += x1 * y2 - x2 * y1; } return Math.abs(a) / 2; };
function dp(pts, tol) {          // Douglas-Peucker, iteratief
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const st = [[0, pts.length - 1]];
  while (st.length) {
    const [a, b] = st.pop(); let md = 0, mi = -1;
    const [ax, ay] = pts[a], [bx, by] = pts[b]; const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1e-9;
    for (let i = a + 1; i < b; i++) { const d = Math.abs(dy * pts[i][0] - dx * pts[i][1] + bx * ay - by * ax) / L; if (d > md) { md = d; mi = i; } }
    if (md > tol) { keep[mi] = 1; st.push([a, mi], [mi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
function simplifyRing(p, tol) {   // een gesloten ring: eerst op het verste punt splitsen, anders valt Douglas-Peucker uit
  const last = p[p.length - 1];
  if (last[0] === p[0][0] && last[1] === p[0][1]) p = p.slice(0, -1);
  if (p.length < 4) return p;
  let m = 0, md = -1;
  for (let i = 1; i < p.length; i++) { const d = Math.hypot(p[i][0] - p[0][0], p[i][1] - p[0][1]); if (d > md) { md = d; m = i; } }
  const a = dp(p.slice(0, m + 1), tol), b = dp([...p.slice(m), p[0]], tol);
  return [...a, ...b.slice(1, -1)];
}
const fmt = (n) => (Math.round(n * 10) / 10).toString();
function toPath(polys, project, minArea = MIN_AREA) {   // polys: [[ring, ring..], ..] in lon/lat
  let d = '';
  for (const poly of polys) {
    const rings = [];
    poly.forEach((ring, i) => {
      let p = ring.map(([lo, la]) => project(lo, la)); 
      p = simplifyRing(p, TOL);
      if (p.length < 4 || area(p) < (i === 0 ? minArea : minArea * 2)) return;
      rings.push('M' + p.map(([x, y]) => fmt(x) + ' ' + fmt(y)).join('L') + 'Z');
    });
    if (rings.length && poly[0] && rings[0]) d += rings.join('');
  }
  return d;
}
const polysOf = (geom) => geom.type === 'Polygon' ? [geom.coordinates] : geom.type === 'MultiPolygon' ? geom.coordinates : [];

/* ---- landen ---- */
const countries = JSON.parse(fs.readFileSync(countriesFile, 'utf8')).features;
const base = [];
for (const f of countries) {
  const p = f.properties; const iso = p.ISO_A2 !== '-99' ? p.ISO_A2 : p.ISO_A2_EH;
  const polys = polysOf(f.geometry).filter((poly) => inEurope(poly[0]));
  if (!polys.length) continue;
  const small = ['LU', 'LI', 'AD', 'MC', 'SM', 'VA', 'MT'].includes(iso);
  const d = toPath(polys, proj, small ? 0.05 : MIN_AREA);
  if (d) base.push({ id: iso, name: p.NAME, d });
}

/* ---- regio's (admin-1), alleen wat in REGIONS staat; provincies tot regio samengevoegd ---- */
const REGIONS = [
  // Spanje: autonome gemeenschappen (NE noemt ze 'region')
  ...['Andalucía', 'Aragón', 'Asturias', 'Cantabria', 'Castilla y León', 'Castilla-La Mancha', 'Cataluña', 'Extremadura', 'Foral de Navarra',
      'Galicia', 'Islas Baleares', 'La Rioja', 'Madrid', 'Murcia', 'País Vasco', 'Valenciana']
    .map((v) => ({ iso: 'ES', by: 'region', value: v })),
  { iso: 'ES', by: 'region', value: 'Canary Is.', inset: true },
  { iso: 'IT', by: 'region', value: 'Emilia-Romagna' },
  { iso: 'IT', by: 'name', value: 'Bozen' },        // Zuid-Tirol
  { iso: 'NL', by: 'name', value: 'Groningen' },
  { iso: 'BE', by: 'region', value: 'Flemish' },
];
const adm1 = JSON.parse(fs.readFileSync(adm1File, 'utf8')).features;
const insetProj = (() => {      // Canarische Eilanden: zelfde schaal, eigen middelpunt, in een kader linksonder
  const bx = 8, by = H0 + 6, bw = 176, bh = EXTRA - 14;
  const c = laea(-15.9, 28.3, -15.9, 28.3); // = [0,0]
  return (lon, lat) => { const [x, y] = laea(lon, lat, -15.9, 28.3); return [x * S * 1.7 + bx + bw / 2 - c[0], -y * S * 1.7 + by + bh / 2 + c[1]]; };
})();
const regions = []; let inset = null;
for (const r of REGIONS) {
  const feats = adm1.filter((f) => f.properties.iso_a2 === r.iso && f.properties[r.by] === r.value);
  if (!feats.length) { console.error('GEEN provincies voor', r); process.exit(1); }
  const topo = topology({ a: { type: 'FeatureCollection', features: feats } }, 1e6);
  const geom = merge(topo, topo.objects.a.geometries);
  const polys = polysOf(geom).filter((poly) => r.inset || inEurope(poly[0]));
  const d = toPath(polys, r.inset ? insetProj : proj, 0.2);
  const id = r.iso + ':' + r.value;
  if (r.inset) inset = { id, iso: r.iso, d, box: [8, H0 + 6, 176, EXTRA - 14] };
  else regions.push({ id, iso: r.iso, d });
}

const out = {
  _comment: 'Gegenereerd door tools/build-eu-map.mjs uit Natural Earth (publiek domein). Niet met de hand aanpassen; welke bron welke regio kleurt staat in source-map.json.',
  viewBox: [W, H], proj: { lon0: LON0, lat0: LAT0, scale: S, tx, ty }, base, regions, inset,
};
fs.writeFileSync(outFile, JSON.stringify(out));
console.log('viewBox', W, H, '| landen', base.length, '| regio\'s', regions.length, '| inset', !!inset, '|', (fs.statSync(outFile).size / 1024).toFixed(0), 'KB');
