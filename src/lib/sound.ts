import { getSfxMuted } from './session';

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (getSfxMuted()) return null;
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctor) audioCtx = new Ctor();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playTone(freq: number, duration = 0.08, type: OscillatorType = 'sine', gainVal = 0.07) {
  try {
    const ctx = getCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(gainVal, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch {
    // Ignore audio errors
  }
}

export function playMoveSfx() {
  playTone(520, 0.06, 'triangle', 0.08);
}

export function playPebbleSfx(stepIndex = 0) {
  const freq = 390 + (stepIndex % 8) * 24;
  playTone(freq, 0.045, 'sine', 0.075);
  playTone(freq * 1.48, 0.025, 'triangle', 0.035);
}

export function playCaptureSfx(heavy = false) {
  if (heavy) {
    playTone(320, 0.08, 'triangle', 0.09);
    setTimeout(() => playTone(560, 0.09, 'triangle', 0.085), 55);
    setTimeout(() => playTone(740, 0.14, 'sine', 0.08), 115);
  } else {
    playTone(440, 0.06, 'triangle', 0.08);
    setTimeout(() => playTone(620, 0.08, 'sine', 0.07), 50);
  }
}

export function playDiscDropSfx() {
  playTone(310, 0.07, 'triangle', 0.085);
  setTimeout(() => playTone(440, 0.055, 'triangle', 0.065), 95);
  setTimeout(() => playTone(510, 0.04, 'sine', 0.045), 165);
}

export function playFlipTickSfx(stepIndex = 0) {
  const freq = 540 + (stepIndex % 6) * 35;
  playTone(freq, 0.038, 'triangle', 0.065);
}

export function playStoneSnapSfx() {
  try {
    const ctx = getCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(320, ctx.currentTime + 0.038);
    gain.gain.setValueAtTime(0.095, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.042);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.045);
  } catch {
    // Ignore audio errors
  }
}

export function playCardSfx() {
  try {
    const ctx = getCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(620, ctx.currentTime + 0.05);
    gain.gain.setValueAtTime(0.065, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.055);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.06);
  } catch {
    // Ignore audio errors
  }
}

export function playExplosionSfx() {
  try {
    const ctx = getCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(42, ctx.currentTime + 0.28);
    gain.gain.setValueAtTime(0.11, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.31);
  } catch {
    // Ignore audio errors
  }
}

export function playSplashSfx() {
  try {
    const ctx = getCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(260, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(135, ctx.currentTime + 0.11);
    gain.gain.setValueAtTime(0.075, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.125);
  } catch {
    // Ignore audio errors
  }
}

export function playCheckAlertSfx() {
  playTone(660, 0.08, 'triangle', 0.085);
  setTimeout(() => playTone(520, 0.11, 'triangle', 0.085), 90);
}

export function playDiceSfx() {
  playTone(280, 0.05, 'square', 0.04);
  setTimeout(() => playTone(380, 0.06, 'square', 0.04), 60);
  setTimeout(() => playTone(490, 0.08, 'triangle', 0.05), 120);
}

export function playWinSfx() {
  playTone(523.25, 0.12, 'triangle', 0.09);
  setTimeout(() => playTone(659.25, 0.12, 'triangle', 0.09), 110);
  setTimeout(() => playTone(783.99, 0.22, 'triangle', 0.1), 220);
}

export function playLoseSfx() {
  playTone(440, 0.13, 'triangle', 0.075);
  setTimeout(() => playTone(392, 0.13, 'triangle', 0.075), 130);
  setTimeout(() => playTone(329.63, 0.24, 'sine', 0.08), 260);
}
