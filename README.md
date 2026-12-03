[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/juliocafefs/apexline-grand-tour/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/juliocafefs/apexline-grand-tour/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

# APEXLINE — Grand Tour Championship

An entry for the make.fun bounty **"Make the best racing game"**
(`best-racing-game-20261202-2000`): a complete top-down championship
racing game that runs offline in a desktop browser from static files.

## The game

You start 6th on the grid against seven named rivals — Vex Marlowe,
Iona Castell, Rurik Tanaka, Sable Okafor, Petr Vlasov, Mina Lindqvist
and Odo Ferreira — across a three-round championship:

1. **Azure Coast** — a sunset circuit around a bay, palm-lined.
2. **Neon District** — a midnight city circuit under tower lights,
   headlights on.
3. **Alpine Pass** — the mountain finale, hairpins between the pines.

Every race is 3 laps with a live position tower, lap counter, speed
readout, lap and best-lap timing, a minimap, and a chequered finish
line that settles championship points (10–8–6–5–4–3–2–1).

Between rounds the **garage** opens: finishing positions and gold
rings collected on the road pay coins, and coins buy real performance —
Engine (top speed and acceleration), Tyres (grip and steering) and
Nitro (tank size and boost power), three levels each, all of which the
car actually feels.

On the road there is drifting (hold a slide for style points that pay
bonus coins), a nitro meter fed by clean driving, off-road slowdowns,
car-to-car contact with sparks, rubber-banded rivals who brake for
corners and defend their line, and a full results table after every
race leading to a championship podium.

Controls: Arrow keys / WASD to drive, **Space** nitro, **Shift** drift,
**P** pause, **M** mute. Touch buttons appear on touch devices. All
sound is synthesised live with WebAudio — engine, drift, contact,
coins, countdown and fanfare; there are no audio files.

Everything is original: the circuits, cars, names, art and sounds were
made for APEXLINE. No libraries, no build step, no network requests.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/`
  to the output directory and writes `dossier.json` with the vendored
  make.fun library.
- `game/` — the playable game (`index.html` + ES modules in `src/`).
- `screenshots/` — four real renders of the game (title, night race,
  garage, podium), staged deterministically through the game's own
  `?shot=` scenes.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
- `serve.ts` — `node serve.ts` serves the game at
  http://localhost:8080 for play-testing.
