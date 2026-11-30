// app.js — Pura Mila citizen flow: speak -> chips -> one follow-up per missing field
// -> read-back + confirm -> result -> printable slip (+ anonymous save).
import {
  support, listen, stopListening, abortListening, isListening,
  speak, cancelSpeech, hasVoice, setMuted, isMuted, MESSAGES,
} from './speech.js';

// ---------- tiny helpers ----------
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function fmtKg(n) {
  if (n == null || Number.isNaN(Number(n))) return '—';
  const v = Math.round(Number(n) * 100) / 100;
  return String(v);
}
function currentMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
function monthLabel(m) {
  if (!m) return '';
  const [y, mo] = m.split('-').map(Number);
  const d = new Date(y, (mo || 1) - 1, 1);
  return d.toLocaleDateString('hi-IN', { month: 'long', year: 'numeric' });
}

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

// ---------- labels ----------
const COMMOD = {
  rice: { hi: 'चावल', en: 'Rice', say: 'chawal' },
  wheat: { hi: 'गेहूँ', en: 'Wheat', say: 'gehun' },
};
const CARD = {
  PHH: { hi: 'पात्र गृहस्थी', en: 'PHH · priority household' },
  AAY: { hi: 'अंत्योदय', en: 'AAY · Antyodaya' },
};
const FALLBACK_STATES = [
  { code: 'UP', name: 'Uttar Pradesh', nameHi: 'उत्तर प्रदेश', helpline: '1967' },
  { code: 'BR', name: 'Bihar', nameHi: 'बिहार', helpline: '1967' },
];

const QUESTIONS = {
  free: { hi: 'बताइए, आपको क्या मिला? कार्ड, कितने लोग, और कितना चावल-गेहूँ।', en: 'Tell us your card type, members, and how much rice and wheat you got.' },
  cardType: { hi: 'आपका राशन कार्ड कौन सा है — पात्र गृहस्थी या अंत्योदय?', en: 'Which ration card do you have — PHH or Antyodaya (AAY)?' },
  members: { hi: 'कार्ड पर कितने लोगों के नाम हैं?', en: 'How many members are on the card?' },
  rice: { hi: 'कितने किलो चावल मिला?', en: 'How many kg of rice did you get?' },
  wheat: { hi: 'कितने किलो गेहूँ मिला?', en: 'How many kg of wheat did you get?' },
  shopId: { hi: 'राशन दुकान का नंबर बताइए।', en: 'What is the ration shop number?' },
};
const NUMERIC_FIELDS = new Set(['members', 'rice', 'wheat', 'shopId']);

// ---------- state ----------
const S = {
  states: FALLBACK_STATES,
  state: 'UP',
  mode: support.listen ? 'voice' : 'type',
  voiceBlocked: !support.listen,
  hiVoice: true,
  demo: null,
  flow: 0,
  phase: 'idle',
  fields: blankFields(),
  lastCheck: null,
  lastInput: null,
  saved: false,
};
function blankFields() {
  return { cardType: null, members: null, rice: null, wheat: null, shopId: null };
}
const F = () => S.fields;

// ---------- screens ----------
function show(name) {
  for (const s of $$('[data-screen]')) s.hidden = s.dataset.screen !== name;
  S.screen = name;
  window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
  const h = $(`[data-screen="${name}"] [data-focus]`);
  if (h) setTimeout(() => h.focus({ preventScroll: true }), 30);
}

function notice(where, msg, kind = 'info') {
  const box = $(where);
  if (!msg) { box.hidden = true; box.innerHTML = ''; return; }
  box.className = `notice notice-${kind}`;
  box.innerHTML = `<span>${esc(msg.hi)}</span>${msg.en ? `<span class="en">${esc(msg.en)}</span>` : ''}`;
  box.hidden = false;
}

let toastTimer;
function toast(text) {
  const t = $('#toast');
  t.textContent = text;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 3200);
}

// ---------- voice out ----------
/** Speak Hindi if a Hindi voice exists, otherwise the English line. Never blocks. */
async function say(hi, en) {
  if (S.hiVoice || !en) await speak(hi, 'hi-IN');
  else await speak(en, 'en-IN');
}

// ---------- conversation primitives ----------
let waiter = null;
function waitAnswer() {
  return new Promise((resolve, reject) => { waiter = { resolve, reject }; });
}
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
  $('#micState').innerHTML = on
    ? 'सुन रहे हैं… बोलिए <span class="en">Listening… speak now (tap to stop)</span>'
    : (S.voiceBlocked
      ? 'नीचे टाइप करें <span class="en">Please type below</span>'
      : 'बोलने के लिए टैप करें <span class="en">Tap to speak</span>');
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
  $('#qHi').textContent = q.hi;
  $('#qEn').textContent = q.en;
  const opts = $('#options');
  opts.hidden = kind !== 'cardType' && kind !== 'grain';
  if (kind === 'grain') {
    opts.innerHTML = ['rice', 'wheat'].map((k) =>
      `<button type="button" class="btn btn-option" data-grain="${k}"><b>${esc(COMMOD[k].hi)}</b><span class="en">${esc(COMMOD[k].en)}</span></button>`).join('');
  }
  if (kind === 'cardType') {
    opts.innerHTML = Object.entries(CARD).map(([code, l]) =>
      `<button type="button" class="btn btn-option" data-card="${code}"><b>${esc(l.hi)}</b><span class="en">${esc(l.en)}</span></button>`).join('');
  }
  $('#confirmRow').hidden = kind !== 'confirm';
  $('#chipsHint').hidden = kind !== 'confirm';
  $('#chips').classList.toggle('editable', kind === 'confirm' || kind === 'pick');
  const input = $('#typeInput');
  input.value = '';
  input.inputMode = NUMERIC_FIELDS.has(kind) ? 'decimal' : 'text';
  input.placeholder = kind === 'free'
    ? 'जैसे: PHH, 5 log, 14 kilo chawal, 9 kilo gehun'
    : NUMERIC_FIELDS.has(kind) ? 'संख्या लिखें… / type a number' : 'या यहाँ टाइप करें… / or type here';
  $('#answerArea').hidden = !!S.demo && false;
  renderChips();
}

