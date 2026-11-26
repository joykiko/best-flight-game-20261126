// Boot and the screen state machine. With ?shot=<name>&seed=<n> the page stages one
// deterministic scene and draws a single frame (that is how screenshots/ were taken);
// otherwise it runs the full game: title attract flight, three valleys, pause, retry.
// Two quality-of-life rules live here, not in the world: the game auto-pauses when
// the tab is hidden mid-flight, and a stall is announced out loud as well as on the
// HUD (the audio module rate-limits the beeps itself).

import { LEVELS, PLANE, SCREEN_CLEAR, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN, STEP, VIEW } from './config.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { autopilot, stageShot } from './shots.js';
import { createWorld, EVENT_CLEAR, EVENT_CRASH, EVENT_NEAR, EVENT_RING, EVENT_STALL } from './world.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const status = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number(params.get('seed'));
const world = createWorld();
const renderer = createRenderer(canvas);

function announce(text) {
  if (status) status.textContent = text;
}

if (shot !== null) {
  const seed = Number.isFinite(seedParam) && seedParam > 0 ? seedParam : 1;
  const staged = stageShot(shot, world, seed);
  renderer.frame(world, staged.screen, { best: 0, muted: false });
  announce(`Skyvale Ring Run screenshot scene: ${shot}.`);
  window.__shotReady = true;
} else {
  const input = createInput(canvas);
  const audio = createAudio();
  let screen = SCREEN_TITLE;
  let paused = false;
  let runSeed = 1;
  let scoreAtLevelStart = 0;
  let best = 0;
  try {
    best = Number(window.localStorage.getItem('skyvale-best') || 0) || 0;
  } catch {
    best = 0;
  }

  world.reset(0, 1, false);
  announce('Skyvale Ring Run. Press Enter to take off.');

  // Never let a hidden tab eat the clock: pause a live run when the page hides.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY && !paused) {
      paused = true;
      announce('Paused — the tab was hidden.');
    }
  });

  function saveBest() {
    if (world.score > best) {
      best = world.score;
      try {
        window.localStorage.setItem('skyvale-best', String(best));
      } catch {
        /* private mode: the best score simply does not persist */
      }
    }
  }

  function startRun() {
    runSeed = 1 + Math.floor(Math.random() * 9000);
    scoreAtLevelStart = 0;
    world.reset(0, runSeed, false);
    screen = SCREEN_PLAY;
    paused = false;
    audio.start();
    audio.click();
    announce(`Level 1, ${LEVELS[0].name}. Fly through ${LEVELS[0].rings} rings.`);
  }

  function retryLevel() {
    world.score = scoreAtLevelStart;
    world.reset(world.levelIndex, runSeed, true);
    world.score = scoreAtLevelStart;
    screen = SCREEN_PLAY;
    paused = false;
    announce(`Level ${world.levelIndex + 1} again. Score ${world.score}.`);
  }

  function handleEvents(events) {
    if (events & EVENT_RING) {
      audio.ring(world.combo);
      if (world.combo >= 3) announce(`Combo times ${world.combo}. Score ${world.score}.`);
    }
    if (events & EVENT_NEAR) audio.nearMiss();
    if (events & EVENT_STALL) audio.stallWarn();
    if (events & EVENT_CRASH) {
      audio.crash();
      saveBest();
      screen = SCREEN_OVER;
      announce(`Crashed. Score ${world.score}. Press Enter to fly this valley again.`);
    }
    if (events & EVENT_CLEAR) {
      audio.fanfare();
      saveBest();
      if (world.levelIndex >= LEVELS.length - 1) {
        screen = SCREEN_WIN;
        announce(`All three valleys flown. Final score ${world.score}.`);
      } else {
        screen = SCREEN_CLEAR;
        announce(`${world.level.name} flown. Score ${world.score}. Press Enter for the next valley.`);
      }
    }
  }

  let last = performance.now();
  let acc = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    let elapsed = (now - last) / 1000;
    last = now;
    if (elapsed > 0.25) elapsed = 0.25;
    acc += elapsed;

    if (input.take('mutePressed')) audio.toggleMute();
    if (input.take('pausePressed') && screen === SCREEN_PLAY) {
      paused = !paused;
      announce(paused ? 'Paused.' : 'Flying.');
    }
    if (input.take('startPressed')) {
      audio.start();
      if (screen === SCREEN_TITLE) startRun();
      else if (screen === SCREEN_OVER) retryLevel();
      else if (screen === SCREEN_CLEAR) {
        scoreAtLevelStart = world.score;
        world.reset(world.levelIndex + 1, runSeed, true);
        screen = SCREEN_PLAY;
        paused = false;
        announce(`Level ${world.levelIndex + 1}, ${world.level.name}.`);
      } else if (screen === SCREEN_WIN) {
        screen = SCREEN_TITLE;
        world.reset(0, 1, false);
        announce('Skyvale Ring Run. Press Enter to take off.');
      }
    }

    while (acc >= STEP) {
      acc -= STEP;
      if (screen === SCREEN_PLAY && !paused) {
        input.poll();
        const events = world.step(STEP, input);
        handleEvents(events);
        if (world.over === 'time' && screen === SCREEN_PLAY) {
          saveBest();
          screen = SCREEN_OVER;
          announce(`Out of time. Score ${world.score}. Press Enter to fly this valley again.`);
        }
      } else if (screen === SCREEN_TITLE) {
        // Attract flight: the autopilot tours the dawn valley behind the title.
        const events = world.step(STEP, autopilot(world));
        if (world.over !== null || world.cleared || events & EVENT_CLEAR) world.reset(0, 1, false);
      }
    }
    audio.update(
      Math.max(0, Math.min(1, (world.plane.speedKt - PLANE.minSpeedKt) / (PLANE.maxSpeedKt - PLANE.minSpeedKt))),
      world.plane.speedKt,
      screen === SCREEN_PLAY && !paused,
    );
    renderer.frame(world, screen, { best, muted: audio.muted, paused });
  }
  requestAnimationFrame(loop);
}
