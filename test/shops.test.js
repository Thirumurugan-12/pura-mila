import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createShopIndex, placeKey, nameScore } from '../server/shops.js';
import { createApp } from '../server/index.js';
import { createStore } from '../server/store.js';
import { ent } from './helpers.js';

const ix = createShopIndex();

test('shops: spelling-tolerant place names', () => {
  assert.equal(placeKey('Kalapaani'), placeKey('Kalapani'));
  assert.equal(placeKey('Zam'), placeKey('Jam'));
  assert.ok(nameScore('Tanjavur', 'Thanjavur') >= 0.7);
  assert.ok(nameScore('Danapur', 'Bhusaula Danapur') >= 0.9);
  assert.ok(nameScore('Patna', 'Gaya') < 0.5);
});

test('shops: the IMPDS list loads for UP, Bihar and Tamil Nadu, without dealer names', () => {
  assert.deepEqual(ix.available(), ['UP', 'BR', 'TN']);
  const up = ix.load('UP');
  assert.ok(up.rows.length > 70000);
  assert.deepEqual(Object.keys(up.rows[0]), ['shop', 'village', 'tehsil', 'district', 'lat', 'lon']);
});

test('shops: nearest to a point, and by district plus village', () => {
  const near = ix.near({ lat: 26.8467, lon: 80.9462, limit: 3 });
  assert.equal(near.shops.length, 3);
  assert.equal(near.shops[0].district, 'Lucknow');
  assert.ok(near.shops[0].distanceKm <= near.shops[2].distanceKm);
  const br = ix.find({ state: 'BR', district: 'pashchim champaran', place: 'kalapaani' });
  assert.equal(br.shops[0].shopId, '120300200955');
  const tn = ix.find({ state: 'TN', district: 'Tanjavur', place: 'Maraneri' });
  assert.equal(tn.district, 'Thanjavur');
  assert.equal(tn.shops[0].shopId, '19IP053PN');
  assert.match(ix.find({ state: 'UP', district: 'Nowhere Land' }).error, /No district/);
  assert.match(ix.near({ lat: 51.5, lon: -0.1 }).error, /India/);
});

test('shops: GET /api/shops/find, and config lists the states', async () => {
  const app = createApp({ entitlements: ent, store: createStore(fs.mkdtempSync(path.join(os.tmpdir(), 'pm-shops-'))), env: {} });
  const srv = app.listen(0);
  await new Promise((r) => srv.once('listening', r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    assert.deepEqual((await (await fetch(`${base}/api/config`)).json()).shopLookup, ['UP', 'BR', 'TN']);
    const near = await (await fetch(`${base}/api/shops/find?lat=10.81&lon=78.91&limit=2`)).json();
    assert.equal(near.shops.length, 2);
    assert.equal(near.shops[0].state, 'TN');
    const r = await fetch(`${base}/api/shops/find?state=BR&district=Patna&place=Danapur`);
    assert.equal(r.status, 200);
    assert.ok((await r.json()).shops.length > 0);
    assert.equal((await fetch(`${base}/api/shops/find?state=XX`)).status, 400);
  } finally {
    srv.close();
  }
});