/** Ask a question; resolves with {text}|{card}|{confirm}|{edit} from voice, typing, taps or demo script. */
async function ask(kind, q, id) {
  renderQuestion(q, kind);
  notice('#talkNotice', null);
  const p = waitAnswer();
  if (S.demo) {
    await say(q.hi, q.en); guard(id);
    await sleep(500); guard(id);
    const scripted = S.demo.answerFor(kind);
    await typeHeard(scripted, id);
    await sleep(450); guard(id);
    answer({ text: scripted, via: 'demo' });
    return p;
  }
  if (S.mode === 'type' || S.voiceBlocked) {
    say(q.hi, q.en);
    if (!S.demo && kind !== 'confirm') setTimeout(() => $('#typeInput').focus({ preventScroll: true }), 50);
    return p;
  }
  await say(q.hi, q.en);
  if (id === S.flow && waiter) startVoice();
  return p;
}

async function startVoice() {
  if (!waiter) return;
  if (S.voiceBlocked) { notice('#talkNotice', MESSAGES.unsupported, 'warn'); $('#typeInput').focus(); return; }
  cancelSpeech();
  notice('#talkNotice', null);
  setListening(true);
  try {
    const text = await listen({ lang: 'hi-IN', onInterim: (t) => showHeard(t, true) });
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
  const msg = MESSAGES[code] || MESSAGES.error;
  if (code === 'denied' || code === 'unsupported' || code === 'no-mic' || code === 'network') {
    S.voiceBlocked = true;
    S.mode = 'type';
    setListening(false);
    notice('#talkNotice', msg, 'warn');
    $('#typeInput').focus();
  } else {
    notice('#talkNotice', msg, 'info');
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
const HI_NUM = {
  shunya: 0, zero: 0, ek: 1, do: 2, teen: 3, tin: 3, char: 4, chaar: 4, paanch: 5, panch: 5, chhe: 6, che: 6, chah: 6,
  saat: 7, sat: 7, aath: 8, ath: 8, nau: 9, das: 10, gyarah: 11, barah: 12, baarah: 12, terah: 13, chaudah: 14, chaudah2: 14,
  pandrah: 15, solah: 16, satrah: 17, atharah: 18, unnis: 19, bees: 20, ikkees: 21, baees: 22, teis: 23, chaubees: 24,
  pachees: 25, chhabbees: 26, sattaees: 27, atthaees: 28, untees: 29, tees: 30, paintees: 35, chalees: 40, pachaas: 50,
  'शून्य': 0, 'एक': 1, 'दो': 2, 'तीन': 3, 'चार': 4, 'पाँच': 5, 'पांच': 5, 'छह': 6, 'छः': 6, 'सात': 7, 'आठ': 8, 'नौ': 9,
  'दस': 10, 'ग्यारह': 11, 'बारह': 12, 'तेरह': 13, 'चौदह': 14, 'पंद्रह': 15, 'सोलह': 16, 'सत्रह': 17, 'अठारह': 18,
  'उन्नीस': 19, 'बीस': 20, 'इक्कीस': 21, 'बाईस': 22, 'पच्चीस': 25, 'तीस': 30, 'पैंतीस': 35, 'चालीस': 40, 'पचास': 50,
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
};
const HI_FRAC = { dhai: 2.5, 'ढाई': 2.5, dedh: 1.5, 'डेढ़': 1.5, aadha: 0.5, 'आधा': 0.5 };

/** Small local fallback number reader (the server parser is the main one). */
function localNumber(text) {
  const t = String(text).replace(/[०-९]/g, (d) => String('०१२३४५६७८९'.indexOf(d))).toLowerCase();
  const m = t.match(/\d+(?:[.,]\d+)?/);
  if (m) return Number(m[0].replace(',', '.'));
  const words = t.split(/[\s,.।!?]+/).filter(Boolean);
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (w in HI_FRAC) return HI_FRAC[w];
    if ((w === 'saadhe' || w === 'साढ़े') && words[i + 1] in HI_NUM) return HI_NUM[words[i + 1]] + 0.5;
    if (w in HI_NUM) return HI_NUM[w];
  }
  return null;
}
function isNone(text) {
  return /(kuch nahi|kuchh nahi|nahi mila|nahin mila|nothing|none|zero|shunya|कुछ नहीं|नहीं मिला|शून्य)/i.test(text);
}
function localCard(text) {
  if (/(antyodaya|antyoday|aay|अंत्योदय|अन्त्योदय)/i.test(text)) return 'AAY';
  if (/(patra|grihasth|phh|priority|पात्र|गृहस्थ|सामान्य)/i.test(text)) return 'PHH';
  return null;
}
const YES = ['haan', 'han', 'haa', 'ha', 'haanji', 'ji', 'yes', 'yeah', 'sahi', 'theek', 'thik', 'ok', 'okay', 'bilkul', 'correct', 'हाँ', 'हां', 'हा', 'जी', 'सही', 'ठीक', 'बिल्कुल'];
const NO = ['nahi', 'nahin', 'na', 'no', 'galat', 'नहीं', 'नही', 'ना', 'गलत', 'ग़लत'];
function yesNo(text) {
  const words = String(text).toLowerCase().split(/[\s,.।!?]+/).filter(Boolean);
  if (words.some((w) => NO.includes(w))) return 'no';
  if (words.some((w) => YES.includes(w))) return 'yes';
  return null;
}

async function parse(text) {
  try { return await api('/api/parse', { text, state: S.state }); } catch { return null; }
}

function merge(r) {
  if (!r) return false;
  let any = false;
  const f = F();
  if (r.cardType) { f.cardType = r.cardType; any = true; }
  if (r.members != null) { f.members = r.members; any = true; }
  if (r.received) {
    for (const k of ['rice', 'wheat']) if (r.received[k] != null) { f[k] = r.received[k]; any = true; }
  }
  if (r.shopId) { f.shopId = String(r.shopId).toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 20) || null; any = !!f.shopId || any; }
  renderChips();
  return any;
}

/** Interpret an answer to a specific field. Returns true if the field got a value. */
async function applyField(field, ans, id) {
  const f = F();
  if (ans.card) { f.cardType = ans.card; renderChips(); return true; }
  const text = ans.text || '';
  if (field === 'cardType') {
    const r = await parse(text); guard(id);
    f.cardType = (r && r.cardType) || localCard(text) || f.cardType;
    merge({ ...r, cardType: f.cardType });
    return !!f.cardType;
  }
  if (field === 'members') {
    const r = await parse(/log|लोग|member|सदस्य/i.test(text) ? text : `${text} log`); guard(id);
    const n = (r && r.members) ?? localNumber(text);
    if (n != null && n > 0 && n < 100) { f.members = Math.round(n); renderChips(); return true; }
    return false;
  }
  if (field === 'rice' || field === 'wheat') {
    if (isNone(text)) { f[field] = 0; renderChips(); return true; }
    const r = await parse(`${text} ${COMMOD[field].say}`); guard(id);
    const n = (r && r.received && r.received[field]) ?? localNumber(text);
    if (n != null && n >= 0 && n < 500) { f[field] = n; renderChips(); return true; }
    return false;
  }
  if (field === 'shopId') {
    const r = await parse(/dukaan|dukan|shop|दुकान/i.test(text) ? text : `dukaan number ${text}`); guard(id);
    const sid = (r && r.shopId) || (text.match(/[0-9०-९]+/) || [])[0];
    if (sid) { f.shopId = String(sid).replace(/[०-९]/g, (d) => String('०१२३४५६७८९'.indexOf(d))).toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 20); renderChips(); return true; }
    if (isNone(text)) return true;
    return false;
  }
  return false;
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
  return [
    { key: 'cardType', label: 'कार्ड', en: 'Card', value: f.cardType ? CARD[f.cardType].hi : null, sub: f.cardType },
    { key: 'members', label: 'सदस्य', en: 'Members', value: f.members != null ? `${f.members} लोग` : (f.cardType === 'AAY' ? 'ज़रूरी नहीं' : null), optional: f.cardType === 'AAY' },
    { key: 'rice', label: COMMOD.rice.hi, en: COMMOD.rice.en, value: f.rice != null ? `${fmtKg(f.rice)} किलो` : null },
    { key: 'wheat', label: COMMOD.wheat.hi, en: COMMOD.wheat.en, value: f.wheat != null ? `${fmtKg(f.wheat)} किलो` : null },
    { key: 'shopId', label: 'दुकान नं.', en: 'Shop no.', value: f.shopId ? f.shopId : null, optional: true },
  ];
}
function renderChips() {
  const editable = $('#chips').classList.contains('editable');
  $('#chips').innerHTML = chipDefs().map((c) => {
    const filled = c.value != null;
    const cls = `chip ${filled ? 'filled' : 'empty'} ${c.optional && !filled ? 'optional' : ''}`;
    const val = filled ? esc(c.value) : (c.optional ? 'वैकल्पिक' : '—');
    const inner = `<span class="chip-label">${esc(c.label)} <span class="en">${esc(c.en)}</span></span>
      <span class="chip-value">${val}</span>`;
    const pencil = '<svg class="chip-edit" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4l10.5-10.5-4-4L4 16v4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';
    return editable
      ? `<button type="button" class="${cls}" data-edit="${c.key}" aria-label="${esc(c.label)} ${esc(c.en)}: ${val}. बदलें / change">${inner}${pencil}</button>`
      : `<div class="${cls}">${inner}</div>`;
  }).join('');
}

