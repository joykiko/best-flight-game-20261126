// A tiny seeded random source (mulberry32) plus the small numeric helpers the game
// shares. The world is built from a seed so a given seed always raises the same valley,
// the same rings and the same weather — screenshots and replays are deterministic,
// and the autopilot in shots.js flies a course that exists.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Random in [min, max) from a mulberry32 stream (or any () => 0..1 source). */
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

/** Random integer in [min, max] inclusive. */
export function rangeInt(rng, min, max) {
  return Math.floor(range(rng, min, max + 1));
}

/** Clamp v into [lo, hi]. The one clamp the whole game uses. */
export function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

/** Shortest signed angular difference a-b in degrees, in (-180, 180]. */
export function angleDeltaDeg(a, b) {
  let d = (a - b) % 360;
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return d;
}

/** Smooth 1-D value noise from a seeded stream: control points every `step` metres, cosine blend. */
export function noise1d(seed, step) {
  const rng = mulberry32(seed);
  const points = [];
  for (let i = 0; i < 64; i += 1) points.push(rng() * 2 - 1);
  return function at(x) {
    const pos = x / step;
    const i = Math.floor(pos);
    const f = pos - i;
    const a = points[((i % 64) + 64) % 64];
    const b = points[(((i + 1) % 64) + 64) % 64];
    const blend = 0.5 - 0.5 * Math.cos(f * Math.PI);
    return a + (b - a) * blend;
  };
}
