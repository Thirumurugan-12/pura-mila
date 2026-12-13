// MCP server for Pura Mila?'s rules. One set of tools, three ways in:
//   - Streamable HTTP at /mcp on the app server (any MCP client: Claude, Cursor, agents)
//   - stdio (`npm run mcp`) for desktop clients
//   - in-process, where the Gemini Live bridges (browser and phone) take their tools from it
// Every number comes from the same fixed NFSA rules as /api/check; no tool asks for or stores personal data.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { z } from 'zod';
import { ValidationError } from './rules.js';
import { EVIDENCE, OTHER_ITEMS } from './summary.js';

const LANGS = ['hi', 'en', 'ta'];

/** Tool args (snake_case, as models write them) -> the /api/check body. */
export function toCheckBody(a = {}) {
  const body = {
    state: a.state,
    cardType: a.card_type,
    members: a.members ?? null,
    received: { rice: Number(a.rice_kg ?? 0), wheat: Number(a.wheat_kg ?? 0) },
  };
  if (a.shop_id) body.shopId = String(a.shop_id).replace(/\s+/g, '');
  if (a.month) body.month = a.month;
  return body;
}

/**
 * Runs one check through runCheck. Returns what a model should hear (toModel) and, on success, the
 * full /api/check response for a screen. A bad field comes back as {error, field} so the model asks again.
 */
export function handleCheckRation(args, runCheck, lang = 'hi') {
  const body = toCheckBody(args);
  try {
    const { response } = runCheck(body);
    const say = response.speech?.[lang] || response.speech?.en || '';
    return {
      ok: true,
      body,
      check: response,
      toModel: {
        status: response.status,
        entitled_kg: response.entitled?.total,
        received_kg: response.received?.total,
        short_kg: response.short?.total,
        say,
        ref_id: response.slip?.refId ?? null,
      },
    };
  } catch (err) {
    if (err instanceof ValidationError) return { ok: false, toModel: { error: err.message, field: err.field } };
    throw err;
  }
}

const json = (obj, isError = false) => ({ content: [{ type: 'text', text: JSON.stringify(obj) }], structuredContent: obj, ...(isError ? { isError: true } : {}) });

/**
 * Builds an MCP server over the shared services.
 * allow.board: list the shop_board tool (officials only when OFFICER_KEY is set).
 * allow.save: list save_report.
 * source: set only by the server's own phone bridges ('phone' | 'enquiry'); outside clients cannot set it.
 */
