// app.js — Pura Mila citizen flow: speak -> chips -> one follow-up per missing field
// -> read-back + confirm -> result -> printable slip (+ anonymous save). Hindi / English / Tamil.
import {
  support, listen, stopListening, abortListening, isListening,
  speak, cancelSpeech, hasVoice, setMuted, isMuted,
} from './speech.js';
import {
  LANGS, initLang, getLang, isExplicit, secLang, setLang, pick, t, t2, bi, biObj,
  applyI18n, renderLangSwitch, esc,
} from './i18n.js';
import { startLive, liveSupported } from './live.js';

// ---------- helpers ----------
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const L3 = ['hi', 'en', 'ta'];

function fmtKg(n) {
  if (n == null || Number.isNaN(Number(n))) return '—';
  return String(Math.round(Number(n) * 100) / 100);
}
function currentMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
const LOCALE = { hi: 'hi-IN', en: 'en-IN', ta: 'ta-IN' };
function monthLabel(m, l = getLang()) {
  if (!m) return '';
  const [y, mo] = m.split('-').map(Number);
  return new Date(y, (mo || 1) - 1, 1).toLocaleDateString(LOCALE[l], { month: 'long', year: 'numeric' });
}
/** Build an {hi,en,ta} object from a string key. */
const obj = (key, vars) => Object.fromEntries(L3.map((l) => [l, t(key, vars, l)]));
/** Join several {hi,en,ta} objects with a space. */
const join = (...objs) => Object.fromEntries(L3.map((l) => [l, objs.map((o) => pick(o, l)).join(' ')]));
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

class Cancelled extends Error {}

async function api(path, body) {
  const opts = body
    ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
    : {};
  const res = await fetch(path, opts);
  let data = null;
  try { data = await res.json(); } catch { /* non-JSON */ }
  if (!res.ok) {
    const err = new Error((data && data.error) || `HTTP ${res.status}`);
    err.status = res.status;
    err.field = data && data.field;
    throw err;
  }
  return data;
}

// ---------- icons ----------
const ICON = {
  card: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="8.5" cy="11" r="2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M5.8 16c.6-1.4 1.6-2 2.7-2s2.1.6 2.7 2M13.5 10h4.5M13.5 13.5h3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" fill="none"/></svg>',
  members: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8.5" r="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3.5 19c.8-3.2 3-5 5.5-5s4.7 1.8 5.5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="16.5" cy="9.5" r="2.4" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M16 14.2c2.3 0 4 1.5 4.6 4.3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
  rice: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 12.5h17c0 4.4-3.8 7.5-8.5 7.5s-8.5-3.1-8.5-7.5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M7 12.5c.6-2.6 2.4-4 5-4s4.4 1.4 5 4" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M9.5 6.5l.5-2M12.5 6l.2-2M15 6.5l.6-1.8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
  wheat: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21V9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M12 9c-2.6-.4-3.8-2.2-3.6-4.8 2.6.3 3.8 2 3.6 4.8zM12 9c2.6-.4 3.8-2.2 3.6-4.8-2.6.3-3.8 2-3.6 4.8zM12 14c-2.6-.4-3.8-2.2-3.6-4.8 2.6.3 3.8 2 3.6 4.8zM12 14c2.6-.4 3.8-2.2 3.6-4.8-2.6.3-3.8 2-3.6 4.8zM12 19c-2.6-.4-3.8-2.2-3.6-4.8 2.6.3 3.8 2 3.6 4.8zM12 19c2.6-.4 3.8-2.2 3.6-4.8-2.6.3-3.8 2-3.6 4.8z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>',
  shop: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5l1.5-5h13l1.5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M4 9.5c0 1.4 1.1 2.5 2.7 2.5s2.6-1.1 2.6-2.5c0 1.4 1.1 2.5 2.7 2.5s2.7-1.1 2.7-2.5c0 1.4 1 2.5 2.6 2.5S20 10.9 20 9.5M5.5 12v8h13v-8M10 20v-4.5h4V20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>',
  pencil: '<svg class="chip-edit" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4l10.5-10.5-4-4L4 16v4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
  check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  slip: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h9l4 4v14H6z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M9 11h7M9 15h7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
};

const COMMOD_SAY = { rice: 'chawal', wheat: 'gehun' }; // parser-safe grain words used to anchor follow-up answers
const NUMERIC_FIELDS = new Set(['members', 'rice', 'wheat', 'shopId']);
const FALLBACK_STATES = [
  { code: 'UP', name: 'Uttar Pradesh', nameHi: 'उत्तर प्रदेश', nameTa: 'உத்தரப் பிரதேசம்', helpline: '1967', tollFree: '1800-1800-150' },
  { code: 'BR', name: 'Bihar', nameHi: 'बिहार', nameTa: 'பீகார்', helpline: '1967', tollFree: '1800-3456-194' },
];
const stateName = (s, l = getLang()) => (l === 'hi' ? s.nameHi : l === 'ta' ? (s.nameTa || s.name) : s.name) || s.name;

// ---------- state ----------
const S = {
  states: FALLBACK_STATES,
  state: 'UP',
  mode: support.listen ? 'voice' : 'type',
  voiceBlocked: !support.listen,
  voices: { hi: true, en: true, ta: true },
  demo: null,
  flow: 0,
  fields: blankFields(),
  ent: null,
  unassigned: [],
  currentQ: null,
  currentKind: null,
  lastCheck: null,
  lastInput: null,
  saved: false,
  savedRef: null,
  evidence: null,
  signs: { scaleShown: null, slipGiven: null, paidMoney: null },
  bg: { card: null, members: 4 },
};
function blankFields() { return { cardType: null, members: null, rice: null, wheat: null, shopId: null }; }
const F = () => S.fields;

// ---------- screens ----------
function show(name) {
  for (const s of $$('[data-screen]')) s.hidden = s.dataset.screen !== name;
  S.screen = name;
  window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
  const h = $(`[data-screen="${name}"] [data-focus]`);
  if (h) setTimeout(() => h.focus({ preventScroll: true }), 30);
}

function notice(where, key, kind = 'info') {
  const box = $(where);
  if (!key) { box.hidden = true; box.innerHTML = ''; delete box.dataset.key; return; }
  box.className = `notice notice-${kind}`;
  box.dataset.key = key;
  box.innerHTML = `<span>${bi(key)}</span>`;
  box.hidden = false;
}

let toastTimer;
function toast(text) {
  const el = $('#toast');
  el.textContent = text;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 3200);
}

// ---------- voice out ----------
/** Speak an {hi,en,ta} object in the current language; English when no matching voice/text. Never blocks. */
async function say(o) {
  if (!o) return;
  const l = getLang();
  const text = pick(o, l);
  // Check for a matching voice now (not only at page load: Chrome can take seconds to list voices).
  const ok = o[l] && (S.voices[l] || await hasVoice(LANGS[l].tts));
  if (ok) { S.voices[l] = true; await speak(text, LANGS[l].tts); }
  else await speak(pick(o, 'en'), 'en-IN');
}

// ---------- conversation primitives ----------
let waiter = null;
function waitAnswer() { return new Promise((resolve, reject) => { waiter = { resolve, reject }; }); }
function answer(a) {
  if (!waiter) return;
  const w = waiter;
  waiter = null;
  abortListening();
  setListening(false);
  w.resolve(a);
}
function guard(id) { if (id !== S.flow) throw new Cancelled(); }

function cancelFlow() {
  S.flow++;
  if (waiter) { const w = waiter; waiter = null; w.reject(new Cancelled()); }
  abortListening();
  cancelSpeech();
  setListening(false);
  setBusy(false);
}

function setListening(on) {
  for (const m of $$('.mic')) m.classList.toggle('is-listening', on);
  $('#talkMic').setAttribute('aria-pressed', String(on));
  S.listening = on;
  renderMicState();
}
function renderMicState() {
  $('#micState').innerHTML = S.listening
    ? `${esc(t('listening'))}<span class="en">${esc(t('tap_to_stop'))}</span>`
    : bi(S.voiceBlocked ? 'type_below' : 'tap_to_speak');
}
function setBusy(on) { $('#busy').hidden = !on; }

