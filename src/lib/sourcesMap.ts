/**
 * Bronnenkaart voor /platform: tekent uit sources.json welke open toerismedata
 * al verbonden is. Alles wat de kaart beweert komt uit twee bestanden:
 *   - sources.json     welke bron bestaat en of hij 'connected' is
 *   - source-map.json  welk gebied bij welke bron hoort en in welke kleur
 * Geen enkele bron staat hier hard in. Een bron die niet verbonden is, staat niet op de kaart.
 * De ondergrond (landen en regio's) is europe.json of asia.json, gemaakt door scripts/build-source-maps.mjs.
 * Elke bron hoort bij één kaart: `map` in source-map.json (standaard 'europe').
 */
export interface Src { id: string; name: string; geo: string; country: string; status: string }
export interface Dest { dataSource: string | null; coords?: [number, number]; name: { en: string } }
interface Geo {
  id?: string;
  viewBox: [number, number];
  proj: { lon0: number; lat0: number; scale: number; tx: number; ty: number };
  base: { id: string; name: string; d: string }[];
  regions: { id: string; iso: string; d: string }[];
  inset: { id: string; iso: string; d: string; box: [number, number, number, number] } | null;
}
interface Entry { map?: string; color: string; where: string; areas?: string[]; points?: boolean; count?: boolean; noun?: [string, string] }

const rad = (d: number) => (d * Math.PI) / 180;
/** Zelfde formules als scripts/build-source-maps.mjs (Lambert equal-area, 10°O 52°N). */
export function project(geo: Geo, lon: number, lat: number): [number, number] {
  const { lon0, lat0, scale, tx, ty } = geo.proj;
  const l = rad(lon - lon0), p = rad(lat), p0 = rad(lat0);
  const k = Math.sqrt(2 / (1 + Math.sin(p0) * Math.sin(p) + Math.cos(p0) * Math.cos(p) * Math.cos(l)));
  const x = k * Math.cos(p) * Math.sin(l);
  const y = k * (Math.cos(p0) * Math.sin(p) - Math.sin(p0) * Math.cos(p) * Math.cos(l));
  return [x * scale + tx, -y * scale + ty];
}

export function buildSourcesMap(geo: Geo, sources: Src[], map: Record<string, Entry>, dests: Dest[], mapId = 'europe') {
  const warnings: string[] = [];
  const baseIds = new Set(geo.base.map((b) => b.id));
  const regionIds = new Set([...geo.regions.map((r) => r.id), ...(geo.inset ? [geo.inset.id] : [])]);
  const nameOf = new Map(geo.base.map((b) => [b.id, b.name]));

  const connected = sources.filter((s) => s.status === 'connected');
  const legend: { id: string; name: string; where: string; color: string; href: string; destinations: number; extra: string }[] = [];
  const outside: { id: string; name: string; geo: string; href: string }[] = [];
  const fill = new Map<string, string>();      // base-id of 'regionid' -> bron-id
  const points: { x: number; y: number; src: string; title: string }[] = [];

  for (const s of connected) {
    const e = map[s.id];
    if (e && (e.map ?? 'europe') !== mapId) continue;        // staat op een andere kaart (bijv. Azië)
    const own = dests.filter((d) => d.dataSource === s.id);
    if (!e) {
      // Niet op de kaart: buiten de uitsnede is normaal (Korea, Japan, ...); in Europa is het een vergeten regel.
      if (baseIds.has(s.country)) warnings.push(`bron "${s.id}" (${s.country}) is verbonden maar staat niet in source-map.json`);
      else outside.push({ id: s.id, name: s.name, geo: s.geo, href: `/data/${s.id}` });
      continue;
    }
    let drawn = 0;
    for (const a of e.areas ?? []) {
      const [kind, ...rest] = a.split(':'); const key = rest.join(':');
      if (kind === 'country' && baseIds.has(key)) { fill.set('c:' + key, s.id); drawn++; }
      else if (kind === 'adm1' && regionIds.has(key)) { fill.set('r:' + key, s.id); drawn++; }
      else warnings.push(`bron "${s.id}": gebied "${a}" bestaat niet in europe.json`);
    }
    let extra = '';
    if (e.points) {
      for (const d of own) {
        if (!d.coords) continue;
        const [x, y] = project(geo, d.coords[1], d.coords[0]);
        points.push({ x, y, src: s.id, title: `${d.name.en}: ${s.name}` });
        drawn++;
      }
      if (e.count) { const n = own.length; extra = `${n} ${n === 1 ? (e.noun?.[0] ?? 'destination') : (e.noun?.[1] ?? 'destinations')}`; }
    }
    if (!drawn) { warnings.push(`bron "${s.id}" heeft niets om te tekenen (geen gebied, geen bestemmingen met coördinaten)`); continue; }
    legend.push({ id: s.id, name: s.name, where: e.where, color: e.color, href: `/data/${s.id}`, destinations: own.length, extra });
  }

  const colorOf = (srcId?: string) => (srcId ? map[srcId].color : null);
  const land = geo.base.map((b) => {
    const src = fill.get('c:' + b.id);
    const s = src ? sources.find((x) => x.id === src)! : null;
    return { id: b.id, d: b.d, src: src ?? null, color: colorOf(src), title: s ? `${b.name}: ${s.name}` : b.name };
  });
  const regions = geo.regions.map((r) => {
    const src = fill.get('r:' + r.id);
    const s = src ? sources.find((x) => x.id === src)! : null;
    return { id: r.id, d: r.d, src: src ?? null, color: colorOf(src), title: `${r.id.split(':')[1]}${s ? ': ' + s.name : ''}` };
  }).filter((r) => r.src);                         // regio's zonder bron vallen samen met het land eronder
  const inset = geo.inset ? (() => {
    const src = fill.get('r:' + geo.inset.id);
    return { ...geo.inset, src: src ?? null, color: colorOf(src), title: 'Canary Islands' + (src ? ': ' + sources.find((x) => x.id === src)!.name : '') };
  })() : null;

  return { viewBox: geo.viewBox, land, regions, inset, points, legend, outside, warnings, countryName: (iso: string) => nameOf.get(iso) ?? iso };
}
