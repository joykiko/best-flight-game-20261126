// The screenshot scenes behind ?shot=start|play|storm|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by an autopilot that
// aims at the next ring, so the frame is what a short game really looks like and the
// same seed always gives the same frame. main.js also borrows the autopilot for the
// title screen's attract flight.

import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './config.js';
import { EVENT_CRASH } from './world.js';

export const STEP_S = 1 / 60;

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

/** A pilot that aims at the next ring's centre and holds a cruise speed. */
export function autopilot(world) {
  const p = world.plane;
  const ring = world.rings[world.nextRing];
  let steerX = 0;
  let steerY = 0;
  if (ring) {
    const desired = (Math.atan2(ring.x - p.x, ring.z - p.z) * 180) / Math.PI;
    let err = desired - p.headingDeg;
    if (err > 180) err -= 360;
    if (err < -180) err += 360;
    steerX = clamp(err / 22, -1, 1);
    steerY = clamp((ring.y - p.y) / 55, -1, 1);
  } else {
    steerY = clamp((110 - p.y) / 55, -1, 1);
  }
  const throttle = clamp((126 - p.speedKt) / 26, -1, 1);
  return { steerX, steerY, throttle };
}

/** A pilot who stops flying the plane: nose down, a little bank, throttle up. The end scene. */
function badPilot() {
  return {
    steerX: 0.3,
    steerY: -1,
    throttle: 0.8,
  };
}

function fly(world, seconds, pilot) {
  const steps = Math.round(seconds / STEP_S);
  for (let i = 0; i < steps; i += 1) {
    const events = world.step(STEP_S, pilot(world));
    if (events & EVENT_CRASH) break;
    if (world.cleared) break;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * start: the title over a live dawn valley. play: mid-flight on level 1, a ring ahead.
 * storm: mid-flight on level 3 in the rain. end: the game-over screen after a crash.
 */
export function stageShot(name, world, seed) {
  if (name === 'play') {
    world.reset(0, seed, false);
    fly(world, 15, autopilot);
    return { screen: world.over !== null ? SCREEN_OVER : SCREEN_PLAY };
  }
  if (name === 'storm') {
    world.reset(2, seed, false);
    fly(world, 10, autopilot);
    return { screen: world.over !== null ? SCREEN_OVER : SCREEN_PLAY };
  }
  if (name === 'end') {
    world.reset(0, seed, false);
    fly(world, 12, autopilot);
    fly(world, 20, badPilot);
    return { screen: SCREEN_OVER };
  }
  world.reset(0, seed, false);
  fly(world, 3.0, autopilot);
  return { screen: SCREEN_TITLE };
}