function showHeard(text, interim = false) {
  const p = $('#heard');
  p.textContent = text || '…';
  p.classList.toggle('is-empty', !text);
  p.classList.toggle('is-interim', interim);
}

function setStep(n) {
  for (const li of $$('.steps li')) {
    const k = Number(li.dataset.step);
    li.classList.toggle('done', k < n);
    li.classList.toggle('current', k === n);
    if (k === n) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
  }
}

function renderQuestion(q, kind) {
  S.currentQ = q;
  S.currentKind = kind;
  $('#qPrimary').textContent = pick(q);
  const sec = pick(q, secLang());
  $('#qSecondary').textContent = sec !== pick(q) ? sec : '';
  const opts = $('#options');
  const optKinds = { cardType: 1, grain: 1, rice: 1, wheat: 1 };
  opts.hidden = !optKinds[kind];
  if (kind === 'cardType') {
    opts.innerHTML = ['PHH', 'AAY'].map((c) =>
      `<button type="button" class="btn btn-option" data-card="${c}">${ICON.card}<span>${bi(`card_${c}_long`)}</span></button>`).join('');
  } else if (kind === 'grain') {
    opts.innerHTML = ['rice', 'wheat'].map((k) =>
      `<button type="button" class="btn btn-option" data-grain="${k}">${ICON[k]}<span>${bi(k)}</span></button>`).join('');
  } else if (kind === 'rice' || kind === 'wheat') {
    opts.innerHTML = `<button type="button" class="btn btn-option btn-option-quiet" data-none="1"><span>${bi('got_none')}</span></button>`;
  }
  $('#confirmRow').hidden = kind !== 'confirm';
  $('#chipsHint').hidden = kind !== 'confirm';
  $('#chips').classList.toggle('editable', kind === 'confirm' || kind === 'pick');
  const input = $('#typeInput');
  input.value = '';
  input.inputMode = NUMERIC_FIELDS.has(kind) ? 'decimal' : 'text';
  input.placeholder = kind === 'free' ? t('ph_free') : NUMERIC_FIELDS.has(kind) ? t('ph_number') : t('ph_text');
  renderChips();
}

/** Ask a question; resolves with {text}|{card}|{grain}|{none}|{confirm}|{edit}. */
async function ask(kind, q, id) {
  renderQuestion(q, kind);
  notice('#talkNotice', null);
  const p = waitAnswer();
  if (S.demo) {
    await say(q); guard(id);
    await sleep(500); guard(id);
    const scripted = S.demo.answerFor(kind);
    await typeHeard(scripted, id);
    await sleep(450); guard(id);
    answer({ text: scripted, via: 'demo' });
    return p;
  }
  if (S.mode === 'type' || S.voiceBlocked) {
    say(q);
    if (kind !== 'confirm') setTimeout(() => $('#typeInput').focus({ preventScroll: true }), 50);
    return p;
  }
  await say(q);
  if (id === S.flow && waiter) startVoice();
  return p;
}

async function startVoice() {
  if (!waiter) return;
  if (S.voiceBlocked) { notice('#talkNotice', 'sp_unsupported', 'warn'); $('#typeInput').focus(); return; }
  cancelSpeech();
  notice('#talkNotice', null);
  setListening(true);
  try {
    const text = await listen({ lang: LANGS[getLang()].sr, onInterim: (x) => showHeard(x, true) });
    setListening(false);
    showHeard(text);
    answer({ text, via: 'voice' });
  } catch (err) {
    setListening(false);
    if (!err || err.code === 'aborted') return;
    handleSpeechError(err.code);
  }
}

function handleSpeechError(code) {
  const key = `sp_${code}`;
  if (code === 'denied' || code === 'unsupported' || code === 'no-mic' || code === 'network') {
    S.voiceBlocked = true;
    S.mode = 'type';
    setListening(false);
    notice('#talkNotice', key, 'warn');
    $('#typeInput').focus();
  } else {
    notice('#talkNotice', code === 'no-speech' ? key : 'sp_error', 'info');
  }
}

async function typeHeard(text, id) {
  if (reduceMotion) { showHeard(text); return; }
  for (let i = 1; i <= text.length; i++) {
    guard(id);
    showHeard(text.slice(0, i), i < text.length);
    await sleep(text[i - 1] === ' ' ? 45 : 32);
  }
}

// ---------- understanding answers ----------
const NUM = {
  shunya: 0, zero: 0, ek: 1, do: 2, teen: 3, tin: 3, char: 4, chaar: 4, paanch: 5, panch: 5, chhe: 6, che: 6,
  saat: 7, aath: 8, nau: 9, das: 10, gyarah: 11, barah: 12, terah: 13, chaudah: 14, pandrah: 15, solah: 16,
  satrah: 17, atharah: 18, unnis: 19, bees: 20, ikkees: 21, baees: 22, teis: 23, chaubees: 24, pachees: 25,
  tees: 30, paintees: 35, chalees: 40, pachaas: 50,
  'शून्य': 0, 'एक': 1, 'दो': 2, 'तीन': 3, 'चार': 4, 'पाँच': 5, 'पांच': 5, 'छह': 6, 'छः': 6, 'सात': 7, 'आठ': 8, 'नौ': 9,
  'दस': 10, 'ग्यारह': 11, 'बारह': 12, 'तेरह': 13, 'चौदह': 14, 'पंद्रह': 15, 'सोलह': 16, 'सत्रह': 17, 'अठारह': 18,
  'उन्नीस': 19, 'बीस': 20, 'इक्कीस': 21, 'बाईस': 22, 'पच्चीस': 25, 'तीस': 30, 'पैंतीस': 35, 'चालीस': 40, 'पचास': 50,
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twenty: 20, thirty: 30, thirtyfive: 35,
  onnu: 1, rendu: 2, moonu: 3, munu: 3, naalu: 4, nalu: 4, anju: 5, aindhu: 5, aaru: 6, ezhu: 7, ettu: 8, onbathu: 9,
  pathu: 10, padhu: 10, pathinanju: 15, irubathu: 20, irupathu: 20, muppathu: 30, naarpathu: 40, aimbathu: 50,
  'ஒன்று': 1, 'இரண்டு': 2, 'மூன்று': 3, 'நான்கு': 4, 'ஐந்து': 5, 'ஆறு': 6, 'ஏழு': 7, 'எட்டு': 8, 'ஒன்பது': 9,
  'பத்து': 10, 'பதினைந்து': 15, 'இருபது': 20, 'முப்பது': 30, 'நாற்பது': 40, 'ஐம்பது': 50,
};
const FRAC = { dhai: 2.5, 'ढाई': 2.5, dedh: 1.5, 'डेढ़': 1.5, aadha: 0.5, 'आधा': 0.5, arai: 0.5 };

