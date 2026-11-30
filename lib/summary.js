// Per-shop rollup for the officer view.
import { TOLERANCE_KG } from './rules.js';

export const FLAG_ORDER = { RED: 0, AMBER: 1, OK: 2 };

/** RED: >=5 reports and >=50% short. AMBER: >=3 reports and >=25% short. Else OK. */
export function flagFor(reports, shortReports) {
  const pct = reports ? shortReports / reports : 0;
  if (reports >= 5 && pct >= 0.5) return 'RED';
  if (reports >= 3 && pct >= 0.25) return 'AMBER';
  return 'OK';
}

export function summariseShops(reports, { state, month }) {
  const byShop = new Map();
  for (const r of reports) {
    if (state && r.state !== state) continue;
    if (month && r.month !== month) continue;
    const id = r.shopId || 'unknown';
    if (!byShop.has(id)) byShop.set(id, { shopId: id, state: r.state, reports: 0, shortReports: 0, totalShortKg: 0, demo: false });
    const s = byShop.get(id);
    s.reports++;
    if ((r.shortTotal || 0) >= TOLERANCE_KG) {
      s.shortReports++;
      s.totalShortKg += r.shortTotal;
    }
    if (r.demo) s.demo = true;
  }
  const shops = [...byShop.values()].map((s) => ({
    shopId: s.shopId,
    state: s.state,
    reports: s.reports,
    shortReports: s.shortReports,
    shortPct: Math.round((s.shortReports / s.reports) * 100),
    avgShortKg: s.shortReports ? Math.round((s.totalShortKg / s.shortReports) * 10) / 10 : 0,
    totalShortKg: Math.round(s.totalShortKg * 100) / 100,
    flag: flagFor(s.reports, s.shortReports),
    demo: s.demo,
  }));
  shops.sort(
    (a, b) =>
      FLAG_ORDER[a.flag] - FLAG_ORDER[b.flag] || b.shortPct - a.shortPct || b.totalShortKg - a.totalShortKg || b.reports - a.reports || a.shopId.localeCompare(b.shopId),
  );
  return shops;
}
