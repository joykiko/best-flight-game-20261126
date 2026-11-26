// Skyvale Ring Run — world model: valleys, rings, plane physics and
// scoring. No drawing and no DOM here; render.js reads this state.

import { PLANE, RING, SCORING, SEED, VALLEYS } from './config.js';
import { mulberry32, rngRange, waveNoise } from './random.js';

export function buildRings(valleyIndex) {
  const spec = VALLEYS[valleyIndex];
  const rng = mulberry32(SEED * 1000 + valleyIndex * 77 + 13);
  const rings = [];
  let dist = RING.firstAt;
  for (let i = 0; i < spec.rings; i += 1) {
    const lateral = rngRange(rng, -RING.lateralMax, RING.lateralMax);
    const altFt = rngRange(rng, RING.altMinFt, RING.altMaxFt);
    rings.push({
      index: i,
      dist,
      lateral,
      altFt,
      state: 'pending', // pending | cleared | missed
    });
    dist += RING.spacingMin + rng() * RING.spacingVar;
  }
  return { rings, trackLength: dist + 900 };
}

export class World {
  constructor(sound) {
    this.sound = sound;
    this.mode = 'title'; // title | flying | paused | valleyClear | complete | timeUp
    this.valleyIndex = 0;
    this.totalScore = 0;
    this.totalCleared = 0;
    this.totalMissed = 0;
    this.message = '';
    this.messageT = 0;
    this.resetValley(0);
  }

  resetValley(index) {
    this.valleyIndex = index;
    const built = buildRings(index);
    this.rings = built.rings;
    this.trackLength = built.trackLength;
    this.nextRing = 0;
    this.combo = 0;
    this.bestCombo = 0;
    this.misses = 0;
    this.valleyScore = 0;
    this.timeLeft = VALLEYS[index].timeLimitSec;
    this.elapsed = 0;
    this.gustPhase = 0;
    this.plane = {
      dist: 0,
      lateral: 0,
      altFt: PLANE.startAltFt,
      speedKt: PLANE.cruiseKt,
      throttle: 0.62,
      pitchDeg: 0,
      bankDeg: 0,
      headingDeg: 360,
      verticalFtPerSec: 0,
      stalled: false,
      propSpin: 0,
    };
  }

  startGame() {
    this.totalScore = 0;
    this.totalCleared = 0;
    this.totalMissed = 0;
    this.resetValley(0);
    this.mode = 'flying';
  }

  nextRingInfo() {
    const ring = this.rings[this.nextRing];
    if (!ring) return null;
    return { ring, ahead: Math.max(0, ring.dist - this.plane.dist) };
  }

  ringsRemaining() {
    return this.rings.length - this.nextRing;
  }

  windAt() {
    const spec = VALLEYS[this.valleyIndex];
    if (!spec.wind) return 0;
    return waveNoise(this.gustPhase * 0.7, 1.3, 3.1) * 26 * spec.wind;
  }

  step(dt, input) {
    if (this.mode !== 'flying') return;
    const plane = this.plane;
    const spec = VALLEYS[this.valleyIndex];
    this.elapsed += dt;
    this.gustPhase += dt;
    this.timeLeft -= dt;
    if (this.messageT > 0) this.messageT -= dt;

    if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      this.mode = 'timeUp';
      this.message = 'Out of time over ' + spec.short;
      return;
    }

    // Controls: throttle integrates, stick sets pitch and bank targets.
    plane.throttle = clamp01(plane.throttle + input.throttleAxis() * PLANE.throttleRate * dt);
    const pitchTarget = input.pitchAxis() * 18;
    const bankTarget = input.bankAxis() * 52;
    plane.pitchDeg = approach(plane.pitchDeg, pitchTarget, PLANE.pitchRateDeg * dt);
    plane.bankDeg = approach(plane.bankDeg, bankTarget, PLANE.bankRateDeg * dt);

    // Heading follows bank; lateral drift follows heading offset.
    const turn = (plane.bankDeg / 52) * PLANE.turnRateAtFullBank * dt;
    plane.headingDeg = wrapHeading(plane.headingDeg + turn);
    const headingOffset = signedHeadingOffset(plane.headingDeg);
    plane.lateral += headingOffset * 1.9 * dt * (plane.speedKt / 100);
    plane.lateral += this.windAt() * dt * 0.6;
    plane.lateral = clamp(plane.lateral, -260, 260);