function readback() {
  const f = F();
  const parts = [`${CARD[f.cardType].hi} कार्ड`];
  if (f.members != null && f.cardType === 'PHH') parts.push(`${f.members} लोग`);
  parts.push(`${fmtKg(f.rice ?? 0)} किलो चावल`, `${fmtKg(f.wheat ?? 0)} किलो गेहूँ`);
  if (f.shopId) parts.push(`दुकान नंबर ${f.shopId}`);
  const en = [`${f.cardType} card`];
  if (f.members != null && f.cardType === 'PHH') en.push(`${f.members} members`);
  en.push(`${fmtKg(f.rice ?? 0)} kg rice`, `${fmtKg(f.wheat ?? 0)} kg wheat`);
  if (f.shopId) en.push(`shop ${f.shopId}`);
  return {
    hi: `मैंने सुना: ${parts.join(', ')}। क्या यह सही है? हाँ या नहीं बोलिए।`,
    en: `I heard: ${en.join(', ')}. Is this right? Say yes or no.`,
  };
}

// ---------- the flow ----------
async function runFlow({ initialText = null, mode } = {}) {
  cancelFlow();
  const id = S.flow;
  if (mode) S.mode = mode;
  S.fields = blankFields();
  S.saved = false;
  show('talk');
  setStep(1);
  showHeard('');
  renderChips();
  try {
    // 1. Free utterance
    let tries = 0;
    let text = initialText;
    while (true) {
      if (text == null) {
        const a = await ask('free', tries ? { hi: 'माफ़ कीजिए, समझ नहीं आया। फिर से बताइए — कितना चावल और गेहूँ मिला?', en: "Sorry, I didn't catch that. Tell me again." } : QUESTIONS.free, id);
        if (a.card) { F().cardType = a.card; renderChips(); break; }
        text = a.text;
      } else {
        showHeard(text);
      }
      setBusy(true);
      const r = await parse(text); guard(id);
      setBusy(false);
      const got = merge(r) || (localCard(text) && merge({ cardType: localCard(text) }));
      S.unassigned = (r && Array.isArray(r.unassignedKg)) ? r.unassignedKg.slice(0, 2) : [];
      if (got || S.unassigned.length || tries >= 1) break;
      tries++;
      text = null;
    }

    // 2. Amounts said without a grain name -> ask which grain, then other missing fields one at a time
    await assignUnassigned(id);
    await fillMissing(id);

    // 3. Read-back + confirm
    setStep(2);
    while (true) {
      const a = await ask('confirm', readback(), id);
      if (a.confirm) break;
      if (a.edit) { await editField(a.edit, id); continue; }
      const yn = yesNo(a.text || '');
      if (yn === 'yes') break;
      if (yn === 'no') {
        const pick = await ask('pick', { hi: 'क्या बदलना है? नीचे उस चीज़ पर टैप करें, या बोलकर सही जानकारी दें।', en: 'What should change? Tap the item below, or say the correct details.' }, id);
        if (pick.edit) await editField(pick.edit, id);
        else if (pick.text) { merge(await parse(pick.text)); guard(id); await fillMissing(id); }
        continue;
      }
      // Maybe they spoke a correction directly ("chawal 15 kilo")
      const r = await parse(a.text || ''); guard(id);
      if (!merge(r)) notice('#talkNotice', { hi: 'हाँ या नहीं बोलिए, या नीचे बटन दबाइए।', en: 'Say yes or no, or use the buttons.' });
      await fillMissing(id);
    }

    // 4. Check
    await doCheck(id);
  } catch (err) {
    if (err instanceof Cancelled) return;
    console.error(err);
    notice('#talkNotice', { hi: 'कुछ गड़बड़ हुई। फिर से कोशिश करें।', en: 'Something went wrong. Please try again.' }, 'error');
  }
}

