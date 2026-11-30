// Entitlement engine. Pure functions over data/entitlements.json.

export const CARD_TYPES = ['PHH', 'AAY'];
export const TOLERANCE_KG = 0.25; // shortfall below this counts as FULL
export const MAX_RECEIVED_KG = 200;
export const MAX_MEMBERS = 20;

export class ValidationError extends Error {
  constructor(message, field) {
    super(message);
    this.name = 'ValidationError';
    this.field = field;
    this.status = 400;
  }
}

const round2 = (n) => Math.round(n * 100) / 100;

/** Commodity keys known to the data file (rice, wheat, ...). */
export function commodityKeys(ent) {
  const keys = Object.keys((ent && ent.commodities) || {});
  return keys.length ? keys : ['rice', 'wheat'];
}

export function getState(ent, state) {
  const code = typeof state === 'string' ? state.trim().toUpperCase() : '';
  if (!code || !ent.states || !ent.states[code]) {
    throw new ValidationError(`Unknown state "${state}". Use one of: ${Object.keys(ent.states || {}).join(', ')}`, 'state');
  }
  return { code, ...ent.states[code] };
}

export function validateCardType(cardType) {
  const ct = typeof cardType === 'string' ? cardType.trim().toUpperCase() : '';
  if (!CARD_TYPES.includes(ct)) throw new ValidationError('cardType must be "PHH" or "AAY"', 'cardType');
  return ct;
}

export function validateMembers(members) {
  const n = typeof members === 'string' && members.trim() !== '' ? Number(members) : members;
  if (typeof n !== 'number' || !Number.isInteger(n) || n < 1 || n > MAX_MEMBERS) {
    throw new ValidationError(`members must be a whole number from 1 to ${MAX_MEMBERS}`, 'members');
  }
  return n;
}

function validateKg(value, field) {
  if (value === null || value === undefined || value === '') return null;
  const n = typeof value === 'string' ? Number(value) : value;
  if (typeof n !== 'number' || !Number.isFinite(n) || n < 0 || n > MAX_RECEIVED_KG) {
    throw new ValidationError(`${field} must be a number of kg from 0 to ${MAX_RECEIVED_KG}`, field);
  }
  return round2(n);
}

/**
 * Monthly entitlement in kg per commodity.
 * PHH: perPersonKg x members. AAY: fixed perHouseholdKg (members ignored).
 */
export function computeEntitlement(ent, state, cardType, members) {
  const st = getState(ent, state);
  const ct = validateCardType(cardType);
  const keys = commodityKeys(ent);
  const out = {};
  if (ct === 'AAY') {
    const per = (st.AAY && st.AAY.perHouseholdKg) || {};
    for (const k of keys) out[k] = round2(Number(per[k]) || 0);
  } else {
    const m = validateMembers(members);
    const per = (st.PHH && st.PHH.perPersonKg) || {};
    for (const k of keys) out[k] = round2((Number(per[k]) || 0) * m);
  }
  out.total = round2(keys.reduce((s, k) => s + out[k], 0));
  return out;
}

/**
 * Rs value of a shortfall at the government's cost (FCI economic cost), from optional
 * top-level valueRsPerKg: a number, or an object whose numeric rice/wheat keys are used
 * (other keys such as basis/source are ignored). Based on the TOTAL shortfall: per-grain
 * values only weight the price, since the grain split can vary by district.
 */
export function moneyValue(ent, short) {
  const v = ent && ent.valueRsPerKg;
  if (typeof v === 'number' && Number.isFinite(v)) return Math.round(short.total * v);
  if (!v || typeof v !== 'object') return null;
  const priced = commodityKeys(ent).filter((k) => typeof v[k] === 'number' && Number.isFinite(v[k]));
  if (!priced.length) return null;
  const grainShort = priced.reduce((s, k) => s + (short[k] || 0), 0);
  let rsPerKg;
  if (grainShort > 0) rsPerKg = priced.reduce((s, k) => s + (short[k] || 0) * v[k], 0) / grainShort;
  else rsPerKg = priced.reduce((s, k) => s + v[k], 0) / priced.length;
  return Math.round(short.total * rsPerKg);
}

export function moneyBasis(ent) {
  const v = ent && ent.valueRsPerKg;
  if (v && typeof v === 'object' && typeof v.basis === 'string') return v.basis;
  return typeof v === 'number' ? 'Economic cost per kg' : null;
}

/**
 * Validate a check request and compare received vs entitled.
 * Status uses the household total (states sometimes swap the wheat/rice mix):
 *   short.total >= 0.25 kg -> SHORT; received above entitled by >= 0.25 kg -> OVER; else FULL.
 * Per-commodity shortfalls are reported too.
 */
export function checkReceipt(ent, input) {
  if (!input || typeof input !== 'object') throw new ValidationError('Request body must be a JSON object', 'body');
  const st = getState(ent, input.state);
  const cardType = validateCardType(input.cardType);
  const members = cardType === 'PHH' ? validateMembers(input.members) : null;
  const keys = commodityKeys(ent);

  const rec = input.received;
  if (!rec || typeof rec !== 'object') throw new ValidationError('received must be an object like {"rice": 20, "wheat": 3}', 'received');
  const received = {};
  let anyGiven = false;
  for (const k of keys) {
    const v = validateKg(rec[k], `received.${k}`);
    if (v !== null) anyGiven = true;
    received[k] = v ?? 0;
  }
  if (!anyGiven) throw new ValidationError('Tell us how many kg you received (use 0 if nothing)', 'received');
  received.total = round2(keys.reduce((s, k) => s + received[k], 0));

  const entitled = computeEntitlement(ent, st.code, cardType, members);
  const short = {};
  for (const k of keys) short[k] = round2(Math.max(0, entitled[k] - received[k]));
  short.total = round2(Math.max(0, entitled.total - received.total));

  let status = 'FULL';
  if (short.total >= TOLERANCE_KG) status = 'SHORT';
  else if (received.total - entitled.total >= TOLERANCE_KG) status = 'OVER';
  if (status === 'FULL') short.total = 0;

  return {
    state: st.code,
    cardType,
    members,
    entitled,
    received,
    short,
    status,
    moneyValueRs: status === 'SHORT' ? moneyValue(ent, short) : moneyValue(ent, { total: 0 }),
    moneyBasis: moneyBasis(ent),
    variesByDistrict: Boolean(st.variesByDistrict),
  };
}
