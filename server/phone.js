// Phone line through Twilio: the same Gemini Live conversation and MCP tools, on any phone.
//
//   Inbound:  a family dials our Twilio number -> picks a language with one key -> talks to Pura Mila.
//   Outbound: an official (with OFFICER_KEY) asks us to call a family and enquire whether they got
//             their full ration ("enquiry" mode). Calls need consent from the family; numbers are
//             never stored or logged.
//
// Twilio <Connect><Stream> sends 8 kHz mu-law audio over a WebSocket; we convert it to 16 kHz PCM for
// Gemini, and Gemini's 24 kHz PCM back to 8 kHz mu-law for the caller.
//
// Needs live mode plus TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER and PUBLIC_BASE_URL
// (the https address Twilio can reach, e.g. your ngrok or cloudflared tunnel).
import express from 'express';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { WebSocketServer } from 'ws';
import { ValidationError } from './rules.js';
import { MAX_SESSION_MS } from './live.js';
import { isLiveLang, LIVE_LANGS } from './languages.js';

const E164 = /^\+[1-9]\d{7,14}$/;
const CALL_SID = /^CA[0-9a-f]{32}$/;
// Shop and district go into the model's instructions on enquiry calls: keep them to plain words.
const cleanShop = (v) => { const x = String(v || '').trim().toUpperCase(); return /^[A-Z0-9-]{1,20}$/.test(x) ? x : null; };
const cleanCard = (v) => { const x = String(v || '').trim().toUpperCase(); return x === 'PHH' || x === 'AAY' ? x : null; };
const cleanMembers = (v) => { const n = Number(v); return Number.isInteger(n) && n >= 1 && n <= 20 ? n : null; };
const cleanKg = (v) => { if (v === undefined || v === null || v === '') return null; const n = Number(v); return Number.isFinite(n) && n >= 0 && n <= 200 ? Math.round(n * 100) / 100 : null; };
const cleanDistrict = (v) => { const x = String(v || '').trim().replace(/\s+/g, ' '); return /^[\p{L}\p{M} .'-]{2,40}$/u.test(x) ? x : null; };

export function phoneSettings(env = process.env, liveOn = false) {
  const sid = (env.TWILIO_ACCOUNT_SID || '').trim();
  const token = (env.TWILIO_AUTH_TOKEN || '').trim();
  const from = (env.TWILIO_FROM_NUMBER || '').trim();
  const publicBase = (env.PUBLIC_BASE_URL || '').trim().replace(/\/+$/, '');
  return {
    enabled: Boolean(liveOn && sid && token && E164.test(from) && /^https:\/\//.test(publicBase)),
    sid,
    token,
    from,
    publicBase,
    callsPerHour: Math.max(1, Number(env.TWILIO_MAX_CALLS_PER_HOUR) || 20),
    voiceHi: (env.TWILIO_VOICE_HI || 'Google.hi-IN-Standard-A').trim(),
    voiceTa: (env.TWILIO_VOICE_TA || 'Google.ta-IN-Standard-A').trim(),
  };
}

// ---------- audio: G.711 mu-law and resampling ----------

const MULAW_DECODE = new Int16Array(256);
for (let i = 0; i < 256; i++) {
  const u = ~i & 0xff;
  const sign = u & 0x80;
  const exponent = (u >> 4) & 0x07;
  const mantissa = u & 0x0f;
  let sample = ((mantissa << 3) + 0x84) << exponent;
  sample -= 0x84;
  MULAW_DECODE[i] = sign ? -sample : sample;
}

/** mu-law bytes -> Int16 PCM samples */
export function mulawDecode(buf) {
  const out = new Int16Array(buf.length);
  for (let i = 0; i < buf.length; i++) out[i] = MULAW_DECODE[buf[i]];
  return out;
}

/** Int16 PCM samples -> mu-law bytes */
export function mulawEncode(pcm) {
  const out = Buffer.alloc(pcm.length);
  for (let i = 0; i < pcm.length; i++) {
    let s = pcm[i];
    const sign = s < 0 ? 0x80 : 0;
    if (s < 0) s = -s;
    if (s > 32635) s = 32635;
    s += 0x84;
    let exponent = 7;
    for (let mask = 0x4000; (s & mask) === 0 && exponent > 0; mask >>= 1) exponent--;
    const mantissa = (s >> (exponent + 3)) & 0x0f;
    out[i] = ~(sign | (exponent << 4) | mantissa) & 0xff;
  }
  return out;
}

/** 8 kHz -> 16 kHz by linear interpolation */
export function upsample2x(pcm) {
  const out = new Int16Array(pcm.length * 2);
  for (let i = 0; i < pcm.length; i++) {
    const a = pcm[i];
    const b = i + 1 < pcm.length ? pcm[i + 1] : a;
    out[2 * i] = a;
    out[2 * i + 1] = (a + b) >> 1;
  }
  return out;
}

/** 24 kHz -> 8 kHz by averaging each group of three (a simple low-pass) */
export function downsample3x(pcm) {
  const n = Math.floor(pcm.length / 3);
  const out = new Int16Array(n);
  for (let i = 0; i < n; i++) out[i] = Math.round((pcm[3 * i] + pcm[3 * i + 1] + pcm[3 * i + 2]) / 3);
  return out;
}

const pcmFromBuffer = (buf) => new Int16Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + (buf.length & ~1)));

// ---------- Twilio request signing ----------

/** X-Twilio-Signature: HMAC-SHA1 over the full URL plus POST params sorted by name. */
export function twilioSignature(token, url, params = {}) {
  const data = url + Object.keys(params).sort().map((k) => k + params[k]).join('');
  return createHmac('sha1', token).update(Buffer.from(data, 'utf8')).digest('base64');
}

function safeEqual(a, b) {
  const x = Buffer.from(String(a || ''));
  const y = Buffer.from(String(b || ''));
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Signed, short-lived ticket that ties a media stream to the call that asked for it. */
export function makeStreamTicket(secret, data, ttlMs = 60_000, now = Date.now()) {
  const body = Buffer.from(JSON.stringify({ ...data, exp: now + ttlMs })).toString('base64url');
  return `${body}.${createHmac('sha256', secret).update(body).digest('base64url')}`;
}

export function readStreamTicket(secret, ticket, now = Date.now()) {
  const [body, mac] = String(ticket || '').split('.');
  if (!body || !mac || !safeEqual(mac, createHmac('sha256', secret).update(body).digest('base64url'))) return null;
  try {
    const data = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    return data.exp > now ? data : null;
  } catch {
    return null;
  }
}

// ---------- TwiML ----------

const xml = (s) => String(s).replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c]);
const twiml = (inner) => `<?xml version="1.0" encoding="UTF-8"?><Response>${inner}</Response>`;