async function assignUnassigned(id) {
  const f = F();
  for (const kg of S.unassigned || []) {
    if (f.rice != null && f.wheat != null) break;
    const q = { hi: `आपने ${fmtKg(kg)} किलो बताया — यह किस अनाज का था? चावल या गेहूँ?`, en: `You said ${fmtKg(kg)} kg — was that rice or wheat?` };
    const a = await ask('grain', q, id);
    let g = a.grain;
    if (!g && a.text) {
      if (/chawal|chaawal|chaval|rice|bhat|चावल|भात/i.test(a.text)) g = 'rice';
      else if (/gehu|gehoon|gehun|wheat|atta|गेहू|गेहूँ|गेहूं|आटा/i.test(a.text)) g = 'wheat';
    }
    if (g && f[g] == null) { f[g] = kg; renderChips(); }
  }
  S.unassigned = [];
}

async function fillMissing(id) {
  let field;
  let fails = 0;
  while ((field = nextMissing())) {
    const q = fails
      ? { hi: `माफ़ कीजिए, समझ नहीं आया। ${QUESTIONS[field].hi}`, en: `Sorry, I didn't get that. ${QUESTIONS[field].en}` }
      : QUESTIONS[field];
    const a = await ask(field, q, id);
    if (a.edit) { await editField(a.edit, id); continue; }
    const ok = await applyField(field, a, id);
    fails = ok ? 0 : fails + 1;
    if (fails >= 2 && !S.demo) { S.mode = 'type'; }
  }
}

