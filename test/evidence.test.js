import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../server/index.js';
import { createStore } from '../server/store.js';
import { createServices } from '../server/services.js';
import { seedDemo, buildDemoReports, DEMO_VERSION } from '../server/seed.js';
import { confidenceFor, boardSummary, summariseShops, signsBad } from '../server/summary.js';
import { openToolbox, systemInstruction } from '../server/live.js';
import { ent } from './helpers.js';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'pm-ev-'));
const base = { flag: 'RED', reports: 5, days: 3, hardEvidence: 0, enquiryConfirmed: 0, consistent: false };

test('confidence: OK shops have none; a one-day burst is LOW at most', () => {
  assert.equal(confidenceFor({ ...base, flag: 'OK' }), null);
  assert.equal(confidenceFor({ ...base, reports: 10, days: 1, hardEvidence: 5, enquiryConfirmed: 3, consistent: true }), 'LOW');
});

test('confidence: without hard evidence or confirming calls it stays MEDIUM at most', () => {
  assert.equal(confidenceFor({ ...base, reports: 9, days: 4, consistent: true }), 'MEDIUM');
  assert.equal(confidenceFor({ ...base, reports: 9, days: 4, consistent: true, enquiryConfirmed: 2 }), 'HIGH');
  assert.equal(confidenceFor({ ...base, days: 2 }), 'LOW');
});

test('confidence: old reports without the new fields still summarise', () => {
  const reports = Array.from({ length: 5 }, (_, i) => ({ state: 'UP', month: '2026-11', shopId: '9', shortTotal: 4, ts: `2026-11-0${i + 1}T05:00:00Z` }));
  const [s] = summariseShops(reports, { state: 'UP', month: '2026-11' });
  assert.equal(s.flag, 'RED');
  assert.equal(s.hardEvidence, 0);
  assert.equal(s.days, 5);
  assert.equal(s.confidence, 'MEDIUM');
});

test('demo data: 214 HIGH, 108 and 2207 MEDIUM, 331 LOW; flags unchanged', () => {
  const r = buildDemoReports(ent, new Date('2026-12-13T10:00:00Z'));
  const get = (st, id) => boardSummary(r, { state: st }).shops.find((s) => s.shopId === id);
  assert.deepEqual([get('UP', '214').flag, get('UP', '214').confidence], ['RED', 'HIGH']);
  assert.equal(get('UP', '214').enquiryConfirmed, 2);
  assert.deepEqual([get('UP', '108').flag, get('UP', '108').confidence], ['RED', 'MEDIUM']);
  assert.deepEqual([get('UP', '331').flag, get('UP', '331').confidence], ['AMBER', 'LOW']);
  assert.deepEqual([get('TN', '2207').flag, get('TN', '2207').confidence], ['RED', 'MEDIUM']);
});

