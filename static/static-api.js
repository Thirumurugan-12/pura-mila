// Static build only: answers the app's /api/* calls in the browser, using the same rule,
// parser and slip code as the Node server. Reports are kept in this browser (localStorage).
import { parseUtterance } from './lib/parse.js';
import { checkReceipt, CARD_TYPES, ValidationError } from './lib/rules.js';
import { speechFor, buildSlip, moneyText, SPLIT_NOTE, LANGUAGES, currentMonth, isMonth, makeRefId, REF_ID_RE } from './lib/slip.js';
import { seedDemo } from './lib/seed.js';
import { boardSummary, EVIDENCE, SIGNS, OTHER_ITEMS } from './lib/summary.js';

const KEY = 'pm.static.reports.v2';
function load() { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } }
let mem = load();
function persist() { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch { /* private mode */ } }
const store = {
  list: () => mem.slice(),
  count: () => mem.length,
  add(rec) { mem.push(rec); persist(); return rec; },
  addMany(recs) { mem.push(...recs); persist(); return recs.length; },
  removeWhere(fn) { const n = mem.length; mem = mem.filter((r) => !fn(r)); persist(); return n - mem.length; },
};

const origFetch = window.fetch.bind(window);
const ready = (async () => {
  const ent = await (await origFetch('data/entitlements.json')).json();
  seedDemo(store, ent);
  return ent;
})();
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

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
function runCheck(ent, body, refId) {
  const result = checkReceipt(ent, body);
  const month = readMonth(body.month);
  const shopId = readShopId(body.shopId);
  return {
    result, month, shopId,
    response: {
      state: result.state, cardType: result.cardType, members: result.members,
      entitled: result.entitled, received: result.received, short: result.short, status: result.status,
      moneyValueRs: result.moneyValueRs, moneyBasis: result.moneyBasis, moneyText: moneyText(result),
      ...(result.variesByDistrict ? { splitNote: SPLIT_NOTE } : {}),
      speech: speechFor(ent, result),
      slip: buildSlip(ent, result, { shopId, month, refId }),
    },
  };
}

async function handle(url, method, body) {
  const ent = await ready;
  const p = url.pathname.replace(/^.*\/api\//, '/');
  if (method === 'GET' && p === '/health') {
    return json(200, { ok: true, speech: 'browser', keys: { sarvam: false }, message: 'static demo build: rules run in your browser (no key needed)', dataVersion: ent.version || null, reports: store.count() });
  }
  if (method === 'GET' && p === '/config') {
    return json(200, {
      version: ent.version || null,
      states: Object.entries(ent.states).map(([code, s]) => ({
        code, name: s.name, nameHi: s.nameHi, nameTa: s.nameTa || null, helpline: s.helpline,
        tollFree: s.tollFree || null, portal: s.portal || null, complaintUrl: s.complaintUrl || null,
        verified: s.verified ?? null, variesByDistrict: Boolean(s.variesByDistrict), priceRsPerKg: s.priceRsPerKg ?? null,
        PHH: s.PHH, AAY: s.AAY, notes: s.notes || null,
      })),
      commodities: ent.commodities, cardTypes: CARD_TYPES, languages: LANGUAGES,
      valueRsPerKg: ent.valueRsPerKg ?? null, currentMonth: currentMonth(),
    });
  }
  if (method === 'POST' && p === '/parse') {
    const { text, state } = body || {};
    if (typeof text !== 'string' || !text.trim()) throw new ValidationError('text is required', 'text');
    const out = parseUtterance(text, ent, state);
    return json(200, { ...out, state: typeof state === 'string' && ent.states[state.toUpperCase()] ? state.toUpperCase() : null });
  }
  if (method === 'POST' && p === '/check') return json(200, runCheck(ent, body || {}).response);
  if (method === 'POST' && p === '/reports') {
    const b = body || {};
    if (b.consent !== true) throw new ValidationError('consent must be true to save a report', 'consent');
    const refId = typeof b.refId === 'string' && REF_ID_RE.test(b.refId) ? b.refId : undefined;
    const ev = b.evidence ? String(b.evidence).trim().toLowerCase() : undefined;
    if (ev && !EVIDENCE.includes(ev)) throw new ValidationError(`evidence must be one of ${EVIDENCE.join(', ')}`, 'evidence');
    const { result, month, shopId } = runCheck(ent, b, refId);
    const rec = store.add({
      id: crypto.randomUUID(), refId: refId || makeRefId(result.state, month), ts: new Date().toISOString(),
      month, state: result.state, shopId, cardType: result.cardType, members: result.members,
      entitledTotal: result.entitled.total, receivedTotal: result.received.total, shortTotal: result.short.total, status: result.status,
      ...(ev ? { evidence: ev } : {}),
      ...Object.fromEntries(SIGNS.filter((k) => typeof b[k] === 'boolean').map((k) => [k, b[k]])),
      ...(Array.isArray(b.missingItems) && b.missingItems.some((x) => OTHER_ITEMS.includes(x)) ? { missingItems: [...new Set(b.missingItems.filter((x) => OTHER_ITEMS.includes(x)))] } : {}),
    });
    return json(201, { refId: rec.refId, status: rec.status });
  }
  if (method === 'GET' && p === '/shops/summary') {
    const q = url.searchParams;
    const state = q.get('state') ? q.get('state').toUpperCase() : null;
    if (state && !ent.states[state]) throw new ValidationError(`Unknown state "${q.get('state')}"`, 'state');
    let month = readMonth(q.get('month'));
    const all = store.list();
    if (!q.get('month') && !all.some((r) => r.month === month && (!state || r.state === state))) {
      const months = all.filter((r) => !state || r.state === state).map((r) => r.month).sort();
      if (months.length) month = months[months.length - 1];
    }
    const board = boardSummary(all, { state, month });
    return json(200, { month, state, access: 'open-demo', demo: board.shops.some((s) => s.demo), ...board });
  }
  return json(404, { error: `No such endpoint: ${method} ${p}` });
}

window.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === 'string' ? input : input.url, location.href);
  if (url.origin !== location.origin || !/\/api\//.test(url.pathname)) return origFetch(input, init);
  const method = (init.method || 'GET').toUpperCase();
  let body = null;
  try { body = init.body ? JSON.parse(init.body) : null; } catch { return json(400, { error: 'Body is not valid JSON', field: 'body' }); }
  try { return await handle(url, method, body); } catch (err) {
    if (err instanceof ValidationError) return json(400, { error: err.message, field: err.field });
    console.error(err);
    return json(500, { error: 'Something went wrong' });
  }
};
