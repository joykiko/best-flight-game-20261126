// Skyvale Ring Run — every tunable number lives in this one file.
// Valleys, physics, scoring and palettes are data here so the rest of
// the game can stay focused on a single job each.

export const VIEW_WIDTH = 960;
export const VIEW_HEIGHT = 540;

export const SEED = 42;

export const PLANE = {
  minSpeedKt: 48,
  maxSpeedKt: 168,
  cruiseKt: 104,
  stallKt: 72,
  startAltFt: 2400,
  minAltFt: 620,
  maxAltFt: 5200,
  throttleRate: 0.55,
  accelKtPerSec: 26,
  dragKtPerSec: 7,
  pitchRateDeg: 46,
  bankRateDeg: 88,
  turnRateAtFullBank: 34,
  climbPerPitch: 15.5,
  sinkBaseFtPerSec: 26,
  metresPerSecondAt100Kt: 118,
};

export const SCORING = {
  ringBase: 120,
  comboStep: 25,
  comboCap: 8,
  valleyTimeBonusPerSec: 9,
  missPenalty: 0,
};

export const VALLEYS = [
  {
    id: 'dawn',
    name: 'Valley 1 — Dawn Approach',
    short: 'DAWN',
    rings: 10,
    timeLimitSec: 170,
    wind: 0,
    rain: false,
    skyTop: '#2e4a7d',
    skyMid: '#7fa6c9',
    skyLow: '#f2c48d',
    sun: '#ffd98f',
    sunX: 0.78,
    sunY: 0.2,
    farHill: '#5d7ba0',
    nearHill: '#476b52',
    ground: '#6f9a58',
    groundAlt: '#639050',
    river: '#9fd3e8',
    fog: 'rgba(242,196,141,0.16)',
  },
  {
    id: 'noon',
    name: 'Valley 2 — Noon Peaks',
    short: 'NOON PEAKS',
    rings: 12,
    timeLimitSec: 185,
    wind: 0.25,
    rain: false,
    skyTop: '#1d5fa8',
    skyMid: '#5ea9e6',
    skyLow: '#cfeef7',
    sun: '#fff3b0',
    sunX: 0.5,
    sunY: 0.12,
    farHill: '#7d94ad',
    nearHill: '#4d7057',
    ground: '#77a95e',
    groundAlt: '#6a9a52',
    river: '#a8dcf2',
    fog: 'rgba(207,238,247,0.10)',
  },
  {
    id: 'storm',
    name: 'Valley 3 — Storm Dusk',
    short: 'STORM DUSK',
    rings: 14,
    timeLimitSec: 200,
    wind: 1,
    rain: true,
    skyTop: '#141c33',
    skyMid: '#37486e',
    skyLow: '#8a6a8e',
    sun: '#d9a0b8',
    sunX: 0.24,
    sunY: 0.18,
    farHill: '#3d4a68',
    nearHill: '#2f4438',
    ground: '#4c7350',
    groundAlt: '#426647',
    river: '#6f9db8',
    fog: 'rgba(20,28,51,0.22)',
  },
];

export const RING = {
  radiusWorld: 46,
  spacingMin: 620,
  spacingVar: 420,
  firstAt: 780,
  lateralMax: 150,
  altMinFt: 1150,
  altMaxFt: 4300,
  gold: '#ffc93c',
  goldDark: '#d99a16',
  cleared: '#7de38b',
  missed: '#e35d5d',
};

export const KEYS_HELP = [
  'Arrows / WASD — pitch and bank',
  'Shift / Ctrl or W / S — throttle up / down',
  'Mouse / touch drag — steer toward pointer',
  'Escape — pause   ·   R — restart valley',
];
