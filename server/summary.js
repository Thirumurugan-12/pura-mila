// Per-shop rollup for the officer view.
import { TOLERANCE_KG } from './rules.js';

export const FLAG_ORDER = { RED: 0, AMBER: 1, OK: 2 };

// A shop is listed on the board only once it has this many reports in the month. With fewer, the
// dealer could work out which family reported (shop + month + kilos), so it is counted, not shown.
export const MIN_REPORTS_SHOWN = 5;

// How the family knows the amount. weighed (home, kirana or village scale) and slip_sms (the ePoS
// slip or SMS records more than she got) are hard evidence; the rest are her word.
export const EVIDENCE = ['weighed', 'slip_sms', 'dealer_said', 'counted', 'unsure'];
export const HARD_EVIDENCE = ['weighed', 'slip_sms'];
// Things a family can see without weighing: was the scale shown, was a slip or SMS given, did they pay.
export const SIGNS = ['scaleShown', 'slipGiven', 'paidMoney'];
// Items outside the NFSA grain quota (state schemes): we only record whether they were given at all.
export const OTHER_ITEMS = ['oil', 'sugar', 'dal', 'millet', 'salt', 'kerosene'];
// A shop where most families who answered saw a warning sign (scale hidden, no slip, money taken).
export function signsBad(g) { return g.answered >= 3 && g.warned / g.answered >= 0.5; }

/**
 * How much an officer should trust a flag. It never changes the flag itself, only says how strongly
 * the reports back it. null for OK shops.
 * Points: >=8 reports; >=3 distinct days; >=2 hard-evidence short reports; enquiry calls confirming
 * (1 => +1, >=2 => +2); consistent shortfalls; most families saw a warning sign. 0-1 LOW, 2-3 MEDIUM, 4+ HIGH.
 * Caps: all on one day => LOW at most (a burst could be coordinated); no hard evidence and no
 * confirming call => MEDIUM at most.
 */
export function confidenceFor(s) {
  if (!s || s.flag === 'OK') return null;
  let pts = 0;
  if (s.reports >= 8) pts++;
  if (s.days >= 3) pts++;
  if (s.hardEvidence >= 2) pts++;
  if (s.enquiryConfirmed >= 2) pts += 2;
  else if (s.enquiryConfirmed >= 1) pts++;
  if (s.consistent) pts++;
  if (s.signs && signsBad(s.signs)) pts++;
  let level = pts >= 4 ? 'HIGH' : pts >= 2 ? 'MEDIUM' : 'LOW';
  if (s.days < 2) level = 'LOW';
  if (!s.hardEvidence && !s.enquiryConfirmed && level === 'HIGH') level = 'MEDIUM';
  return level;
}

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
    if (!byShop.has(id)) byShop.set(id, { shopId: id, state: r.state, reports: 0, shortReports: 0, totalShortKg: 0, demo: false, hard: 0, enqShort: 0, enq: 0, days: new Set(), minS: Infinity, maxS: 0, sg: { answered: 0, warned: 0, noScale: 0, noSlip: 0, paid: 0 }, missing: {}, wN: 0, wShort: 0, wShortN: 0, calls: { answered: 0, feltLess: 0, noScale: 0 } });
    const s = byShop.get(id);
    if (r.kind === 'enquiry') {
      // Call answers have no kilos: count them apart, never in the kg figures.
      s.calls.answered++;
      if (r.feltLess === true) { s.calls.feltLess++; s.enqShort++; }
      if (r.scaleShown === false) s.calls.noScale++;
      s.enq++;
      if (r.demo) s.demo = true;
      continue;
    }
    s.reports++;
    if (typeof r.ts === 'string') s.days.add(r.ts.slice(0, 10));
    if (r.source === 'enquiry') s.enq++;
    for (const it of Array.isArray(r.missingItems) ? r.missingItems : []) if (OTHER_ITEMS.includes(it)) s.missing[it] = (s.missing[it] || 0) + 1;
    // Weighed reports are measured, not guessed: keep their kilos apart so officers can see them.
    if (r.evidence === 'weighed') {
      s.wN++;
      s.wShort += r.shortTotal || 0;
      if ((r.shortTotal || 0) >= TOLERANCE_KG) s.wShortN++;
    }
    if (SIGNS.some((k) => typeof r[k] === 'boolean')) {
      s.sg.answered++;
      if (r.scaleShown === false) s.sg.noScale++;
      if (r.slipGiven === false) s.sg.noSlip++;
      if (r.paidMoney === true) s.sg.paid++;
      if (r.scaleShown === false || r.slipGiven === false || r.paidMoney === true) s.sg.warned++;
    }
    if ((r.shortTotal || 0) >= TOLERANCE_KG) {
      s.shortReports++;
      s.totalShortKg += r.shortTotal;
      s.minS = Math.min(s.minS, r.shortTotal);
      s.maxS = Math.max(s.maxS, r.shortTotal);
      if (HARD_EVIDENCE.includes(r.evidence)) s.hard++;
      if (r.source === 'enquiry') s.enqShort++;
    }
    if (r.demo) s.demo = true;
  }
  const shops = [...byShop.values()].map((s) => {
    const avg = s.shortReports ? Math.round((s.totalShortKg / s.shortReports) * 10) / 10 : 0;
    const out = {
    shopId: s.shopId,
    state: s.state,
    reports: s.reports,
    shortReports: s.shortReports,
    shortPct: Math.round((s.shortReports / s.reports) * 100),
    avgShortKg: avg,
    totalShortKg: Math.round(s.totalShortKg * 100) / 100,
    flag: flagFor(s.reports, s.shortReports),
    demo: s.demo,
    hardEvidence: s.hard,
    enquiryCalls: s.enq,
    calls: s.calls,
    enquiryConfirmed: s.enqShort,
    days: s.days.size,
    signs: s.sg,
    missingItems: s.missing,
    weighed: { reports: s.wN, shortReports: s.wShortN, avgShortKg: s.wN ? Math.round((s.wShort / s.wN) * 10) / 10 : 0 },
    };
    out.confidence = confidenceFor({ ...out, consistent: s.shortReports >= 3 && s.maxS - s.minS <= avg });
    return out;
  });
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
