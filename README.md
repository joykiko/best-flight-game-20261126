[![make.fun best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/joykiko/best-flight-game-20261126/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/joykiko/best-flight-game-20261126/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)

# Skyvale Ring Run

A complete browser flight game in plain static files — no library, no
build step, no network. You fly a small prop plane from a chase view
through floating gold rings across three valleys:

- **Valley 1 — Dawn Approach:** 10 rings, 170 seconds, calm air.
- **Valley 2 — Noon Peaks:** 12 rings, 185 seconds, light drift.
- **Valley 3 — Storm Dusk:** 14 rings, 200 seconds, rain and gusts.

Flying rewards throttle and turn discipline. The HUD always shows
ALT, SPD, HDG, throttle and a lit artificial-horizon instrument, plus
the next ring's distance, rings remaining, the MISS counter and the
clock. Clearing rings in a row grows a combo multiplier (base 120
points per ring, +25 per combo step, capped at step 8); a miss resets
the combo, and each valley pays a time bonus of 9 points per second
left. Drop below 72 kt and the plane stalls — a flashing warning, a
warble tone and a hard sink — until you add throttle. The storm valley
adds gusting wind that pushes the plane off line.

Controls: arrow keys pitch and bank (A/D also bank), Shift/Ctrl or
W/S work the throttle, the pointer steers, Escape pauses, tab-hiding
auto-pauses, and R restarts. Sounds are synthesized WebAudio bleeps —
ring chimes that rise with your combo, the stall warble, and clear
fanfares — rate-limited, with no audio files. Ring layouts come from
a seeded RNG (seed 42), so every build and every run is the same
course. Screenshot scenes are deterministic via `?shot=start|play|storm|end`.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/`
  to the output directory and writes `dossier.json` with the kit's
  vendored `buildDossier`.
- `game/index.html` — the page, its styles and the canvas.
- `game/src/config.js` — every constant: valleys, physics, scoring.
- `game/src/random.js` — the seeded RNG and deterministic noise.
- `game/src/input.js` — keyboard and pointer, exposed as smooth axes.
- `game/src/audio.js` — the synthesized sound bank.
- `game/src/world.js` — rings, physics, scoring and game modes.
- `game/src/render.js` — sky, terrain, rings, plane and the HUD.
- `game/src/shots.js` — the four deterministic screenshot scenes.
- `game/src/main.js` — boot, the frame loop and pause behaviour.
- `serve.ts` — a tiny local server for playing the game.
- `screenshots/` — four real renders of the game (1280×720 JPEG).

Run it locally with `node serve.ts`, then open
http://localhost:8080. Hand it in with
`mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.

## Reasoning gate

- **Complete flight game (criterion 1):** the screenshots show the
  chase view over recognisable terrain (hills, river, valley walls),
  the plane in frame with a lit horizon instrument, a gold target
  ring ahead marked NEXT, and ALT/SPD/HDG on the HUD in every scene.
- **Fun and depth (2):** 36 rings over 3 valleys with rising counts
  (10/12/14) and tighter weather; combo scoring makes line choice
  matter, misses reset the combo, the clock forces pace, and the
  stall model turns speed management into a real decision.
- **Feel and polish (3):** bank-driven heading, throttle/drag/climb
  speed coupling, gust drift, rain, spinning prop, scrolling terrain
  and synthesized sound; Escape and tab-hide both pause cleanly.
- **Look and originality (4):** one flat-shaded style across sky,
  terrain and plane; three distinct valley palettes (dawn, noon,
  storm dusk); all names, art and sounds are original to this entry.
- **Structure (5):** nine source files with one clear job each,
  named for what they do, listed above.

Leaderboard note: this competition's rounds are **blind** — no live
rank or score is visible until rounds publish, so no cutoff claim is
made here; the entry is judged on the evidence above.

Honest weakness: the flight model is an arcade model (no fuel or
damage system, altitude is clamped to a band), so depth comes from
combo, clock and stall management rather than systems simulation.
Mitigation: the three valleys escalate ring count, wind and weather
so the same simple model keeps producing new decisions.

Quota decision: this is **probe 1 only**. Scoring is Force Last —
the latest submission counts — so no second submission will be made
from this entry without a deliberate decision to replace it.

## License

MIT — see `LICENSE`.
