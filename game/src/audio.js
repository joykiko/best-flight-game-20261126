// Skyvale Ring Run — tiny WebAudio bleeps, no audio files.
// Ring chimes, the stall warble and valley-clear fanfares are all
// synthesized oscillators. Calls are rate-limited so a busy second
// of gameplay can never stack a wall of tones.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.lastPlayed = new Map();
    this.minGapMs = 90;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    }
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return false;
    try {
      this.ctx = new Ctor();
      return true;
    } catch {
      return false;
    }
  }

  tone(name, freq, durationSec, type, gainPeak, slideTo) {
    const nowMs = performance.now();
    const last = this.lastPlayed.get(name) ?? -Infinity;
    if (nowMs - last < this.minGapMs) return;
    this.lastPlayed.set(name, nowMs);
    if (!this.ensure()) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const t0 = ctx.currentTime;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + durationSec);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(gainPeak, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + durationSec);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + durationSec + 0.03);
  }

  ring(combo) {
    const step = Math.min(combo, 8);
    this.tone('ring', 660 + step * 55, 0.16, 'sine', 0.16, 990 + step * 60);
  }

  miss() {
    this.tone('miss', 210, 0.14, 'square', 0.05, 150);
  }

  stall() {
    this.tone('stall', 340, 0.2, 'sawtooth', 0.07, 240);
  }

  valleyClear() {
    this.tone('clear1', 523, 0.16, 'triangle', 0.14);
    setTimeout(() => this.tone('clear2', 659, 0.16, 'triangle', 0.14), 110);
    setTimeout(() => this.tone('clear3', 784, 0.26, 'triangle', 0.16), 220);
  }

  gameComplete() {
    this.tone('win1', 523, 0.18, 'triangle', 0.15);
    setTimeout(() => this.tone('win2', 659, 0.18, 'triangle', 0.15), 130);
    setTimeout(() => this.tone('win3', 784, 0.18, 'triangle', 0.15), 260);
    setTimeout(() => this.tone('win4', 1046, 0.34, 'triangle', 0.17), 390);
  }

  click() {
    this.tone('click', 440, 0.06, 'sine', 0.08);
  }
}