function localNumber(text) {
  const s = String(text)
    .replace(/[०-९]/g, (d) => String('०१२३४५६७८९'.indexOf(d)))
    .replace(/[௦-௯]/g, (d) => String('௦௧௨௩௪௫௬௭௮௯'.indexOf(d)))
    .toLowerCase();
  const m = s.match(/\d+(?:[.,]\d+)?/);
  if (m) return Number(m[0].replace(',', '.'));
  const words = s.split(/[\s,.।!?]+/).filter(Boolean);
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (w in FRAC) return FRAC[w];
    if ((w === 'saadhe' || w === 'साढ़े') && words[i + 1] in NUM) return NUM[words[i + 1]] + 0.5;
    if (w in NUM) return NUM[w];
  }
  return null;
}
const isNone = (x) => /(kuch nahi|kuchh nahi|nahi mila|nahin mila|nothing|none|zero|shunya|कुछ नहीं|नहीं मिला|शून्य|illa|illai|kidaikkala|onnum|இல்லை|கிடைக்கவில்லை|ஒன்றும்)/i.test(x);
function localCard(x) {
  // whole words only ("aaya" = came, "aay" alone = income), and never a negated or "non" card
  const neg = (re) => new RegExp(`(${re.source})\\s+(card\\s+|hai\\s+)?(nahi|nahin|not|illa|नहीं)|\\bnon[\\s-]*(${re.source})`, 'i');
  const AAY = /\b(antyodaya|antyoday|anthyodaya|anthyodhaya|anthiyodhaya|aay card|aay)\b|अंत्योदय|अन्त्योदय|அந்தியோதயா|அந்த்யோதயா/i;
  const PHH = /\b(patra|grihasth\w*|phh|priority|munnurimai)\b|पात्र|गृहस्थ|முன்னுரிமை/i;
  const bareAay = /\baay\b/i.test(x) && !/(antyod|anthyod|anthiyod|अंत्योदय|अन्त्योदय|அந்தி|அந்த்ய)/i.test(x) && !/\baay\s+card|card\s+aay\b/i.test(x);
  if (AAY.test(x) && !neg(AAY).test(x) && !bareAay) return 'AAY';
  if (PHH.test(x) && !neg(PHH).test(x)) return 'PHH';
  return null;
}
function localGrain(x) {
  if (/(chawal|chaawal|chaval|rice|bhat|arisi|chaaval|चावल|भात|அரிசி)/i.test(x)) return 'rice';
  if (/(gehu|gehoon|gehun|wheat|atta|kodhumai|godhumai|kothumai|गेहू|गेहूँ|गेहूं|आटा|கோதுமை)/i.test(x)) return 'wheat';
  return null;
}
const YES = ['haan', 'han', 'haa', 'ha', 'haanji', 'ji', 'yes', 'yeah', 'yep', 'sahi', 'theek', 'thik', 'ok', 'okay', 'bilkul', 'correct', 'right',
  'aamaa', 'aama', 'aamam', 'amam', 'ama', 'sari', 'seri', 'hmm',
  'हाँ', 'हां', 'हा', 'जी', 'सही', 'ठीक', 'बिल्कुल', 'ஆமா', 'ஆமாம்', 'சரி'];
const NO = ['nahi', 'nahin', 'na', 'no', 'nope', 'galat', 'wrong', 'illa', 'illai', 'venam', 'vendam', 'thappu',
  'नहीं', 'नही', 'ना', 'गलत', 'ग़लत', 'இல்லை', 'இல்ல', 'வேண்டாம்', 'தப்பு'];
function yesNo(x) {
  const words = String(x).toLowerCase().split(/[\s,.।!?]+/).filter(Boolean);
  if (words.some((w) => NO.includes(w))) return 'no';
  if (words.some((w) => YES.includes(w))) return 'yes';
  return null;
}
const cleanShop = (x) => String(x).replace(/[०-९]/g, (d) => String('०१२३४५६७८९'.indexOf(d))).toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 20) || null;

async function parse(text) {
  try { return await api('/api/parse', { text, state: S.state }); } catch { return null; }
}

function merge(r) {
  if (!r) return false;
  let any = false;
  const f = F();
  if (r.cardType) { f.cardType = r.cardType; any = true; }
  if (r.members != null) { f.members = r.members; any = true; }
  if (r.received) for (const k of ['rice', 'wheat']) if (r.received[k] != null) { f[k] = r.received[k]; any = true; }
  if (r.shopId) { const s = cleanShop(r.shopId); if (s) { f.shopId = s; any = true; } }
  renderChips();
  return any;
}

async function applyField(field, ans, id) {
  const f = F();
  if (ans.card) { f.cardType = ans.card; renderChips(); return true; }
  if (ans.none && (field === 'rice' || field === 'wheat')) { f[field] = 0; renderChips(); return true; }
  const text = ans.text || '';
  if (field === 'cardType') {
    const r = await parse(text); guard(id);
    f.cardType = (r && r.cardType) || localCard(text) || f.cardType;
    merge({ ...r, cardType: f.cardType });
    return !!f.cardType;
  }
  if (field === 'members') {
    const r = await parse(/log|लोग|member|सदस्य|per|பேர்/i.test(text) ? text : `${text} log`); guard(id);
    const n = (r && r.members) ?? localNumber(text);
    if (n != null && n > 0 && n < 100) { f.members = Math.round(n); renderChips(); return true; }
    return false;
  }
  if (field === 'rice' || field === 'wheat') {
    if (isNone(text)) { f[field] = 0; renderChips(); return true; }
    const r = await parse(`${text} ${COMMOD_SAY[field]}`); guard(id);
    const n = (r && r.received && r.received[field]) ?? localNumber(text);
    if (n != null && n >= 0 && n < 500) { f[field] = n; renderChips(); return true; }
    return false;
  }
  if (field === 'shopId') {
    const r = await parse(/dukaan|dukan|shop|kadai|दुकान|கடை/i.test(text) ? text : `dukaan number ${text}`); guard(id);
    const sid = cleanShop((r && r.shopId) || (text.match(/[0-9०-९]+/) || [])[0] || '');
    if (sid) { f.shopId = sid; renderChips(); return true; }
    return isNone(text);
  }
  return false;
}

/** Learn this household's entitlement once card (and members) are known, so we never ask about a grain the state doesn't give. */
async function ensureEnt(id) {
  const f = F();
  if (!f.cardType || (f.cardType === 'PHH' && f.members == null)) return;
  const key = `${S.state}|${f.cardType}|${f.cardType === 'PHH' ? f.members : ''}`;
  if (!S.ent || S.ent.key !== key) {
    try {
      const r = await api('/api/check', { state: S.state, cardType: f.cardType, members: f.cardType === 'PHH' ? f.members : null, received: { rice: 0, wheat: 0 }, month: currentMonth() });
      S.ent = { key, rice: r.entitled.rice, wheat: r.entitled.wheat };
    } catch { S.ent = { key, rice: null, wheat: null }; }
    guard(id);
  }
  for (const g of ['rice', 'wheat']) if (S.ent[g] === 0 && f[g] == null) f[g] = 0;
  renderChips();
}

function nextMissing() {
  const f = F();
  if (!f.cardType) return 'cardType';
  if (f.cardType === 'PHH' && f.members == null) return 'members';
  if (f.rice == null) return 'rice';
  if (f.wheat == null) return 'wheat';
  return null;
}

// ---------- chips ----------
function chipDefs() {
  const f = F();
  const aay = f.cardType === 'AAY';
  return [
    { key: 'cardType', icon: ICON.card, label: 'f_card', value: f.cardType ? t(`card_${f.cardType}`) : null, tag: f.cardType },
    { key: 'members', icon: ICON.members, label: 'f_members', value: f.members != null ? t('v_people', { n: f.members }) : (aay ? t('not_needed') : null), optional: aay },
    { key: 'rice', icon: ICON.rice, label: 'rice', value: f.rice != null ? t('v_kg', { n: fmtKg(f.rice) }) : null },
    { key: 'wheat', icon: ICON.wheat, label: 'wheat', value: f.wheat != null ? t('v_kg', { n: fmtKg(f.wheat) }) : null },
    { key: 'shopId', icon: ICON.shop, label: 'f_shop', value: f.shopId || null, optional: true },
  ];
}
function renderShopNear() {
  const box = $('#shopNear');
  if (!box) return;
  // Nearest-shop search needs coordinates, which the IMPDS list has for UP and Tamil Nadu.
  const can = 'geolocation' in navigator && (S.shopLookup || []).some((s) => s === 'UP' || s === 'TN');
  box.hidden = !can || Boolean(F().shopId) || !$('#chips').children.length;
  if (box.hidden) $('#shopNearList').innerHTML = '';
}