// Digit -> language and state. Only states in the rules file are offered.
const MENU = [
  { digit: '1', lang: 'hi', state: 'UP', hi: 'उत्तर प्रदेश के लिए 1 दबाइए।' },
  { digit: '2', lang: 'hi', state: 'BR', hi: 'बिहार के लिए 2 दबाइए।' },
  { digit: '3', lang: 'ta', state: 'TN', ta: 'தமிழ்நாட்டுக்கு 3 அழுத்தவும்.' },
];

export function menuTwiml(cfg, ent, action) {
  const items = MENU.filter((m) => ent.states[m.state]);
  const hi = items.filter((m) => m.hi).map((m) => m.hi).join(' ');
  const ta = items.filter((m) => m.ta).map((m) => m.ta).join(' ');
  const gather =
    `<Gather input="dtmf" numDigits="1" timeout="8" action="${xml(action)}" method="POST">` +
    `<Say language="hi-IN" voice="${xml(cfg.voiceHi)}">${xml(`पूरा मिला में आपका स्वागत है। आप किसी भी भाषा में बात कर सकते हैं। अपना राशन जाँचने के लिए राज्य चुनिए। ${hi}`)}</Say>` +
    (ta ? `<Say language="ta-IN" voice="${xml(cfg.voiceTa)}">${xml(ta)}</Say>` : '') +
    '</Gather>';
  return twiml(gather + `<Redirect method="POST">${xml(action.replace('/language', '/voice'))}</Redirect>`);
}

