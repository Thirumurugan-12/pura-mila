import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../server/index.js';
import { createStore } from '../server/store.js';
import { liveSettings, handleCheckRation, checkRationTool, systemInstruction, attachLive, stateGrains } from '../server/live.js';
import { ent, expectedEntitlement } from './helpers.js';

const app = createApp({ entitlements: ent, store: createStore(fs.mkdtempSync(path.join(os.tmpdir(), 'pm-live-'))), env: {} });
const runCheck = app.locals.runCheck;

test('live: off unless GEMINI_LIVE=vertex and a project are both set', () => {
  assert.equal(liveSettings({}).enabled, false);
  assert.equal(liveSettings({ GEMINI_LIVE: 'vertex' }).enabled, false);
  assert.equal(liveSettings({ GOOGLE_CLOUD_PROJECT: 'p' }).enabled, false);
  const on = liveSettings({ GEMINI_LIVE: 'vertex', GOOGLE_CLOUD_PROJECT: 'p', GOOGLE_CLOUD_LOCATION: 'asia-south1' });
  assert.equal(on.enabled, true);
  assert.equal(on.location, 'asia-south1');
  assert.ok(on.model);
});

test('live: check_ration verdict comes from the rules, not the model', () => {
  const E = expectedEntitlement('UP', 'PHH', 5);
  const r = handleCheckRation({ state: 'UP', card_type: 'PHH', members: 5, rice_kg: 8, wheat_kg: 12, shop_id: '2 14' }, runCheck, 'hi');
  assert.equal(r.ok, true);
  assert.equal(r.toModel.entitled_kg, E.total);
  assert.equal(r.toModel.received_kg, 20);
  assert.equal(r.toModel.short_kg, E.total - 20);
  assert.equal(r.toModel.status, 'SHORT');
  assert.equal(r.toModel.say, r.check.speech.hi);
  assert.equal(r.body.shopId, '214');
  assert.ok(r.check.slip && r.check.slip.refId === undefined || r.check.slip);
});

test('live: a bad field goes back to the model as an error to ask again', () => {
  const r = handleCheckRation({ state: 'UP', card_type: 'PHH', rice_kg: 8, wheat_kg: 12 }, runCheck, 'en');
  assert.equal(r.ok, false);
  assert.match(String(r.toModel.field), /members/);
  assert.ok(!('check' in r));
});

test('live: tool and instructions keep the model away from the maths and personal data', () => {
  const tool = checkRationTool(Object.keys(ent.states));
  const fn = tool.functionDeclarations[0];
  assert.equal(fn.name, 'check_ration');
  assert.deepEqual(fn.parameters.properties.state.enum, Object.keys(ent.states));
  const sys = systemInstruction('ta', 'TN');
  assert.match(sys, /Tamil/);
  assert.match(sys, /Never work out an entitlement/);
  assert.match(sys, /Aadhaar/);
});

test('live: /api/config says live is off, and no socket is attached', async () => {
  const srv = app.listen(0);
  await new Promise((r) => srv.once('listening', r));
  try {
    const cfg = await (await fetch(`http://127.0.0.1:${srv.address().port}/api/config`)).json();
    assert.equal(cfg.live, false);
    assert.equal(attachLive(srv, { ent, runCheck, env: {} }), false);
  } finally {
    srv.close();
  }
});

test('live: only asks about grains the state gives (Tamil Nadu: rice only)', () => {
  assert.deepEqual(stateGrains(ent, 'UP'), ['rice', 'wheat']);
  if (ent.states.TN) {
    assert.deepEqual(stateGrains(ent, 'TN'), ['rice']);
    const sys = systemInstruction('ta', 'TN', stateGrains(ent, 'TN'));
    assert.match(sys, /only rice; do not ask about other grains/);
    assert.doesNotMatch(sys, /of wheat/);
    const r = handleCheckRation({ state: 'TN', card_type: 'PHH', members: 5, rice_kg: 20, shop_id: '2207' }, runCheck, 'ta');
    assert.equal(r.ok, true);
    assert.equal(r.toModel.short_kg, 5);
  }
});