async function findShopsNear() {
  const list = $('#shopNearList');
  list.innerHTML = `<p class="shop-near-msg">${bi('near_wait')}</p>`;
  let pos;
  try {
    pos = await new Promise((res, rej) => navigator.geolocation.getCurrentPosition(res, rej, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }));
  } catch {
    list.innerHTML = `<p class="shop-near-msg">${bi('near_denied')}</p>`;
    return;
  }
  const { latitude: lat, longitude: lon } = pos.coords;
  let data = null;
  try { data = await api(`/api/shops/find?lat=${lat.toFixed(5)}&lon=${lon.toFixed(5)}&limit=5`); } catch { data = null; }
  const shops = (data && data.shops) || [];
  if (!shops.length) { list.innerHTML = `<p class="shop-near-msg">${bi('near_none')}</p>`; return; }
  list.innerHTML = `<p class="shop-near-msg">${bi('near_pick')}</p>` + shops.map((s) => `
    <button type="button" class="shop-near-item" role="listitem" data-shop="${esc(s.shopId)}">
      <b>${esc(s.shopId)}</b><span>${esc(s.village)}${s.tehsil && s.tehsil !== s.village ? `, ${esc(s.tehsil)}` : ''} · ${esc(t('near_km', { d: s.distanceKm }))}</span>
    </button>`).join('') + `<p class="shop-near-src">${esc(t('near_src'))}</p>`;
}

function renderChips() {
  const editable = $('#chips').classList.contains('editable');
  $('#chips').innerHTML = chipDefs().map((c) => {
    const filled = c.value != null && !(c.optional && c.key === 'members' && F().members == null);
    const cls = `chip ${filled ? 'filled' : 'empty'}${c.optional ? ' optional' : ''}`;
    const val = c.value != null ? c.value : (c.optional ? t('optional') : '—');
    const inner = `<span class="chip-ico">${c.icon}</span>
      <span class="chip-body"><span class="chip-label">${esc(t(c.label))}${t2(c.label) !== t(c.label) ? ` <span class="en">${esc(t2(c.label))}</span>` : ''}</span>
      <span class="chip-value">${esc(val)}${c.tag ? ` <small>${esc(c.tag)}</small>` : ''}</span></span>`;
    return editable
      ? `<button type="button" class="${cls}" data-edit="${c.key}" aria-label="${esc(t(c.label))}: ${esc(val)}. ${esc(t('change'))}">${inner}${ICON.pencil}</button>`
      : `<div class="${cls}">${inner}</div>`;
  }).join('');
  renderShopNear();
}

function readback() {
  const f = F();
  const parts = (l) => {
    const p = [t('rb_card', { name: t(`card_${f.cardType}`, null, l) }, l)];
    if (f.cardType === 'PHH' && f.members != null) p.push(t('rb_people', { n: f.members }, l));
    if (!(f.rice === 0 && S.ent && S.ent.rice === 0)) p.push(t('rb_rice', { n: fmtKg(f.rice ?? 0) }, l));
    if (!(f.wheat === 0 && S.ent && S.ent.wheat === 0)) p.push(t('rb_wheat', { n: fmtKg(f.wheat ?? 0) }, l));
    if (f.shopId) p.push(t('rb_shop', { id: f.shopId }, l));
    return p.join(', ');
  };
  return Object.fromEntries(L3.map((l) => [l, t('readback', { parts: parts(l) }, l)]));
}

// ---------- the flow ----------
async function runFlow({ initialText = null, mode } = {}) {
  cancelFlow();
  const id = S.flow;
  if (mode) S.mode = mode;
  S.fields = blankFields();
  S.ent = null;
  S.unassigned = [];
  S.saved = false;
  S.savedRef = null;
  S.evidence = null;
  resetSigns();
  show('talk');
  setStep(1);
  showHeard('');
  renderChips();
  try {
    let tries = 0;
    let text = initialText;
    while (true) {
      if (text == null) {
        const a = await ask('free', obj(tries ? 'q_free_retry' : 'q_free'), id);
        if (a.card) { F().cardType = a.card; renderChips(); break; }
        text = a.text;
      } else showHeard(text);
      setBusy(true);
      const r = await parse(text); guard(id);
      setBusy(false);
      const got = merge(r) || (localCard(text) && merge({ cardType: localCard(text) }));
      S.unassigned = (r && Array.isArray(r.unassignedKg)) ? r.unassignedKg.slice(0, 2) : [];
      if (!got && !S.unassigned.length && !r) {
        // server parser unreachable: try the local reader for a lone grain amount
        const n = localNumber(text); const g = localGrain(text);
        if (n != null && g) { F()[g] = n; renderChips(); }
      }
      if (got || S.unassigned.length || tries >= 1) break;
      tries++;
      text = null;
    }

    await assignUnassigned(id);
    await fillMissing(id);

    setStep(2);
    while (true) {
      const a = await ask('confirm', readback(), id);
      if (a.confirm) break;
      if (a.edit) { await editField(a.edit, id); continue; }
      const yn = yesNo(a.text || '');
      if (yn === 'yes') break;
      if (yn === 'no') {
        const p = await ask('pick', obj('q_pick'), id);
        if (p.edit) await editField(p.edit, id);
        else if (p.text) { merge(await parse(p.text)); guard(id); await fillMissing(id); }
        continue;
      }
      const r = await parse(a.text || ''); guard(id);
      if (!merge(r)) notice('#talkNotice', 'say_yes_no');
      await fillMissing(id);
    }

    await doCheck(id);
  } catch (err) {
    if (err instanceof Cancelled) return;
    console.error(err);
    notice('#talkNotice', 'err_generic', 'error');
  }
}

async function assignUnassigned(id) {
  const f = F();
  for (const kg of S.unassigned || []) {
    if (f.rice != null && f.wheat != null) break;
    const a = await ask('grain', obj('q_grain', { kg: fmtKg(kg) }), id);
    const g = a.grain || (a.text && localGrain(a.text));
    if (g && f[g] == null) { f[g] = kg; renderChips(); }
  }
  S.unassigned = [];
}

async function fillMissing(id) {
  let field;
  let fails = 0;
  while ((field = nextMissing())) {
    if (field === 'rice' || field === 'wheat') {
      await ensureEnt(id);
      field = nextMissing();
      if (!field) break;
    }
    const q = fails ? join(obj('sorry'), obj(`q_${field}`)) : obj(`q_${field}`);
    const a = await ask(field, q, id);
    if (a.edit) { await editField(a.edit, id); continue; }
    const ok = await applyField(field, a, id);
    fails = ok ? 0 : fails + 1;
    if (fails >= 2 && !S.demo) S.mode = 'type';
  }
}

async function editField(field, id) {
  const f = F();
  const prev = f[field];
  f[field] = null;
  renderChips();
  let fails = 0;
  while (true) {
    const q = fails ? join(obj('sorry'), obj(`q_${field}`)) : obj(`q_${field}`);
    const a = await ask(field, q, id);
    if (await applyField(field, a, id)) break;
    if (++fails >= 2) { f[field] = prev; renderChips(); break; }
  }
  await fillMissing(id);
}

function checkBody() {
  const f = F();
  const body = {
    state: S.state,
    cardType: f.cardType,
    members: f.cardType === 'AAY' ? (f.members ?? null) : f.members,
    received: { rice: f.rice ?? 0, wheat: f.wheat ?? 0 },
    month: currentMonth(),
  };
  if (f.shopId) body.shopId = f.shopId;
  return body;
}

