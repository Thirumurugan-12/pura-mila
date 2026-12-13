// live.js — browser side of "Talk live": mic -> 16 kHz PCM -> /api/live WebSocket -> 24 kHz PCM playback.
// The server relays to Gemini Live on Vertex AI; verdicts arrive as {type:'result'} from our own rules.

const IN_RATE = 16000;
const OUT_RATE = 24000;

// Collects mic samples on the audio thread and posts ~40 ms Float32 chunks to the page.
const WORKLET = `
class Tap extends AudioWorkletProcessor {
  constructor() { super(); this.buf = []; this.n = 0; }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (ch) {
      this.buf.push(new Float32Array(ch)); this.n += ch.length;
      if (this.n >= sampleRate * 0.04) {
        const out = new Float32Array(this.n); let o = 0;
        for (const b of this.buf) { out.set(b, o); o += b.length; }
        this.port.postMessage(out, [out.buffer]); this.buf = []; this.n = 0;
      }
    }
    return true;
  }
}
registerProcessor('pm-tap', Tap);`;

/** Float32 at `from` Hz -> Int16 PCM at 16 kHz (simple averaging downsampler). */
export function toPcm16(input, from) {
  const ratio = from / IN_RATE;
  const len = Math.floor(input.length / ratio);
  const out = new Int16Array(len);
  for (let i = 0; i < len; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(input.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    for (let j = start; j < end; j++) sum += input[j];
    const v = Math.max(-1, Math.min(1, sum / Math.max(1, end - start)));
    out[i] = v < 0 ? v * 0x8000 : v * 0x7fff;
  }
  return out;
}

export const liveSupported = () =>
  typeof WebSocket !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof AudioWorkletNode !== 'undefined';

/**
 * Starts a live session. Callbacks: onStatus(state) with 'connecting'|'listening'|'speaking'|'ended'|'error',
 * onHeard(text), onSaid(text), onResult({check, input}). Returns { stop }.
 */
export async function startLive({ lang, state, cardType = null, members = null, onStatus, onHeard, onSaid, onResult, onSigns = () => {}, onSaved = () => {} }) {
  onStatus('connecting');
  const mic = await navigator.mediaDevices.getUserMedia({
    audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
  });
  const inCtx = new AudioContext();
  const outCtx = new AudioContext({ sampleRate: OUT_RATE });
  const url = new URL(`/api/live?lang=${encodeURIComponent(lang)}&state=${encodeURIComponent(state)}${cardType ? `&card=${encodeURIComponent(cardType)}` : ''}${cardType === 'PHH' && members ? `&members=${encodeURIComponent(members)}` : ''}`, location.href);
  url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
  const ws = new WebSocket(url);
  ws.binaryType = 'arraybuffer';

  let playAt = 0;
  const playing = new Set();
  let stopped = false;
  let node = null;
  let src = null;

  const stopPlayback = () => {
    for (const s of playing) { try { s.stop(); } catch { /* ended */ } }
    playing.clear();
    playAt = 0;
  };
  const stop = () => {
    if (stopped) return;
    stopped = true;
    stopPlayback();
    try { if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'stop' })); ws.close(); } catch { /* closed */ }
    try { node?.disconnect(); src?.disconnect(); } catch { /* noop */ }
    for (const t of mic.getTracks()) t.stop();
    inCtx.close().catch(() => {});
    outCtx.close().catch(() => {});
    onStatus('ended');
  };

  const play = (buf) => {
    const pcm = new Int16Array(buf);
    if (!pcm.length) return;
    const audio = outCtx.createBuffer(1, pcm.length, OUT_RATE);
    const ch = audio.getChannelData(0);
    for (let i = 0; i < pcm.length; i++) ch[i] = pcm[i] / 0x8000;
    const s = outCtx.createBufferSource();
    s.buffer = audio;
    s.connect(outCtx.destination);
    playAt = Math.max(playAt, outCtx.currentTime + 0.03);
    s.start(playAt);
    playAt += audio.duration;
    playing.add(s);
    s.onended = () => { playing.delete(s); if (!playing.size && !stopped) onStatus('listening'); };
    onStatus('speaking');
  };

  ws.onmessage = (e) => {
    if (e.data instanceof ArrayBuffer) { play(e.data); return; }
    let m;
    try { m = JSON.parse(e.data); } catch { return; }
    if (m.type === 'ready') onStatus('listening');
    else if (m.type === 'heard') onHeard(m.text);
    else if (m.type === 'said') onSaid(m.text);
    else if (m.type === 'interrupted') stopPlayback();
    else if (m.type === 'result') onResult(m);
    else if (m.type === 'signs') onSigns(m);
    else if (m.type === 'saved') onSaved(m);
    else if (m.type === 'error') { onStatus('error'); stop(); }
    else if (m.type === 'end') stop();
  };
  ws.onerror = () => { if (!stopped) { onStatus('error'); stop(); } };
  ws.onclose = () => { if (!stopped) stop(); };

  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', () => reject(new Error('live socket failed')), { once: true });
  }).catch((err) => { stop(); throw err; });

  await inCtx.audioWorklet.addModule(URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' })));
  src = inCtx.createMediaStreamSource(mic);
  node = new AudioWorkletNode(inCtx, 'pm-tap');
  node.port.onmessage = (e) => {
    if (stopped || ws.readyState !== WebSocket.OPEN) return;
    ws.send(toPcm16(e.data, inCtx.sampleRate).buffer);
  };
  src.connect(node);
  return { stop };
}
