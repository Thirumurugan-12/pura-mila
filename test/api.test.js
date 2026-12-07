import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../server/index.js';
import { createStore } from '../server/store.js';
import { seedDemo } from '../server/seed.js';
import { ent } from './helpers.js';

let server, base, dir, store;

before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'puramila-'));
  store = createStore(dir);
  seedDemo(store, ent);
  const app = createApp({ entitlements: ent, store, env: {} });
  await new Promise((r) => (server = app.listen(0, r)));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => {
  server.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

const post = (p, body) => fetch(base + p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: typeof body === 'string' ? body : JSON.stringify(body) });

test('api: health reports browser speech and no key', async () => {
  const j = await (await fetch(base + '/api/health')).json();
  assert.equal(j.ok, true);
  assert.equal(j.speech, 'browser');
  assert.equal(j.keys.sarvam, false);
});

test('api: config lists states and card types', async () => {
  const j = await (await fetch(base + '/api/config')).json();
  assert.ok(j.states.some((s) => s.code === 'UP' && s.helpline));
  assert.deepEqual(j.cardTypes, ['PHH', 'AAY']);
  assert.deepEqual(j.languages, ['hi', 'en', 'ta']);
  assert.ok(j.states.every((s) => s.nameTa));
  for (const st of j.states) {
    assert.equal(st.tollFree, ent.states[st.code].tollFree ?? null);
    assert.equal(st.complaintUrl, ent.states[st.code].complaintUrl ?? null);
  }
});

test('api: parse -> check -> report round trip', async () => {
  const parsed = await (await post('/api/parse', { text: 'card pe 5 log, dukaan 214, 20 kilo chawal aur 3 kilo gehun', state: 'UP' })).json();
  assert.equal(parsed.members, 5);
  const checkBody = { state: 'UP', cardType: 'PHH', members: parsed.members, received: parsed.received, shopId: parsed.shopId };
  const res = await post('/api/check', checkBody);
  assert.equal(res.status, 200);
  const c = await res.json();
  assert.ok(['FULL', 'SHORT', 'OVER'].includes(c.status));
  assert.ok(c.speech.hi && c.speech.en && c.slip.refId);
  assert.equal(Boolean(c.splitNote), Boolean(ent.states.UP.variesByDistrict));
  if (c.splitNote) assert.match(c.splitNote.hi, /कुल किलो सही है/);
  assert.ok('moneyBasis' in c);
  const before = store.count();
  const saved = await post('/api/reports', { ...checkBody, consent: true, refId: c.slip.refId });
  assert.equal(saved.status, 201);
  assert.equal((await saved.json()).refId, c.slip.refId);
  assert.equal(store.count(), before + 1);
  const last = store.list().at(-1);
  assert.deepEqual(Object.keys(last).sort(), ['cardType', 'entitledTotal', 'id', 'members', 'month', 'receivedTotal', 'refId', 'shopId', 'shortTotal', 'state', 'status', 'ts'].sort());
});

test('api: validation and bad JSON give 400 {error, field}', async () => {
  let r = await post('/api/check', { state: 'UP', cardType: 'PHH', members: 50, received: { rice: 1 } });
  assert.equal(r.status, 400);
  assert.equal((await r.json()).field, 'members');
  r = await post('/api/reports', { state: 'UP', cardType: 'AAY', received: { rice: 1 } });
  assert.equal((await r.json()).field, 'consent');
  r = await post('/api/parse', '{bad json');
  assert.equal(r.status, 400);
  r = await fetch(base + '/api/nope');
  assert.equal(r.status, 404);
});

test('api: shops summary has seeded RED shops first', async () => {
  const j = await (await fetch(base + '/api/shops/summary?state=UP')).json();
  assert.ok(j.shops.length >= 5);
  assert.equal(j.shops[0].flag, 'RED');
  assert.equal(j.demo, true);
});

test('api: root serves a page', async () => {
  const r = await fetch(base + '/');
  assert.equal(r.status, 200);
  assert.match(r.headers.get('content-type'), /html/);
});

test('api: TN SHORT check and Tamil parse', { skip: !ent.states.TN }, async () => {
  const parsed = await (await post('/api/parse', { text: 'kadai number 214, anju per, irubathu kilo arisi kidaichuthu', state: 'TN' })).json();
  assert.equal(parsed.members, 5);
  assert.equal(parsed.received.rice, 20);
  const c = await (await post('/api/check', { state: 'TN', cardType: 'PHH', members: 5, received: parsed.received, shopId: parsed.shopId })).json();
  assert.equal(c.status, 'SHORT');
  assert.ok(c.speech.ta && c.slip.sayThisTa && c.slip.monthLabelTa && c.slip.stateNameTa);
  const sum = await (await fetch(base + '/api/shops/summary?state=TN')).json();
  assert.equal(sum.shops[0].flag, 'RED');
});

test('api: a shop with fewer than 5 reports is counted, never listed', async () => {
  const month = '2026-03';
  const save = (shopId) => post('/api/reports', { consent: true, state: 'UP', cardType: 'PHH', members: 4, received: { rice: 6, wheat: 9 }, shopId, month });
  for (let i = 0; i < 2; i++) assert.equal((await save('777')).status, 201);
  for (let i = 0; i < 5; i++) assert.equal((await save('888')).status, 201);
  const j = await (await fetch(`${base}/api/shops/summary?state=UP&month=${month}`)).json();
  assert.deepEqual(j.shops.map((s) => s.shopId), ['888']);
  assert.deepEqual(j.hidden, { shops: 1, reports: 2 });
  assert.equal(j.minReports, 5);
  assert.equal(j.access, 'open-demo');
  assert.ok(!JSON.stringify(j).includes('777'), 'held-back shop number must not appear anywhere');
});

test('api: with OFFICER_KEY set, the board needs the key', async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'puramila-key-'));
  const s = createStore(d);
  seedDemo(s, ent);
  const app = createApp({ entitlements: ent, store: s, env: { OFFICER_KEY: 'sakhi-2026' } });
  let srv;
  await new Promise((r) => (srv = app.listen(0, r)));
  const b = `http://127.0.0.1:${srv.address().port}/api/shops/summary?state=UP`;
  try {
    assert.equal((await fetch(b)).status, 401);
    assert.equal((await fetch(b, { headers: { 'x-officer-key': 'wrong' } })).status, 401);
    assert.equal((await fetch(b, { headers: { 'x-officer-key': 'sakhi-2026-longer' } })).status, 401);
    const ok = await fetch(b, { headers: { 'x-officer-key': 'sakhi-2026' } });
    assert.equal(ok.status, 200);
    const j = await ok.json();
    assert.equal(j.access, 'restricted');
    assert.equal(j.shops[0].flag, 'RED');
    // citizens can still check and save without any key
    const c = await fetch(b.replace('/shops/summary?state=UP', '/check'), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ state: 'UP', cardType: 'PHH', members: 5, received: { rice: 8, wheat: 12 } }) });
    assert.equal(c.status, 200);
  } finally {
    srv.close();
    fs.rmSync(d, { recursive: true, force: true });
  }
});