async function doCheck(id) {
  setStep(3);
  $('#confirmRow').hidden = true;
  setBusy(true);
  const body = checkBody();
  let res;
  try {
    res = await api('/api/check', body);
  } catch (err) {
    guard(id);
    setBusy(false);
    if (err.status === 400 && err.field) {
      const key = ['cardType', 'members', 'rice', 'wheat', 'shopId'].find((k) => String(err.field).includes(k));
      if (key) {
        notice('#talkNotice', 'need_again', 'warn');
        await editField(key, id);
        return doCheck(id);
      }
    }
    notice('#talkNotice', 'err_server', 'error');
    return;
  }
  guard(id);
  setBusy(false);
  S.lastCheck = res;
  S.lastInput = body;
  renderResult(res);
  show('result');
  await sleep(400); guard(id);
  await say(res.speech); guard(id);
  if (S.demo) {
    await sleep(1200); guard(id);
    openSlip();
    await sleep(600); guard(id);
    await say(obj('demo_slip_say')); guard(id);
    toast(t('demo_done'));
  }
}

// ---------- result ----------
function renderResult(res) {
  const status = res.status;
  const verdict = $('#verdict');
  verdict.className = `verdict verdict-${String(status).toLowerCase()}`;
  void verdict.offsetWidth; // restart reveal animation
  verdict.classList.add('reveal');
  const icon = $('#verdictIcon');
  const title = $('#resultTitle');
  const E = fmtKg(res.entitled?.total);
  const R = fmtKg(res.received?.total);
  if (status === 'FULL') {
    icon.innerHTML = '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="#fff"/><path d="M14 24.5l7 7 13-14" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    title.innerHTML = `<span class="v-word">${esc(t('v_full'))}</span>`;
    $('#verdictSub').innerHTML = bi('v_full_sub', { n: E });
  } else if (status === 'SHORT') {
    icon.innerHTML = '';
    title.innerHTML = `<span class="v-num">${esc(fmtKg(res.short?.total))}</span><span class="v-unit">${esc(t('v_short_unit'))}</span>`;
    $('#verdictSub').innerHTML = bi('v_short_sub', { e: E, r: R });
  } else {
    icon.innerHTML = '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="#fff"/><path d="M24 34V16m-7 7 7-7 7 7" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    title.innerHTML = `<span class="v-word">${esc(t('v_over'))}</span>`;
    $('#verdictSub').innerHTML = bi('v_over_sub');
  }
  const money = $('#money');
  if (res.moneyText && (res.moneyText.hi || res.moneyText.en)) {
    money.hidden = false; money.innerHTML = biObj(res.moneyText);
  } else if (status === 'SHORT' && res.moneyValueRs > 0) {
    money.hidden = false; money.innerHTML = bi('money', { x: Math.round(res.moneyValueRs).toLocaleString('en-IN') });
  } else money.hidden = true;

  const split = res.splitNote && (res.splitNote.hi || res.splitNote.en);
  const barRow = (key, ent, rec, sh, neutral) => {
    const max = Math.max(ent, rec, 0.001);
    const isShort = sh >= 0.25;
    const cls = neutral ? 'is-neutral' : (isShort ? 'is-short' : 'is-ok');
    const foot = isShort ? (neutral ? bi('kg_less', { n: fmtKg(sh) }) : `<b>${esc(t('kg_short', { n: fmtKg(sh) }))}</b>`) : esc(t('full_word'));
    return `<div class="bar-row ${cls}${key === 'total' ? ' bar-total' : ''}">
        <div class="bar-head"><span class="bar-name">${bi(key)}</span>
          <span class="bar-nums">${fmtKg(rec)} <span class="of">/ ${fmtKg(ent)} ${esc(t('kg'))}</span></span></div>
        <div class="bar" role="img" aria-label="${esc(t(key))}: ${esc(t('received'))} ${fmtKg(rec)} / ${esc(t('entitled'))} ${fmtKg(ent)} ${esc(t('kg'))}">
          <span class="bar-ent" style="width:${(ent / max) * 100}%"></span>
          <span class="bar-rec" style="width:${(rec / max) * 100}%"></span>
        </div>
        <div class="bar-foot">${foot}</div>
      </div>`;
  };
  const rows = [barRow('total', Number(res.entitled?.total ?? 0), Number(res.received?.total ?? 0), Math.max(0, Number(res.short?.total ?? 0)), false)];
  const grains = ['rice', 'wheat'].filter((k) => Number(res.entitled?.[k] ?? 0) > 0 || Number(res.received?.[k] ?? 0) > 0);
  for (const k of grains) {
    const ent = Number(res.entitled?.[k] ?? 0);
    const rec = Number(res.received?.[k] ?? 0);
    rows.push(barRow(k, ent, rec, Math.max(0, Number(res.short?.[k] ?? ent - rec)), !!split && grains.length > 1));
  }
  if (split) {
    rows.push(`<p class="split-note"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 11v5.5M12 7.6v.2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg><span>${biObj(res.splitNote)}</span></p>`);
  }
  $('#bars').innerHTML = rows.join('');
  $('#spoken').textContent = pick(res.speech);
  $('#toSlipBtn').innerHTML = `${ICON.slip}<span>${bi(status === 'SHORT' ? 'get_slip' : 'view_slip')}</span>`;
}

