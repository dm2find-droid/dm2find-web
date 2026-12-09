// Bouwt de vaste ondergrond voor de bronnenkaarten op /platform: src/data/map/europe.json en asia.json.
//
// Draai (zelden nodig: alleen om een kaart te vergroten of een regio toe te voegen):
//   npm i topojson-server topojson-client           (in een lege tempmap)
//   node build-source-maps.mjs <ne_50m_admin_0_countries.geojson> <ne_10m_admin_1_states_provinces.geojson> <uitmap> [europe|asia]
// Bron: Natural Earth (publiek domein), landen 50m en provincies 10m.
// Projectie: Lambert equal-area azimutaal (Europa: ETRS89-LAEA, middelpunt 10°O 52°N), bolvormig.
// Welke bron welk gebied kleurt, staat NIET hier maar in src/data/source-map.json.
import fs from 'node:fs';
import path from 'node:path';
import { topology } from 'topojson-server';
import { merge } from 'topojson-client';

const [, , countriesFile, adm1File, outDir, only] = process.argv;
const W = 760;                      // breedte van de viewBox
const TOL = 0.55;                   // vereenvoudiging in viewBox-eenheden
const MIN_AREA = 0.9;               // eilandjes kleiner dan dit (px²) vallen weg
const rad = (d) => (d * Math.PI) / 180;

/* Eén blok per kaart. corners = uitsnede (lon/lat); bbox = welke landen/eilanden mee mogen
   (zwaartepunt van de buitenring); regions = provincies/regio's die apart gekleurd kunnen worden. */
const MAPS = {
  europe: {
    lon0: 10, lat0: 52,
    corners: [[-11, 34.6], [-11, 70.5], [32, 70.5], [32, 34.6], [10, 71], [10, 34.6], [-5, 36], [27, 59]],
    bbox: { lon: [-12, 33], lat: [35, 72] },
    small: ['LU', 'LI', 'AD', 'MC', 'SM', 'VA', 'MT'],
    extra: 104,                      // vrije strook onderaan voor het kader met de Canarische Eilanden
    regions: [
      ...['Andalucía', 'Aragón', 'Asturias', 'Cantabria', 'Castilla y León', 'Castilla-La Mancha', 'Cataluña', 'Extremadura', 'Foral de Navarra',
          'Galicia', 'Islas Baleares', 'La Rioja', 'Madrid', 'Murcia', 'País Vasco', 'Valenciana']
        .map((v) => ({ iso: 'ES', by: 'region', value: v })),
      { iso: 'ES', by: 'region', value: 'Canary Is.', inset: true },
      { iso: 'IT', by: 'region', value: 'Emilia-Romagna' },
      { iso: 'IT', by: 'name', value: 'Bozen' },        // Zuid-Tirol
      { iso: 'NL', by: 'name', value: 'Groningen' },
      { iso: 'BE', by: 'region', value: 'Flemish' },
    ],
  },
  asia: {
    lon0: 122, lat0: 24,
    corners: [[94, 4], [94, 46], [147, 46], [147, 4], [122, 47], [122, 4], [100, 5], [141, 45.5]],
    bbox: { lon: [92, 150], lat: [3, 53] },
    small: ['SG', 'BN'],
    exclude: ['FM', 'GU', 'MP', 'PW'],   // Micronesië valt binnen de uitsnede maar is ruis
    extra: 0,
    regions: [],                     // Japan en Thailand tekenen we per land of als stip; geen regio's nodig
  },
};

