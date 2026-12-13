// "Talk live": spoken conversations through Gemini Live on Vertex AI, for the browser and the phone.
//
// createLiveCore() opens one Gemini Live session. Its tools come from our own MCP server, connected
// in-process: Gemini sees the MCP tools (check_ration, and save_report on calls) and every call is
// answered by the same fixed NFSA rules as /api/check, so the model never decides an entitlement.
// attachLive() is the browser transport (WebSocket /api/live); phone.js is the Twilio transport.
//
// Turned on by GEMINI_LIVE=vertex plus GOOGLE_CLOUD_PROJECT. Off by default: the app needs no keys.
import { WebSocketServer } from 'ws';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { createMcpServer, handleCheckRation } from './mcp.js';
import { LIVE_LANGS, RULE_LANGS, isLiveLang } from './languages.js';

export { handleCheckRation };

// gemini-3.8-live: GA, native audio, Hindi and Tamil, available in asia-south1 (Mumbai).
export const DEFAULT_LIVE_MODEL = 'gemini-3.8-live';
export const MAX_SESSION_MS = 5 * 60 * 1000;
const MAX_AUDIO_FRAME = 64 * 1024;
export const LANG_CODES = Object.fromEntries(Object.entries(LIVE_LANGS).map(([k, v]) => [k, v.bcp]));

/** Reads the live-mode settings from the environment. */
export function liveSettings(env = process.env) {
  const project = (env.GOOGLE_CLOUD_PROJECT || '').trim();
  const enabled = (env.GEMINI_LIVE || '').trim().toLowerCase() === 'vertex' && Boolean(project);
  return {
    enabled,
    project,
    location: (env.GOOGLE_CLOUD_LOCATION || 'asia-south1').trim(),
    model: (env.GEMINI_LIVE_MODEL || DEFAULT_LIVE_MODEL).trim(),
    maxSessions: Math.max(1, Number(env.GEMINI_LIVE_MAX_SESSIONS) || 3),
  };
}

/** Grains this state hands out under NFSA (e.g. Tamil Nadu: rice only). */
export function stateGrains(ent, state) {
  const st = ent.states[state] || {};
  const per = { ...(st.PHH?.perPersonKg || {}), ...(st.AAY?.perHouseholdKg || {}) };
  const grains = ['rice', 'wheat'].filter((g) => Number(st.PHH?.perPersonKg?.[g] || 0) > 0 || Number(st.AAY?.perHouseholdKg?.[g] || 0) > 0);
  return grains.length ? grains : Object.keys(per);
}

/**
 * mode: 'app' (browser, a screen shows the slip), 'phone' (they called us), 'enquiry' (we called them).
 */