// ---------- slip ----------
function slipLocalised(slip, base) {
  const l = getLang();
  return slip[`${base}${cap(l)}`] || slip[`${base}En`] || slip[`${base}Hi`] || '';
}
function openSlip({ showScreen = true } = {}) {
  const res = S.lastCheck;
  if (!res) return;
  const slip = res.slip || {};
  const input = S.lastInput || {};
  const l = getLang();
  const st = S.states.find((s) => s.code === (slip.state || input.state)) || { code: input.state, name: input.state };
  const helpline = slip.helpline || st.helpline || '1967';
  const tollFree = slip.tollFree || st.tollFree;
  const complaintUrl = slip.complaintUrl || st.complaintUrl || st.portal;
  const date = slip.dateISO ? new Date(slip.dateISO) : new Date();
  const dateStr = date.toLocaleDateString(LOCALE[l], { day: 'numeric', month: 'short', year: 'numeric' });
  const statusWord = res.status === 'FULL' ? t('v_full') : res.status === 'SHORT' ? t('kg_short', { n: fmtKg(res.short?.total) }) : t('v_over');
  const stName = (l === 'ta' && (slip.stateNameTa || st.nameTa)) || (l === 'hi' && (slip.stateNameHi || st.nameHi)) || slip.stateName || st.name;
  const month = slipLocalised(slip, 'monthLabel') && (l !== 'en' || slip.monthLabelEn) ? slipLocalised(slip, 'monthLabel') : monthLabel(slip.month || input.month);
  const card = input.cardType ? `${t(`card_${input.cardType}_long`)}${input.cardType === 'PHH' && input.members ? ` · ${t('v_people', { n: input.members })}` : ''}` : '—';
  const meta = [
    ['ref', slip.refId || '—'], ['date', dateStr], ['month', month], ['state', stName],
    ['f_shop', slip.shopId || input.shopId || '—'], ['result', statusWord], ['f_card', card],
  ];
  $('#slipMeta').innerHTML = meta.map(([k, v]) => `<div><dt>${bi(k)}</dt><dd>${esc(v)}</dd></div>`).join('');
  const rowsHtml = ['rice', 'wheat'].filter((k) => Number(res.entitled?.[k] ?? 0) > 0 || Number(res.received?.[k] ?? 0) > 0).map((k) => `<tr><th scope="row">${bi(k)}</th>
      <td>${fmtKg(res.entitled?.[k])}</td><td>${fmtKg(res.received?.[k])}</td><td class="${(res.short?.[k] ?? 0) >= 0.25 ? 'neg' : ''}">${fmtKg(res.short?.[k])}</td></tr>`).join('');
  $('#slipTable').innerHTML = `<caption class="sr-only">${esc(t('entitled_vs'))} (${esc(t('kg'))})</caption>
    <thead><tr><th scope="col">${bi('kg')}</th><th scope="col">${bi('entitled')}</th><th scope="col">${bi('received')}</th><th scope="col">${bi('short')}</th></tr></thead>
    <tbody>${rowsHtml}</tbody>
    <tfoot><tr><th scope="row">${bi('total')}</th><td>${fmtKg(res.entitled?.total)}</td><td>${fmtKg(res.received?.total)}</td><td class="${(res.short?.total ?? 0) >= 0.25 ? 'neg' : ''}">${fmtKg(res.short?.total)}</td></tr></tfoot>`;
  const sayMain = slipLocalised(slip, 'sayThis') || pick(res.speech);
  const altKey = `sayThis${cap(secLang())}`;
  const sayAlt = slip[altKey] || '';
  $('#sayMain').textContent = sayMain;
  $('#sayAlt').textContent = sayAlt !== sayMain ? sayAlt : '';
  $('#slipFoot').innerHTML = `${esc(t('helpline'))} <b>${esc(helpline)}</b>${tollFree ? ` · ${esc(t('toll_free'))} <b>${esc(tollFree)}</b>` : ''}`
    + (complaintUrl ? `<br>${esc(t('online_complaint'))}: <a href="${esc(complaintUrl)}" target="_blank" rel="noopener">${esc(complaintUrl.replace(/^https?:\/\//, ''))}</a>` : '')
    + `<br>पूरा मिला? (Pura Mila) — ${esc(t('not_official'))}`;
  $('#callBtn').href = `tel:${helpline.replace(/[^0-9+]/g, '')}`;
  $('#callLabel').innerHTML = bi('call_helpline', { n: helpline });
  const tollBtn = $('#tollBtn');
  tollBtn.hidden = !tollFree;
  if (tollFree) { tollBtn.href = `tel:${tollFree.replace(/[^0-9+]/g, '')}`; $('#tollNum').textContent = tollFree; }
  const cBtn = $('#complaintBtn');
  cBtn.hidden = !complaintUrl;
  if (complaintUrl) cBtn.href = complaintUrl;
  const shareText = [t('slip_title'), sayMain, sayAlt !== sayMain ? sayAlt : '', slip.refId ? `Ref: ${slip.refId}` : '',
    `${t('helpline')}: ${helpline}${tollFree ? ` / ${tollFree}` : ''}`, complaintUrl || ''].filter(Boolean).join('\n\n');
  $('#waBtn').href = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
  $('#saveBtn').disabled = S.saved;
  renderSigns();
  renderEvidence();
  renderSaved();
  if (showScreen) show('slip');
}
const EVIDENCE = ['weighed', 'slip_sms', 'dealer_said', 'counted', 'unsure'];
// Yes/no things she saw. For paidMoney, "yes" is the warning sign; for the others "no" is.
const SIGN_KEYS = ['scaleShown', 'slipGiven', 'paidMoney'];
function renderSigns() {
  const box = $('#signRows');
  if (!box) return;
  box.innerHTML = SIGN_KEYS.map((k) => `<div class="sign-row"><span class="sign-q">${bi(`sg_${k}`)}</span><span class="sign-opts">${
    [true, false].map((v) => `<button type="button" class="ev-opt sign-opt" data-sign="${k}" data-val="${v}" aria-pressed="${S.signs[k] === v}"${S.saved ? ' disabled' : ''}>${bi(v ? 'sg_yes' : 'sg_no')}</button>`).join('')
  }</span></div>`).join('');
}
const resetSigns = () => { S.signs = { scaleShown: null, slipGiven: null, paidMoney: null }; };
const signBody = () => Object.fromEntries(SIGN_KEYS.filter((k) => typeof S.signs[k] === 'boolean').map((k) => [k, S.signs[k]]));

// "Before you go": what this card should get, and what to watch for at the shop.
async function renderBeforeGo() {
  const { card, members } = S.bg;
  for (const b of $$('[data-bg-card]')) b.setAttribute('aria-pressed', String(b.dataset.bgCard === card));
  $('#bgMembersRow').hidden = card !== 'PHH';
  $('#bgMembers').textContent = String(members);
  const out = $('#bgResult');
  if (!card) { out.hidden = true; return; }
  try {
    const r = await api('/api/check', { state: S.state, cardType: card, members: card === 'PHH' ? members : null, received: { rice: 0, wheat: 0 }, month: currentMonth() });
    const e = r.entitled;
    const parts = [e.rice ? t('bg_rice', { n: e.rice }) : '', e.wheat ? t('bg_wheat', { n: e.wheat }) : ''].filter(Boolean).join(' + ');
    S.bg.say = obj('bg_say', { n: e.total });
    out.innerHTML = `<p class="bg-total">${bi('bg_total', { n: e.total })}</p>${parts ? `<p class="bg-parts">${esc(parts)}</p>` : ''}
      <ul class="bg-tips"><li>${bi('bg_tip_scale', { n: e.total })}</li><li>${bi('bg_tip_slip')}</li><li>${bi('bg_tip_free')}</li></ul>
      <button type="button" class="btn btn-secondary" id="bgSay">${bi('bg_listen')}</button>`;
    out.hidden = false;
  } catch (err) {
    out.innerHTML = `<p>${esc(err.message)}</p>`;
    out.hidden = false;
  }
}
function renderEvidence() {
  const box = $('#evOpts');
  if (!box) return;
  box.innerHTML = EVIDENCE.map((e) => `<button type="button" class="ev-opt" data-ev="${e}" aria-pressed="${S.evidence === e}"${S.saved ? ' disabled' : ''}>${bi(`ev_${e}`)}</button>`).join('');
}

function renderSaved() {
  const msg = $('#savedMsg');
  msg.hidden = !S.saved;
  if (S.saved) msg.innerHTML = `${ICON.check}<span>${bi('saved', { ref: S.savedRef || '' })}</span>`;
}

async function saveReport() {
  if (S.saved || !S.lastInput) return;
  const btn = $('#saveBtn');
  btn.disabled = true;
  try {
    const refId = S.lastCheck?.slip?.refId;
    const r = await api('/api/reports', { ...S.lastInput, ...(refId ? { refId } : {}), ...(S.evidence ? { evidence: S.evidence } : {}), ...signBody(), ...(S.missingItems?.length ? { missingItems: S.missingItems } : {}), consent: true });
    S.saved = true;
    S.savedRef = r?.refId || refId || '';
    renderSigns();
    renderEvidence();
    renderSaved();
    say(obj('saved_say'));
  } catch (err) {
    btn.disabled = false;
    toast(`${t('save_failed')} (${err.message})`);
  }
}

// ---------- talk live (Gemini Live on Vertex AI, optional) ----------
const LIVE = { session: null, role: null, bubble: null, gotResult: false, endTimer: null };

function liveStatus(st) {
  const el = $('#liveState');
  el.className = `live-state${st === 'speaking' ? ' is-speaking' : ''}${st === 'error' ? ' is-error' : ''}`;
  el.innerHTML = bi(st === 'error' ? 'live_error' : `live_${st}`);
  // End so it does not keep listening (and billing): after the verdict when nothing is short; after the
  // report is saved; or, once the shop questions are done, after 12 s of silence (she did not want to share).
  if (st === 'speaking') clearTimeout(LIVE.endTimer);
  if (st === 'listening' && LIVE.gotResult) {
    const done = S.lastCheck?.status !== 'SHORT' || LIVE.saved;
    if (done || LIVE.gotSigns) {
      clearTimeout(LIVE.endTimer);
      LIVE.endTimer = setTimeout(() => stopLive(), done ? 1500 : 12000);
    }
  }
  if (st === 'ended' || st === 'error') LIVE.session = null;
}

function liveLine(role, text) {
  if (!text) return;
  if (LIVE.role !== role || !LIVE.bubble) {
    LIVE.role = role;
    LIVE.bubble = document.createElement('li');
    LIVE.bubble.className = role;
    LIVE.bubble.innerHTML = `<b>${esc(t(role === 'you' ? 'live_you' : 'live_agent'))}</b><span></span>`;
    $('#liveLog').append(LIVE.bubble);
  }
  LIVE.bubble.querySelector('span').textContent += text;
  $('#liveLog').scrollTop = $('#liveLog').scrollHeight;
}

