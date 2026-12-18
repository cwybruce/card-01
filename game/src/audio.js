// audio.js — tiny WebAudio synth for Tidebound Lanterns. No audio files:
// every sound is a few oscillators, started only after a user gesture.

let context = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

function ensureContext() {
  if (!context) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    context = new AudioCtor();
  }
  if (context.state === 'suspended') context.resume();
  return context;
}

function tone(freq, start, length, type = 'sine', gain = 0.12) {
  const ctx = ensureContext();
  if (!ctx || muted) return;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  const t0 = ctx.currentTime + start;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.015);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + length);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + length + 0.05);
}

export function playCardSound() {
  tone(620, 0, 0.12, 'triangle', 0.08);
  tone(930, 0.05, 0.1, 'triangle', 0.05);
}

export function playWinTrickSound(streak) {
  const base = 523 + Math.min(streak, 4) * 60;
  tone(base, 0, 0.18, 'sine', 0.12);
  tone(base * 1.25, 0.09, 0.18, 'sine', 0.12);
  tone(base * 1.5, 0.18, 0.28, 'sine', 0.12);
}

export function playLoseTrickSound() {
  tone(330, 0, 0.22, 'sawtooth', 0.05);
  tone(247, 0.12, 0.3, 'sawtooth', 0.05);
}

export function playClashSound() {
  tone(196, 0, 0.25, 'square', 0.06);
  tone(185, 0.08, 0.3, 'square', 0.06);
}

export function playFanfare(won) {
  const notes = won ? [523, 659, 784, 1047, 1319] : [392, 330, 262, 196];
  notes.forEach((freq, i) => tone(freq, i * 0.16, 0.42, 'triangle', 0.13));
}
