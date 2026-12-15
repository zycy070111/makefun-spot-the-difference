// Synthesised sound only: no audio files, no network. A tiny WebAudio
// instrument — a found difference chimes up a pentatonic step, a wrong
// guess thuds, and clearing a scene plays a small harp figure.
let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, at, dur, type = 'sine', gain = 0.12) {
  const ac = ensure();
  if (!ac || muted) return;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  const t0 = ac.currentTime + at;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66];

export const sfx = {
  found(step) {
    const base = SCALE[Math.min(step, SCALE.length - 1)];
    tone(base, 0, 0.35, 'sine', 0.14);
    tone(base * 1.5, 0.07, 0.4, 'triangle', 0.08);
  },
  wrong() { tone(146.83, 0, 0.22, 'triangle', 0.12); tone(138.59, 0.05, 0.25, 'sine', 0.1); },
  hint() { tone(1318.5, 0, 0.3, 'sine', 0.07); tone(1567.98, 0.12, 0.35, 'sine', 0.06); },
  click() { tone(740, 0, 0.08, 'triangle', 0.05); },
  clear() {
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => tone(f, i * 0.11, 0.55, 'triangle', 0.11));
    tone(261.63, 0, 0.9, 'sine', 0.07);
  },
};
