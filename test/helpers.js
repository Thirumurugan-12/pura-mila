import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Whatever is in data/entitlements.json. Tests derive expected numbers from it. */
export const ent = JSON.parse(fs.readFileSync(path.join(root, 'data', 'entitlements.json'), 'utf8'));

export const GRAINS = Object.keys(ent.commodities);
export const STATES = Object.keys(ent.states);

/** Expected entitlement straight from the JSON. */
export function expectedEntitlement(state, cardType, members) {
  const s = ent.states[state];
  const per = cardType === 'AAY' ? s.AAY.perHouseholdKg : s.PHH.perPersonKg;
  const mult = cardType === 'AAY' ? 1 : members;
  const out = {};
  for (const g of GRAINS) out[g] = (per[g] || 0) * mult;
  out.total = GRAINS.reduce((a, g) => a + out[g], 0);
  return out;
}
