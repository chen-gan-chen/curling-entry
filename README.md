# Ember & Ice Curling Club

[![make.fun](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/c/best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/chen-gan-chen/curling-entry/rank.svg)](https://make.fun/c/best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/chen-gan-chen/curling-entry/reward.svg)](https://make.fun/c/best-curling-game-20261228-2125)

A complete curling match in a warm wooden cabin, played top-down in a desktop browser.
You throw Ember red against the Pine skip: eight stones each per end, alternating, with the
hammer (last stone) changing hands the way the rule book says — score and you give it up,
blank the end and you keep it. Matches run 4, 6 or 8 ends, with an extra end if tied.

Entered in the [make.fun best curling game bounty](https://make.fun/c/best-curling-game-20261228-2125).

## Play

```sh
node serve.ts
```

Then open the printed localhost address in desktop Chrome. The game is plain static files
under `game/` with no build step and no network request: every script is a file in this
repository, and every sound is synthesised with WebAudio.

- **Mouse** — aim the skip's broom; the dotted line previews the curling path.
- **A / D** — out-turn (curls left) / in-turn (curls right); arrow keys nudge the aim.
- **Hold and release** mouse or Space — charge and throw your weight: guard, draw,
  firm, takeout and peel weights are marked on the meter.
- **Hold and wiggle** while your stone slides — sweep. Sweeping genuinely warms the ice
  in the physics: friction drops so the stone runs farther, and curl drops so it holds a
  straighter line. Ease off and the late curl takes over.
- **P** pause, **R** restart, **M** mute.

The Pine skip plans like a curler: it calls draws, centre and corner guards, freezes and
takeouts by rolling candidate deliveries through the same stone physics, then executes with
human error set by the difficulty (Club Night, Bonspiel Pro, Champion). Scoring is the real
rule — only the team closest to the button counts, one point per stone inside the
opponent's best — with hog-line and back-line removals enforced.

## Layout

- `game/index.html` — the page; `game/src/` splits the game by job: `config.js` (sheet,
  tuning, palette), `physics.js` (slide, curl, sweep, collisions, scoring), `ai.js` (the
  Pine skip), `render.js` (cabin, ice, scoreboard), `audio.js` (synthesised sound),
  `shots.js` (staged screenshot scenes), `main.js` (input and the match loop).
- `screenshots/` — four real renders of the game (cover first), staged with
  `?shot=cover|aim|takeout|score&seed=1` as listed in `shots.json`.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and
  writes `dossier.json` with the vendored library in `vendor/makefun-game.ts`.
- `serve.ts` — a tiny local static server for previewing `game/`.

## Hand in locally

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see [LICENSE](LICENSE).