export function streamTwiml(wsUrl, ticket) {
  return twiml(`<Connect><Stream url="${xml(wsUrl)}"><Parameter name="ticket" value="${xml(ticket)}"/></Stream></Connect>`);
}

// ---------- routes and media stream ----------

/**
 * Mounts /twilio/* webhooks and /api/calls on the app. Returns the settings (enabled:false = not mounted).
 * fetchImpl is injectable for tests.
 */
export function mountPhone(app, { svc, core, env = process.env, log = console, fetchImpl = fetch }) {
  const cfg = phoneSettings(env, Boolean(core));
  if (!cfg.enabled) return cfg;
  const ent = svc.ent;
  const form = express.urlencoded({ extended: false, limit: '10kb' });

  const verified = (req, res, next) => {
    const url = cfg.publicBase + req.originalUrl;
    if (!safeEqual(req.get('x-twilio-signature'), twilioSignature(cfg.token, url, req.body || {}))) {
      log.warn('[phone] rejected a webhook with a bad Twilio signature');
      return res.status(403).type('text').send('Forbidden');
    }
    next();
  };

  const streamFor = (lang, state, mode, more = {}) =>
    streamTwiml(`${cfg.publicBase.replace(/^https/, 'wss')}/twilio/stream`, makeStreamTicket(cfg.token, { lang, state, mode, ...more }));

  // Inbound call (and the outbound call's answer URL, with mode=enquiry&lang&state).
  app.post('/twilio/voice', form, verified, (req, res) => {
    res.type('text/xml');
    const q = req.query;
    if (q.mode === 'enquiry' && isLiveLang(q.lang) && ent.states[q.state]) {
      return res.send(streamFor(q.lang, q.state, 'enquiry', { shopId: cleanShop(q.shop), district: cleanDistrict(q.district), cardType: cleanCard(q.card), members: cleanMembers(q.members), billedRice: cleanKg(q.brice), billedWheat: cleanKg(q.bwheat) }));
    }
    if (core.active >= core.cfg.maxSessions) {
      return res.send(twiml(`<Say language="hi-IN" voice="${xml(cfg.voiceHi)}">अभी सभी लाइनें व्यस्त हैं। कृपया थोड़ी देर बाद फिर कॉल करें।</Say><Hangup/>`));
    }
    res.send(menuTwiml(cfg, ent, '/twilio/language'));
  });

  app.post('/twilio/language', form, verified, (req, res) => {
    res.type('text/xml');
    const pick = MENU.find((m) => m.digit === String(req.body?.Digits || '') && ent.states[m.state]);
    if (!pick) return res.send(twiml('<Redirect method="POST">/twilio/voice</Redirect>'));
    res.send(streamFor(pick.lang, pick.state, 'phone'));
  });

  // Outbound enquiry call, for officials only.
  const placed = [];
  app.post('/api/calls', async (req, res, next) => {
    try {
      if (!svc.officerKey) return res.status(403).json({ error: 'Set OFFICER_KEY on the server to place calls', field: 'officer_key' });
      if (!svc.keyOk(req.get('x-officer-key'))) return res.status(401).json({ error: 'Officer key required to place calls', field: 'officer_key' });
      const { to, lang, state, consent, shopId, district, cardType, members, billedRice, billedWheat } = req.body || {};
      if (consent !== true) throw new ValidationError('Confirm the family agreed to be called', 'consent');
      const num = String(to || '').replace(/[\s-]/g, '');
      if (!E164.test(num)) throw new ValidationError('Phone number must be in +91XXXXXXXXXX form', 'to');
      if (!isLiveLang(lang)) throw new ValidationError('Unknown language', 'lang');
      const shop = shopId ? cleanShop(shopId) : null;
      if (shopId && !shop) throw new ValidationError('Shop number must be letters/digits (max 20)', 'shopId');
      const dist = district ? cleanDistrict(district) : null;
      if (district && !dist) throw new ValidationError('District must be a plain name', 'district');
      const card = cardType ? cleanCard(cardType) : null;
      if (cardType && !card) throw new ValidationError('Card type must be PHH or AAY', 'cardType');
      const mem = members ? cleanMembers(members) : null;
      if (members && !mem) throw new ValidationError('People on the card must be 1-20', 'members');
      const bRice = cleanKg(billedRice), bWheat = cleanKg(billedWheat);
      if ((billedRice != null && billedRice !== '' && bRice === null) || (billedWheat != null && billedWheat !== '' && bWheat === null)) throw new ValidationError('Billed kg must be 0-200', 'billed');
      const st = String(state || '').toUpperCase();
      if (!ent.states[st]) throw new ValidationError(`Unknown state "${state}"`, 'state');
      const hourAgo = Date.now() - 3_600_000;
      while (placed.length && placed[0] < hourAgo) placed.shift();
      if (placed.length >= cfg.callsPerHour) return res.status(429).json({ error: 'Call limit reached for this hour', field: 'to' });

      const extra = new URLSearchParams({ ...(shop ? { shop } : {}), ...(dist ? { district: dist } : {}), ...(card ? { card } : {}), ...(card === 'PHH' && mem ? { members: String(mem) } : {}), ...(bRice !== null ? { brice: String(bRice) } : {}), ...(bWheat !== null ? { bwheat: String(bWheat) } : {}) }).toString();
      const answerUrl = `${cfg.publicBase}/twilio/voice?mode=enquiry&lang=${lang}&state=${st}${extra ? `&${extra}` : ''}`;
      const r = await fetchImpl(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(cfg.sid)}/Calls.json`, {
        method: 'POST',
        headers: {
          authorization: `Basic ${Buffer.from(`${cfg.sid}:${cfg.token}`).toString('base64')}`,
          'content-type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({ To: num, From: cfg.from, Url: answerUrl, Method: 'POST', Timeout: '30' }).toString(),
      });
      const out = await r.json().catch(() => ({}));
      if (!r.ok) {
        log.error(`[phone] Twilio refused the call: ${r.status} ${out.code || ''} ${out.message || ''}`);
        return res.status(502).json({ error: out.message || 'Twilio refused the call', field: 'to' });
      }
      placed.push(Date.now());
      res.set('x-calls-left-this-hour', String(cfg.callsPerHour - placed.length));
      log.log(`[phone] enquiry call placed (${lang}, ${st}) to …${num.slice(-2)}`);
      res.status(201).json({ sid: out.sid, status: out.status });
    } catch (err) {
      next(err);
    }
  });

  // Status of a call we placed (for the admin dashboard). Officials only; reads Twilio, stores nothing.
  app.get('/api/calls/:sid', async (req, res, next) => {
    try {
      if (!svc.officerKey || !svc.keyOk(req.get('x-officer-key'))) return res.status(401).json({ error: 'Officer key required', field: 'officer_key' });
      if (!CALL_SID.test(req.params.sid)) return res.status(400).json({ error: 'Bad call id', field: 'sid' });
      const r = await fetchImpl(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(cfg.sid)}/Calls/${req.params.sid}.json`, {
        headers: { authorization: `Basic ${Buffer.from(`${cfg.sid}:${cfg.token}`).toString('base64')}` },
      });
      const out = await r.json().catch(() => ({}));
      if (!r.ok) return res.status(502).json({ error: out.message || 'Twilio did not answer', field: 'sid' });
      res.set('Cache-Control', 'no-store');
      res.json({ sid: out.sid, status: out.status, duration: out.duration != null ? Number(out.duration) : null });
    } catch (err) {
      next(err);
    }
  });

  return cfg;
}

