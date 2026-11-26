// Skyvale Ring Run — shared constants: field geometry, the plane, scoring and the
// three levels. Everything the world, the renderer and the end screens agree on lives
// here so they can never drift apart: if a number shapes the game, it is named here
// exactly once and imported everywhere else.

export const VIEW = { width: 1280, height: 720 };

/** Fixed simulation step, seconds. The world never advances by a frame's real length. */
export const STEP = 1 / 60;

/** Valley geometry, metres. The valley runs along +z; x is lateral, y is altitude. */
export const VALLEY = {
  halfWidth: 250, // flat floor from -250..250
  ridgeBase: 250, // ridges start rising here
  ridgeTop: 1400, // ridges are fully mountain by here
  drawDistance: 2600, // fog swallows everything past this
  floorY: 0,
};

export const PLANE = {
  startY: 90,
  startSpeedKt: 118,
  minSpeedKt: 55,
  maxSpeedKt: 235,
  stallKt: 72,
  ceilingY: 395, // hard altitude ceiling, metres — the valley air is thin up there
  throttleRateKt: 55, // per second at full throttle command
  bankMaxDeg: 58,
  bankRateDeg: 150, // per second toward the commanded bank
  turnRateAtFullBank: 26, // degrees of heading per second
  climbAtFullPitch: 21, // metres per second
  sinkAtStall: 13, // extra metres per second lost while stalled
  radiusM: 7, // collision bubble around the plane
};

export const RING = {
  radiusM: 30,
  score: 100,
  comboBonusPerStep: 15, // each chained ring in a combo pays this much more than the last
  nearMissM: 16, // passing within ring radius + this, but outside, still pays a little
  nearScore: 25,
};

/** Points per second of clock left when a valley is cleared. */
export const TIME_BONUS_PER_SEC = 2;

/** Cruise speed the screenshot autopilot aims for, knots. */
export const AUTOPILOT_CRUISE_KT = 126;

/** One level: palette, weather, rings. Sky colours are [top, horizon, far glow]. */
export const LEVELS = [
  {
    name: 'Dawn Valley',
    sub: 'Level 1 — first light, calm air',
    rings: 10,
    timeLimit: 170,
    wind: 0,
    rain: 0,
    sky: ['#2c4a7c', '#e8a56b', '#ffd9a0'],
    sun: { x: 0.72, y: 0.30, colour: '#ffdf9e' },
    ridgeFar: '#5a6b96',
    ridgeNear: '#3d5a43',
    floor: '#4a7a48',
    floorAlt: '#41703f',
    river: '#7fb6c9',
    fog: '#e9b98a',
  },
  {
    name: 'Noon Peaks',
    sub: 'Level 2 — high sun, gusty crosswind',
    rings: 12,
    timeLimit: 185,
    wind: 5.5,
    rain: 0,
    sky: ['#2f6fb4', '#a8d4f0', '#eaf7ff'],
    sun: { x: 0.5, y: 0.14, colour: '#fff6d8' },
    ridgeFar: '#7d90b8',
    ridgeNear: '#4a6b52',
    floor: '#57985c',
    floorAlt: '#4c8a50',
    river: '#8fd0e8',
    fog: '#cfe8f7',
  },
  {
    name: 'Storm Dusk',
    sub: 'Level 3 — rain front, strong gusts',
    rings: 14,
    timeLimit: 200,
    wind: 10,
    rain: 1,
    sky: ['#232c44', '#6b5878', '#c97e5a'],
    sun: { x: 0.24, y: 0.34, colour: '#e8a37c' },
    ridgeFar: '#454f6e',
    ridgeNear: '#2f4238',
    floor: '#3c6b45',
    floorAlt: '#356040',
    river: '#5f93a8',
    fog: '#8a7390',
  },
];

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';
export const SCREEN_CLEAR = 'clear';
export const SCREEN_WIN = 'win';