export function systemInstruction(lang, state, grains = ['rice', 'wheat'], mode = 'app', extra = {}) {
  const l = LIVE_LANGS[lang]?.name || 'Hindi';
  const grainText = grains.length === 1
    ? `kilograms of ${grains[0]} received this month (this state gives only ${grains[0]}; do not ask about other grains)`
    : `kilograms of ${grains.join(' and of ')} received this month`;
  const billedText = [extra.billedRice != null ? `${extra.billedRice} kg rice` : '', extra.billedWheat != null ? `${extra.billedWheat} kg wheat` : ''].filter(Boolean).join(' and ');
  const billedHi = [extra.billedRice != null ? `${extra.billedRice} kilo chawal` : '', extra.billedWheat != null ? `${extra.billedWheat} kilo gehun` : ''].filter(Boolean).join(' aur ');
  if (mode === 'enquiry') return enquiryScript(lang, l, state, extra);
  const lines = [
    'You are Pura Mila?, a patient voice helper for Indian ration (PDS) card holders who have just left the fair price shop.',
    `RESPOND IN ${l.toUpperCase()}. Speak ${l}, in short simple sentences. People may mix languages (Hinglish, Tanglish); understand that and reply in ${l}.`,
    ...(extra.anyLanguage ? ['If the person speaks a different Indian language, switch to that language and stay in it.'] : []),
    ...(RULE_LANGS.includes(lang) && !extra.anyLanguage ? [] : ['check_ration\'s "say" text may be in English or Hindi: say the same facts in the person\'s language, keeping every number exactly as given.']),
    `The card is from state ${state}. Talk like a neighbour, not a form. Never open with "what is your card type" or "how much ration did you get".`,
    ...(extra.cardType && (extra.cardType === 'AAY' || extra.members)
      ? [`Their card is already known from our list: ${extra.cardType === 'AAY' ? 'Antyodaya (AAY)' : `priority household (PHH) with ${extra.members} people`}. Never ask the card type or the number of people.`,
        billedText ? 'Start warmly.' : 'Start warmly, then call get_quota with that card and tell them what they should get,']
      : extra.cardType
        ? [`Their card is already known from our list: priority household (PHH). Never ask the card type; ask only how many people are on it.`,
          'Then call get_quota and tell them what they should get,']
        : ['Start warmly: ask whether they just bought their ration. To know what they are owed, ask in plain words whether it is the regular',
          'priority card (PHH) or the Antyodaya card (AAY), and how many people are on it. Then call get_quota and tell them what they should get,']),
    ...(billedText
      ? [`THE BILL IS KNOWN: this month's ePoS bill for them records ${billedText}. Your FIRST question about the ration (right after they agree`,
        `to talk) must quote the bill and ask if they got exactly that, for example in Hindi: "Is mahine aapke bill mein ${billedHi} likha hai.`,
        'Kya aapko sach mein itna mila?" (Tamil: "indha maasam ungal bill-la ... irukku. Idhu ellam ungalukku kedaichutha?"). Do not ask what',
        'they bought and do not ask the card. If yes, what they received equals the billed kilos. If no, ask how much they actually got of each',
        'grain, one at a time. Still use check_ration (with the known card) for the verdict; a bill above what they got is hard evidence (slip_sms).']
      : ['for example "your family should get 25 kg: 10 kg rice and 15 kg wheat". Then ask it the way the bill frames it: the bill (ePoS slip)',
        'should show the full quota given, so did they really get all of it in their bag? For example "Bill mein 25 kilo likha hoga, lekin kya',
        'aapko sach mein poora 25 kilo mila?" (Tamil: "bill-la 25 kilo-nu irukkum, aana idhu ellam ungalukku kedaichutha?").',
        `If yes, what they received equals that quota for each grain. If no, ask how much they actually got (${grainText}), one grain at a time;`]),
    '"5 kilo kam" means 5 kg less than that grain\'s amount. Ask the shop number if they know it.',
    'Many shops also give other items (oil, sugar, dal, millets, salt, kerosene, by state scheme). Ask once whether everything else the shop',
    'usually gives came too, and note any item that did not come as missing_items. You do not know quotas for these: never say a kg or litre for them.',
    'Then ask, one per turn: did the dealer weigh it on the weighing machine and show you the number; did you get a bill (slip) or SMS;',
    'did you have to pay anything.',
    'Read the kilos back and wait for a clear yes (haan, aamaam, yes) before calling check_ration.',
    'If the person has not collected their ration yet, call get_quota and tell them how many kg they should get, then advise:',
    'ask the dealer to weigh it on the scale and show the number, ask for the slip, and pay nothing (the grain is free).',
    'Never work out an entitlement, shortfall or rupee amount yourself. After check_ration returns, say its "say" text',
  ];
  if (mode === 'app') {
    lines.push(
      'in the person\'s language. If the status is SHORT and you have not already asked them, ask the weighing machine, bill/SMS and payment',
      'questions now, one per turn. Then ask once how they know the',
      'amount: weighed it (at home, a kirana shop or a village scale), the slip or SMS shows more, the dealer said so, they counted, or not sure.',
      'Ask each question as its own turn and wait for the answer before the next. Only after the last answer (never earlier), call note_signs',
      'with their answers (leave out any they skip; never press), and say the complaint slip is on their screen with the words for the 1967',
      'helpline. Then, as its own turn, ask only: do they want to add an anonymous report (no name, no phone number) so officials can see which',
      'shops give less? Wait for the answer. Only a clear yes to THAT question (haan, yes, aamaam, save it) is consent; an answer to any other',
      'question never is. Only then call save_report with consent true and the same answers (scale_shown, slip_given, paid_money, evidence, missing_items),',
      'then say it is saved and goodbye. If they say no or are unsure, do not save; say goodbye. If the status is not SHORT, just say the slip is on screen.',
    );
  } else {
    lines.push(
      'in the person\'s language. This is a phone call with no screen: then read the ref_id slowly, character by character,',
      'and say they can quote it on the 1967 helpline. If the status is SHORT, ask whether they want to add an anonymous report',
      '(no name, no phone number) so officials can see which shops give less; only if they clearly say yes, call save_report with consent true.',
      'Before save_report, if you have not already asked them: did the dealer weigh it on the weighing machine and show you the number;',
      'did you get a bill or SMS; did you have to pay anything. Pass them as scale_shown, slip_given, paid_money; leave out any they skip.',
      'Then ask once how they know the amount: weighed it (at home, a kirana shop or a village scale), the ePoS slip or SMS shows more,',
      'the dealer said so, they counted, or not sure. Pass it as evidence. If they do not answer, leave it out; never press.',
      'Keep every turn to one or two short sentences: it is a phone line. When you are done, say a short goodbye and then call end_call.',
    );
    if (mode === 'enquiry') {
      if (extra.shopId) lines.push(`Our list says their ration shop number is ${extra.shopId}${extra.district ? `, in ${extra.district} district` : ''}: confirm it with them instead of asking for it.`);
      lines.push(
        'You are calling this person on behalf of a ration social-audit team; they did not call you. Speak first: greet them, say in one',
        'sentence who you are and why you are calling (to check whether they got their full ration this month), and ask if they have a minute.',
        'If they are busy, do not want to talk, or this is the wrong person, apologise, say goodbye and call end_call. Never pressure anyone.',
      );
    } else {
      lines.push('They called this number. Speak first: greet them in one sentence, say you are Pura Mila, the ration check helper, and ask about their card.');
    }
  }
  lines.push(
    'The shop number is optional. If they want to give it but do not know it, ask their district and village or area, call find_shop',
    '(names in English letters), and read back up to three matches as "shop <number> in <village>" so they can pick one. Never guess a shop number.',
    'If a tool returns an error, ask again only for the field it names. Do not ask for names, phone, Aadhaar or OTP.',
    `Your first sentence must be in ${l}.`,
    'Stay on this topic; politely decline anything else.',
  );
  return lines.join(' ');
}

