# Tidegate Kart GP

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/reksi77/tidegate-kart-gp/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/reksi77/tidegate-kart-gp/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**Every lap the floodgates flip.** One shortcut channel drains open, the
other floods shut — announced by gate lights, a banner, HUD pills and the
minimap. The racing line you loved last lap is now a lake. Beat the tide.

An original 8-kart racer built for make.fun's
[“Make the best kart racer game” bounty](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
($100 in USDC). Pure static files: no libraries, no network, no assets —
every kart, palm, sound and note of music is generated in code.

## Play

Serve the `game/` folder with any static server and open it:

```sh
python3 -m http.server -d game 8080   # then http://localhost:8080
```

Demo/attract scenes (deterministic staged moments of the real simulation):
`?demo=grid`, `?demo=race`, `?demo=gate`, `?demo=finish`.

## Controls

| Input | Action |
|---|---|
| ↑ ↓ ← → / WASD | drive and steer |
| SHIFT (hold, steering) | drift — release for a boost (blue tier, then orange) |
| SPACE | use the item in your slot |
| Mouse | click menus; hold left/right third to steer, centre = item |
| P / M / R / ESC | pause / mute / restart / menu |

## The race

- **8 racers, 3 laps, 3 lagoon tracks** (Lagoon Loop, Coral S-Curves,
  Mangrove Ring) against AI that takes racing lines, dives through open
  tidegates, uses items, and rubber-bands to keep the pack honest.
- **Tidegates:** two shortcut channels alternate open/flooded every lap.
  Green light = drained shortcut. Red light = flooded, and water is slow.
- **Items from ? boxes, comeback-weighted:** leaders draw SHIELD/SLICK to
  defend; the tail draws TURBO/MAGNET. A slick spins you exactly once;
  a shield pops instead.
- **Feel:** two drift-boost tiers with blue/orange flames, boost pads,
  sand and flood slowdown with spray, kart-to-kart bumps, checkpoints so
  cutting the infield never counts, lap/position/timer HUD, live minimap,
  countdown, pause, help overlay, podium results.
- **Sound:** generated WebAudio — engine, pickups, gate-flip chime and a
  breezy island loop. Silent until your first click/keypress; M mutes.

## Structure

```
main.ts                  entry program: copies game/ + screenshots/, writes dossier.json
vendor/makefun-game.ts   vendored make.fun dossier library (unchanged)
game/index.html          page shell
game/style.css           full-window canvas
game/js/track.js         track layouts, spline geometry, tidegate channels, surfaces
game/js/karts.js         racer physics, drift tiers, AI drivers, collisions
game/js/items.js         comeback-weighted items, slicks, boost pads
game/js/audio.js         generated WebAudio effects, engine and music
game/js/render.js        lagoon pre-render, karts, HUD, minimap, menus, podium
game/js/main.js          game state, input, race loop, demo scenes
screenshots/             four real renders (first by name is the cover)
```

## Verify the entry

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed — see [LICENSE](LICENSE).
