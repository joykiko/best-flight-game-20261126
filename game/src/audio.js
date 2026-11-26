// Procedural sound with WebAudio — no audio files, so the game stays fully offline.
// A two-oscillator engine whose pitch follows the throttle, filtered wind noise that
// rises with airspeed, and little synth voices for the ring chime, the near-miss tick,
// the stall warning, the level fanfare and the crash. Everything is created lazily on
// the first gesture, as browsers require.

export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineOsc2 = null;
  let engineGain = null;
  let windGain = null;
  let muted = false;
  let lastStallWarnAt = -10; // ctx.currentTime of the last stall beep (cooldown below)

  function ensure() {
    if (ctx !== null) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();

    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc2 = ctx.createOscillator();
    engineOsc2.type = 'square';
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter);
    engineOsc2.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(ctx.destination);
    engineOsc.start();
    engineOsc2.start();

    const noiseLength = ctx.sampleRate * 1.5;
    const noiseBuffer = ctx.createBuffer(1, noiseLength, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < noiseLength; i += 1) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 640;
    windFilter.Q.value = 0.6;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    noise.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(ctx.destination);
    noise.start();
    return true;
  }

  function tone(freq, at, dur, type, vol, slideTo) {
    if (ctx === null || muted) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime + at);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + at + dur);
    gain.gain.setValueAtTime(0, ctx.currentTime + at);
    gain.gain.linearRampToValueAtTime(vol, ctx.currentTime + at + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime + at);
    osc.stop(ctx.currentTime + at + dur + 0.05);
  }

  return {
    get muted() {
      return muted;
    },
    /** Start (or resume) the engine loop. Safe to call on every gesture. */
    start() {
      if (!ensure()) return;
      if (ctx.state === 'suspended') ctx.resume();
    },
    toggleMute() {
      muted = !muted;
      if (engineGain) engineGain.gain.value = 0;
      if (windGain) windGain.gain.value = 0;
      return muted;
    },
    /** Feed the engine and wind each frame: throttle 0..1, speedKt, flying bool. */
    update(throttle01, speedKt, flying) {
      if (ctx === null || muted) return;
      const rpm = 42 + throttle01 * 46 + speedKt * 0.055;
      engineOsc.frequency.value = rpm;
      engineOsc2.frequency.value = rpm * 1.5 + 3;
      engineGain.gain.value = flying ? 0.028 + throttle01 * 0.03 : 0;
      windGain.gain.value = flying ? Math.min(0.05, Math.max(0, (speedKt - 60) / 2600)) : 0;
    },
    ring(combo) {
      const base = 660 + Math.min(combo, 8) * 40;
      tone(base, 0, 0.16, 'sine', 0.16);
      tone(base * 1.5, 0.07, 0.22, 'sine', 0.14);
    },
    nearMiss() {
      tone(1180, 0, 0.07, 'triangle', 0.08);
    },
    /** Two short beeps, at most once a second — the audible half of the STALL warning. */
    stallWarn() {
      if (ctx === null || muted) return;
      if (ctx.currentTime - lastStallWarnAt < 1.0) return;
      lastStallWarnAt = ctx.currentTime;
      tone(392, 0, 0.09, 'square', 0.07);
      tone(392, 0.14, 0.09, 'square', 0.07);
    },
    fanfare() {
      tone(523, 0, 0.16, 'triangle', 0.14);
      tone(659, 0.12, 0.16, 'triangle', 0.14);
      tone(784, 0.24, 0.3, 'triangle', 0.16);
    },
    crash() {
      tone(120, 0, 0.5, 'sawtooth', 0.2, 34);
      tone(64, 0.02, 0.6, 'sine', 0.24, 28);
    },
    click() {
      tone(880, 0, 0.05, 'square', 0.05);
    },
  };
}
