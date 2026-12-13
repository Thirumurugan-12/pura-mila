// Find a family's fair price shop (ration shop) from where they are: nearest by coordinates, or by
// district and a spoken village/area name. Data: IMPDS shop list (Dept. of Food & Public Distribution),
// archived June 2024; built by scripts/build-fps.py into data/fps/<STATE>.csv.gz. No dealer names.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data', 'fps');
export const SHOP_SOURCE = 'IMPDS fair price shop list (Dept. of Food & Public Distribution), June 2024';

/** Spelling-tolerant key for Indian place names written in Latin letters. */
export function placeKey(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z]/g, '')
    .replace(/ph/g, 'f').replace(/z/g, 'j').replace(/w/g, 'v').replace(/q/g, 'k')
    .replace(/(?<=[kgcjtdpbs])h/g, '')
    .replace(/sh/g, 's')
    .replace(/ee|ii/g, 'i').replace(/oo|uu|ou/g, 'u').replace(/aa/g, 'a')
    .replace(/(.)\1+/g, '$1')
    .replace(/(pur|pura|puram|nagar|ganj|gaon|gram|palli|patti|kalan|khurd)$/, (m) => m)
    .replace(/a$/, '');
}

function lev(a, b) {
  if (a === b) return 0;
  if (!a.length || !b.length) return Math.max(a.length, b.length);
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}

/** 0..1, how well a spoken name matches a place name. */
export function nameScore(spoken, place) {
  const a = placeKey(spoken);
  const b = placeKey(place);
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (b.startsWith(a) || a.startsWith(b)) return 0.9 * Math.min(a.length, b.length) / Math.max(a.length, b.length) + 0.1;
  const words = String(place).split(/[\s,/-]+/).map(placeKey).filter(Boolean);
  if (words.includes(a)) return 0.92;
  return Math.max(0, 1 - lev(a, b) / Math.max(a.length, b.length));
}

const km = (la1, lo1, la2, lo2) => {
  const r = Math.PI / 180;
  const x = Math.sin(((la2 - la1) * r) / 2) ** 2 + Math.cos(la1 * r) * Math.cos(la2 * r) * Math.sin(((lo2 - lo1) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(x));
};

export function createShopIndex(dir = DIR) {
  const cache = new Map();
  const available = () => ['UP', 'BR', 'TN'].filter((s) => fs.existsSync(path.join(dir, `${s}.csv.gz`)));

  function load(state) {
    if (cache.has(state)) return cache.get(state);
    const file = path.join(dir, `${state}.csv.gz`);
    if (!fs.existsSync(file)) { cache.set(state, null); return null; }
    const lines = zlib.gunzipSync(fs.readFileSync(file)).toString('utf8').split('\n');
    const rows = [];
    for (let i = 1; i < lines.length; i++) {
      if (!lines[i]) continue;
      const [shop, village, tehsil, district, lat, lon] = lines[i].split(',');
      rows.push({ shop, village, tehsil, district, lat: lat ? Number(lat) : null, lon: lon ? Number(lon) : null });
    }
    const districts = [...new Set(rows.map((r) => r.district))].sort();
    const out = { rows, districts };
    cache.set(state, out);
    return out;
  }

  const view = (r, extra = {}) => ({ shopId: r.shop, village: r.village, tehsil: r.tehsil, district: r.district, ...extra });

  /** Closest district name to what was said, or null. */
  function matchDistrict(state, spoken) {
    const d = load(state);
    if (!d || !spoken) return null;
    let best = null;
    for (const name of d.districts) {
      const s = nameScore(spoken, name);
      if (!best || s > best.s) best = { name, s };
    }
    return best && best.s >= 0.7 ? best.name : null;
  }

  /** Nearest shops to a point, across the states that have coordinates. */
  function near({ lat, lon, state = null, limit = 5 }) {
    const la = Number(lat);
    const lo = Number(lon);
    if (!Number.isFinite(la) || !Number.isFinite(lo) || la < 6 || la > 37 || lo < 68 || lo > 98) return { error: 'lat/lon must be a point in India', field: 'lat' };
    const states = state ? [state] : available();
    const found = [];
    for (const st of states) {
      const d = load(st);
      if (!d) continue;
      for (const r of d.rows) {
        if (r.lat == null) continue;
        if (Math.abs(r.lat - la) > 0.3 || Math.abs(r.lon - lo) > 0.3) continue; // ~30 km box first
        found.push({ st, r, k: km(la, lo, r.lat, r.lon) });
      }
    }
    found.sort((a, b) => a.k - b.k);
    return { shops: found.slice(0, limit).map(({ st, r, k }) => view(r, { state: st, distanceKm: Math.round(k * 10) / 10 })), source: SHOP_SOURCE };
  }

  /** Shops by spoken district and village/area name. */
  function find({ state, district = '', place = '', limit = 5 }) {
    const d = load(state);
    if (!d) return { error: `No shop list for ${state}`, field: 'state' };
    const dist = district ? matchDistrict(state, district) : null;
    if (district && !dist) return { error: `No district like "${district}" in ${state}`, field: 'district', districts: d.districts.length };
    let rows = dist ? d.rows.filter((r) => r.district === dist) : d.rows;
    if (!place) {
      return { district: dist, shops: [], count: rows.length, hint: 'Ask for the village or area to narrow it down.', source: SHOP_SOURCE };
    }
    const scored = [];
    for (const r of rows) {
      const s = Math.max(nameScore(place, r.village), nameScore(place, r.tehsil) * 0.85);
      if (s >= 0.72) scored.push({ r, s });
    }
    scored.sort((a, b) => b.s - a.s);
    return {
      district: dist,
      shops: scored.slice(0, limit).map(({ r, s }) => view(r, { state, match: Math.round(s * 100) / 100 })),
      count: scored.length,
      source: SHOP_SOURCE,
    };
  }

  return { available, near, find, matchDistrict, load };
}
