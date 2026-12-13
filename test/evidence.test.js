import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../server/index.js';
import { createStore } from '../server/store.js';
import { createServices } from '../server/services.js';
import { seedDemo, buildDemoReports, DEMO_VERSION } from '../server/seed.js';
import { confidenceFor, boardSummary, summariseShops } from '../server/summary.js';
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
    assert.equal((await post({ ...body, evidence: 'weighed', source: 'enquiry' })).status, 201);
    assert.equal((await post({ ...body, evidence: 'magic' })).status, 400);
    const saved = store.list().filter((r) => !r.demo);
    assert.equal(saved.length, 1);
    assert.equal(saved[0].evidence, 'weighed');
    assert.equal(saved[0].source, undefined);
  } finally {
    server.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('phone bridge: save_report takes evidence and tags the call source', async () => {
  const dir = tmp();
  const store = createStore(dir);
  const svc = createServices({ ent, store, env: {} });
  const box = await openToolbox(svc, ['check_ration', 'save_report'], { source: 'enquiry' });
  try {
    const decl = box.declarations.find((d) => d.name === 'save_report');
    assert.ok(decl.parameters.properties.evidence.enum.includes('slip_sms'));
    const res = await box.call('save_report', { state: 'UP', card_type: 'PHH', members: 5, rice_kg: 8, wheat_kg: 12, consent: true, evidence: 'slip_sms' });
    assert.ok(!res.isError);
    const [r] = store.list();
    assert.equal(r.source, 'enquiry');
    assert.equal(r.evidence, 'slip_sms');
    assert.match(systemInstruction('hi', 'UP', ['rice', 'wheat'], 'phone'), /how they know/);
  } finally {
    await box.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