export function createMcpServer(svc, { allow = { board: true, save: true }, source } = {}) {
  const states = Object.keys(svc.ent.states);
  const server = new McpServer({ name: 'pura-mila', version: '1.0.0' }, {
    instructions:
      'Tools for checking an Indian ration (PDS) card holder\'s monthly grain against fixed NFSA rules. ' +
      'Never compute entitlements yourself: call check_ration or get_quota. Never ask for names, phone numbers, Aadhaar or card numbers.',
  });

  const card = {
    state: z.enum(states).describe(`State code: ${states.map((c) => `${c} (${svc.ent.states[c].name})`).join(', ')}`),
    card_type: z.enum(['PHH', 'AAY']).describe('PHH (priority household) or AAY (Antyodaya)'),
    members: z.number().int().min(1).max(20).optional().describe('People on the card. Required for PHH.'),
  };
  const receipt = {
    ...card,
    rice_kg: z.number().min(0).max(200).optional().describe('Kilograms of rice received this month'),
    wheat_kg: z.number().min(0).max(200).optional().describe('Kilograms of wheat received this month (leave out where the state gives none)'),
    shop_id: z.string().max(20).optional().describe('Fair price shop number, if known'),
    language: z.enum(LANGS).optional().describe('Language for the spoken sentence: hi, en or ta'),
  };

  server.registerTool('check_ration', {
    title: 'Check a ration receipt',
    description:
      'Compares what a card holder received this month with their NFSA entitlement, using fixed government rules. ' +
      'Returns FULL, SHORT or OVER, the kilos, the sentence to say, and a complaint reference. ' +
      'Only call it after reading the details back to the person and hearing yes.',
    inputSchema: receipt,
    annotations: { readOnlyHint: true, idempotentHint: true },
  }, async (args) => {
    const r = handleCheckRation(args, svc.runCheck, args.language || 'hi');
    if (!r.ok) return json(r.toModel, true);
    return json({ ok: true, ...r.toModel, short_by_grain: r.check.short, money_rs: r.check.moneyValueRs, say_on_1967: r.check.slip?.sayThis ?? null, check: r.check, input: r.body });
  });

  server.registerTool('get_quota', {
    title: 'Monthly ration quota',
    description: 'What a card should get this month in a state: kilos of rice and wheat, price, and the helpline.',
    inputSchema: card,
    annotations: { readOnlyHint: true, idempotentHint: true },
  }, async (args) => {
    try {
      return json(svc.quota({ state: args.state, cardType: args.card_type, members: args.members }));
    } catch (err) {
      if (err instanceof ValidationError) return json({ error: err.message, field: err.field }, true);
      throw err;
    }
  });

  server.registerTool('find_shop', {
    title: 'Find a ration shop',
    description:
      'Finds fair price (ration) shops and their shop numbers, from the IMPDS list (June 2024). Give lat and lon for the nearest shops, ' +
      'or a state with the district and the village or area name, written in English letters. In big cities shops are listed by town only, ' +
      'so the name search works best for villages.',
    inputSchema: {
      state: z.enum(states).optional().describe('State code (needed unless lat and lon are given)'),
      district: z.string().max(60).optional().describe('District name in English letters, e.g. Patna, Thanjavur'),
      place: z.string().max(60).optional().describe('Village, block or area name in English letters'),
      lat: z.number().min(6).max(37).optional().describe('Latitude, for nearest shops'),
      lon: z.number().min(68).max(98).optional().describe('Longitude, for nearest shops'),
    },
    annotations: { readOnlyHint: true, idempotentHint: true },
  }, async (args) => {
    try {
      const r = svc.findShops({ ...args, limit: 5 });
      return json({ ...r, shops: r.shops.map((s) => ({ shop_id: s.shopId, village: s.village, tehsil: s.tehsil, district: s.district, ...(s.distanceKm != null ? { distance_km: s.distanceKm } : {}) })) });
    } catch (err) {
      if (err instanceof ValidationError) return json({ error: err.message, field: err.field }, true);
      throw err;
    }
  });

  if (allow.board) {
    server.registerTool('shop_board', {
      title: 'Shop transparency board',
      description:
        'For officials: shops in a state ranked by how often families reported a shortfall in a month. ' +
        'Shops with fewer than 5 reports are only counted, never named, to protect the families who reported.',
      inputSchema: {
        state: z.enum(states).describe('State code'),
        month: z.string().regex(/^\d{4}-\d{2}$/).optional().describe('Month as YYYY-MM; default: the latest with data'),
      },
      annotations: { readOnlyHint: true },
    }, async (args) => {
      const b = svc.board({ state: args.state, month: args.month });
      return json({ month: b.month, state: b.state, demo: b.demo, minReports: b.minReports, hidden: b.hidden, shops: b.shops });
    });
  }

  if (allow.save) {
    server.registerTool('save_report', {
      title: 'Save an anonymous report',
      description:
        'Adds one anonymous report (kilos only, no name or phone) to the shop board. ' +
        'Only call it after the person clearly agreed to share their report; set consent to true.',
      inputSchema: {
        ...receipt,
        ref_id: z.string().max(40).optional().describe('The ref_id check_ration returned, so the report matches the slip'),
        consent: z.boolean().describe('True only if the person said yes to sharing'),
        scale_shown: z.boolean().optional().describe('Did the dealer weigh it on the scale and let them see the number? Leave out if not answered'),
        slip_given: z.boolean().optional().describe('Did they get an ePoS slip or SMS? Leave out if not answered'),
        missing_items: z.array(z.enum(OTHER_ITEMS)).optional().describe('Other items the shop should give but did not (oil, sugar, dal, millet, salt, kerosene)'),
        paid_money: z.boolean().optional().describe('Did they have to pay anything? (NFSA grain is free) Leave out if not answered'),
        evidence: z.enum(EVIDENCE).optional().describe('How they know the amount: weighed (home, kirana or village scale), slip_sms (the ePoS slip or SMS shows more than they got), dealer_said, counted, unsure'),
      },
      annotations: { readOnlyHint: false, idempotentHint: false },
    }, async (args) => {
      try {
        const rec = svc.saveReport({ ...toCheckBody(args), refId: args.ref_id, consent: args.consent === true, evidence: args.evidence, scaleShown: args.scale_shown, slipGiven: args.slip_given, paidMoney: args.paid_money, missingItems: args.missing_items }, { source });
        return json({ ok: true, ref_id: rec.refId, status: rec.status });
      } catch (err) {
        if (err instanceof ValidationError) return json({ error: err.message, field: err.field }, true);
        throw err;
      }
    });
  }

  return server;
}

/** Mounts the Streamable HTTP endpoint (stateless: a fresh server per request). */
export function mountMcp(app, svc, { log = console } = {}) {
  const keyFrom = (req) => req.get('x-officer-key') || (req.get('authorization') || '').replace(/^Bearer\s+/i, '');
  app.post('/mcp', async (req, res) => {
    const official = svc.officerKey ? svc.keyOk(keyFrom(req)) : true;
    const server = createMcpServer(svc, { allow: { board: official, save: true } });
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    res.on('close', () => {
      transport.close();
      server.close();
    });
    try {
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
    } catch (err) {
      log.error('[mcp] request failed:', err?.message || err);
      if (!res.headersSent) res.status(500).json({ jsonrpc: '2.0', error: { code: -32603, message: 'Internal error' }, id: null });
    }
  });
  const notAllowed = (req, res) => res.status(405).set('Allow', 'POST').json({ jsonrpc: '2.0', error: { code: -32000, message: 'Method not allowed' }, id: null });
  app.get('/mcp', notAllowed);
  app.delete('/mcp', notAllowed);
}
