// Optional "Talk live" mode: a spoken conversation through Gemini Live on Vertex AI.
//
// The browser streams 16 kHz PCM from the mic to /api/live over a WebSocket; this server holds the
// Google Cloud credentials (gcloud Application Default Credentials) and relays to the Live API.
// Gemini only runs the conversation. The verdict always comes from the check_ration tool, which
// calls the same fixed NFSA rules as /api/check, so the model never decides an entitlement.
//
// Turned on by GEMINI_LIVE=vertex plus GOOGLE_CLOUD_PROJECT. Off by default: the app needs no keys.
import { WebSocketServer } from 'ws';
import { ValidationError } from './rules.js';

// gemini-3.8-live: GA, native audio, Hindi and Tamil, available in asia-south1 (Mumbai).
export const DEFAULT_LIVE_MODEL = 'gemini-3.8-live';
const MAX_SESSION_MS = 5 * 60 * 1000;
const MAX_AUDIO_FRAME = 64 * 1024;
const LANG_NAMES = { hi: 'Hindi', en: 'English', ta: 'Tamil' };
const LANG_CODES = { hi: 'hi-IN', en: 'en-IN', ta: 'ta-IN' };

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

/** The one tool Gemini may call. Its numbers come back from our rules, never from the model. */
export function checkRationTool(stateCodes) {
  return {
    functionDeclarations: [
      {
        name: 'check_ration',
        // Wait for the verdict rather than talking over it; the call is fast and safe to repeat.
        behavior: 'BLOCKING',
        description:
          'Check a ration card holder\'s receipt against their NFSA entitlement using fixed government rules. ' +
          'Call it only after you have read all the details back to the person and they said yes.',
        parameters: {
          type: 'OBJECT',
          properties: {
            state: { type: 'STRING', enum: stateCodes, description: 'State code of the ration card' },
            card_type: { type: 'STRING', enum: ['PHH', 'AAY'], description: 'PHH (priority household) or AAY (Antyodaya)' },
            members: { type: 'INTEGER', description: 'Number of people on the card. Required for PHH.' },
            rice_kg: { type: 'NUMBER', description: 'Kilograms of rice received this month (0 or leave out if none)' },
            wheat_kg: { type: 'NUMBER', description: 'Kilograms of wheat received this month (leave out where the state gives no wheat)' },
            shop_id: { type: 'STRING', description: 'Fair price shop number, if the person said it' },
          },
          required: ['state', 'card_type'],
        },
      },
    ],
  };
}

/** Grains this state hands out under NFSA (e.g. Tamil Nadu: rice only). */
export function stateGrains(ent, state) {
  const st = ent.states[state] || {};
  const per = { ...(st.PHH?.perPersonKg || {}), ...(st.AAY?.perHouseholdKg || {}) };
  const grains = ['rice', 'wheat'].filter((g) => Number(st.PHH?.perPersonKg?.[g] || 0) > 0 || Number(st.AAY?.perHouseholdKg?.[g] || 0) > 0);
  return grains.length ? grains : Object.keys(per);
}

export function systemInstruction(lang, state, grains = ['rice', 'wheat']) {
  const l = LANG_NAMES[lang] || 'Hindi';
  const grainText = grains.length === 1
    ? `kilograms of ${grains[0]} received this month (this state gives only ${grains[0]}; do not ask about other grains)`
    : `kilograms of ${grains.join(' and of ')} received this month`;
  return [
    'You are Pura Mila?, a patient voice helper for Indian ration (PDS) card holders who have just left the fair price shop.',
    `RESPOND IN ${l.toUpperCase()}. Speak ${l}, in short simple sentences. People may mix languages (Hinglish, Tanglish); understand that and reply in ${l}.`,
    `The card is from state ${state}. Collect: card type (PHH or AAY / Antyodaya), the number of people on the card (for PHH),`,
    `${grainText}, and the shop number if they know it. Ask for one missing thing at a time.`,
    'Read every number back and wait for a clear yes (haan, aamaam, yes) before calling check_ration.',
    'Never work out an entitlement, shortfall or rupee amount yourself. After check_ration returns, say its "say" text',
    'in the person\'s language, then offer that the complaint slip is on their screen with the words to say on the 1967 helpline.',
    'If check_ration returns an error, ask again only for the field it names. Do not ask for names, phone, Aadhaar or OTP.',
    'Stay on this topic; politely decline anything else.',
  ].join(' ');
}

/**
 * Runs one check_ration call through runCheck. Returns what goes back to the model and, on success,
 * the full /api/check response for the browser. Pure apart from runCheck: unit-tested.
 */
export function handleCheckRation(args, runCheck, lang = 'hi') {
  const a = args || {};
  const body = {
    state: a.state,
    cardType: a.card_type,
    members: a.members ?? null,
    received: { rice: Number(a.rice_kg ?? 0), wheat: Number(a.wheat_kg ?? 0) },
  };
  if (a.shop_id) body.shopId = String(a.shop_id).replace(/\s+/g, '');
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
      },
    };
  } catch (err) {
    if (err instanceof ValidationError) return { ok: false, toModel: { error: err.message, field: err.field } };
    throw err;
  }
}

