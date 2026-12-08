// Pura Mila? — express server. Serves public/ and the JSON API.
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID, timingSafeEqual } from 'node:crypto';
import { parseUtterance } from './parse.js';
import { checkReceipt, CARD_TYPES, ValidationError } from './rules.js';
import { speechFor, buildSlip, moneyText, SPLIT_NOTE, LANGUAGES, currentMonth, isMonth, makeRefId, REF_ID_RE } from './slip.js';
import { createStore } from './store.js';
import { seedDemo } from './seed.js';
import { boardSummary } from './summary.js';
import { attachLive, liveSettings } from './live.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT, 'public');
const ENTITLEMENTS_FILE = path.join(ROOT, 'data', 'entitlements.json');

// Used only if data/entitlements.json is missing or unreadable, so the app still starts.
const FALLBACK_ENTITLEMENTS = {
  version: 'fallback',
  commodities: {
    rice: { hi: 'चावल', en: 'Rice', aliases: ['chawal', 'rice', 'चावल'] },
    wheat: { hi: 'गेहूँ', en: 'Wheat', aliases: ['gehun', 'wheat', 'गेहूं'] },
  },
  states: {
    UP: { name: 'Uttar Pradesh', nameHi: 'उत्तर प्रदेश', helpline: '1967', PHH: { perPersonKg: { wheat: 2, rice: 3 } }, AAY: { perHouseholdKg: { wheat: 14, rice: 21 } }, priceRsPerKg: 0 },
  },
};

export function loadEntitlements(file = ENTITLEMENTS_FILE) {
  try {
    const ent = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!ent.states || !Object.keys(ent.states).length) throw new Error('no states in file');
    return ent;
  } catch (err) {
    console.warn(`[data] could not load ${file} (${err.message}); using built-in fallback rules`);
    return FALLBACK_ENTITLEMENTS;
  }
}

const PLACEHOLDER_HTML = `<!doctype html><html lang="hi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Pura Mila?</title><style>body{font-family:system-ui,sans-serif;background:#FBF7EF;color:#1d1d1b;max-width:36rem;margin:2rem auto;padding:0 16px}h1{color:#0B5D3B}code{background:#eee;padding:2px 4px}</style></head>
<body><h1>पूरा मिला? / Pura Mila?</h1><p>The server is running. The app screen (<code>public/index.html</code>) is not in this build.</p>
<p>API: <a href="/api/health">/api/health</a> · <a href="/api/config">/api/config</a> · <a href="/api/shops/summary?state=UP">/api/shops/summary?state=UP</a></p></body></html>`;