async function editField(field, id) {
  const f = F();
  const prev = f[field];
  f[field] = null;
  renderChips();
  let fails = 0;
  while (true) {
    const base = QUESTIONS[field];
    const q = fails ? { hi: `माफ़ कीजिए, समझ नहीं आया। ${base.hi}`, en: base.en } : base;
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
    members: f.members ?? (f.cardType === 'AAY' ? null : f.members),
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
        notice('#talkNotice', { hi: 'एक जानकारी फिर से चाहिए।', en: err.message }, 'warn');
        await editField(key, id);
        return doCheck(id);
      }
    }
    notice('#talkNotice', { hi: 'सर्वर से जवाब नहीं मिला। फिर से कोशिश करें।', en: `Could not check right now (${err.message}).` }, 'error');
    return;
  }
  guard(id);
  setBusy(false);
  S.lastCheck = res;
  S.lastInput = body;
  renderResult(res);
  show('result');
  await sleep(350); guard(id);
  await say(res.speech?.hi, res.speech?.en); guard(id);
  if (S.demo) {
    await sleep(1200); guard(id);
    openSlip();
    await sleep(600); guard(id);
    await say('यह आपकी शिकायत पर्ची है। 1967 पर कॉल करें, या व्हाट्सऐप पर भेजें।', 'This is your complaint slip. Call 1967 or share it on WhatsApp.');
    guard(id);
    toast('डेमो पूरा · Demo complete');
  }
}

// ---------- result ----------
function renderResult(res) {
  const status = res.status;
  const shortTotal = res.short?.total ?? 0;
  const verdict = $('#verdict');
  verdict.className = `verdict verdict-${String(status).toLowerCase()} pop`;
  const icon = $('#verdictIcon');
  if (status === 'FULL') {
    icon.innerHTML = '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="currentColor"/><path d="M14 24.5l7 7 13-14" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    $('#verdictHi').textContent = 'पूरा मिला ✓';
    $('#verdictEn').textContent = `You got your full ration — ${fmtKg(res.entitled?.total)} kg`;
  } else if (status === 'SHORT') {
    icon.innerHTML = '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="currentColor"/><path d="M24 12v15" stroke="#fff" stroke-width="4.5" stroke-linecap="round"/><circle cx="24" cy="34.5" r="2.8" fill="#fff"/></svg>';
    $('#verdictHi').textContent = `${fmtKg(shortTotal)} किलो कम मिला`;
    $('#verdictEn').textContent = `${fmtKg(shortTotal)} kg short — you got ${fmtKg(res.received?.total)} of ${fmtKg(res.entitled?.total)} kg`;
  } else {
    icon.innerHTML = '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="currentColor"/><path d="M24 34V16m-7 7 7-7 7 7" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    $('#verdictHi').textContent = 'हक़ से ज़्यादा मिला';
    $('#verdictEn').textContent = `More than the entitlement — please re-check the amounts (${fmtKg(res.received?.total)} of ${fmtKg(res.entitled?.total)} kg)`;
  }
  const money = $('#money');
  if (res.moneyText && (res.moneyText.hi || res.moneyText.en)) {
    money.hidden = false;
    money.innerHTML = `${esc(res.moneyText.hi || '')}<span class="en">${esc(res.moneyText.en || '')}</span>`;
  } else if (status === 'SHORT' && res.moneyValueRs != null && res.moneyValueRs > 0) {
    money.hidden = false;
    const rs = Math.round(res.moneyValueRs).toLocaleString('en-IN');
    money.innerHTML = `कम मिले अनाज की सरकारी लागत लगभग <b>₹${rs}</b> <span class="en">The missing grain is worth about ₹${rs} to the government</span>`;
  } else money.hidden = true;

  const split = res.splitNote && (res.splitNote.hi || res.splitNote.en);
  const barRow = (key, name, en, ent, rec, sh, neutral) => {
    const max = Math.max(ent, rec, 0.001);
    const isShort = sh >= 0.25;
    const cls = neutral ? 'is-neutral' : (isShort ? 'is-short' : 'is-ok');
    const foot = isShort
      ? (neutral ? `${fmtKg(sh)} किलो कम · ${fmtKg(sh)} kg less` : `<b>${fmtKg(sh)} किलो कम</b> · ${fmtKg(sh)} kg short`)
      : 'पूरा · full';
    return `<div class="bar-row ${cls} ${key === 'total' ? 'bar-total' : ''}">
        <div class="bar-head"><span class="bar-name">${name} <span class="en">${en}</span></span>
          <span class="bar-nums">${fmtKg(rec)} / ${fmtKg(ent)} किलो</span></div>
        <div class="bar" role="img" aria-label="${en}: received ${fmtKg(rec)} of ${fmtKg(ent)} kg">
          <span class="bar-ent" style="width:${(ent / max) * 100}%"></span>
          <span class="bar-rec" style="width:${(rec / max) * 100}%"></span>
        </div>
        <div class="bar-foot">${foot}</div>
      </div>`;
  };
  const rows = [barRow('total', 'कुल', 'Total', Number(res.entitled?.total ?? 0), Number(res.received?.total ?? 0),
    Math.max(0, Number(res.short?.total ?? 0)), false)];
  for (const k of ['rice', 'wheat']) {
    const ent = Number(res.entitled?.[k] ?? 0);
    const rec = Number(res.received?.[k] ?? 0);
    if (ent <= 0 && rec <= 0) continue;
    rows.push(barRow(k, COMMOD[k].hi, COMMOD[k].en, ent, rec, Math.max(0, Number(res.short?.[k] ?? ent - rec)), !!split));
  }
  if (split) {
    rows.push(`<p class="split-note"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 11v5.5M12 7.6v.2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
      <span>${esc(res.splitNote.hi || '')}${res.splitNote.en ? `<span class="en">${esc(res.splitNote.en)}</span>` : ''}</span></p>`);
  }
  $('#bars').innerHTML = rows.join('');
  $('#spokenHi').textContent = res.speech?.hi || '';
  const btn = $('#toSlipBtn');
  btn.innerHTML = status === 'SHORT'
    ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h9l4 4v14H6z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M9 11h7M9 15h7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg><span>शिकायत पर्ची बनाएँ <span class="en">Get complaint slip</span></span>'
    : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h9l4 4v14H6z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M9 11h7M9 15h7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg><span>पर्ची देखें और सहेजें <span class="en">View slip & save</span></span>';
}

