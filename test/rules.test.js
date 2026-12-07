import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkReceipt, computeEntitlement, ValidationError } from '../server/rules.js';
import { speechFor, buildSlip, makeRefId, REF_ID_RE, moneyText } from '../server/slip.js';
import { summariseShops, boardSummary, MIN_REPORTS_SHOWN } from '../server/summary.js';
import { buildDemoReports, seedDemo, monthBefore, DEMO_MONTHS } from '../server/seed.js';
import { ent, GRAINS, STATES, expectedEntitlement } from './helpers.js';

const ST = STATES.includes('UP') ? 'UP' : STATES[0];
const M = 5;
const E = expectedEntitlement(ST, 'PHH', M);
const base = { state: ST, cardType: 'PHH', members: M };
const full = () => Object.fromEntries(GRAINS.map((g) => [g, E[g]]));
// take `kg` off the largest grain
const bigGrain = GRAINS.reduce((a, g) => (E[g] > E[a] ? g : a), GRAINS[0]);
const minus = (kg) => ({ ...full(), [bigGrain]: E[bigGrain] - kg });

test('entitlement matches data/entitlements.json for every state and card type', () => {
  for (const s of STATES) {
    for (const m of [1, 4, 7]) assert.deepEqual(computeEntitlement(ent, s, 'PHH', m), expectedEntitlement(s, 'PHH', m));
    assert.deepEqual(computeEntitlement(ent, s.toLowerCase(), 'AAY', 9), expectedEntitlement(s, 'AAY'));
  }
});

test('NFSA totals: 5 kg per PHH member, 35 kg per AAY household', () => {
  for (const s of STATES) {
    assert.equal(computeEntitlement(ent, s, 'PHH', 4).total, 20);
    assert.equal(computeEntitlement(ent, s, 'AAY').total, 35);
  }
});

test('check: FULL', () => {
  const r = checkReceipt(ent, { ...base, received: full() });
  assert.equal(r.status, 'FULL');
  assert.equal(r.short.total, 0);
  assert.equal(speechFor(ent, r).hi, `पूरा मिला। आपको ${E.total} किलो मिलना था, और ${E.total} किलो मिला।`);
  assert.equal(moneyText(r), null);
});

test('check: SHORT, total-based wording first', () => {
  const r = checkReceipt(ent, { ...base, received: minus(2) });
  assert.equal(r.status, 'SHORT');
  assert.equal(r.short.total, 2);
  assert.equal(r.short[bigGrain], 2);
  assert.ok(speechFor(ent, r).hi.startsWith(`आपको ${E.total} किलो मिलना था। आपको ${E.total - 2} किलो मिला। 2 किलो कम मिला`));
});

test('check: status is decided on TOTAL kg (grain swap with same total is FULL)', () => {
  const [a, b] = GRAINS;
  const swapped = { [a]: E[a] + 1, [b]: E[b] - 1 };
  const r = checkReceipt(ent, { ...base, received: swapped });
  assert.equal(r.status, 'FULL');
  assert.equal(r.short[b], 1); // per-grain shortfall is advisory only
});

test('check: OVER', () => {
  const r = checkReceipt(ent, { ...base, received: { ...full(), [bigGrain]: E[bigGrain] + 5 } });
  assert.equal(r.status, 'OVER');
  assert.equal(r.short.total, 0);
});

test('check: tolerance (< 0.25 kg short is FULL, 0.25 is SHORT)', () => {
  assert.equal(checkReceipt(ent, { ...base, received: minus(0.2) }).status, 'FULL');
  assert.equal(checkReceipt(ent, { ...base, received: minus(0.25) }).status, 'SHORT');
  assert.equal(checkReceipt(ent, { ...base, received: minus(-0.2) }).status, 'FULL');
});

test('check: AAY ignores members (even invalid ones)', () => {
  const A = expectedEntitlement(ST, 'AAY');
  const r = checkReceipt(ent, { state: ST, cardType: 'AAY', members: 99, received: { [GRAINS[0]]: A[GRAINS[0]] } });
  assert.equal(r.entitled.total, 35);
  assert.equal(r.short.total, 35 - A[GRAINS[0]]);
  assert.equal(r.members, null);
});

test('check: missing commodity counts as 0 when the other is given', () => {
  const g = GRAINS[0];
  const r = checkReceipt(ent, { ...base, received: { [g]: E[g] } });
  assert.equal(r.short.total, E.total - E[g]);
});

