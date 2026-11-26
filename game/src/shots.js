// Skyvale Ring Run — deterministic screenshot scenes.
// ?shot=start|play|storm|end parks the game in a composed scene so
// the maker's screenshots are real renders of the game's own code,
// identical on every run (layouts come from the seeded RNG).

import { VALLEYS } from './config.js';

export function shotNameFromQuery(search) {
  const params = new URLSearchParams(search);
  const name = params.get('shot');
  if (name === 'start' || name === 'play' || name === 'storm' || name === 'end') return name;
  return null;
}

function parkAtRing(world, ringIndex, backMetres, lateralFrac, altOffsetFt) {
  const ring = world.rings[ringIndex];
  if (!ring) return;
  world.plane.dist = Math.max(0, ring.dist - backMetres);
  world.plane.lateral = ring.lateral * lateralFrac;
  world.plane.altFt = ring.altFt + altOffsetFt;
  // Rings before the camera count as already flown in the scene.
  for (let i = 0; i < ringIndex; i += 1) world.rings[i].state = 'cleared';
  world.nextRing = ringIndex;
}

export function setupShot(world, name) {
  if (name === 'start') {
    world.resetValley(0);
    world.mode = 'title';
    world.plane.dist = 260;
    world.plane.altFt = 2500;
    return;
  }
  if (name === 'play') {
    world.resetValley(0);
    world.mode = 'flying';
    parkAtRing(world, 2, 620, 0.72, -160);
    world.plane.speedKt = 118;
    world.plane.throttle = 0.74;
    world.plane.bankDeg = -14;
    world.plane.pitchDeg = 4;
    world.combo = 2;
    world.valleyScore = 290;
    world.timeLeft = VALLEYS[0].timeLimitSec - 38;
    world.message = 'Ring +145  ·  combo x2';
    world.messageT = 5;
    return;
  }
  if (name === 'storm') {
    world.resetValley(2);
    world.mode = 'flying';
    parkAtRing(world, 5, 560, 0.6, -120);
    world.plane.speedKt = 126;
    world.plane.throttle = 0.82;
    world.plane.bankDeg = 17;
    world.plane.pitchDeg = 2;
    world.plane.headingDeg = 12;
    world.combo = 4;
    world.valleyScore = 760;
    world.totalScore = 1980;
    world.timeLeft = VALLEYS[2].timeLimitSec - 84;
    world.message = 'Ring +195  ·  combo x4';
    world.messageT = 5;
    return;
  }
  // end: the completion card over the last valley.
  world.resetValley(2);
  parkAtRing(world, 13, 420, 0.85, -80);
  for (const ring of world.rings) ring.state = 'cleared';
  world.nextRing = world.rings.length;
  world.totalCleared = 34;
  world.totalMissed = 2;
  world.bestCombo = 9;
  world.valleyScore = 2410;
  world.totalScore = 5310;
  world.mode = 'complete';
}