async function runLive() {
  cancelFlow(); endDemo(); cancelSpeech();
  if (LIVE.session) return;
  $('#liveLog').innerHTML = '';
  Object.assign(LIVE, { role: null, bubble: null, gotResult: false, gotSigns: false, saved: false });
  S.saved = false;
  S.evidence = null;
  S.missingItems = [];
  resetSigns();
  show('live');
  try {
    LIVE.session = await startLive({
      lang: ($('#liveLang') && !$('#liveLang').hidden && $('#liveLang').value) || getLang(),
      cardType: $('#liveCard') && !$('#liveCard').hidden ? $('#liveCard').value : null,
      members: $('#liveCard')?.value === 'PHH' ? Number($('#liveMembers').value) : null,
      state: S.state,
      onStatus: liveStatus,
      onHeard: (x) => liveLine('you', x),
      onSaid: (x) => liveLine('agent', x),
      onResult: ({ check, input }) => {
        LIVE.gotResult = true;
        S.lastCheck = check;
        S.lastInput = { ...input, month: currentMonth() };
        if (input.state && input.state !== S.state) setState(input.state, { auto: false });
        renderResult(check);
        show('result');
      },
      onSigns: (m) => {
        LIVE.gotSigns = true;
        for (const k of SIGN_KEYS) S.signs[k] = typeof m[k] === 'boolean' ? m[k] : null;
        S.evidence = m.evidence || null;
        S.missingItems = Array.isArray(m.missingItems) ? m.missingItems : [];
        openSlip();
        $('#signs')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
      },
      onSaved: (m) => {
        LIVE.saved = true;
        S.saved = true;
        S.savedRef = m.refId || '';
        openSlip();
        $('#savedMsg')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      },
    });
  } catch {
    liveStatus('error');
  }
}

function stopLive() {
  clearTimeout(LIVE.endTimer);
  LIVE.session?.stop();
  LIVE.session = null;
}

// ---------- demo mode ----------
const DEMOS = [
  {
    state: 'UP', cardType: 'PHH', members: 5, shopId: null,
    amounts: (e) => ({ rice: Math.max(0, e.rice - 1), wheat: Math.max(0, e.wheat - 1) }),
    utter: {
      hi: (r) => `Patra grihasthi card hai. ${r.rice} kilo chawal aur ${r.wheat} kilo gehun mila.`,
      en: (r) => `PHH card. I got ${r.rice} kg rice and ${r.wheat} kg wheat.`,
    },
  },
  {
    state: 'UP', cardType: 'AAY', members: null, shopId: null,
    amounts: (e) => ({ rice: e.rice, wheat: e.wheat }),
    utter: {
      hi: (r) => `Antyodaya card hai. ${r.rice} kilo chawal aur ${r.wheat} kilo gehun mila.`,
      en: (r) => `Antyodaya card. I got ${r.rice} kg rice and ${r.wheat} kg wheat.`,
    },
  },
  {
    state: 'UP', cardType: 'PHH', members: 4, shopId: '214',
    amounts: (e) => ({ rice: Math.max(0, e.rice - 2), wheat: Math.max(0, e.wheat - 1) }),
    utter: {
      hi: (r) => `Dukaan number 214 se raashan liya. Patra grihasthi card hai. ${r.rice} kilo chawal aur ${r.wheat} kilo gehun mila.`,
      en: (r) => `Shop number 214. PHH card. I got ${r.rice} kg rice and ${r.wheat} kg wheat.`,
    },
  },
  {
    state: 'TN', fallbackState: 'UP', lang: 'ta', cardType: 'PHH', members: 5, shopId: '2207',
    amounts: (e) => ({ rice: Math.max(0, e.rice - 3), wheat: e.wheat }),
    utter: {
      ta: (r) => `Kadai number 2207, anju per, ${r.rice} kilo arisi kidaichuthu.`,
      hi: (r) => `Dukaan number 2207, paanch log, ${r.rice} kilo chawal mila.`,
      en: (r) => `Shop number 2207, 5 members, I got ${r.rice} kg rice.`,
    },
  },
];
const DEMO_ANS = {
  confirm: { hi: 'haan', en: 'yes', ta: 'aamaa' },
  pick: { hi: 'haan', en: 'yes', ta: 'aamaa' },
  grain: { hi: 'chawal', en: 'rice', ta: 'arisi' },
  cardType: { PHH: { hi: 'patra grihasthi', en: 'PHH', ta: 'PHH' }, AAY: { hi: 'antyodaya', en: 'Antyodaya', ta: 'antyodaya' } },
  members: { hi: '{n} log', en: '{n} members', ta: '{n} per' },
  kg: { hi: '{n} kilo', en: '{n} kg', ta: '{n} kilo' },
};

async function runDemo(i) {
  const d = DEMOS[i] || DEMOS[2];
  cancelFlow();
  if (d.lang && getLang() !== d.lang) setLang(d.lang, { remember: false });
  const l = getLang();
  const state = S.states.some((s) => s.code === d.state) ? d.state : (d.fallbackState || 'UP');
  setState(state, { auto: false });
  let ent;
  try {
    const r = await api('/api/check', { state, cardType: d.cardType, members: d.cardType === 'AAY' ? null : d.members, received: { rice: 0, wheat: 0 }, month: currentMonth() });
    ent = { rice: r.entitled.rice, wheat: r.entitled.wheat };
  } catch {
    ent = d.cardType === 'AAY' ? { rice: 21, wheat: 14 } : { rice: 3 * d.members, wheat: 2 * d.members };
  }
  const amt = d.amounts(ent);
  const utterFn = d.utter[l] || d.utter.hi || d.utter.en;
  const utter = utterFn(amt);
  const fill = (s, n) => s.replace('{n}', n);
  S.demo = {
    answerFor(kind) {
      switch (kind) {
        case 'confirm': case 'pick': case 'grain': return pick(DEMO_ANS[kind], l);
        case 'cardType': return pick(DEMO_ANS.cardType[d.cardType], l);
        case 'members': return fill(pick(DEMO_ANS.members, l), d.members ?? 1);
        case 'rice': case 'wheat': return fill(pick(DEMO_ANS.kg, l), amt[kind]);
        case 'shopId': return d.shopId || '';
        default: return utter;
      }
    },
  };
  $('#demoBadge').hidden = false;
  document.body.classList.add('is-demo');
  await runFlow({ mode: 'type' });
}
function endDemo() {
  S.demo = null;
  $('#demoBadge').hidden = true;
  document.body.classList.remove('is-demo');
}

// ---------- states, hero, config ----------
function renderStates() {
  $('#stateSeg').innerHTML = S.states.map((s) => {
    const sec = getLang() === 'en' ? s.nameHi : s.name;
    return `<label class="seg-opt"><input type="radio" name="state" value="${esc(s.code)}" ${s.code === S.state ? 'checked' : ''}>
      <span><b>${esc(stateName(s))}</b>${sec && sec !== stateName(s) ? `<span class="en">${esc(sec)}</span>` : ''}</span></label>`;
  }).join('');
  $('#heroHelplines').innerHTML = S.states.map((s) => `<li><span class="hl-state">${esc(stateName(s))}</span>
      <a href="tel:${esc(String(s.helpline || '1967').replace(/[^0-9+]/g, ''))}">${esc(s.helpline || '1967')}</a>${s.tollFree ? ` · <a href="tel:${esc(s.tollFree.replace(/[^0-9+]/g, ''))}">${esc(s.tollFree)}</a>` : ''}</li>`).join('');
}
function setState(code, { auto = true } = {}) {
  S.state = code;
  try { localStorage.setItem('pm.state', code); } catch { /* private mode */ }
  const r = $(`#stateSeg input[value="${code}"]`);
  if (r) r.checked = true;
  if (S.bg?.card) renderBeforeGo();
  if (auto && !isExplicit()) {
    const want = code === 'TN' ? 'ta' : 'hi';
    if (getLang() !== want) setLang(want, { remember: false });
  }
}

