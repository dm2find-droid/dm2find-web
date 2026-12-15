/**
 * Wereldkaart voor de homepage: waar draaien onze live concierges?
 *
 * Alles wat de kaart toont komt uit destinations.json via de 'destinations'-collectie. Eén bestemming = één stip,
 * ook als hij een EU- en een internationale variant heeft (die staan in één record: tenantId + euTenantId).
 * De ondergrond (landen) is world.json, gemaakt door scripts/build-world-map.mjs.
 *
 * Per land één label (aantal + naam). De Europese kernlanden staan als kolom in de Atlantische Oceaan,
 * met een lijntje naar hun stip, omdat ze anders over elkaar heen vallen. De rest zoekt zelf een vrije plek.
 */
export interface WDest { country: string; countryName: string; coords?: [number, number] }
interface Geo { viewBox: [number, number]; proj: { k: number; yTop: number }; base: { id: string; name: string; d: string }[] }

const rad = (d: number) => (d * Math.PI) / 180;
const miller = (lat: number) => 1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * rad(lat)));
export const projectWorld = (geo: Geo, lon: number, lat: number): [number, number] => [
  (rad(lon) + Math.PI) * geo.proj.k,
  (geo.proj.yTop - miller(lat)) * geo.proj.k,
];

export interface Pill {
  iso: string; name: string; n: number;
  x: number; y: number; w: number; h: number;       // linkerbovenhoek en maat
  ax: number; ay: number;                           // ankerpunt (zwaartepunt van de bestemmingen)
  leader: [number, number, number, number] | null;  // lijntje van anker naar label
  badgeW: number;
}

const H = 26, GAP = 4;
/** Schatting van de tekstbreedte: ruim genoeg voor sans-serif 12,5px; liever te breed dan afgeknipt. */
const textW = (s: string) => Math.ceil([...s].reduce((a, c) => a + (c === ' ' ? 3.4 : /[A-ZÀ-ÖØ-Þ]/.test(c) ? 8.1 : c === 'i' || c === 'l' || c === 'j' || c === 't' || c === 'f' ? 3.6 : /[mw]/i.test(c) ? 9.6 : 6.7), 0));
const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

