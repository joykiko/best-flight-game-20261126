// Skyvale Ring Run — boot and the frame loop.
// Wires input, world and renderer together, owns pause behaviour
// (Escape and tab-hide) and the transitions between game modes.

import { SoundBank } from './audio.js';
import { Input } from './input.js';
import { Renderer } from './render.js';
import { setupShot, shotNameFromQuery } from './shots.js';
import { World } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const sound = new SoundBank();
const world = new World(sound);
const input = new Input(canvas);
const renderer = new Renderer(ctx);

const shot = shotNameFromQuery(window.location.search);
if (shot) {
  document.body.classList.add('shot');
  setupShot(world, shot);
  renderer.draw(world, 1.25);
  window.__shotReady = true;
} else {
  startLoop();
}

canvas.addEventListener('pointerdown', () => {
  sound.ensure();
  handleAdvanceKey();
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && world.mode === 'flying') world.mode = 'paused';
});

let lastTs = 0;
function startLoop() {
  function frame(ts) {
    requestAnimationFrame(frame);
    const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
    lastTs = ts;
    tick(dt, ts / 1000);
  }
  requestAnimationFrame(frame);
}

function handleAdvanceKey() {
  if (world.mode === 'title') {
    world.startGame();
    sound.click();
  } else if (world.mode === 'valleyClear') {
    world.advanceValley();
    sound.click();
  } else if (world.mode === 'complete' || world.mode === 'timeUp') {
    world.startGame();
    sound.click();
  } else if (world.mode === 'paused') {
    world.mode = 'flying';
  }
}

function tick(dt, timeSec) {
  if (input.consumePause()) {
    if (world.mode === 'flying') world.mode = 'paused';
    else if (world.mode === 'paused') world.mode = 'flying';
  }
  if (input.consumeRestart()) {
    if (world.mode === 'timeUp') {
      const keep = world.totalScore;
      world.resetValley(world.valleyIndex);
      world.totalScore = keep;
      world.mode = 'flying';
    } else if (world.mode === 'complete' || world.mode === 'flying') {
      world.startGame();
    }
  }
  if (input.consumeAny() && world.mode !== 'flying' && world.mode !== 'paused') {
    handleAdvanceKey();
  }
  world.step(dt, input);
  renderer.draw(world, timeSec);
}
