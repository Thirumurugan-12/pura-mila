// speech.js — thin, defensive wrapper over the browser Web Speech API.
// listen(): SpeechRecognition (hi-IN by default) with interim updates.
// speak():  speechSynthesis with hi-IN voice -> en-IN -> default. Never rejects.

const SR = typeof window !== 'undefined'
  ? (window.SpeechRecognition || window.webkitSpeechRecognition || null)
  : null;

const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
const isFirefox = /firefox|fxios/i.test(ua);
// Safari exposes webkitSpeechRecognition but it is unreliable for hi-IN; treat as unsupported.
const isSafari = /safari/i.test(ua) && !/chrome|chromium|crios|edg|opr|android/i.test(ua);

export const support = {
  listen: !!SR && !isFirefox && !isSafari,
  speak: typeof window !== 'undefined' && 'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance !== 'undefined',
};

export class SpeechError extends Error {
  constructor(code, message) {
    super(message || code);
    this.name = 'SpeechError';
    this.code = code;
  }
}

/** Friendly bilingual messages for every failure mode. */
export const MESSAGES = {
  unsupported: {
    hi: 'इस ब्राउज़र में बोलकर बताने की सुविधा नहीं है। कृपया टाइप करें।',
    en: 'Voice input is not available in this browser (works best in Chrome). Please type.',
  },
  denied: {
    hi: 'माइक की अनुमति नहीं मिली। कृपया टाइप करके बताइए।',
    en: 'Microphone permission is blocked. Please type instead.',
  },
  'no-speech': {
    hi: 'कुछ सुनाई नहीं दिया। फिर से बोलिए या टाइप कीजिए।',
    en: "We didn't hear anything. Tap the mic to try again, or type.",
  },
  'no-mic': {
    hi: 'माइक नहीं मिला। कृपया टाइप करके बताइए।',
    en: 'No microphone found. Please type instead.',
  },
  network: {
    hi: 'आवाज़ पहचानने की सेवा से जुड़ नहीं पाए। कृपया टाइप करें।',
    en: 'Could not reach the speech service. Please type instead.',
  },
  error: {
    hi: 'आवाज़ पहचानने में दिक्कत आई। फिर से कोशिश करें या टाइप करें।',
    en: 'Something went wrong with voice input. Try again or type.',
  },
};

function mapError(code) {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed': return 'denied';
    case 'no-speech': return 'no-speech';
    case 'audio-capture': return 'no-mic';
    case 'network': return 'network';
    case 'aborted': return 'aborted';
    default: return 'error';
  }
}

let activeRec = null;

/**
 * Listen once and resolve with the final transcript.
 * @param {{lang?:string, onInterim?:(text:string)=>void, maxMs?:number}} opts
 * @returns {Promise<string>} rejects with SpeechError(code)
 */
export function listen({ lang = 'hi-IN', onInterim, maxMs = 15000 } = {}) {
  if (!support.listen) return Promise.reject(new SpeechError('unsupported'));
  abortListening();

  return new Promise((resolve, reject) => {
    const rec = new SR();
    rec.lang = lang;
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;

    let finalText = '';
    let lastInterim = '';
    let errCode = null;
    let settled = false;

    const finish = (fn, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (activeRec === rec) activeRec = null;
      fn(value);
    };

    rec.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finalText += r[0].transcript + ' ';
        else interim += r[0].transcript;
      }
      lastInterim = interim;
      try { onInterim && onInterim((finalText + interim).trim()); } catch { /* ignore UI errors */ }
    };
    rec.onerror = (e) => { errCode = mapError(e.error); };
    rec.onend = () => {
      const text = (finalText || lastInterim).trim();
      if (text && errCode !== 'aborted') finish(resolve, text);
      else finish(reject, new SpeechError(errCode || 'no-speech'));
    };

    const timer = setTimeout(() => { try { rec.stop(); } catch { /* noop */ } }, maxMs);
    activeRec = rec;
    try {
      rec.start();
    } catch (err) {
      finish(reject, new SpeechError('error', err && err.message));
    }
  });
}

/** Stop listening but keep what was heard (resolves the pending listen). */
export function stopListening() {
  if (activeRec) { try { activeRec.stop(); } catch { /* noop */ } }
}

/** Abort listening and discard (pending listen rejects with code "aborted"). */
export function abortListening() {
  if (activeRec) {
    const rec = activeRec;
    activeRec = null;
    try { rec.abort(); } catch { /* noop */ }
  }
}

export function isListening() { return !!activeRec; }

// ---------- Text to speech ----------

let muted = false;
export function setMuted(v) { muted = !!v; if (muted) cancelSpeech(); }
export function isMuted() { return muted; }

let voicesPromise = null;
function loadVoices() {
  if (!support.speak) return Promise.resolve([]);
  const synth = window.speechSynthesis;
  const now = synth.getVoices();
  if (now && now.length) return Promise.resolve(now); // always fresh once the list is ready
  if (voicesPromise) return voicesPromise;
  voicesPromise = new Promise((resolve) => {
    const finish = () => { voicesPromise = null; resolve(synth.getVoices() || []); }; // never cache an empty list
    const t = setTimeout(finish, 4000);
    synth.addEventListener('voiceschanged', () => { clearTimeout(t); finish(); }, { once: true });
  });
  return voicesPromise;
}

const norm = (l) => String(l || '').replace('_', '-').toLowerCase();

function pickVoice(voices, lang) {
  const want = norm(lang);
  const base = want.split('-')[0];
  const exact = voices.filter((v) => norm(v.lang) === want);
  return exact.find((v) => /google/i.test(v.name)) || exact[0] ||
    voices.find((v) => norm(v.lang).startsWith(base + '-')) || null;
}

/** True if a voice for this language (e.g. "hi-IN") is installed. */
export async function hasVoice(lang) {
  const voices = await loadVoices();
  return !!pickVoice(voices, lang);
}

/**
 * Speak text. Resolves when finished, on error, or after a safety timeout.
 * Never rejects, so TTS problems cannot block the flow.
 */
export async function speak(text, lang = 'hi-IN') {
  if (!text || muted || !support.speak) return;
  try {
    const synth = window.speechSynthesis;
    const voices = await loadVoices();
    const voice = pickVoice(voices, lang) || pickVoice(voices, 'en-IN');
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    if (voice) { u.voice = voice; u.lang = voice.lang; } else { u.lang = lang; }
    u.rate = 0.95;
    await new Promise((resolve) => {
      const safety = setTimeout(resolve, 3000 + text.length * 120);
      const done = () => { clearTimeout(safety); resolve(); };
      u.onend = done;
      u.onerror = done;
      synth.speak(u);
      // Chrome sometimes leaves the queue paused.
      if (synth.paused) synth.resume();
    });
  } catch {
    /* swallow — speech output is a nice-to-have */
  }
}

export function cancelSpeech() {
  if (support.speak) { try { window.speechSynthesis.cancel(); } catch { /* noop */ } }
}