test('check: moneyValueRs uses numeric rice/wheat from valueRsPerKg and ignores basis/source', () => {
  const r = checkReceipt(ent, { ...base, received: minus(2) });
  const v = ent.valueRsPerKg;
  if (v && typeof v === 'object' && typeof v[bigGrain] === 'number') {
    assert.equal(r.moneyValueRs, Math.round(2 * v[bigGrain]));
    assert.equal(r.moneyBasis, v.basis ?? null);
    assert.match(moneyText(r).en, /^The missing grain is worth about ₹[\d,]+ to the government \(FCI cost\)\.$/);
  }
  const none = { ...ent, valueRsPerKg: undefined };
  assert.equal(checkReceipt(none, { ...base, received: minus(2) }).moneyValueRs, null);
  assert.equal(checkReceipt({ ...ent, valueRsPerKg: 30 }, { ...base, received: minus(2) }).moneyValueRs, 60);
});

const BAD = [
  [{ ...base, state: 'XX', received: { rice: 1 } }, 'state'],
  [{ ...base, cardType: 'PILA', received: { rice: 1 } }, 'cardType'],
  [{ ...base, members: 0, received: { rice: 1 } }, 'members'],
  [{ ...base, members: 21, received: { rice: 1 } }, 'members'],
  [{ ...base, members: 2.5, received: { rice: 1 } }, 'members'],
  [{ ...base, members: undefined, received: { rice: 1 } }, 'members'],
  [{ ...base, received: { rice: -1 } }, 'received.rice'],
  [{ ...base, received: { rice: 201 } }, 'received.rice'],
  [{ ...base, received: { wheat: 'abc' } }, 'received.wheat'],
  [{ ...base, received: {} }, 'received'],
  [{ ...base }, 'received'],
];
for (const [input, field] of BAD) {
  test(`validation: rejects bad ${field} (${JSON.stringify(input)})`, () => {
    assert.throws(() => checkReceipt(ent, input), (e) => e instanceof ValidationError && e.field === field);
  });
}

test('slip: refId format, sayThis, helpline and complaintUrl', () => {
  const r = checkReceipt(ent, { ...base, received: minus(2) });
  const slip = buildSlip(ent, r, { shopId: '214', month: '2026-11' });
  const st = ent.states[ST];
  assert.match(slip.refId, new RegExp(`^PM-${ST}-2611-[0-9A-Z]{4}$`));
  assert.match(makeRefId('BR', '2026-01'), REF_ID_RE);
  assert.equal(slip.helpline, st.helpline);
  assert.equal(slip.tollFree, st.tollFree ?? null);
  assert.equal(slip.complaintUrl, st.complaintUrl ?? null);
  assert.equal(slip.sayThisHi, `मेरा राशन कार्ड ${st.nameHi} का है। नवंबर 2026 में दुकान नंबर 214 से मुझे ${E.total} किलो की जगह ${E.total - 2} किलो मिला। 2 किलो कम मिला। कृपया शिकायत दर्ज करें।`);
  assert.ok(slip.lines.length >= 5);
});

test('summary: RED / AMBER / OK thresholds and sort order', () => {
  const mk = (shopId, n, short) => Array.from({ length: n }, (_, i) => ({ state: 'UP', month: '2026-11', shopId, shortTotal: i < short ? 2 : 0 }));
  const shops = summariseShops([...mk('A', 4, 0), ...mk('B', 5, 3), ...mk('C', 4, 1), ...mk('D', 4, 4)], { state: 'UP', month: '2026-11' });
  assert.deepEqual(shops.map((s) => [s.shopId, s.flag]), [['B', 'RED'], ['D', 'AMBER'], ['C', 'AMBER'], ['A', 'OK']]);
  assert.equal(shops[0].shortPct, 60);
  assert.equal(shops[0].avgShortKg, 2);
});

test('seed: one RED per demo design (2 UP + 1 TN), 1 AMBER, rest OK, all demo', () => {
  const now = new Date('2026-11-30T10:00:00Z');
  const reports = buildDemoReports(ent, now);
  assert.ok(reports.length >= 40 && reports.length <= 60);
  assert.ok(reports.every((r) => r.demo && r.month === '2026-11' && !('name' in r) && !('phone' in r)));
  const flags = STATES.flatMap((s) => summariseShops(reports, { state: s, month: '2026-11' })).map((s) => s.flag);
  assert.equal(flags.filter((f) => f === 'RED').length, 3);
  assert.equal(flags.filter((f) => f === 'AMBER').length, 1);
  assert.equal(flags.length, 9);
  assert.equal(summariseShops(reports, { state: 'TN', month: '2026-11' })[0].flag, 'RED');
});

const memStore = (recs = []) => ({ list: () => recs.slice(), addMany(r) { recs.push(...r); return r.length; } });

test('seed: monthBefore crosses year boundaries', () => {
  assert.equal(monthBefore('2026-12', 0), '2026-12');
  assert.equal(monthBefore('2026-12', 2), '2026-10');
  assert.equal(monthBefore('2027-01', 1), '2026-12');
});