export function createApp({ entitlements, store, env = process.env } = {}) {
  const ent = entitlements || loadEntitlements();
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '20kb' }));
  app.use((req, res, next) => {
    res.set('X-Content-Type-Options', 'nosniff');
    next();
  });

  const api = express.Router();
  const sarvamKey = Boolean(env.SARVAM_API_KEY && env.SARVAM_API_KEY.trim());
  // With OFFICER_KEY set, only officials holding the key can read the shop board. Without it the board
  // is open, which is fine for the demo and is reported as access: 'open-demo'.
  const officerKey = (env.OFFICER_KEY || '').trim();
  const keyOk = (given) => {
    if (!officerKey) return true;
    const a = Buffer.from(String(given || ''));
    const b = Buffer.from(officerKey);
    return a.length === b.length && timingSafeEqual(a, b);
  };

  api.get('/health', (req, res) => {
    res.json({
      ok: true,
      speech: 'browser',
      keys: { sarvam: sarvamKey },
      message: sarvamKey ? 'SARVAM_API_KEY set, but speech still uses the browser' : 'key not set, using browser speech (no key needed)',
      dataVersion: ent.version || null,
      reports: store.count(),
    });
  });

  api.get('/config', (req, res) => {
    res.json({
      version: ent.version || null,
      states: Object.entries(ent.states).map(([code, s]) => ({
        code,
        name: s.name,
        nameHi: s.nameHi,
        nameTa: s.nameTa || null,
        helpline: s.helpline,
        tollFree: s.tollFree || null,
        portal: s.portal || null,
        complaintUrl: s.complaintUrl || null,
        verified: s.verified ?? null,
        variesByDistrict: Boolean(s.variesByDistrict),
        priceRsPerKg: s.priceRsPerKg ?? null,
        PHH: s.PHH,
        AAY: s.AAY,
        notes: s.notes || null,
      })),
      commodities: ent.commodities,
      cardTypes: CARD_TYPES,
      languages: LANGUAGES,
      valueRsPerKg: ent.valueRsPerKg ?? null,
      currentMonth: currentMonth(),
      live: liveSettings(env).enabled,
    });
  });

  api.post('/parse', (req, res) => {
    const { text, state } = req.body || {};
    if (typeof text !== 'string' || !text.trim()) throw new ValidationError('text is required', 'text');
    if (text.length > 1000) throw new ValidationError('text is too long (max 1000 characters)', 'text');
    const out = parseUtterance(text, ent, state);
    res.json({ ...out, state: typeof state === 'string' && ent.states[state.toUpperCase()] ? state.toUpperCase() : null });
  });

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

  app.locals.runCheck = runCheck;

  api.post('/check', (req, res) => {
    res.json(runCheck(req.body || {}).response);
  });

  api.post('/reports', (req, res) => {
    const body = req.body || {};
    if (body.consent !== true) throw new ValidationError('consent must be true to save a report', 'consent');
    const refId = typeof body.refId === 'string' && REF_ID_RE.test(body.refId) ? body.refId : undefined;
    const { result, month, shopId } = runCheck(body, refId);
    const rec = store.add({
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
    });
    res.status(201).json({ refId: rec.refId, status: rec.status });
  });

  api.get('/shops/summary', (req, res) => {
    if (!keyOk(req.get('x-officer-key'))) {
      return res.status(401).json({ error: 'Officer key required to view the shop board', field: 'officer_key' });
    }
    const state = req.query.state ? String(req.query.state).toUpperCase() : null;
    if (state && !ent.states[state]) throw new ValidationError(`Unknown state "${req.query.state}"`, 'state');
    let month = readMonth(req.query.month);
    const all = store.list();
    // No month asked for and nothing this month yet: show the latest month that has data.
    if (!req.query.month && !all.some((r) => r.month === month && (!state || r.state === state))) {
      const months = all.filter((r) => !state || r.state === state).map((r) => r.month).sort();
      if (months.length) month = months[months.length - 1];
    }
    const board = boardSummary(all, { state, month });
    res.set('Cache-Control', 'no-store');
    res.json({ month, state, access: officerKey ? 'restricted' : 'open-demo', demo: board.shops.some((s) => s.demo), ...board });
  });

  api.use((req, res) => res.status(404).json({ error: `No such endpoint: ${req.method} ${req.originalUrl}` }));

  app.use('/api', api);
  app.use(express.static(PUBLIC_DIR, { extensions: ['html'] }));
  app.get('/', (req, res) => res.type('html').send(PLACEHOLDER_HTML));
  app.use((req, res) => res.status(404).type('html').send(PLACEHOLDER_HTML));

  // JSON errors (validation, bad JSON, anything else)
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err instanceof ValidationError) return res.status(400).json({ error: err.message, field: err.field });
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Body is not valid JSON', field: 'body' });
    if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Body too large', field: 'body' });
    console.error('[error]', err);
    res.status(500).json({ error: 'Something went wrong on the server' });
  });

  return app;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const ent = loadEntitlements();
  const dataDir = process.env.DATA_DIR || path.join(__dirname, 'store');
  const store = createStore(dataDir);
  const seeded = seedDemo(store, ent);
  const app = createApp({ entitlements: ent, store });
  const port = Number(process.env.PORT) || 3000;
  const server = app.listen(port, () => {
    const hasUi = fs.existsSync(path.join(PUBLIC_DIR, 'index.html'));
    console.log(
      `Pura Mila? running on http://localhost:${port} — no keys needed (speech: browser${process.env.SARVAM_API_KEY ? ', SARVAM_API_KEY set' : ', SARVAM_API_KEY not set'}; officer board: ${process.env.OFFICER_KEY ? 'needs OFFICER_KEY' : 'open (demo), set OFFICER_KEY to restrict'}). ` +
        `Rules ${ent.version || '?'} for ${Object.keys(ent.states).join(', ')}. Reports: ${store.count()}${seeded ? ` (seeded ${seeded} demo)` : ''}. Store: ${store.file}.` +
        (hasUi ? '' : ' public/index.html missing: serving placeholder page.'),
    );
  });
  attachLive(server, { ent, runCheck: app.locals.runCheck });
  const stop = () => server.close(() => process.exit(0));
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
}
