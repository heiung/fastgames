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