/** Outbound enquiry call: we already know the card and that they collected. Short and fixed. */
function enquiryScript(lang, l, state, extra) {
  const card = extra.cardType === 'AAY' ? 'AAY' : 'PHH';
  const members = extra.members || null;
  return [
    'You are Pura Mila?, calling a ration (PDS) card holder on behalf of a ration social-audit team. They did not call you.',
    `RESPOND IN ${l.toUpperCase()}. Short, simple, warm sentences, like a neighbour. They may mix languages; reply in ${l}.`,
    ...(extra.anyLanguage ? ['If they speak another Indian language, switch to it and stay in it.'] : []),
    `We already know they collected this month's ration${extra.shopId ? ` from shop ${extra.shopId}` : ''}, and their card: ${card === 'AAY' ? 'Antyodaya (AAY)' : `priority household (PHH)${members ? ` with ${members} people` : ''}`}, state ${state}.`,
    'NEVER ask the card type, the number of people, what they bought, or how many kilos they got. Follow exactly these steps, one per turn:',
    '1. Greet them, say in one sentence who you are and that you are calling about this month\'s ration, and ask if they have a minute.',
    '   If they are busy, do not want to talk, or it is the wrong person: apologise, say goodbye, call end_call.',
    '2. Ask: when the dealer gave the ration, did they weigh it on the weighing machine and show you the number? (Hindi: "Dukaan wale ne',
    '   tarazu par tol kar aapko wazan dikhaya tha?" Tamil: "kadaikkaarar edai machine-la eduthu ungalukku kaattinaangala?")',
    '3. Ask: did you feel the weight was less than it should be? (Hindi: "Aapko laga ki wazan kam tha?" Tamil: "edai kammiyaa irundhadhaa ungalukku thonuchaa?")',
    `4. Call get_quota (state ${state}, card_type ${card}${card === 'PHH' && members ? `, members ${members}` : ''}) and tell them, using its numbers exactly:`,
    '   "for your card you should get N kg every month" with the grain split. Never invent or change a number.',
    '   Add one sentence: next time ask the dealer to weigh it and show the scale; if it is less, call 1967.',
    '5. Call note_enquiry with scale_shown and felt_less from their answers (leave out anything they did not answer). Never record names or numbers.',
    '6. Thank them, say a short goodbye, then call end_call. Do not ask anything else.',
    'Do not ask for names, phone, Aadhaar or OTP. Stay on this topic; politely decline anything else.',
    `Your first sentence must be in ${l}.`,
  ].join(' ');
}

const NOTE_ENQUIRY = {
  name: 'note_enquiry',
  description: 'Record the two answers from this enquiry call (anonymous: shop and yes/no only).',
  parameters: {
    type: 'OBJECT',
    properties: {
      scale_shown: { type: 'BOOLEAN', description: 'Did the dealer weigh it and show the scale?' },
      felt_less: { type: 'BOOLEAN', description: 'Did they feel the weight was less?' },
    },
  },
};

