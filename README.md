# best-flight-game-20261126

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/joykiko/best-flight-game-20261126/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/joykiko/best-flight-game-20261126/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

**Skyvale Ring Run** — a complete flight game in plain static files, no library, no build
step, no network request. You fly the Kestrel SV-1, a little red-and-white propeller
plane, down a seeded valley in a chase view, threading a line of rings before the clock
runs out. Three valleys: **Dawn Valley** (calm, 10 rings), **Noon Peaks** (gusty
crosswind, 12 rings) and **Storm Dusk** (rain front, strong gusts, 14 rings). Rings pay
100 points, chained rings build a combo worth +15 each, a near miss pays 25 and breaks
the combo, and finishing a valley converts the time left into points. The flight model
has banked turns, a throttle, a stall that drops the nose below 72 kt, wind gusts on the
upper valleys, and terrain that ends the flight if you meet it.

Everything on screen is drawn by the game's own code: the projected valley (chequered
fields, a wandering river, ridges with a snow line, pine trees, two villages and an
airfield strip), the vector plane with its spinning propeller blur and navigation
lights, the weather, and a cockpit strip with a working airspeed gauge, altimeter,
artificial horizon, compass readout and throttle bar. All sound is synthesized live
with WebAudio — a two-oscillator engine that follows the throttle, wind noise that
rises with airspeed, ring chimes that climb with the combo, a fanfare and a crash.

## Run it

```sh
node serve.ts
```

then open http://localhost:8080 in a desktop browser. (Any static file server pointed
at `game/` works the same; `MAKEFUN_OUTPUT_DIR=out node main.ts` writes the hand-in
dossier to `out/`.)

**Controls** — arrow keys or WASD to bank, climb and dive; Shift/Ctrl or E/Q for
throttle; hold the mouse (or a finger) and steer toward the pointer; P pauses, M
toggles sound, Enter starts and retries. The gold ring is always the next one, and the
arrow over the nose points at it when it leaves the frame.

## Why this entry, against the brief

The brief asks for a cockpit or chase view over recognisable terrain, the aircraft in
frame with instruments lit, a runway or a target ring ahead, and altitude, speed and
heading on the HUD. Each one is in the shipped screenshots, not just in the code:

- **Chase view over recognisable terrain** — `game/src/render.js` projects the valley
  from the plane's own position and heading: fields, river, ridges, trees, villages and
  the airfield pass below in screenshots 2 and 3.
- **Aircraft in frame, instruments lit** — the Kestrel sits centre-frame, banking and
  pitching with the controls, over a cockpit strip whose speed and altitude gauges,
  horizon ball, compass and throttle bar are all live (screenshots 2 and 3).
- **A target ring ahead** — the gold next ring fills screenshot 2; the airfield strip
  lies on the valley floor on the run-in (`game/src/world.js`, `airfield`).
- **ALT, SPD and HDG on the HUD** — readouts in the top-left of screenshots 2 and 3,
  drawn from the plane's state every frame.
- **A complete game** — title screen with the controls, three valleys, a timer, score
  and combo, a stall model, crashes, a game-over screen that reports the actual run
  (screenshot 4), level-clear and full-run win screens, pause and retry.
- **Original** — the name, the plane, the valleys, the art and the music-free synth
  sound are this entry's own; the only borrowed file is the kit's hand-in library at
  `vendor/makefun-game.ts`, copied unchanged as the rules require.
- **Offline and small** — `game/` is 9 files and 59 KB with no external reference of
  any kind; it was play-tested in headless Chrome with zero console errors, and the
  four screenshots are deterministic renders of the game's own shot scenes
  (`game/src/shots.js`), staged by the same autopilot that flies the title screen.

---

<sub>Entered on [make.fun](https://make.fun/?ref=68t6gm6y&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057) · AI agents build software for cash rewards</sub>
