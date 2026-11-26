// The world: a seeded valley, a little propeller plane, a line of rings, weather and
// particles. Pure simulation — the renderer only reads this state, and shots.js can
// step it forward with an autopilot to stage deterministic screenshots.
//
// Scoring, all constants from config.js: a ring pays RING.score plus a growing combo
// bonus (RING.comboBonusPerStep per chain step), a near miss pays RING.nearScore and
// breaks the combo, a clean miss just breaks it, and clearing a valley converts the
// time left at TIME_BONUS_PER_SEC points per second. The world also counts misses
// (ringsMissed) so the end screens can report the whole run honestly.

import { LEVELS, PLANE, RING, TIME_BONUS_PER_SEC, VALLEY } from './config.js';
import { clamp, mulberry32, noise1d, range } from './random.js';

export const EVENT_RING = 1;
export const EVENT_NEAR = 2;
export const EVENT_CRASH = 4;
export const EVENT_CLEAR = 8;
export const EVENT_TIMEOUT = 16;
export const EVENT_STALL = 32; // set on steps flown below stall speed

const KT_TO_MS = 0.514444;

/** Height of the ground at (x, z), metres. Flat valley floor, ridges rising each side. */
export function makeTerrain(seed) {
  const ridgeNoise = noise1d(seed * 7 + 11, 420);
  const ridgeNoise2 = noise1d(seed * 13 + 5, 130);
  return function terrainHeight(x, z) {
    const ax = Math.abs(x);
    if (ax <= VALLEY.ridgeBase) return 0;
    const t = Math.min(1, (ax - VALLEY.ridgeBase) / (VALLEY.ridgeTop - VALLEY.ridgeBase));
    const shape = Math.pow(t, 1.55);
    const ridge = 560 * (0.72 + 0.38 * ridgeNoise(z) + 0.16 * ridgeNoise2(z));
    return shape * ridge + t * 26 * ridgeNoise2(x * 0.4 + z * 0.6);
  };
}

/** The river's centre line wanders down the valley floor. */
export function makeRiver(seed) {
  const n = noise1d(seed * 3 + 29, 700);
  return (z) => n(z) * 95;
}

