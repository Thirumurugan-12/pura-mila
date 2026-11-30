// Demo reports so the officer view has something to show on first start.
// 5 UP, 2 Bihar and 2 Tamil Nadu shops, ~50 reports in the current month.
// Three shops are clearly RED (two UP, one TN), one AMBER, the rest OK. All marked demo:true.
const randomUUID = () => crypto.randomUUID();
import { checkReceipt } from './rules.js';
import { currentMonth, makeRefId } from './slip.js';

// shopId, state, reports, how many of them short, typical short kg
export const DEMO_SHOPS = [
  { state: 'UP', shopId: '214', reports: 8, short: 6, shortKg: [3, 5] },
  { state: 'UP', shopId: '108', reports: 6, short: 4, shortKg: [2, 4] },
  { state: 'UP', shopId: '331', reports: 6, short: 2, shortKg: [1, 2] },
  { state: 'UP', shopId: '412', reports: 5, short: 0, shortKg: [0, 0] },
  { state: 'UP', shopId: '519', reports: 5, short: 1, shortKg: [1, 1] },
  { state: 'BR', shopId: '1021', reports: 5, short: 0, shortKg: [0, 0] },
  { state: 'BR', shopId: '1187', reports: 5, short: 1, shortKg: [2, 2] },
  { state: 'TN', shopId: '2207', reports: 6, short: 4, shortKg: [3, 5] },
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

export function buildDemoReports(ent, now = new Date()) {
  const rand = mulberry32(20261130);
  const month = currentMonth(now);
  const [y, m] = month.split('-').map(Number);
  const daysSoFar = Math.max(1, Math.min(28, Number(now.toISOString().slice(8, 10))));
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
      });
    }
  }
  return out.sort((a, b) => a.ts.localeCompare(b.ts));
}

/**
 * Seed demo data when the store is empty, or for any state that has no reports
 * at all yet (e.g. a state added to data/entitlements.json later).
 * Returns the number of reports added.
 */
export function seedIfEmpty(store, ent, now = new Date()) {
  const existing = store.list();
  const haveStates = new Set(existing.map((r) => r.state));
  const reports = buildDemoReports(ent, now).filter((r) => existing.length === 0 || !haveStates.has(r.state));
  if (reports.length) store.addMany(reports);
  return reports.length;
}