/** Attaches the /api/live WebSocket to an http server. No-op (and returns false) when live mode is off. */
export function attachLive(server, { ent, runCheck, env = process.env, log = console }) {
  const cfg = liveSettings(env);
  if (!cfg.enabled) return false;
  const stateCodes = Object.keys(ent.states);
  let ai = null;
  let active = 0;
  const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_AUDIO_FRAME });

  server.on('upgrade', (req, socket, head) => {
    const url = new URL(req.url, 'http://x');
    if (url.pathname !== '/api/live') return;
    const origin = req.headers.origin;
    if (origin && new URL(origin).host !== req.headers.host) { socket.destroy(); return; }
    if (active >= cfg.maxSessions) {
      socket.write('HTTP/1.1 503 Service Unavailable\r\n\r\n');
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, url));
  });

  wss.on('connection', async (ws, url) => {
    active++;
    const lang = ['hi', 'en', 'ta'].includes(url.searchParams.get('lang')) ? url.searchParams.get('lang') : 'hi';
    const stateParam = String(url.searchParams.get('state') || '').toUpperCase();
    const state = ent.states[stateParam] ? stateParam : stateCodes[0];
    const send = (obj) => { if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(obj)); };
    let session = null;
    let closed = false;
    const finish = () => {
      if (closed) return;
      closed = true;
      active--;
      clearTimeout(timer);
      try { session?.close(); } catch { /* already closed */ }
      if (ws.readyState === ws.OPEN) ws.close();
    };
    const timer = setTimeout(() => { send({ type: 'end', reason: 'time' }); finish(); }, MAX_SESSION_MS);
    ws.on('close', finish);
    ws.on('error', finish);

    try {
      if (!ai) {
        const { GoogleGenAI } = await import('@google/genai');
        ai = new GoogleGenAI({ vertexai: true, project: cfg.project, location: cfg.location });
      }
      session = await ai.live.connect({
        model: cfg.model,
        config: {
          responseModalities: ['AUDIO'],
          systemInstruction: systemInstruction(lang, state, stateGrains(ent, state)),
          tools: [checkRationTool(stateCodes)],
          speechConfig: { languageCode: LANG_CODES[lang] },
          inputAudioTranscription: { languageCodes: ['hi-IN', 'ta-IN', 'en-IN'] },
          outputAudioTranscription: {},
          contextWindowCompression: { slidingWindow: {} },
          labels: { app: 'pura-mila' },
        },
        callbacks: {
          onopen: () => {},
          onmessage: (msg) => {
            const sc = msg.serverContent;
            if (sc?.interrupted) send({ type: 'interrupted' });
            if (sc?.inputTranscription?.text) send({ type: 'heard', text: sc.inputTranscription.text });
            if (sc?.outputTranscription?.text) send({ type: 'said', text: sc.outputTranscription.text });
            for (const part of sc?.modelTurn?.parts || []) {
              const data = part.inlineData?.data;
              if (data && ws.readyState === ws.OPEN) ws.send(Buffer.from(data, 'base64'));
            }
            if (sc?.turnComplete) send({ type: 'turn' });
            const calls = msg.toolCall?.functionCalls || [];
            if (calls.length) {
              const functionResponses = calls.map((fc) => {
                if (fc.name !== 'check_ration') return { id: fc.id, name: fc.name, response: { error: 'unknown tool' } };
                const r = handleCheckRation(fc.args, runCheck, lang);
                if (r.ok) send({ type: 'result', check: r.check, input: r.body });
                return { id: fc.id, name: fc.name, response: r.toModel };
              });
              session.sendToolResponse({ functionResponses });
            }
            if (msg.goAway) send({ type: 'end', reason: 'server' });
          },
          onerror: (e) => {
            log.error('[live] session error:', e?.message || e?.error?.message || 'unknown');
            send({ type: 'error' });
          },
          onclose: () => { send({ type: 'end', reason: 'closed' }); finish(); },
        },
      });
      if (closed) { session.close(); return; }
      send({ type: 'ready', lang, state });
    } catch (err) {
      log.error('[live] could not start a session:', err?.message || err);
      send({ type: 'error', reason: 'connect' });
      finish();
      return;
    }

    ws.on('message', (data, isBinary) => {
      if (closed || !session) return;
      if (isBinary) {
        session.sendRealtimeInput({ audio: { data: Buffer.from(data).toString('base64'), mimeType: 'audio/pcm;rate=16000' } });
        return;
      }
      let m;
      try { m = JSON.parse(String(data)); } catch { return; }
      if (m.type === 'stop') finish();
      else if (m.type === 'mic_off') session.sendRealtimeInput({ audioStreamEnd: true });
    });
  });

  log.log(`[live] Gemini Live on Vertex AI: project ${cfg.project}, ${cfg.location}, model ${cfg.model}`);
  return true;
}
