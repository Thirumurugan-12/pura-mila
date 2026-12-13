// Demo reports so the officer view has something to show on first start.
// 5 UP, 2 Bihar and 2 Tamil Nadu shops, ~50 reports a month, for the current month and the two before it.
// Three shops are clearly RED (two UP, one TN), one AMBER, the rest OK. All marked demo:true.
import { randomUUID } from 'node:crypto';
import { checkReceipt } from './rules.js';
import { currentMonth, makeRefId } from './slip.js';

// shopId, state, reports, how many of them short, typical short kg
export const DEMO_SHOPS = [
  // evidence: how the first short reports know (by index); calls: the last k short reports came from enquiry calls.
  // noScale / noSlip: how many reports (from the first) say the scale was not shown / no slip was given.
  { state: 'UP', shopId: '214', reports: 8, short: 6, shortKg: [3, 5], evidence: ['weighed', 'weighed', 'slip_sms', 'dealer_said'], calls: 2, noScale: 6, noSlip: 5 },
  { state: 'UP', shopId: '108', reports: 6, short: 4, shortKg: [2, 4], evidence: ['dealer_said', 'unsure'], noScale: 3, noSlip: 4 },
  { state: 'UP', shopId: '331', reports: 6, short: 2, shortKg: [1, 2] },
  { state: 'UP', shopId: '412', reports: 5, short: 0, shortKg: [0, 0] },
  { state: 'UP', shopId: '519', reports: 5, short: 1, shortKg: [1, 1] },
  { state: 'BR', shopId: '1021', reports: 5, short: 0, shortKg: [0, 0] },
  { state: 'BR', shopId: '1187', reports: 5, short: 1, shortKg: [2, 2] },
  { state: 'TN', shopId: '2207', reports: 6, short: 4, shortKg: [3, 5], evidence: ['slip_sms', 'counted'], noScale: 2, noSlip: 1 },
  { state: 'TN', shopId: '2315', reports: 5, short: 0, shortKg: [0, 0] },
];

// Small deterministic PRNG so the demo looks the same on every machine.
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 'YYYY-MM' of the month `back` months before `month`.
export function monthBefore(month, back) {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 - back, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

// Demo reports for one month (default: the current month). A past month spreads reports over 28 days;
// the current month only over the days so far. Flags per shop are the same every month by design.
export function buildDemoReports(ent, now = new Date(), month = currentMonth(now)) {
  const [y, m] = month.split('-').map(Number);
  const rand = mulberry32(20261130 + y * 12 + m);
  const isCurrent = month === currentMonth(now);
  const daysSoFar = isCurrent ? Math.max(1, Math.min(28, Number(now.toISOString().slice(8, 10)))) : 28;
  const out = [];
  for (const shop of DEMO_SHOPS) {
    if (!ent.states[shop.state]) continue;
    for (let i = 0; i < shop.reports; i++) {
      const aay = rand() < 0.2;
      const members = aay ? null : 2 + Math.floor(rand() * 5);
      const input = { state: shop.state, cardType: aay ? 'AAY' : 'PHH', members, received: {} };
      const entitled = checkReceipt(ent, { ...input, received: { rice: 0, wheat: 0 } }).entitled;
      let shortKg = 0;
      if (i < shop.short) {
        const [lo, hi] = shop.shortKg;
        shortKg = lo + Math.floor(rand() * (hi - lo + 1));
      }
      // take the shortfall mostly from wheat first, then rice
      const wheatShort = Math.min(entitled.wheat, Math.ceil(shortKg / 2));
      const riceShort = Math.min(entitled.rice, shortKg - wheatShort);
      input.received = { rice: entitled.rice - riceShort, wheat: entitled.wheat - wheatShort };
      const r = checkReceipt(ent, input);
      const day = 1 + Math.floor(rand() * daysSoFar);
      const ts = new Date(Date.UTC(y, m - 1, day, 4 + Math.floor(rand() * 8), Math.floor(rand() * 60))).toISOString();
      out.push({
        id: randomUUID(),
        refId: makeRefId(shop.state, month),
        ts,
        month,
        state: shop.state,
        shopId: shop.shopId,
        cardType: r.cardType,
        members: r.members,
        entitledTotal: r.entitled.total,
        receivedTotal: r.received.total,
        shortTotal: r.short.total,
        status: r.status,
        demo: true,
        demoV: DEMO_VERSION,
        ...(i < shop.short && shop.evidence?.[i] ? { evidence: shop.evidence[i] } : {}),
        ...(i < shop.short && i >= shop.short - (shop.calls || 0) ? { source: 'enquiry' } : {}),
        // every demo family answered the yes/no questions; nobody paid
        scaleShown: !(i < (shop.noScale || 0)),
        slipGiven: !(i < (shop.noSlip || 0)),
        paidMoney: false,
        ...(shop.shopId === '214' && i < 3 ? { missingItems: ['oil'] } : {}),
        ...(shop.shopId === '2207' && i < 2 ? { missingItems: ['dal', 'oil'] } : {}),
      });
    }
  }
  return out.sort((a, b) => a.ts.localeCompare(b.ts));
}

export const DEMO_MONTHS = 3;
// Bump when demo reports gain fields; older demo reports are then replaced (real reports never are).
export const DEMO_VERSION = 5;

/**
 * Keep demo data in the current month and the DEMO_MONTHS - 1 months before it, so the officer
 * board is never empty after a month changes. A state and month that already has demo reports is
 * left alone; real reports are never touched. Returns the number of reports added.
 */
export function seedDemo(store, ent, now = new Date()) {
  if (store.removeWhere && store.list().some((r) => r.demo && r.demoV !== DEMO_VERSION)) store.removeWhere((r) => r.demo && r.demoV !== DEMO_VERSION);
  const existing = store.list();
  const have = new Set(existing.filter((r) => r.demo).map((r) => `${r.state}|${r.month}`));
  const thisMonth = currentMonth(now);
  const reports = [];
  for (let back = 0; back < DEMO_MONTHS; back++) {
    const month = monthBefore(thisMonth, back);
    reports.push(...buildDemoReports(ent, now, month).filter((r) => !have.has(`${r.state}|${r.month}`)));
  }
  if (reports.length) store.addMany(reports);
  return reports.length;
}