/** Media stream WebSocket at /twilio/stream. Attach once the http server exists. */
export function attachPhoneStream(server, { core, cfg, log = console }) {
  if (!cfg?.enabled || !core) return false;
  const wss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });
  server.on('upgrade', (req, socket, head) => {
    if (new URL(req.url, 'http://x').pathname !== '/twilio/stream') return;
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws));
  });

  wss.on('connection', (ws) => {
    let streamSid = null;
    let live = null;
    let done = false;
    let inBuf = [];
    let hangupTimer = null;
    const send = (obj) => { if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(obj)); };
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      clearTimeout(hangupTimer);
      live?.close();
      if (ws.readyState === ws.OPEN) ws.close();
    };
    const timer = setTimeout(finish, MAX_SESSION_MS);
    // A stream that never says who it is gets dropped.
    const startTimer = setTimeout(() => { if (!live) finish(); }, 10_000);
    ws.on('close', finish);
    ws.on('error', finish);

    const play = (pcm24) => {
      if (!streamSid) return;
      const ulaw = mulawEncode(downsample3x(pcmFromBuffer(pcm24)));
      for (let o = 0; o < ulaw.length; o += 160) send({ event: 'media', streamSid, media: { payload: ulaw.subarray(o, o + 160).toString('base64') } });
    };

    ws.on('message', async (data) => {
      let m;
      try { m = JSON.parse(String(data)); } catch { return; }
      if (m.event === 'start') {
        clearTimeout(startTimer);
        const ticket = readStreamTicket(cfg.token, m.start?.customParameters?.ticket);
        if (!ticket || live) { finish(); return; }
        streamSid = m.start.streamSid;
        if (core.active >= core.cfg.maxSessions) { finish(); return; }
        try {
          live = await core.open({
            lang: ticket.lang,
            state: ticket.state,
            mode: ticket.mode === 'enquiry' ? 'enquiry' : 'phone',
            anyLanguage: true,
            shopId: ticket.shopId || null,
            district: ticket.district || null,
            cardType: ticket.cardType || null,
            members: ticket.members || null,
            billedRice: ticket.billedRice ?? null,
            billedWheat: ticket.billedWheat ?? null,
            onAudio: play,
            onEvent: (ev) => {
              if (ev.type === 'interrupted') send({ event: 'clear', streamSid });
              else if (ev.type === 'end_call') {
                // hang up once the goodbye has played (Twilio echoes the mark), or after 8 s
                send({ event: 'mark', streamSid, mark: { name: 'bye' } });
                hangupTimer = setTimeout(finish, 8000);
              } else if (ev.type === 'end' || ev.type === 'error') finish();
            },
          });
        } catch (err) {
          log.error('[phone] could not start a session:', err?.message || err);
          finish();
          return;
        }
        if (done) { live.close(); return; }
        log.log(`[phone] ${ticket.mode} call connected (${ticket.lang}, ${ticket.state}), call …${String(m.start.callSid || '').slice(-4)}`);
        const speakIn = LIVE_LANGS[ticket.lang]?.name || 'Hindi';
        live.sendText(ticket.mode === 'enquiry'
          ? `The outbound call has just been answered. Speak first now, in ${speakIn}, as instructed.`
          : `The caller is on the line now. Speak first now, in ${speakIn}, as instructed.`);
      } else if (m.event === 'media' && live && m.media?.payload) {
        inBuf.push(Buffer.from(m.media.payload, 'base64'));
        if (inBuf.length >= 2) { // 40 ms
          const pcm16k = upsample2x(mulawDecode(Buffer.concat(inBuf)));
          inBuf = [];
          live.sendAudio(Buffer.from(pcm16k.buffer));
        }
      } else if (m.event === 'mark' && m.mark?.name === 'bye') {
        finish();
      } else if (m.event === 'stop') {
        finish();
      }
    });
  });
  return true;
}