test('seed: demo data covers this month and the ones before it', () => {
  const store = memStore();
  seedDemo(store, ent, new Date('2026-12-07T10:00:00Z'));
  const months = new Set(store.list().map((r) => r.month));
  assert.deepEqual([...months].sort(), ['2026-10', '2026-11', '2026-12'].slice(-DEMO_MONTHS));
  for (const m of months) {
    const red = STATES.flatMap((s) => summariseShops(store.list(), { state: s, month: m })).filter((s) => s.flag === 'RED');
    assert.equal(red.length, 3, `3 RED shops in ${m}`);
  }
});

test('seed: a store seeded in November still has a December board after restart', () => {
  const store = memStore();
  seedDemo(store, ent, new Date('2026-11-30T10:00:00Z'));
  assert.ok(!store.list().some((r) => r.month === '2026-12'));
  const added = seedDemo(store, ent, new Date('2026-12-01T03:00:00Z'));
  assert.ok(added > 0);
  assert.ok(summariseShops(store.list(), { state: 'UP', month: '2026-12' }).length >= 5);
  // a second start in the same month adds nothing
  assert.equal(seedDemo(store, ent, new Date('2026-12-07T10:00:00Z')), 0);
});

test('seed: real reports are kept and do not block demo data', () => {
  const real = { id: 'x', month: '2026-12', state: 'UP', shopId: '999', shortTotal: 0, status: 'FULL' };
  const store = memStore([real]);
  seedDemo(store, ent, new Date('2026-12-07T10:00:00Z'));
  const list = store.list();
  assert.ok(list.includes(real));
  assert.ok(list.some((r) => r.demo && r.state === 'UP' && r.month === '2026-12'));
});

test('speech and slip come in hi, en and ta', () => {
  const r = checkReceipt(ent, { ...base, received: minus(2) });
  const sp = speechFor(ent, r);
  assert.deepEqual(Object.keys(sp).sort(), ['en', 'hi', 'ta']);
  assert.ok(sp.ta.startsWith(`உங்களுக்கு ${E.total} கிலோ கிடைக்க வேண்டும். ${E.total - 2} கிலோ கிடைத்தது. 2 கிலோ குறைவு`));
  const f = speechFor(ent, checkReceipt(ent, { ...base, received: full() }));
  assert.equal(f.ta, `முழுமையாக கிடைத்தது. உங்களுக்கு ${E.total} கிலோ கிடைக்க வேண்டும், ${E.total} கிலோ கிடைத்தது.`);
  const slip = buildSlip(ent, r, { shopId: '214', month: '2026-11' });
  assert.equal(slip.monthLabelTa, 'நவம்பர் 2026');
  assert.match(slip.sayThisTa, /^என் ரேஷன் அட்டை .+\. நவம்பர் 2026 மாதம் கடை எண் 214 இல் \d+ கிலோவுக்கு பதிலாக \d+ கிலோ மட்டுமே கிடைத்தது\. 2 கிலோ குறைவு\. தயவுசெய்து புகார் பதிவு செய்யுங்கள்\.$/);
  assert.ok(slip.linesTa.length >= 5);
  if (moneyText(r)) assert.ok(moneyText(r).ta.includes('₹'));
});

test('TN entitlement comes from the JSON and totals follow NFSA', { skip: !ent.states.TN }, () => {
  const T = expectedEntitlement('TN', 'PHH', 4);
  assert.deepEqual(computeEntitlement(ent, 'TN', 'PHH', 4), T);
  assert.equal(T.total, 20);
  const r = checkReceipt(ent, { state: 'TN', cardType: 'PHH', members: 4, received: { rice: 15 } });
  assert.equal(r.status, 'SHORT');
  assert.equal(r.short.total, 5);
  const slip = buildSlip(ent, r, { month: '2026-11' });
  assert.equal(slip.stateNameTa, ent.states.TN.nameTa);
  assert.match(slip.sayThisTa, /ரேஷன் கடையில்/);
});

test('board: shops under the minimum are held back as counts only', () => {
  const mk = (shopId, n, short) => Array.from({ length: n }, (_, i) => ({ state: 'UP', month: '2026-11', shopId, shortTotal: i < short ? 3 : 0 }));
  const b = boardSummary([...mk('A', 5, 3), ...mk('B', 4, 4), ...mk('C', 1, 1)], { state: 'UP', month: '2026-11' });
  assert.deepEqual(b.shops.map((s) => [s.shopId, s.flag]), [['A', 'RED']]);
  assert.deepEqual(b.hidden, { shops: 2, reports: 5 });
  assert.equal(b.minReports, MIN_REPORTS_SHOWN);
});