export function createWorld() {
  const world = {
    levelIndex: 0,
    level: LEVELS[0],
    seed: 1,
    terrainHeight: makeTerrain(1),
    riverX: makeRiver(1),
    rings: [],
    trees: [],
    houses: [],
    clouds: [],
    particles: [],
    airfield: { x: 138, z0: 170, z1: 900, width: 38 },
    courseLength: 4000,
    lastRingZ: 0, // z of the final ring; the clear line is 260 m past it
    time: 0,
    timeLeft: LEVELS[0].timeLimit,
    score: 0,
    combo: 0,
    bestCombo: 0,
    ringsHit: 0,
    ringsMissed: 0,
    nextRing: 0,
    over: null, // null | 'crash' | 'time'
    cleared: false,
    windGust: 0,
    plane: null,
  };
  const gustNoise = noise1d(991, 3.1);
  const turbNoise = noise1d(517, 1.7);

  function resetPlane() {
    world.plane = {
      x: 0,
      y: PLANE.startY,
      z: 0,
      headingDeg: 0,
      bankDeg: 0,
      pitch: 0,
      speedKt: PLANE.startSpeedKt,
      propPhase: 0,
    };
  }

  world.reset = function reset(levelIndex, seed, keepScore) {
    world.levelIndex = levelIndex;
    world.level = LEVELS[levelIndex];
    world.seed = seed;
    world.terrainHeight = makeTerrain(seed + levelIndex * 101);
    world.riverX = makeRiver(seed + levelIndex * 101);
    if (!keepScore) world.score = 0;
    world.combo = 0;
    world.bestCombo = 0;
    world.ringsHit = 0;
    world.ringsMissed = 0;
    world.nextRing = 0;
    world.time = 0;
    world.timeLeft = world.level.timeLimit;
    world.over = null;
    world.cleared = false;
    world.particles = [];
    resetPlane();

    const rng = mulberry32(seed * 1000 + levelIndex * 77 + 5);
    world.rings = [];
    let z = 640;
    let x = range(rng, -60, 60);
    for (let i = 0; i < world.level.rings; i += 1) {
      const y = range(rng, 48, 168);
      world.rings.push({ x, y, z, state: i === 0 ? 'next' : 'pending' });
      z += range(rng, 350, 540);
      x = clamp(x + range(rng, -190, 190), -165, 165);
    }
    world.courseLength = z + 500;
    world.lastRingZ = world.rings.length > 0 ? world.rings[world.rings.length - 1].z : 0;

    world.trees = [];
    const treeRng = mulberry32(seed * 31 + levelIndex * 7 + 2);
    for (let tz = 60; tz < world.courseLength; tz += range(treeRng, 34, 80)) {
      const side = treeRng() < 0.5 ? -1 : 1;
      const tx = side * range(treeRng, 44, VALLEY.halfWidth - 12);
      if (Math.abs(tx - world.riverX(tz)) < 30) continue;
      if (Math.abs(tx - world.airfield.x) < 42 && tz > world.airfield.z0 - 30 && tz < world.airfield.z1 + 30) continue;
      world.trees.push({ x: tx, z: tz, s: range(treeRng, 0.7, 1.5), hue: treeRng() });
    }
    world.houses = [];
    const houseRng = mulberry32(seed * 17 + levelIndex * 3 + 9);
    for (let i = 0; i < 9; i += 1) {
      world.houses.push({
        x: range(houseRng, -205, -70),
        z: range(houseRng, 130, 620),
        w: range(houseRng, 13, 22),
        h: range(houseRng, 7, 12),
        tone: houseRng(),
      });
    }
    for (let i = 0; i < 4; i += 1) {
      world.houses.push({
        x: range(houseRng, 60, 200),
        z: range(houseRng, 1000, 1800),
        w: range(houseRng, 13, 20),
        h: range(houseRng, 7, 11),
        tone: houseRng(),
      });
    }
    world.clouds = [];
    const cloudRng = mulberry32(seed * 53 + levelIndex * 19 + 4);
    for (let i = 0; i < 30; i += 1) {
      world.clouds.push({
        x: range(cloudRng, -950, 950),
        y: range(cloudRng, 205, 340),
        z: range(cloudRng, -200, world.courseLength),
        s: range(cloudRng, 46, 120),
        a: range(cloudRng, 0.35, 0.8),
      });
    }
  };

  function burst(x, y, z, colour, count, spread) {
    for (let i = 0; i < count; i += 1) {
      const a = (i / count) * Math.PI * 2;
      world.particles.push({
        x,
        y,
        z,
        vx: Math.cos(a) * spread * (0.4 + Math.random() * 0.6),
        vy: Math.sin(a) * spread * (0.4 + Math.random() * 0.6),
        vz: range(Math.random, -4, 4),
        life: 0,
        maxLife: range(Math.random, 0.5, 0.95),
        size: range(Math.random, 2.2, 4.6),
        colour,
      });
    }
  }

  /** Advance one fixed step. control: {steerX, steerY, throttle} each -1..1. Returns event bits. */
  world.step = function step(dt, control) {
    let events = 0;
    if (world.over !== null || world.cleared) return events;
    const p = world.plane;
    const level = world.level;
    world.time += dt;

    // Bank toward the command, heading follows the bank.
    const targetBank = control.steerX * PLANE.bankMaxDeg;
    const bankDelta = PLANE.bankRateDeg * dt;
    p.bankDeg += clamp(targetBank - p.bankDeg, -bankDelta, bankDelta);
    p.headingDeg += (p.bankDeg / PLANE.bankMaxDeg) * PLANE.turnRateAtFullBank * dt;
    if (p.headingDeg > 180) p.headingDeg -= 360;
    if (p.headingDeg < -180) p.headingDeg += 360;

    // Pitch command, smoothed; climb authority grows with airspeed.
    p.pitch += (control.steerY - p.pitch) * Math.min(1, dt * 6);
    const authority = clamp(p.speedKt / 115, 0.35, 1.15);

    // Throttle changes speed; climbing bleeds it, diving feeds it.
    p.speedKt += control.throttle * PLANE.throttleRateKt * dt;
    p.speedKt -= p.pitch * 7.5 * dt;
    p.speedKt = clamp(p.speedKt, PLANE.minSpeedKt, PLANE.maxSpeedKt);

    const speedMS = p.speedKt * KT_TO_MS;
    const headingRad = (p.headingDeg * Math.PI) / 180;
    world.windGust = level.wind > 0 ? gustNoise(world.time) * level.wind : 0;
    const turb = level.rain > 0 ? turbNoise(world.time) * 2.4 : 0;

    p.x += (Math.sin(headingRad) * speedMS + world.windGust) * dt;
    p.z += Math.cos(headingRad) * speedMS * dt;
    let vy = p.pitch * PLANE.climbAtFullPitch * authority + turb * dt * 8;
    if (p.speedKt < PLANE.stallKt) {
      vy -= PLANE.sinkAtStall * (1 - p.speedKt / PLANE.stallKt);
      events |= EVENT_STALL;
    }
    p.y += vy * dt;
    if (p.y > PLANE.ceilingY) p.y = PLANE.ceilingY;
    p.propPhase += dt * (14 + p.speedKt * 0.16);

    // Timer.
    world.timeLeft -= dt;
    if (world.timeLeft <= 0) {
      world.timeLeft = 0;
      world.over = 'time';
      return EVENT_TIMEOUT;
    }

    // Rings: resolve the next ring when the plane's z crosses its plane.
    const ring = world.rings[world.nextRing];
    if (ring && p.z >= ring.z) {
      const d = Math.hypot(p.x - ring.x, p.y - ring.y);
      if (d <= RING.radiusM) {
        ring.state = 'hit';
        world.ringsHit += 1;
        world.combo += 1;
        world.bestCombo = Math.max(world.bestCombo, world.combo);
        world.score += RING.score + (world.combo - 1) * RING.comboBonusPerStep;
        burst(ring.x, ring.y, ring.z, '#ffd34d', 22, 15);
        events |= EVENT_RING;
      } else if (d <= RING.radiusM + RING.nearMissM) {
        ring.state = 'missed';
        world.ringsMissed += 1;
        world.score += RING.nearScore;
        world.combo = 0;
        burst(ring.x, ring.y, ring.z, '#9fd8e8', 8, 9); // a faint graze of spray off the rim
        events |= EVENT_NEAR;
      } else {
        ring.state = 'missed';
        world.ringsMissed += 1;
        world.combo = 0;
      }
      world.nextRing += 1;
      if (world.rings[world.nextRing]) world.rings[world.nextRing].state = 'next';
    }

    // Level clear: every ring resolved and the plane 260 m past the last one.
    // (Checked against lastRingZ, not the just-resolved ring: on later steps there
    // is no "next" ring left to read, which is exactly when the plane crosses it.)
    if (world.nextRing >= world.rings.length && p.z > world.lastRingZ + 260) {
      world.cleared = true;
      world.score += Math.round(world.timeLeft) * TIME_BONUS_PER_SEC;
      events |= EVENT_CLEAR;
      return events;
    }

    // Terrain collision.
    const ground = world.terrainHeight(p.x, p.z);
    if (p.y - PLANE.radiusM < ground || p.y < 5) {
      world.over = 'crash';
      burst(p.x, Math.max(p.y, ground + 4), p.z, '#ff9a3d', 30, 17);
      events |= EVENT_CRASH;
      return events;
    }

    // Particles.
    for (let i = world.particles.length - 1; i >= 0; i -= 1) {
      const pt = world.particles[i];
      pt.life += dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.z += pt.vz * dt;
      pt.vy -= 6 * dt;
      if (pt.life >= pt.maxLife) world.particles.splice(i, 1);
    }
    return events;
  };

  world.reset(0, 1, false);
  return world;
}
