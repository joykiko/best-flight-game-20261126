// Skyvale Ring Run — seeded randomness.
// Ring layouts must be identical on every build and every machine, so
// the game never touches Math.random for layout: it uses mulberry32.

export function mulberry32(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function rngRange(rng, low, high) {
  return low + (high - low) * rng();
}

export function rngInt(rng, low, high) {
  return Math.floor(rngRange(rng, low, high + 1));
}

export function rngPick(rng, items) {
  return items[Math.floor(rng() * items.length) % items.length];
}

// A smooth pseudo-noise helper for wind gusts and hill silhouettes:
// sum of two sines keeps it deterministic without a table.
export function waveNoise(x, a, b) {
  return Math.sin(x * a) * 0.65 + Math.sin(x * b + 1.7) * 0.35;
}