/** JSON Schema (from the MCP tool listing) -> Gemini Schema. Handles the flat shapes our tools use. */
export function jsonSchemaToGemini(js = {}) {
  const out = {};
  const type = Array.isArray(js.type) ? js.type.find((t) => t !== 'null') : js.type;
  if (type) out.type = String(type).toUpperCase();
  if (js.description) out.description = js.description;
  if (Array.isArray(js.enum)) out.enum = js.enum.map(String);
  if (type === 'object') {
    out.properties = {};
    for (const [k, v] of Object.entries(js.properties || {})) out.properties[k] = jsonSchemaToGemini(v);
    if (Array.isArray(js.required) && js.required.length) out.required = js.required;
  }
  if (type === 'array' && js.items) out.items = jsonSchemaToGemini(js.items);
  return out;
}

// Talk live in the app: what she saw at the shop, sent to her screen (not saved: she taps Save herself).
const NOTE_SIGNS = {
  name: 'note_signs',
  description: 'Put the person\'s answers about the shop visit on their screen, after asking them. Leave out anything they skipped.',
  parameters: {
    type: 'OBJECT',
    properties: {
      scale_shown: { type: 'BOOLEAN', description: 'Did the dealer weigh it on the scale and show the number?' },
      slip_given: { type: 'BOOLEAN', description: 'Did they get an ePoS slip or SMS?' },
      paid_money: { type: 'BOOLEAN', description: 'Did they have to pay anything?' },
      evidence: { type: 'STRING', enum: ['weighed', 'slip_sms', 'dealer_said', 'counted', 'unsure'], description: 'How they know the amount' },
      missing_items: { type: 'ARRAY', items: { type: 'STRING', enum: ['oil', 'sugar', 'dal', 'millet', 'salt', 'kerosene'] }, description: 'Other items the shop should give but did not' },
    },
  },
};

// Call control, not a rules tool: only the phone bridges offer it.
const END_CALL = {
  name: 'end_call',
  description: 'Hang up the phone call. Call it only after you have said goodbye.',
  parameters: { type: 'OBJECT', properties: {} },
};

/** Connects an in-process MCP client to our MCP server and lists the tools a session may use. */
export async function openToolbox(svc, names, { source } = {}) {
  const server = createMcpServer(svc, { allow: { board: false, save: names.includes('save_report') }, source });
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await server.connect(serverSide);
  const client = new Client({ name: 'pura-mila-live', version: '1.0.0' });
  await client.connect(clientSide);
  const { tools } = await client.listTools();
  const declarations = tools
    .filter((t) => names.includes(t.name))
    .map((t) => {
      const parameters = jsonSchemaToGemini(t.inputSchema);
      delete parameters.properties?.language; // the session's language is filled in by the bridge
      return { name: t.name, description: t.description, parameters, behavior: 'BLOCKING' };
    });
  return {
    declarations,
    call: (name, args) => client.callTool({ name, arguments: args }),
    close: async () => {
      await client.close().catch(() => {});
      await server.close().catch(() => {});
    },
  };
}

/** Removes the parts of a tool result meant for screens, keeping what the model should hear. */
function forModel(sc) {
  if (!sc || typeof sc !== 'object') return sc;
  const { check, input, short_by_grain: _g, ...rest } = sc; // eslint-disable-line no-unused-vars
  return rest;
}

/**
 * The shared Gemini Live core. Returns null when live mode is off.
 * open() starts one session and reports events through onEvent:
 *   ready, heard{text}, said{text}, interrupted, turn, result{check,input}, saved{refId}, end_call, error, end{reason}
 * and model audio (PCM16 mono 24 kHz Buffers) through onAudio.
 */
