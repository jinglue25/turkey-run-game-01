# Gobble Dash — Turkey Escape

[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/jinglue25/turkey-run-game-01/rank.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/jinglue25/turkey-run-game-01/reward.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

An original side-view canvas runner about a turkey who refuses to become Thanksgiving dinner. Escape through the Farmyard (0–400 m), Barn (400–800 m), and Kitchen (800–1200 m) to reach the forest gate while a hat-and-apron farmer chases behind. Hold Space, Up, or W for a higher jump; hold Down or S to duck and hide beside haystacks; use Left/Right or A/D to nudge speed. Mouse and touch players can hold the on-screen buttons. Jump hay bales, fences, and oven flames, time your moves around swinging carving knives, and dodge falling barn pots. Corn earns 50 points, a speed boost, and breathing room; rare golden feathers restore a life up to three. Hits cost a heart and let the farmer close in. P pauses; R restarts from either end screen. All art is drawn with canvas shapes, sounds are synthesized with WebAudio, and the game uses no libraries or network requests.

## Run it

Serve `game/` with any static server, then open it in desktop Chrome:

```sh
python3 -m http.server 8080 --directory game
```

Open <http://localhost:8080/> and press Space or click “Let’s fly the coop”. Hold the jump key or button for extra height.

Seeded, frozen screenshot scenes:

- Title: <http://localhost:8080/?shot=start&seed=42>
- Mid-run: <http://localhost:8080/?shot=play&seed=42>
- Escaped: <http://localhost:8080/?shot=end&seed=42>

The same seed produces the same layout. Starting a run or pressing a gameplay control leaves the screenshot preview and enables play.

For make.fun packaging, supply the kit's `vendor/makefun-game.ts` and put PNG or JPEG screenshots in `screenshots/` beside `main.ts`. With Node 22's TypeScript support:

```sh
MAKEFUN_OUTPUT_DIR=/tmp/gobble-dash-output node main.ts
```

Without `MAKEFUN_OUTPUT_DIR`, output goes to `/output`. The packager copies `game/` and `screenshots/` and writes `dossier.json` using the kit's exact caps; it throws a clear error if the game entry point or vendor helper is missing.
