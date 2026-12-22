// Tidegate Kart GP — generated WebAudio: engine, effects, a sunny loop.
// Everything is synthesised; no audio files, no network. Silent until the
// first user gesture, M toggles mute.

let ctx = null, master = null, engineOsc = null, engineGain = null;
let muted = false, musicTimer = 0, step = 0;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
    engineOsc = ctx.createOscillator(); engineOsc.type = 'sawtooth';
    const filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 900;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(filt); filt.connect(engineGain); engineGain.connect(master);
    engineOsc.start();
  } catch { ctx = null; }
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
export const isMuted = () => muted;

function tone(freq, dur, type = 'square', vol = 0.16, slide = 0, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.02);
}

function noise(dur, vol = 0.2, freq = 1200) {
  if (!ctx || muted) return;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
  const g = ctx.createGain(); g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(master); src.start();
}

export const sfx = {
  count: (go) => tone(go ? 880 : 440, go ? 0.5 : 0.18, 'square', 0.2),
  pickup: () => { tone(660, 0.1, 'square', 0.14); tone(990, 0.14, 'square', 0.14, 0, 0.08); },
  boost: () => noise(0.5, 0.22, 700),
  pad: () => tone(520, 0.28, 'sawtooth', 0.12, 700),
  spin: () => tone(700, 0.55, 'triangle', 0.2, -560),
  shield: () => tone(392, 0.3, 'sine', 0.2, 392),
  shieldpop: () => { noise(0.2, 0.25, 2400); tone(1180, 0.2, 'sine', 0.16, -500); },
  gate: () => { tone(196, 0.4, 'triangle', 0.22); tone(294, 0.4, 'triangle', 0.2, 0, 0.16); tone(392, 0.55, 'triangle', 0.2, 0, 0.32); },
  lap: () => { tone(784, 0.14, 'square', 0.16); tone(1046, 0.22, 'square', 0.16, 0, 0.13); },
  finish: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.34, 'square', 0.17, 0, i * 0.15)),
  click: () => tone(740, 0.06, 'square', 0.1),
};

// Engine pitch follows player speed; call every frame.
export function engine(speedRatio, racing) {
  if (!ctx || !engineOsc) return;
  const target = racing && !muted ? 0.028 + speedRatio * 0.05 : 0;
  engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
  engineOsc.frequency.setTargetAtTime(70 + speedRatio * 210, ctx.currentTime, 0.06);
}

// A breezy 8-step island loop: marimba-ish arp over a soft bass.
const ARP = [523, 659, 784, 659, 587, 740, 880, 740];
const BASS = [131, 131, 175, 196];
export function music(dt, playing) {
  if (!ctx || muted || !playing) return;
  musicTimer -= dt;
  if (musicTimer <= 0) {
    musicTimer = 0.21;
    tone(ARP[step % 8], 0.19, 'triangle', 0.055);
    if (step % 2 === 0) tone(BASS[(step / 2 | 0) % 4], 0.4, 'sine', 0.11);
    step++;
  }
}