test('seed: outdated demo reports are replaced, real reports are kept', () => {
  const dir = tmp();
  try {
    const store = createStore(dir);
    store.addMany([{ id: 'a', state: 'UP', month: '2026-12', shopId: '214', shortTotal: 3, demo: true }, { id: 'real', state: 'UP', month: '2026-12', shopId: '5', shortTotal: 0 }]);
    seedDemo(store, ent, new Date('2026-12-13T10:00:00Z'));
    const all = store.list();
    assert.ok(all.some((r) => r.id === 'real'));
    assert.ok(!all.some((r) => r.id === 'a'));
    assert.ok(all.filter((r) => r.demo).every((r) => r.demoV === DEMO_VERSION));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('api: evidence is stored, a bad one is refused, and source cannot be claimed', async () => {
  const dir = tmp();
  const store = createStore(dir);
  const app = createApp({ entitlements: ent, store, env: {} });
  const server = await new Promise((r) => { const s = app.listen(0, () => r(s)); });
  const url = `http://127.0.0.1:${server.address().port}/api/reports`;
  const post = (b) => fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
  const body = { state: 'UP', cardType: 'PHH', members: 5, received: { rice: 8, wheat: 12 }, consent: true };
  try {
    assert.equal((await post({ ...body, evidence: 'weighed', source: 'enquiry', scaleShown: false, slipGiven: 'no', paidMoney: true, missingItems: ['oil', 'oil', 'gold'] })).status, 201);
    assert.equal((await post({ ...body, evidence: 'magic' })).status, 400);
    const saved = store.list().filter((r) => !r.demo);
    assert.equal(saved.length, 1);
    assert.equal(saved[0].evidence, 'weighed');
    assert.equal(saved[0].source, undefined);
    assert.equal(saved[0].scaleShown, false);
    assert.equal(saved[0].paidMoney, true);
    assert.equal(saved[0].slipGiven, undefined, 'only real yes/no answers are kept');
    assert.deepEqual(saved[0].missingItems, ['oil'], 'known items only, once each');
  } finally {
    server.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('phone bridge: save_report takes evidence and tags the call source', async () => {
  const dir = tmp();
  const store = createStore(dir);
  const svc = createServices({ ent, store, env: {} });
  const box = await openToolbox(svc, ['check_ration', 'get_quota', 'save_report'], { source: 'enquiry' });
  try {
    const decl = box.declarations.find((d) => d.name === 'save_report');
    assert.ok(decl.parameters.properties.evidence.enum.includes('slip_sms'));
    const res = await box.call('save_report', { state: 'UP', card_type: 'PHH', members: 5, rice_kg: 8, wheat_kg: 12, consent: true, evidence: 'slip_sms', scale_shown: false, slip_given: true });
    assert.ok(!res.isError);
    const [r] = store.list();
    assert.equal(r.source, 'enquiry');
    assert.equal(r.evidence, 'slip_sms');
    assert.equal(r.scaleShown, false);
    assert.equal(r.slipGiven, true);
    assert.ok(box.declarations.some((d) => d.name === 'get_quota'));
    const box2 = await openToolbox(svc, ['check_ration', 'get_quota']);
    const q = await box2.call('get_quota', { state: 'UP', card_type: 'PHH', members: 5 });
    assert.ok(!q.isError);
    await box2.close();
    const sys = systemInstruction('hi', 'UP', ['rice', 'wheat'], 'phone');
    assert.match(sys, /how they know/);
    assert.match(sys, /scale_shown, slip_given, paid_money/);
    assert.match(systemInstruction('hi', 'UP'), /not collected their ration yet, call get_quota/);
  } finally {
    await box.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('signs: most families seeing a warning sign raises confidence, and is counted per family', () => {
  assert.equal(signsBad({ answered: 2, warned: 2 }), false, 'too few answers');
  assert.equal(signsBad({ answered: 6, warned: 3 }), true);
  const mk = (i, extra) => ({ state: 'UP', month: '2026-11', shopId: '7', shortTotal: 3, ts: `2026-11-0${i + 1}T05:00:00Z`, ...extra });
  const reports = Array.from({ length: 6 }, (_, i) => mk(i, i < 4 ? { scaleShown: false, slipGiven: false } : { scaleShown: true }));
  const [s] = summariseShops(reports, { state: 'UP', month: '2026-11' });
  assert.deepEqual(s.signs, { answered: 6, warned: 4, noScale: 4, noSlip: 4, paid: 0 });
  const without = summariseShops(reports.map(({ scaleShown, slipGiven, ...r }) => r), { state: 'UP', month: '2026-11' })[0];
  assert.equal(without.signs.answered, 0);
});

test('weighed: measured reports are summarised apart for officers', () => {
  const mk = (i, short, ev) => ({ state: 'UP', month: '2026-11', shopId: '8', shortTotal: short, ts: `2026-11-0${i + 1}T05:00:00Z`, ...(ev ? { evidence: ev } : {}) });
  const [s] = summariseShops([mk(0, 4, 'weighed'), mk(1, 5, 'weighed'), mk(2, 0, 'weighed'), mk(3, 3), mk(4, 2, 'dealer_said')], { state: 'UP', month: '2026-11' });
  assert.deepEqual(s.weighed, { reports: 3, shortReports: 2, avgShortKg: 3 });
});

test('Talk live: a known card is never asked', () => {
  const app = systemInstruction('hi', 'UP', ['rice', 'wheat'], 'app', { cardType: 'AAY' });
  assert.match(app, /Antyodaya \(AAY\)\. Never ask the card type/);
  assert.match(systemInstruction('hi', 'UP'), /regular/);
});

test('enquiry call: fixed short script, answers counted apart on the board', async () => {
  const sys = systemInstruction('hi', 'UP', ['rice', 'wheat'], 'enquiry', { cardType: 'PHH', members: 5, shopId: '214' });
  assert.match(sys, /NEVER ask the card type/);
  assert.match(sys, /weighing machine and show you the number/);
  assert.match(sys, /feel the weight was less/);
  assert.match(sys, /call end_call/);
  const { createServices } = await import('../server/services.js');
  const { createStore } = await import('../server/store.js');
  const fs = await import('node:fs'); const os = await import('node:os'); const path = await import('node:path');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-enq-'));
  const store = createStore(dir);
  const ent = JSON.parse(fs.readFileSync(new URL('../data/entitlements.json', import.meta.url)));
  const svc = createServices({ ent, store });
  svc.saveEnquiry({ state: 'UP', shopId: '999', cardType: 'PHH', members: 5, scaleShown: false, feltLess: true });
  svc.saveEnquiry({ state: 'UP', shopId: '999', scaleShown: true, feltLess: false });
  const { summariseShops } = await import('../server/summary.js');
  const shop = summariseShops(store.list(), { state: 'UP' }).find((s) => s.shopId === '999');
  assert.deepEqual(shop.calls, { answered: 2, feltLess: 1, noScale: 1 });
  assert.equal(shop.reports, 0, 'call answers have no kilos and are not kg reports');
  assert.equal(shop.enquiryConfirmed, 1);
});