    // Speed: throttle pushes, drag and climb bleed, dives gain.
    const climbLoad = Math.sin(rad(plane.pitchDeg)) * 14;
    plane.speedKt += (plane.throttle * PLANE.accelKtPerSec - PLANE.dragKtPerSec - climbLoad) * dt;
    plane.speedKt = clamp(plane.speedKt, PLANE.minSpeedKt, PLANE.maxSpeedKt);

    // Vertical: pitch climbs, gravity sinks, a stall sinks much faster.
    plane.stalled = plane.speedKt < PLANE.stallKt;
    let vertical = plane.pitchDeg * PLANE.climbPerPitch - PLANE.sinkBaseFtPerSec;
    if (plane.stalled) {
      vertical -= 120;
      if (this.sound) this.sound.stall();
    }
    plane.verticalFtPerSec = vertical;
    plane.altFt = clamp(plane.altFt + vertical * dt, PLANE.minAltFt, PLANE.maxAltFt);
    if (plane.altFt <= PLANE.minAltFt + 1 && vertical < 0) {
      plane.altFt = PLANE.minAltFt;
    }

    // Forward motion and propeller.
    const forward = (plane.speedKt / 100) * PLANE.metresPerSecondAt100Kt;
    plane.dist += forward * dt;
    plane.propSpin += dt * (6 + plane.throttle * 30);

    this.resolveRings();

    if (this.nextRing >= this.rings.length || plane.dist > this.trackLength) {
      this.finishValley();
    }
  }

  resolveRings() {
    const plane = this.plane;
    while (this.nextRing < this.rings.length) {
      const ring = this.rings[this.nextRing];
      if (plane.dist < ring.dist) break;
      const lateralGap = Math.abs(plane.lateral - ring.lateral);
      const altGap = Math.abs(plane.altFt - ring.altFt);
      const gap = Math.hypot(lateralGap, altGap / 9);
      if (gap <= RING.radiusWorld) {
        ring.state = 'cleared';
        this.combo += 1;
        this.bestCombo = Math.max(this.bestCombo, this.combo);
        const gained = SCORING.ringBase + Math.min(this.combo - 1, SCORING.comboCap) * SCORING.comboStep;
        this.valleyScore += gained;
        this.totalCleared += 1;
        this.message = 'Ring +' + gained + (this.combo > 1 ? '  ·  combo x' + this.combo : '');
        this.messageT = 1.4;
        if (this.sound) this.sound.ring(this.combo);
      } else {
        ring.state = 'missed';
        this.combo = 0;
        this.misses += 1;
        this.totalMissed += 1;
        this.message = 'Missed — combo reset';
        this.messageT = 1.2;
        if (this.sound) this.sound.miss();
      }
      this.nextRing += 1;
    }
  }

  finishValley() {
    const bonus = Math.round(Math.max(0, this.timeLeft) * SCORING.valleyTimeBonusPerSec);
    this.valleyScore += bonus;
    this.timeBonus = bonus;
    this.totalScore += this.valleyScore;
    if (this.valleyIndex >= VALLEYS.length - 1) {
      this.mode = 'complete';
      if (this.sound) this.sound.gameComplete();
    } else {
      this.mode = 'valleyClear';
      if (this.sound) this.sound.valleyClear();
    }
  }

  advanceValley() {
    this.resetValley(this.valleyIndex + 1);
    this.mode = 'flying';
  }
}

export function rad(deg) {
  return (deg * Math.PI) / 180;
}

export function clamp(value, low, high) {
  if (value < low) return low;
  if (value > high) return high;
  return value;
}

export function clamp01(value) {
  return clamp(value, 0, 1);
}

export function approach(value, target, maxStep) {
  if (value < target) return Math.min(target, value + maxStep);
  if (value > target) return Math.max(target, value - maxStep);
  return value;
}

export function wrapHeading(deg) {
  let out = deg % 360;
  if (out <= 0) out += 360;
  return out;
}

export function signedHeadingOffset(headingDeg) {
  // 360 is straight down the valley; offset is -30..30 for the drift model.
  let rel = headingDeg - 360;
  if (rel > 180) rel -= 360;
  if (rel < -180) rel += 360;
  return clamp(rel, -34, 34);
}