function build(id, cfg) {
  const { lon0: LON0, lat0: LAT0 } = cfg;
  function laea(lon, lat, l0 = LON0, p0d = LAT0) {
    const l = rad(lon - l0), p = rad(lat), p0 = rad(p0d);
    const k = Math.sqrt(2 / (1 + Math.sin(p0) * Math.sin(p) + Math.cos(p0) * Math.cos(p) * Math.cos(l)));
    return [k * Math.cos(p) * Math.sin(l), k * (Math.cos(p0) * Math.sin(p) - Math.sin(p0) * Math.cos(p) * Math.cos(l))];
  }
  const raw = cfg.corners.map(([lo, la]) => laea(lo, la));
  const minX = Math.min(...raw.map((r) => r[0])), maxX = Math.max(...raw.map((r) => r[0]));
  const minY = Math.min(...raw.map((r) => r[1])), maxY = Math.max(...raw.map((r) => r[1]));
  const S = W / (maxX - minX);
  const H0 = Math.round((maxY - minY) * S);
  const H = H0 + cfg.extra;
  const tx = -minX * S, ty = maxY * S;
  const proj = (lon, lat) => { const [x, y] = laea(lon, lat); return [x * S + tx, -y * S + ty]; };

  const inside = (ring) => {
    let sx = 0, sy = 0; for (const [x, y] of ring) { sx += x; sy += y; }
    const lo = sx / ring.length, la = sy / ring.length;
    return lo > cfg.bbox.lon[0] && lo < cfg.bbox.lon[1] && la > cfg.bbox.lat[0] && la < cfg.bbox.lat[1];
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
  function simplifyRing(p, tol) {   // gesloten ring: eerst op het verste punt splitsen, anders valt Douglas-Peucker uit
    const last = p[p.length - 1];
    if (last[0] === p[0][0] && last[1] === p[0][1]) p = p.slice(0, -1);
    if (p.length < 4) return p;
    let m = 0, md = -1;
    for (let i = 1; i < p.length; i++) { const d = Math.hypot(p[i][0] - p[0][0], p[i][1] - p[0][1]); if (d > md) { md = d; m = i; } }
    const a = dp(p.slice(0, m + 1), tol), b = dp([...p.slice(m), p[0]], tol);
    return [...a, ...b.slice(1, -1)];
  }
  const fmt = (n) => (Math.round(n * 10) / 10).toString();
  function toPath(polys, project, minArea = MIN_AREA) {
    let d = '';
    for (const poly of polys) {
      const rings = [];
      poly.forEach((ring, i) => {
        let p = simplifyRing(ring.map(([lo, la]) => project(lo, la)), TOL);
        if (p.length < 4 || area(p) < (i === 0 ? minArea : minArea * 2)) return;
        rings.push('M' + p.map(([x, y]) => fmt(x) + ' ' + fmt(y)).join('L') + 'Z');
      });
      if (rings.length) d += rings.join('');
    }
    return d;
  }
  const polysOf = (g) => g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];

  const base = [];
  for (const f of JSON.parse(fs.readFileSync(countriesFile, 'utf8')).features) {
    const p = f.properties; const iso = p.ISO_A2_EH !== '-99' ? p.ISO_A2_EH : p.ISO_A2;   // _EH: Frankrijk, Noorwegen en Taiwan hebben in ISO_A2 een rare waarde
    if ((cfg.exclude ?? []).includes(iso)) continue;
    const polys = polysOf(f.geometry).filter((poly) => inside(poly[0]));
    if (!polys.length) continue;
    const d = toPath(polys, proj, cfg.small.includes(iso) ? 0.05 : MIN_AREA);
    if (d) base.push({ id: iso, name: p.NAME, d });
  }

  const adm1 = cfg.regions.length ? JSON.parse(fs.readFileSync(adm1File, 'utf8')).features : [];
  const insetBox = [8, H0 + 6, 176, cfg.extra - 14];
  const insetProj = (lon, lat) => {
    const [x, y] = laea(lon, lat, -15.9, 28.3);
    return [x * S * 1.7 + insetBox[0] + insetBox[2] / 2, -y * S * 1.7 + insetBox[1] + insetBox[3] / 2];
  };
  const regions = []; let inset = null;
  for (const r of cfg.regions) {
    const feats = adm1.filter((f) => f.properties.iso_a2 === r.iso && f.properties[r.by] === r.value);
    if (!feats.length) { console.error('GEEN provincies voor', r); process.exit(1); }
    const topo = topology({ a: { type: 'FeatureCollection', features: feats } }, 1e6);
    const geom = merge(topo, topo.objects.a.geometries);
    const polys = polysOf(geom).filter((poly) => r.inset || inside(poly[0]));
    const d = toPath(polys, r.inset ? insetProj : proj, 0.2);
    const rid = r.iso + ':' + r.value;
    if (r.inset) inset = { id: rid, iso: r.iso, d, box: insetBox }; else regions.push({ id: rid, iso: r.iso, d });
  }

  const out = {
    _comment: 'Gegenereerd door scripts/build-source-maps.mjs uit Natural Earth (publiek domein). Niet met de hand aanpassen; welke bron welk gebied kleurt staat in source-map.json.',
    id, viewBox: [W, H], proj: { lon0: LON0, lat0: LAT0, scale: S, tx, ty }, base, regions, inset,
  };
  const file = path.join(outDir, id + '.json');
  fs.writeFileSync(file, JSON.stringify(out));
  console.log(id, 'viewBox', W, H, '| landen', base.length, '| regio\'s', regions.length, '| inset', !!inset, '|', (fs.statSync(file).size / 1024).toFixed(0), 'KB');
}

for (const [id, cfg] of Object.entries(MAPS)) if (!only || only === id) build(id, cfg);