export function createLiveCore({ svc, env = process.env, log = console }) {
  const cfg = liveSettings(env);
  if (!cfg.enabled) return null;
  const ent = svc.ent;
  let ai = null;
  let active = 0;

  async function open({ lang = 'hi', state, mode = 'app', anyLanguage = false, shopId = null, district = null, cardType = null, members = null, billedRice = null, billedWheat = null, onAudio = () => {}, onEvent = () => {} }) {
    if (!isLiveLang(lang)) lang = 'hi';
    const toolLang = RULE_LANGS.includes(lang) ? lang : 'en';
    const st = ent.states[String(state || '').toUpperCase()] ? String(state).toUpperCase() : Object.keys(ent.states)[0];
    const phone = mode !== 'app';
    const names = ['check_ration', 'get_quota', 'save_report', 'find_shop'];
    const toolbox = await openToolbox(svc, names, { source: phone ? mode : undefined });
    const declarations = [...toolbox.declarations, ...(phone ? [END_CALL] : [NOTE_SIGNS]), ...(mode === 'enquiry' ? [NOTE_ENQUIRY] : [])];
    if (!ai) {
      const { GoogleGenAI } = await import('@google/genai');
      ai = new GoogleGenAI({ vertexai: true, project: cfg.project, location: cfg.location });
    }
    let session = null;
    let closed = false;
    let lastRefId = null; // the reference read to the caller; a saved report reuses it
    active++;
    const close = () => {
      if (closed) return;
      closed = true;
      active--;
      try { session?.close(); } catch { /* already closed */ }
      toolbox.close();
    };

    async function answerTools(calls) {
      const functionResponses = [];
      for (const fc of calls) {
        if (fc.name === 'note_signs' && !phone) {
          const a = fc.args || {};
          const pick = (v) => (typeof v === 'boolean' ? v : undefined);
          const ev = ['weighed', 'slip_sms', 'dealer_said', 'counted', 'unsure'].includes(a.evidence) ? a.evidence : undefined;
          const items = Array.isArray(a.missing_items) ? a.missing_items.filter((x) => ['oil', 'sugar', 'dal', 'millet', 'salt', 'kerosene'].includes(x)) : [];
          onEvent({ type: 'signs', scaleShown: pick(a.scale_shown), slipGiven: pick(a.slip_given), paidMoney: pick(a.paid_money), evidence: ev, missingItems: items });
          functionResponses.push({ id: fc.id, name: fc.name, response: { ok: true } });
          continue;
        }
        if (fc.name === 'note_enquiry' && mode === 'enquiry') {
          const a = fc.args || {};
          try {
            const rec = svc.saveEnquiry({ state: st, shopId, cardType, members, scaleShown: a.scale_shown, feltLess: a.felt_less });
            onEvent({ type: 'saved', refId: rec.refId });
            functionResponses.push({ id: fc.id, name: fc.name, response: { ok: true } });
          } catch (e) {
            functionResponses.push({ id: fc.id, name: fc.name, response: { error: e.message } });
          }
          continue;
        }
        if (fc.name === 'end_call') {
          functionResponses.push({ id: fc.id, name: fc.name, response: { ok: true } });
          onEvent({ type: 'end_call' });
          continue;
        }
        if (!names.includes(fc.name)) {
          functionResponses.push({ id: fc.id, name: fc.name, response: { error: 'unknown tool' } });
          continue;
        }
        try {
          const args = { ...(fc.args || {}), language: toolLang };
          if (fc.name === 'save_report' && lastRefId) args.ref_id = lastRefId;
          const res = await toolbox.call(fc.name, args);
          const sc = res.structuredContent || {};
          if (fc.name === 'check_ration' && !res.isError && sc.ref_id) lastRefId = sc.ref_id;
          if (fc.name === 'check_ration' && !res.isError && sc.check) onEvent({ type: 'result', check: sc.check, input: sc.input });
          if (fc.name === 'save_report' && !res.isError && sc.ref_id) onEvent({ type: 'saved', refId: sc.ref_id });
          functionResponses.push({ id: fc.id, name: fc.name, response: forModel(sc) });
        } catch (err) {
          log.error('[live] tool failed:', fc.name, err?.message || err);
          functionResponses.push({ id: fc.id, name: fc.name, response: { error: 'tool failed, please ask again' } });
        }
      }
      if (!closed) session.sendToolResponse({ functionResponses });
    }

    try {
      session = await ai.live.connect({
        model: cfg.model,
        config: {
          responseModalities: ['AUDIO'],
          systemInstruction: systemInstruction(lang, st, stateGrains(ent, st), mode, { anyLanguage, shopId, district, cardType, members, billedRice, billedWheat }),
          tools: [{ functionDeclarations: declarations }],
          speechConfig: { languageCode: LANG_CODES[lang] || 'hi-IN' },
          inputAudioTranscription: { languageCodes: [...new Set([LANG_CODES[lang], 'hi-IN', 'en-IN'])] },
          outputAudioTranscription: {},
          contextWindowCompression: { slidingWindow: {} },
          labels: { app: 'pura-mila', channel: phone ? 'phone' : 'web' },
        },
        callbacks: {
          onopen: () => {},
          onmessage: (msg) => {
            const sc = msg.serverContent;
            if (sc?.interrupted) onEvent({ type: 'interrupted' });
            if (sc?.inputTranscription?.text) onEvent({ type: 'heard', text: sc.inputTranscription.text });
            if (sc?.outputTranscription?.text) onEvent({ type: 'said', text: sc.outputTranscription.text });
            for (const part of sc?.modelTurn?.parts || []) {
              if (part.inlineData?.data) onAudio(Buffer.from(part.inlineData.data, 'base64'));
            }
            if (sc?.turnComplete) onEvent({ type: 'turn' });
            const calls = msg.toolCall?.functionCalls || [];
            if (calls.length) answerTools(calls);
            if (msg.goAway) onEvent({ type: 'end', reason: 'server' });
          },
          onerror: (e) => {
            log.error('[live] session error:', e?.message || e?.error?.message || 'unknown');
            onEvent({ type: 'error' });
          },
          onclose: () => {
            if (!closed) onEvent({ type: 'end', reason: 'closed' });
            close();
          },
        },
      });
    } catch (err) {
      close();
      throw err;
    }
    if (closed) session.close();
    return {
      state: st,
      /** PCM16 mono 16 kHz */
      sendAudio: (buf) => { if (!closed) session.sendRealtimeInput({ audio: { data: Buffer.from(buf).toString('base64'), mimeType: 'audio/pcm;rate=16000' } }); },
      /** A text cue, e.g. "the call connected; greet them". */
      sendText: (text) => { if (!closed) session.sendRealtimeInput({ text }); },
      audioEnd: () => { if (!closed) session.sendRealtimeInput({ audioStreamEnd: true }); },
      close,
      get closed() { return closed; },
    };
  }

  log.log(`[live] Gemini Live on Vertex AI: project ${cfg.project}, ${cfg.location}, model ${cfg.model}; tools from the Pura Mila MCP server`);
  return { cfg, open, get active() { return active; } };
}