// ---------- slip ----------
function openSlip() {
  const res = S.lastCheck;
  if (!res) return;
  const slip = res.slip || {};
  const input = S.lastInput || {};
  const st = S.states.find((s) => s.code === (slip.state || input.state)) || {};
  const helpline = slip.helpline || st.helpline || '1967';
  const date = slip.dateISO ? new Date(slip.dateISO) : new Date();
  const dateStr = date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const statusWord = res.status === 'FULL' ? 'पूरा मिला · Full' : res.status === 'SHORT' ? `${fmtKg(res.short?.total)} किलो कम · Short` : 'ज़्यादा · Over';
  const meta = [
    ['संदर्भ', 'Ref', slip.refId || '—'],
    ['तारीख़', 'Date', dateStr],
    ['महीना', 'Month', slip.monthLabelHi || monthLabel(slip.month || input.month)],
    ['राज्य', 'State', st.nameHi ? `${st.nameHi} · ${st.name}` : (slip.stateNameHi ? `${slip.stateNameHi} · ${slip.stateName}` : (slip.state || input.state))],
    ['दुकान नं.', 'Shop no.', slip.shopId || input.shopId || '—'],
    ['नतीजा', 'Result', statusWord],
    ['कार्ड', 'Card', input.cardType ? `${CARD[input.cardType].hi} (${input.cardType})${input.members ? ` · ${input.members} लोग` : ''}` : '—'],
  ];
  $('#slipMeta').innerHTML = meta.map(([hi, en, v]) =>
    `<div><dt>${hi} <span class="en">${en}</span></dt><dd>${esc(v)}</dd></div>`).join('');
  const rowsHtml = ['rice', 'wheat'].map((k) => `<tr><th scope="row">${COMMOD[k].hi} <span class="en">${COMMOD[k].en}</span></th>
      <td>${fmtKg(res.entitled?.[k])}</td><td>${fmtKg(res.received?.[k])}</td><td class="${(res.short?.[k] ?? 0) >= 0.25 ? 'neg' : ''}">${fmtKg(res.short?.[k])}</td></tr>`).join('');
  $('#slipTable').innerHTML = `<caption class="sr-only">Kilograms entitled, received and short</caption>
    <thead><tr><th scope="col">किलो <span class="en">kg</span></th><th scope="col">हक़ <span class="en">Entitled</span></th><th scope="col">मिला <span class="en">Received</span></th><th scope="col">कम <span class="en">Short</span></th></tr></thead>
    <tbody>${rowsHtml}</tbody>
    <tfoot><tr><th scope="row">कुल <span class="en">Total</span></th><td>${fmtKg(res.entitled?.total)}</td><td>${fmtKg(res.received?.total)}</td><td class="${(res.short?.total ?? 0) >= 0.25 ? 'neg' : ''}">${fmtKg(res.short?.total)}</td></tr></tfoot>`;
  $('#sayHi').textContent = slip.sayThisHi || res.speech?.hi || '';
  $('#sayEn').textContent = slip.sayThisEn || res.speech?.en || '';
  const tollFree = slip.tollFree || st.tollFree;
  const complaintUrl = slip.complaintUrl || st.complaintUrl || st.portal;
  $('#slipFoot').innerHTML = `हेल्पलाइन / Helpline <b>${esc(helpline)}</b>${tollFree ? ` · टोल-फ़्री / Toll-free <b>${esc(tollFree)}</b>` : ''}`
    + (complaintUrl ? `<br>ऑनलाइन शिकायत / Online complaint: <a href="${esc(complaintUrl)}" target="_blank" rel="noopener">${esc(complaintUrl.replace(/^https?:\/\//, ''))}</a>` : '')
    + '<br>पूरा मिला? (Pura Mila) — स्व-जाँच, सरकारी दस्तावेज़ नहीं · self-check, not an official document';
  $('#callBtn').href = `tel:${helpline.replace(/[^0-9+]/g, '')}`;
  const tollBtn = $('#tollBtn');
  tollBtn.hidden = !tollFree;
  if (tollFree) { tollBtn.href = `tel:${tollFree.replace(/[^0-9+]/g, '')}`; $('#tollNum').textContent = tollFree; }
  const cBtn = $('#complaintBtn');
  cBtn.hidden = !complaintUrl;
  if (complaintUrl) cBtn.href = complaintUrl;
  $('#callEn').textContent = `Call ${helpline}`;
  const shareText = [
    'राशन शिकायत / Ration complaint',
    slip.sayThisHi, slip.sayThisEn,
    slip.refId ? `Ref: ${slip.refId}` : '',
    `Helpline: ${helpline}${tollFree ? ` / ${tollFree}` : ''}`,
    complaintUrl ? `Complaint: ${complaintUrl}` : '',
  ].filter(Boolean).join('\n\n');
  $('#waBtn').href = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
  const saveBtn = $('#saveBtn');
  saveBtn.disabled = S.saved;
  $('#savedMsg').hidden = !S.saved;
  show('slip');
}