export function buildWorldMap(geo: Geo, dests: WDest[]) {
  const [W, VH] = geo.viewBox;   // de hele wereld; de getoonde uitsnede (box) is kleiner
  const groups = new Map<string, { iso: string; name: string; pts: [number, number][]; ll: [number, number][] }>();
  const dots: [number, number][] = [];
  const seen = new Set<string>();
  for (const d of dests) {
    if (!d.coords) continue;
    const [x, y] = projectWorld(geo, d.coords[1], d.coords[0]);
    const key = d.country + x.toFixed(0) + ':' + y.toFixed(0);   // stippen die op dezelfde pixel vallen tekenen we één keer
    if (!seen.has(key)) { seen.add(key); dots.push([+x.toFixed(1), +y.toFixed(1)]); }
    const g = groups.get(d.country) ?? { iso: d.country, name: d.countryName, pts: [], ll: [] };
    g.pts.push([x, y]); g.ll.push([d.coords[1], d.coords[0]]);
    groups.set(d.country, g);
  }

  const all = [...groups.values()].map((g) => {
    const [ax, ay] = [median(g.pts.map((p) => p[0])), median(g.pts.map((p) => p[1]))];
    const n = g.pts.length;
    const badgeW = Math.max(20, String(n).length * 8 + 10);
    const w = 5 + badgeW + 6 + textW(g.name) + 10;
    return { iso: g.iso, name: g.name, n, ax, ay, lon: median(g.ll.map((l) => l[0])), w, badgeW, x: 0, y: 0, col: false };
  }).sort((a, b) => b.n - a.n);
  /* In het drukke Europa krijgen alleen de landen met minstens 3 bestemmingen een eigen label; de rest staat als stip op de
     kaart en in de lijst eronder. Buiten Europa is er ruimte genoeg, daar krijgt elk land een label. */
  const crowded = (i: { ax: number; ay: number }) => i.ax > 520 && i.ax < 790 && i.ay < 215;
  const items = all.filter((i) => i.n >= 3 || !crowded(i));

  /* Uitsnede: net groot genoeg voor alle stippen plus ruimte voor de labels. Komt er ooit een bestemming in Australië bij,
     dan groeit de kaart vanzelf mee. */
  const xs = dots.map((d) => d[0]), ys = dots.map((d) => d[1]);
  let bx0 = Math.max(0, Math.min(...xs) - 150), bx1 = Math.min(W, Math.max(...xs) + 120);
  let by0 = Math.max(0, Math.min(...ys) - 70), by1 = Math.min(VH, Math.max(...ys) + 60);
  const MIN_ASPECT = 2.05;
  if ((bx1 - bx0) / (by1 - by0) < MIN_ASPECT) {            // te hoog: x uitbreiden (binnen de wereld), anders y laten staan
    const need = (by1 - by0) * MIN_ASPECT - (bx1 - bx0);
    bx0 = Math.max(0, bx0 - need / 2); bx1 = Math.min(W, bx1 + need / 2);
  }
  const box = { x: Math.floor(bx0), y: Math.floor(by0), w: Math.ceil(bx1 - bx0), h: Math.ceil(by1 - by0) };
  const placed: { x: number; y: number; w: number; h: number }[] = [];
  const hit = (r: { x: number; y: number; w: number; h: number }) =>
    r.x < box.x + 4 || r.y < box.y + 4 || r.x + r.w > box.x + box.w - 4 || r.y + r.h > box.y + box.h - 4 ||
    placed.some((p) => r.x < p.x + p.w + GAP && r.x + r.w + GAP > p.x && r.y < p.y + p.h + GAP && r.y + r.h + GAP > p.y);

  // 1. Europese kern als kolom links van Europa
  const europe = items.filter((i) => i.lon > -12 && i.lon < 18 && i.ax > 520 && i.ay < 190 && i.n >= 5);
  const colX = Math.min(...europe.map((i) => i.ax)) - 36;
  europe.sort((a, b) => a.ay - b.ay);
  const colH = europe.length * (H + 6) - 6;
  let y0 = Math.max(box.y + 8, Math.min(box.y + box.h - colH - 8, median(europe.map((i) => i.ay)) - colH / 2));
  for (const e of europe) { e.col = true; e.x = colX - e.w; e.y = y0; placed.push({ x: e.x, y: e.y, w: e.w, h: H }); y0 += H + 6; }

  // 2. de rest: de dichtstbijzijnde vrije plek rond het anker (hoeken om de 22,5°, afstand in stappen van 6px)
  for (const it of items) {
    if (it.col) continue;
    let best: { x: number; y: number; cost: number } | null = null;
    for (let dist = 14; dist <= 200 && !best; dist += 6) {
      for (let a = 0; a < 16; a++) {
        const ang = (a * Math.PI) / 8, ux = Math.cos(ang), uy = Math.sin(ang);
        const cx = it.ax + ux * (dist + Math.abs(ux) * it.w / 2), cy = it.ay + uy * (dist + Math.abs(uy) * H / 2);
        const r = { x: Math.round(cx - it.w / 2), y: Math.round(cy - H / 2), w: it.w, h: H };
        if (hit(r)) continue;
        const cost = Math.hypot(cx - it.ax, cy - it.ay) - ux * 3;      // lichte voorkeur voor rechts van het anker
        if (!best || cost < best.cost) best = { x: r.x, y: r.y, cost };
      }
    }
    const spot = best ?? { x: Math.round(it.ax - it.w / 2), y: Math.round(it.ay - H / 2) };
    it.x = spot.x; it.y = spot.y; placed.push({ x: it.x, y: it.y, w: it.w, h: H });
  }

  const pills: Pill[] = items.map((it) => {
    const cx = it.x + it.w / 2, cy = it.y + H / 2;
    const inside = it.ax > it.x - 4 && it.ax < it.x + it.w + 4 && it.ay > it.y - 4 && it.ay < it.y + H + 4;
    let leader: Pill['leader'] = null;
    if (!inside) {
      const ex = Math.max(it.x, Math.min(it.ax, it.x + it.w)), ey = Math.max(it.y, Math.min(it.ay, it.y + H));
      leader = [+it.ax.toFixed(1), +it.ay.toFixed(1), +ex.toFixed(1), +ey.toFixed(1)];
    }
    return { iso: it.iso, name: it.name, n: it.n, x: it.x, y: it.y, w: it.w, h: H, ax: +it.ax.toFixed(1), ay: +it.ay.toFixed(1), leader, badgeW: it.badgeW };
  });

  const covered = new Set(all.map((i) => i.iso));
  const land = geo.base.map((b) => ({ id: b.id, name: b.name, d: b.d, cov: covered.has(b.id) }));
  const chips = [...all].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)).map((i) => ({ iso: i.iso, name: i.name, n: i.n }));
  const missing = [...covered].filter((c) => !geo.base.some((b) => b.id === c));
  /* Waar de kaart hoort te beginnen als hij op een smal scherm zijwaarts scrolt: bij het land met de meeste bestemmingen. */
  const focus = Math.max(0, Math.min(1, ((items[0]?.ax ?? box.x + box.w / 2) - box.x) / box.w));
  return { focus, viewBox: [box.x, box.y, box.w, box.h] as [number, number, number, number], land, dots, pills, chips, countries: all.length, total: dests.length, missing };
}