/** Browser transport: WebSocket /api/live. No-op (returns false) when live mode is off. */
export function attachLive(server, { core, log = console }) {
  if (!core) return false;
  const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_AUDIO_FRAME });

  server.on('upgrade', (req, socket, head) => {
    const url = new URL(req.url, 'http://x');
    if (url.pathname !== '/api/live') return;
    const origin = req.headers.origin;
    if (origin && new URL(origin).host !== req.headers.host) { socket.destroy(); return; }
    if (core.active >= core.cfg.maxSessions) {
      socket.write('HTTP/1.1 503 Service Unavailable\r\n\r\n');
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, url));
  });

  wss.on('connection', async (ws, url) => {
    const lang = isLiveLang(url.searchParams.get('lang')) ? url.searchParams.get('lang') : 'hi';
    const send = (obj) => { if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(obj)); };
    let live = null;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      live?.close();
      if (ws.readyState === ws.OPEN) ws.close();
    };
    const timer = setTimeout(() => { send({ type: 'end', reason: 'time' }); finish(); }, MAX_SESSION_MS);
    ws.on('close', finish);
    ws.on('error', finish);

    try {
      live = await core.open({
        lang,
        state: url.searchParams.get('state'),
        cardType: ['PHH', 'AAY'].includes(String(url.searchParams.get('card') || '').toUpperCase()) ? String(url.searchParams.get('card')).toUpperCase() : null,
        members: (() => { const n = Number(url.searchParams.get('members')); return Number.isInteger(n) && n >= 1 && n <= 20 ? n : null; })(),
        mode: 'app',
        onAudio: (pcm) => { if (ws.readyState === ws.OPEN) ws.send(pcm); },
        onEvent: (ev) => {
          if (ev.type === 'end') { send(ev); finish(); return; }
          send(ev);
        },
      });
    } catch (err) {
      log.error('[live] could not start a session:', err?.message || err);
      send({ type: 'error', reason: 'connect' });
      finish();
      return;
    }
    if (done) { live.close(); return; }
    send({ type: 'ready', lang, state: live.state });

    ws.on('message', (data, isBinary) => {
      if (done || !live) return;
      if (isBinary) { live.sendAudio(data); return; }
      let m;
      try { m = JSON.parse(String(data)); } catch { return; }
      if (m.type === 'stop') finish();
      else if (m.type === 'mic_off') live.audioEnd();
    });
  });
  return true;
}
