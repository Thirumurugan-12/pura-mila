// The app's core actions, shared by the HTTP API, the MCP server and the voice bridges (browser and phone).
// Every verdict, slip and saved report goes through here, so all doors give the same answer.
import { randomUUID, timingSafeEqual } from 'node:crypto';
import { checkReceipt, computeEntitlement, ValidationError } from './rules.js';
import { speechFor, buildSlip, moneyText, SPLIT_NOTE, currentMonth, isMonth, makeRefId, REF_ID_RE } from './slip.js';
import { boardSummary, EVIDENCE, SIGNS, OTHER_ITEMS } from './summary.js';
import { createShopIndex } from './shops.js';

export function createServices({ ent, store, env = process.env, shopIndex = createShopIndex() }) {
  // With OFFICER_KEY set, only officials holding the key can read the shop board or place calls.
  const officerKey = (env.OFFICER_KEY || '').trim();
  const keyOk = (given) => {
    if (!officerKey) return true;
    const a = Buffer.from(String(given || ''));
    const b = Buffer.from(officerKey);
    return a.length === b.length && timingSafeEqual(a, b);
  };

  function readMonth(m) {
    if (m === undefined || m === null || m === '') return currentMonth();
    if (!isMonth(m)) throw new ValidationError('month must look like 2026-11', 'month');
    return m;
  }

  function readShopId(s) {
    if (s === undefined || s === null || s === '') return null;
    const v = String(s).trim();
    if (!/^[A-Za-z0-9-]{1,20}$/.test(v)) throw new ValidationError('shopId must be letters/digits (max 20)', 'shopId');
    return v.toUpperCase();
  }

  function runCheck(body, refId) {
    const result = checkReceipt(ent, body);
    const month = readMonth(body.month);
    const shopId = readShopId(body.shopId);
    return {
      result,
      month,
      shopId,
      response: {
        state: result.state,
        cardType: result.cardType,
        members: result.members,
        entitled: result.entitled,
        received: result.received,
        short: result.short,
        status: result.status,
        moneyValueRs: result.moneyValueRs,
        moneyBasis: result.moneyBasis,
        moneyText: moneyText(result),
        ...(result.variesByDistrict ? { splitNote: SPLIT_NOTE } : {}),
        speech: speechFor(ent, result),
        slip: buildSlip(ent, result, { shopId, month, refId }),
      },
    };
  }

  /** Saves one anonymous report. Needs consent: true. Stores kilos, never people. */
  /** Optional "how do you know?" answer; anything outside the list is refused. */
  function readEvidence(v) {
    if (v === undefined || v === null || v === '') return undefined;
    const e = String(v).trim().toLowerCase();
    if (!EVIDENCE.includes(e)) throw new ValidationError(`evidence must be one of ${EVIDENCE.join(', ')}`, 'evidence');
    return e;
  }

  // source is set only by the server's own phone bridges ('phone' | 'enquiry'), never read from the body.
  function saveReport(body, { source } = {}) {
    if (!body || body.consent !== true) throw new ValidationError('consent must be true to save a report', 'consent');
    const evidence = readEvidence(body.evidence);
    // yes/no things she saw; anything but a real boolean is treated as not answered
    const signs = Object.fromEntries(SIGNS.filter((k) => typeof body[k] === 'boolean').map((k) => [k, body[k]]));
    const refId = typeof body.refId === 'string' && REF_ID_RE.test(body.refId) ? body.refId : undefined;
    const { result, month, shopId } = runCheck(body, refId);
    return store.add({
      id: randomUUID(),
      refId: refId || makeRefId(result.state, month),
      ts: new Date().toISOString(),
      month,
      state: result.state,
      shopId,
      cardType: result.cardType,
      members: result.members,
      entitledTotal: result.entitled.total,
      receivedTotal: result.received.total,
      shortTotal: result.short.total,
      status: result.status,
      ...(evidence ? { evidence } : {}),
      ...signs,
      ...(Array.isArray(body.missingItems) && body.missingItems.some((x) => OTHER_ITEMS.includes(x)) ? { missingItems: [...new Set(body.missingItems.filter((x) => OTHER_ITEMS.includes(x)))] } : {}),
      ...(source === 'phone' || source === 'enquiry' ? { source } : {}),
    });
  }

  /** An enquiry call's answers: shop and two yes/no, no kilos and nothing about the person. */
  function saveEnquiry({ state, shopId, cardType, members, scaleShown, feltLess, month } = {}) {
    const st = String(state || '').toUpperCase();
    if (!ent.states[st]) throw new ValidationError(`Unknown state "${state}"`, 'state');
    const m = month || new Date().toISOString().slice(0, 7);
    return store.add({
      id: randomUUID(),
      refId: makeRefId(st, m),
      ts: new Date().toISOString(),
      month: m,
      state: st,
      shopId: shopId ? String(shopId).toUpperCase() : null,
      ...(cardType === 'PHH' || cardType === 'AAY' ? { cardType } : {}),
      ...(Number.isInteger(members) ? { members } : {}),
      kind: 'enquiry',
      source: 'enquiry',
      ...(typeof scaleShown === 'boolean' ? { scaleShown } : {}),
      ...(typeof feltLess === 'boolean' ? { feltLess } : {}),
    });
  }

  /** The officer board for a state and month (shops with fewer than 5 reports are only counted). */
  function board({ state = null, month } = {}) {
    const st = state ? String(state).toUpperCase() : null;
    if (st && !ent.states[st]) throw new ValidationError(`Unknown state "${state}"`, 'state');
    let m = readMonth(month);
    const all = store.list();
    // No month asked for and nothing this month yet: show the latest month that has data.
    if (!month && !all.some((r) => r.month === m && (!st || r.state === st))) {
      const months = all.filter((r) => !st || r.state === st).map((r) => r.month).sort();
      if (months.length) m = months[months.length - 1];
    }
    const b = boardSummary(all, { state: st, month: m });
    return { month: m, state: st, access: officerKey ? 'restricted' : 'open-demo', demo: b.shops.some((s) => s.demo), ...b };
  }

  /** What a card should get this month, straight from the rules file. */
  function quota({ state, cardType, members }) {
    const st = String(state || '').toUpperCase();
    const s = ent.states[st];
    if (!s) throw new ValidationError(`Unknown state "${state}"`, 'state');
    const ct = String(cardType || '').trim().toUpperCase();
    const entitled = computeEntitlement(ent, st, ct, members);
    return {
      state: st,
      stateName: s.name,
      cardType: ct,
      members: ct === 'AAY' ? null : members,
      entitledKg: entitled,
      priceRsPerKg: s.priceRsPerKg ?? 0,
      helpline: s.helpline,
      tollFree: s.tollFree ?? null,
      splitVariesByDistrict: Boolean(s.variesByDistrict),
      notes: s.notes ?? null,
    };
  }

  /** Ration shops near a point, or by district and village/area name (public IMPDS list, no dealer names). */
  function findShops({ state, district, place, lat, lon, limit = 5 }) {
    const st = state ? String(state).toUpperCase() : null;
    if (st && !ent.states[st]) throw new ValidationError(`Unknown state "${state}"`, 'state');
    const n = Math.min(10, Math.max(1, Number(limit) || 5));
    if (lat != null && lon != null && lat !== '' && lon !== '') {
      const r = shopIndex.near({ lat, lon, state: st, limit: n });
      if (r.error) throw new ValidationError(r.error, r.field);
      return r;
    }
    if (!st) throw new ValidationError('Give a state, or lat and lon', 'state');
    const r = shopIndex.find({ state: st, district: district || '', place: place || '', limit: n });
    if (r.error) throw new ValidationError(r.error, r.field);
    return r;
  }

  return { ent, officerKey, keyOk, readMonth, readShopId, runCheck, saveReport, saveEnquiry, board, quota, findShops, shopStates: () => shopIndex.available() };
}