function syncMute() {
  const mute = $('#muteBtn');
  mute.setAttribute('aria-pressed', String(isMuted()));
  mute.classList.toggle('muted', isMuted());
  const key = isMuted() ? 'unmute' : 'mute';
  mute.setAttribute('aria-label', `${t(key)} / ${t2(key)}`);
}

function refreshVoices() {
  for (const l of L3) hasVoice(LANGS[l].tts).then((ok) => { S.voices[l] = ok; });
}

function onLangChange() {
  renderStates();
  renderMicState();
  syncMute();
  for (const id of ['#homeNotice', '#talkNotice']) {
    const box = $(id);
    if (!box.hidden && box.dataset.key) box.innerHTML = `<span>${bi(box.dataset.key)}</span>`;
  }
  if (S.currentQ) renderQuestion(S.currentQ, S.currentKind);
  if (S.lastCheck) { renderResult(S.lastCheck); openSlip({ showScreen: false }); }
}

async function init() {
  initLang();
  try { const saved = localStorage.getItem('pm.state'); if (saved) S.state = saved; } catch { /* noop */ }
  applyI18n();
  renderLangSwitch($('#langSwitch'));
  renderStates();
  renderChips();
  setListening(false);
  refreshVoices();
  if (!support.listen) notice('#homeNotice', 'sp_unsupported', 'info');

  api('/api/config').then((cfg) => {
    if (cfg && Array.isArray(cfg.states) && cfg.states.length) {
      S.states = cfg.states;
      S.shopLookup = Array.isArray(cfg.shopLookup) ? cfg.shopLookup : [];
      if (!S.states.some((s) => s.code === S.state)) S.state = S.states[0].code;
      renderStates();
    }
    if (cfg && cfg.live && liveSupported()) {
      $('#liveBtn').hidden = false;
      // Talk live speaks many more languages than the screens do: let the person pick theirs.
      const langs = Array.isArray(cfg.liveLanguages) ? cfg.liveLanguages : [];
      if (langs.length > 3) {
        const sel = $('#liveLang');
        sel.innerHTML = langs.map((l) => `<option value="${esc(l.code)}">${esc(l.native)}${l.native !== l.name ? ` · ${esc(l.name)}` : ''}</option>`).join('');
        sel.value = getLang();
        document.addEventListener('langchange', () => { sel.value = getLang(); });
        sel.hidden = false;
        $('#liveCard').hidden = false;
        const syncMembers = () => { $('#liveMembers').hidden = $('#liveCard').value !== 'PHH'; };
        $('#liveCard').addEventListener('change', syncMembers);
        syncMembers();
      }
    }
    if (cfg && cfg.phone && cfg.phone.number) {
      const line = $('#phoneLine');
      const show = () => { line.innerHTML = bi('phone_line', { n: cfg.phone.number }); };
      show();
      line.hidden = false;
      document.addEventListener('langchange', show);
    }
  }).catch(() => { /* fallback states already rendered */ });

  api('/api/health').catch(() => {
    $('#statusChip').classList.add('offline');
    $('#statusText').dataset.i18nOne = 'status_offline';
    $('#statusText').textContent = t('status_offline');
  });

  document.addEventListener('langchange', onLangChange);
  document.addEventListener('langchange', () => { if (S.bg.card) renderBeforeGo(); renderSigns(); renderEvidence(); });

  $('#stateSeg').addEventListener('change', (e) => { if (e.target.name === 'state') setState(e.target.value); });
  $('#homeMic').addEventListener('click', () => {
    endDemo();
    if (S.voiceBlocked) { notice('#homeNotice', 'sp_unsupported', 'warn'); runFlow({ mode: 'type' }); return; }
    runFlow({ mode: 'voice' });
  });
  $('#typeBtn').addEventListener('click', () => { endDemo(); runFlow({ mode: 'type' }); });
  $('#liveBtn').addEventListener('click', runLive);
  $('#shopNearBtn').addEventListener('click', findShopsNear);
  $('#shopNearList').addEventListener('click', (e) => {
    const b = e.target.closest('[data-shop]');
    if (!b) return;
    F().shopId = b.dataset.shop;
    renderChips();
  });
  $('#liveStop').addEventListener('click', () => { stopLive(); show('home'); });
  $('#demoBtn').addEventListener('click', () => runDemo(getLang() === 'ta' ? 3 : 2));
  for (const b of $$('[data-demo]')) b.addEventListener('click', () => runDemo(Number(b.dataset.demo)));

  $('#talkMic').addEventListener('click', () => {
    if (S.demo) return;
    if (isListening()) { stopListening(); return; }
    if (S.voiceBlocked) { handleSpeechError(support.listen ? 'denied' : 'unsupported'); return; }
    S.mode = 'voice';
    startVoice();
  });
  $('#typeForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const v = $('#typeInput').value.trim();
    if (!v || S.demo) return;
    showHeard(v);
    $('#typeInput').value = '';
    cancelSpeech();
    answer({ text: v, via: 'type' });
  });
  $('#options').addEventListener('click', (e) => {
    if (S.demo) return;
    const b = e.target.closest('[data-card],[data-grain],[data-none]');
    if (!b) return;
    cancelSpeech();
    if (b.dataset.card) answer({ card: b.dataset.card });
    else if (b.dataset.grain) answer({ grain: b.dataset.grain });
    else answer({ none: true, text: '0' });
  });
  $('#chips').addEventListener('click', (e) => {
    const b = e.target.closest('[data-edit]');
    if (b && !S.demo) { cancelSpeech(); answer({ edit: b.dataset.edit }); }
  });
  $('#yesBtn').addEventListener('click', () => { if (!S.demo) { cancelSpeech(); answer({ confirm: true }); } });
  $('#noBtn').addEventListener('click', () => { if (!S.demo) { cancelSpeech(); answer({ text: 'nahi' }); } });

  $('#replayBtn').addEventListener('click', () => say(S.lastCheck?.speech));
  $('#toSlipBtn').addEventListener('click', () => { cancelSpeech(); openSlip(); });
  $('#printBtn').addEventListener('click', () => window.print());
  $('#saveBtn').addEventListener('click', saveReport);
  $('#signRows').addEventListener('click', (e) => {
    const b = e.target.closest('[data-sign]');
    if (!b || S.saved) return;
    const v = b.dataset.val === 'true';
    S.signs[b.dataset.sign] = S.signs[b.dataset.sign] === v ? null : v;
    renderSigns();
  });
  for (const b of $$('[data-bg-card]')) b.addEventListener('click', () => { S.bg.card = b.dataset.bgCard; renderBeforeGo(); });
  for (const b of $$('[data-bg-step]')) b.addEventListener('click', () => { S.bg.members = Math.min(15, Math.max(1, S.bg.members + Number(b.dataset.bgStep))); renderBeforeGo(); });
  $('#bgResult').addEventListener('click', (e) => { if (e.target.closest('#bgSay') && S.bg.say) say(S.bg.say); });
  $('#evOpts').addEventListener('click', (e) => {
    const b = e.target.closest('[data-ev]');
    if (!b || S.saved) return;
    S.evidence = S.evidence === b.dataset.ev ? null : b.dataset.ev;
    renderEvidence();
  });
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-action]');
    if (!a) return;
    if (a.dataset.action === 'home') { stopLive(); cancelFlow(); endDemo(); S.currentQ = null; show('home'); }
    if (a.dataset.action === 'result') show('result');
  });

  try { if (localStorage.getItem('pm.muted') === '1') setMuted(true); } catch { /* noop */ }
  syncMute();
  $('#muteBtn').addEventListener('click', () => {
    setMuted(!isMuted());
    try { localStorage.setItem('pm.muted', isMuted() ? '1' : '0'); } catch { /* noop */ }
    syncMute();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && isListening()) stopListening(); });

  show('home');
}

init();
