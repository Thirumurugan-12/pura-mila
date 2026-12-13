import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { createApp } from '../server/index.js';
import { createStore } from '../server/store.js';
import { seedDemo } from '../server/seed.js';
import { ent, expectedEntitlement } from './helpers.js';

const quiet = { log() {}, warn() {}, error() {} };

async function withServer(env, fn) {
  const store = createStore(fs.mkdtempSync(path.join(os.tmpdir(), 'pm-mcp-')));
  seedDemo(store, ent);
  const app = createApp({ entitlements: ent, store, env, log: quiet });
  const srv = app.listen(0);
  await new Promise((r) => srv.once('listening', r));
  try {
    await fn(`http://127.0.0.1:${srv.address().port}`, store);
  } finally {
    srv.close();
  }
}

async function connect(base, headers = {}) {
  const client = new Client({ name: 'test', version: '1.0.0' });
  await client.connect(new StreamableHTTPClientTransport(new URL(`${base}/mcp`), { requestInit: { headers } }));
  return client;
}

test('mcp: lists the rules tools and checks a receipt with the same rules as /api/check', async () => {
  await withServer({}, async (base) => {
    const client = await connect(base);
    try {
      const { tools } = await client.listTools();
      assert.deepEqual(tools.map((t) => t.name).sort(), ['check_ration', 'find_shop', 'get_quota', 'save_report', 'shop_board']);
      const res = await client.callTool({ name: 'check_ration', arguments: { state: 'UP', card_type: 'PHH', members: 5, rice_kg: 8, wheat_kg: 12, shop_id: '214', language: 'en' } });
      const sc = res.structuredContent;
      const E = expectedEntitlement('UP', 'PHH', 5);
      assert.equal(sc.status, 'SHORT');
      assert.equal(sc.entitled_kg, E.total);
      assert.equal(sc.short_kg, E.total - 20);
      assert.equal(sc.say, sc.check.speech.en);
      const api = await (await fetch(`${base}/api/check`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ state: 'UP', cardType: 'PHH', members: 5, received: { rice: 8, wheat: 12 } }) })).json();
      assert.equal(api.short.total, sc.short_kg);
      const q = await client.callTool({ name: 'get_quota', arguments: { state: 'UP', card_type: 'AAY' } });
      assert.equal(q.structuredContent.entitledKg.total, expectedEntitlement('UP', 'AAY').total);
      const bad = await client.callTool({ name: 'check_ration', arguments: { state: 'UP', card_type: 'PHH', rice_kg: 8 } });
      assert.equal(bad.isError, true);
      assert.equal(bad.structuredContent.field, 'members');
    } finally {
      await client.close();
    }
  });
});

test('mcp: save_report needs consent and stores kilos only', async () => {
  await withServer({}, async (base, store) => {
    const client = await connect(base);
    try {
      const before = store.count();
      const no = await client.callTool({ name: 'save_report', arguments: { state: 'TN', card_type: 'PHH', members: 4, rice_kg: 15, consent: false } });
      assert.equal(no.isError, true);
      assert.equal(store.count(), before);
      const chk = await client.callTool({ name: 'check_ration', arguments: { state: 'TN', card_type: 'PHH', members: 4, rice_kg: 15, shop_id: '2207' } });
      const yes = await client.callTool({ name: 'save_report', arguments: { state: 'TN', card_type: 'PHH', members: 4, rice_kg: 15, shop_id: '2207', ref_id: chk.structuredContent.ref_id, consent: true } });
      assert.equal(yes.structuredContent.status, 'SHORT');
      assert.equal(yes.structuredContent.ref_id, chk.structuredContent.ref_id, 'the saved report carries the reference the caller was given');
      assert.equal(store.count(), before + 1);
      assert.deepEqual(Object.keys(store.list().at(-1)).sort(), ['cardType', 'entitledTotal', 'id', 'members', 'month', 'receivedTotal', 'refId', 'shopId', 'shortTotal', 'state', 'status', 'ts'].sort());
    } finally {
      await client.close();
    }
  });
});

test('mcp: with OFFICER_KEY set, shop_board is only listed for a client holding the key', async () => {
  await withServer({ OFFICER_KEY: 'sakhi-2026' }, async (base) => {
    const anon = await connect(base);
    assert.ok(!(await anon.listTools()).tools.some((t) => t.name === 'shop_board'));
    await anon.close();
    const official = await connect(base, { authorization: 'Bearer sakhi-2026' });
    assert.ok((await official.listTools()).tools.some((t) => t.name === 'shop_board'));
    const b = await official.callTool({ name: 'shop_board', arguments: { state: 'UP' } });
    assert.ok(b.structuredContent.shops.length > 0);
    assert.ok(b.structuredContent.shops.every((s) => s.reports >= b.structuredContent.minReports));
    await official.close();
  });
});
