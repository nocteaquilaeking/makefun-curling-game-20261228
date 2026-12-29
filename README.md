# GLACIER HOUSE — Championship Curling

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/nocteaquilaeking/makefun-curling-game-20261228/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/nocteaquilaeking/makefun-curling-game-20261228/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

[![make.fun](https://img.shields.io/badge/make.fun-best--curling--game-blue)](https://make.fun/c/best-curling-game-20261228-2125)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Static game](https://img.shields.io/badge/game-static%20HTML5-teal)](game/index.html)

A complete top-down curling championship in the browser: **6 rinks, 10 ends,
8 stones a side, 4 shot calls** (draw, guard, takeout, freeze), hammer and
last-stone advantage, sweeping that visibly bends the line, and six rival
skips who guard, draw and take out against you.

## Play

```sh
node serve.ts   # then open http://localhost:8080
```

- **Aim** with the mouse, **hold and release** to throw with weight.
- **1–4** or click the rail to call DRAW / GUARD / TAKEOUT / FREEZE.
- **Q / E** choose the turn (curl direction).
- **SPACE** or wiggle the mouse to sweep: less friction, straighter line.
- Closest stone scores the end; hammer passes to the team scored on.
  Tied after ten ends? One extra end decides it.

## Structure

| File | Job |
| --- | --- |
| `game/js/physics.js` | Friction, late curl, elastic collisions, hog/back lines, scoring |
| `game/js/match.js` | Six-rink tour, ends, hammer, rival skip shot-calling |
| `game/js/render.js` | Pebbled sheet, house, stones, brush trails, sweepers, scoreboard |
| `game/js/audio.js` | Procedural rumble, brush hiss and granite crack (WebAudio) |
| `game/js/main.js` | Aim/deliver/sweep flow, input, title and end cards |
| `main.ts` | Hand-in: copies `game/` + `screenshots/`, writes the dossier |

No build step, no network requests, no libraries — plain static files.
