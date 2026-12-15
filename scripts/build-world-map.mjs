// Bouwt de ondergrond voor de wereldkaart op de homepage: src/data/map/world.json.
//
// Draai (zelden nodig: alleen als de kaart anders moet):
//   node build-world-map.mjs <ne_50m_admin_0_countries.geojson> <uitmap>
// Bron: Natural Earth (publiek domein), landen 50m.
// Projectie: Miller cilindrisch (zoals de kaarten die iedereen kent, maar met minder opgeblazen polen),
// uitsnede 57°Z tot 75°N. Antarctica en poolgebieden vallen weg.
import fs from 'node:fs';
import path from 'node:path';

const [, , countriesFile, outDir] = process.argv;
const W = 1200;                       // breedte van de viewBox
const LAT_MIN = -57, LAT_MAX = 75;    // uitsnede
const TOL = 0.75;                     // vereenvoudiging in viewBox-eenheden
const MIN_AREA = 2.2;                 // eilandjes kleiner dan dit (px²) vallen weg
const SMALL = ['SG', 'HK', 'MO', 'LI', 'MC', 'AD', 'LU', 'MT', 'SM', 'VA', 'BH', 'QA', 'MV', 'MU', 'SC', 'BN', 'CY'];
const rad = (d) => (d * Math.PI) / 180;

const miller = (lat) => 1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * rad(lat)));
const K = W / (2 * Math.PI);          // px per radiaal
const yTop = miller(LAT_MAX);
const H = Math.round((yTop - miller(LAT_MIN)) * K);
const proj = (lon, lat) => [((rad(lon) + Math.PI) * K), (yTop - miller(lat)) * K];

const area = (r) => { let a = 0; for (let i = 0; i < r.length; i++) { const [x1, y1] = r[i], [x2, y2] = r[(i + 1) % r.length]; a += x1 * y2 - x2 * y1; } return Math.abs(a) / 2; };
function dp(pts, tol) {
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
function simplifyRing(p, tol) {          // gesloten ring: eerst op het verste punt splitsen
  const last = p[p.length - 1];
  if (last[0] === p[0][0] && last[1] === p[0][1]) p = p.slice(0, -1);
  if (p.length < 4) return p;
  let m = 0, md = -1;
  for (let i = 1; i < p.length; i++) { const d = Math.hypot(p[i][0] - p[0][0], p[i][1] - p[0][1]); if (d > md) { md = d; m = i; } }
  const a = dp(p.slice(0, m + 1), tol), b = dp([...p.slice(m), p[0]], tol);
  return [...a, ...b.slice(1, -1)];
}
const fmt = (n) => (Math.round(n * 10) / 10).toString();
const polysOf = (g) => g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];

const base = [];
for (const f of JSON.parse(fs.readFileSync(countriesFile, 'utf8')).features) {
  const p = f.properties; const iso = p.ISO_A2_EH !== '-99' ? p.ISO_A2_EH : p.ISO_A2;
  if (iso === 'AQ') continue;
  const minArea = SMALL.includes(iso) ? 0.05 : MIN_AREA;
  let d = '';
  for (const poly of polysOf(f.geometry)) {
    const ring0 = poly[0];
    const la = ring0.reduce((s, c) => s + c[1], 0) / ring0.length;
    if (la < LAT_MIN || la > LAT_MAX + 4) continue;
    const rings = [];
    poly.forEach((ring, i) => {
      const pts = simplifyRing(ring.map(([lo, lat]) => proj(lo, Math.max(Math.min(lat, 89), -89))), TOL);
      if (pts.length < 4 || area(pts) < (i === 0 ? minArea : minArea * 2)) return;
      rings.push('M' + pts.map(([x, y]) => fmt(x) + ' ' + fmt(y)).join('L') + 'Z');
    });
    d += rings.join('');
  }
  if (d) base.push({ id: iso, name: p.NAME, d });
}
const out = {
  _comment: 'Gegenereerd door scripts/build-world-map.mjs uit Natural Earth (publiek domein). Niet met de hand aanpassen.',
  id: 'world', viewBox: [W, H], proj: { kind: 'miller', k: K, yTop }, base,
};
const file = path.join(outDir, 'world.json');
fs.writeFileSync(file, JSON.stringify(out));
console.log('world viewBox', W, H, '| landen', base.length, '|', (fs.statSync(file).size / 1024).toFixed(0), 'KB');