async function saveReport() {
  if (S.saved || !S.lastInput) return;
  const btn = $('#saveBtn');
  btn.disabled = true;
  try {
    const refId = S.lastCheck?.slip?.refId;
    const r = await api('/api/reports', { ...S.lastInput, ...(refId ? { refId } : {}), consent: true });
    S.saved = true;
    const msg = $('#savedMsg');
    msg.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
      <span>सहेजा गया। धन्यवाद! <span class="en">Saved. Ref ${esc(r?.refId || '')}</span></span>`;
    msg.hidden = false;
    say('सहेजा गया। धन्यवाद।', 'Saved. Thank you.');
  } catch (err) {
    btn.disabled = false;
    toast(`सहेज नहीं पाए · Could not save (${err.message})`);
  }
}

// ---------- demo mode ----------
const DEMOS = [
  {
    name: 'PHH · 5 members · 2 kg short', state: 'UP', cardType: 'PHH', members: 5,
    make: (e) => ({ rice: Math.max(0, e.rice - 1), wheat: Math.max(0, e.wheat - 1), shopId: null,
      utter: (r) => `Patra grihasthi card hai. ${r.rice} kilo chawal aur ${r.wheat} kilo gehun mila.` }),
  },
  {
    name: 'AAY · full', state: 'UP', cardType: 'AAY', members: null,
    make: (e) => ({ rice: e.rice, wheat: e.wheat, shopId: null,
      utter: (r) => `Antyodaya card hai. ${r.rice} kilo chawal aur ${r.wheat} kilo gehun mila.` }),
  },
  {
    name: 'PHH · shop 214 · short', state: 'UP', cardType: 'PHH', members: 4,
    make: (e) => ({ rice: Math.max(0, e.rice - 2), wheat: Math.max(0, e.wheat - 1), shopId: '214',
      utter: (r) => `Dukaan number 214 se raashan liya. Patra grihasthi card, 4 log. ${r.rice} kilo chawal aur ${r.wheat} kilo gehun mila.` }),
  },
];
const DEFAULT_ENT = { PHH: { rice: 3, wheat: 2 }, AAY: { rice: 21, wheat: 14 } };

async function runDemo(i) {
  const d = DEMOS[i] || DEMOS[0];
  cancelFlow();
  setState(d.state);
  // Ask the real engine what this household is entitled to, so the script stays true to the data.
  let ent;
  try {
    const r = await api('/api/check', { state: d.state, cardType: d.cardType, members: d.members ?? (d.cardType === 'AAY' ? null : 1), received: { rice: 0, wheat: 0 }, month: currentMonth() });
    ent = { rice: r.entitled.rice, wheat: r.entitled.wheat };
  } catch {
    const b = DEFAULT_ENT[d.cardType];
    const m = d.cardType === 'PHH' ? d.members : 1;
    ent = { rice: b.rice * m, wheat: b.wheat * m };
  }
  const plan = d.make(ent);
  const truth = { cardType: d.cardType, members: d.members, rice: plan.rice, wheat: plan.wheat, shopId: plan.shopId };
  const utter = plan.utter(plan);
  S.demo = {
    answerFor(kind) {
      switch (kind) {
        case 'confirm': return 'haan';
        case 'cardType': return truth.cardType === 'AAY' ? 'antyodaya' : 'patra grihasthi';
        case 'members': return `${truth.members ?? 1} log`;
        case 'rice': return `${truth.rice} kilo`;
        case 'wheat': return `${truth.wheat} kilo`;
        case 'shopId': return String(truth.shopId || '');
        case 'pick': return 'haan';
        case 'grain': return 'chawal';
        default: return utter;
      }
    },
  };
  // Case 1 deliberately leaves out "members" so the demo shows a spoken follow-up.
  $('#demoBadge').hidden = false;
  document.body.classList.add('is-demo');
  // ask() sees S.demo and types each scripted answer into the transcript instead of listening.
  await runFlow({ mode: 'type' });
}

function endDemo() {
  S.demo = null;
  $('#demoBadge').hidden = true;
  document.body.classList.remove('is-demo');
}

// ---------- state picker & config ----------
function renderStates() {
  const fs = $('#statePicker');
  const legend = fs.querySelector('legend').outerHTML;
  fs.innerHTML = legend + `<div class="seg">${S.states.map((s) => `
    <label class="seg-opt"><input type="radio" name="state" value="${esc(s.code)}" ${s.code === S.state ? 'checked' : ''}>
      <span><b>${esc(s.nameHi || s.name)}</b><span class="en">${esc(s.name)}</span></span></label>`).join('')}</div>`;
}
function setState(code) {
  S.state = code;
  try { localStorage.setItem('pm.state', code); } catch { /* private mode */ }
  const r = $(`#statePicker input[value="${code}"]`);
  if (r) r.checked = true;
}

async function init() {
  try { const saved = localStorage.getItem('pm.state'); if (saved) S.state = saved; } catch { /* noop */ }
  renderStates();
  renderChips();
  setListening(false);

  if (!support.listen) {
    notice('#homeNotice', MESSAGES.unsupported, 'info');
  }
  hasVoice('hi-IN').then((ok) => { S.hiVoice = ok; });

  api('/api/config').then((cfg) => {
    if (cfg && Array.isArray(cfg.states) && cfg.states.length) {
      S.states = cfg.states;
      if (!S.states.some((s) => s.code === S.state)) S.state = S.states[0].code;
      renderStates();
    }
    if (cfg && cfg.commodities) {
      for (const k of Object.keys(COMMOD)) {
        if (cfg.commodities[k]) { COMMOD[k].hi = cfg.commodities[k].hi || COMMOD[k].hi; COMMOD[k].en = cfg.commodities[k].en || COMMOD[k].en; }
      }
    }
  }).catch(() => { /* fallback states already rendered */ });

  api('/api/health').then((h) => {
    if (h && h.speech && h.speech !== 'browser') $('#statusText').textContent = `Speech: ${h.speech}`;
  }).catch(() => {
    $('#statusChip').classList.add('offline');
    $('#statusText').textContent = 'Speech: browser · server offline';
  });

  // Home actions
  $('#statePicker').addEventListener('change', (e) => { if (e.target.name === 'state') setState(e.target.value); });
  $('#homeMic').addEventListener('click', () => {
    endDemo();
    if (S.voiceBlocked) {
      notice('#homeNotice', MESSAGES.unsupported, 'warn');
      runFlow({ mode: 'type' });
      return;
    }
    runFlow({ mode: 'voice' });
  });
  $('#typeBtn').addEventListener('click', () => { endDemo(); runFlow({ mode: 'type' }); });
  $('#demoBtn').addEventListener('click', () => runDemo(0));
  for (const b of $$('[data-demo]')) b.addEventListener('click', () => runDemo(Number(b.dataset.demo)));

  // Conversation actions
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
    const b = e.target.closest('[data-card]');
    if (b && !S.demo) { cancelSpeech(); answer({ card: b.dataset.card }); }
    const g = e.target.closest('[data-grain]');
    if (g && !S.demo) { cancelSpeech(); answer({ grain: g.dataset.grain }); }
  });
  $('#chips').addEventListener('click', (e) => {
    const b = e.target.closest('[data-edit]');
    if (b && !S.demo) { cancelSpeech(); answer({ edit: b.dataset.edit }); }
  });
  $('#yesBtn').addEventListener('click', () => { if (!S.demo) { cancelSpeech(); answer({ confirm: true }); } });
  $('#noBtn').addEventListener('click', () => { if (!S.demo) { cancelSpeech(); answer({ text: 'nahi' }); } });

  // Result & slip actions
  $('#replayBtn').addEventListener('click', () => { const s = S.lastCheck?.speech; if (s) say(s.hi, s.en); });
  $('#toSlipBtn').addEventListener('click', () => { cancelSpeech(); openSlip(); });
  $('#printBtn').addEventListener('click', () => window.print());
  $('#saveBtn').addEventListener('click', saveReport);
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-action]');
    if (!a) return;
    if (a.dataset.action === 'home') { cancelFlow(); endDemo(); show('home'); }
    if (a.dataset.action === 'result') { show('result'); }
  });

  // Mute toggle
  const mute = $('#muteBtn');
  try { if (localStorage.getItem('pm.muted') === '1') setMuted(true); } catch { /* noop */ }
  const syncMute = () => {
    mute.setAttribute('aria-pressed', String(isMuted()));
    mute.classList.toggle('muted', isMuted());
    mute.setAttribute('aria-label', isMuted() ? 'आवाज़ चालू करें / Unmute voice' : 'आवाज़ बंद करें / Mute voice');
  };
  syncMute();
  mute.addEventListener('click', () => {
    setMuted(!isMuted());
    try { localStorage.setItem('pm.muted', isMuted() ? '1' : '0'); } catch { /* noop */ }
    syncMute();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isListening()) stopListening();
  });

  show('home');
}

init();
