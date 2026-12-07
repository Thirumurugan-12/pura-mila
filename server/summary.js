// Per-shop rollup for the officer view.
import { TOLERANCE_KG } from './rules.js';

export const FLAG_ORDER = { RED: 0, AMBER: 1, OK: 2 };

// A shop is listed on the board only once it has this many reports in the month. With fewer, the
// dealer could work out which family reported (shop + month + kilos), so it is counted, not shown.
export const MIN_REPORTS_SHOWN = 5;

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

/**
 * What the officer board may see: shops with at least MIN_REPORTS_SHOWN reports, plus a count of the
 * shops and reports held back. Held-back shops expose no shop number, kilos or percentages.
 */
export function boardSummary(reports, opts) {
  const all = summariseShops(reports, opts);
  const shops = all.filter((s) => s.reports >= MIN_REPORTS_SHOWN);
  const held = all.filter((s) => s.reports < MIN_REPORTS_SHOWN);
  return { shops, hidden: { shops: held.length, reports: held.reduce((n, s) => n + s.reports, 0) }, minReports: MIN_REPORTS_SHOWN };
}
