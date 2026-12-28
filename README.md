# Granite House

An original top-down curling game for the browser: you skip **Ember** against
Skip Voss and **Frost** over four ends at the Northlight Rink.

![Cover screenshot](screenshots/01-cover-sweep.png)

## How to play

Serve the `game/` folder with any static file server and open `index.html`
(no build step, no network requests, no external assets):

```sh
node serve.ts          # then open http://localhost:8080
```

- **Mouse / ← →** — aim the line
- **↑ ↓ / wheel** — set the weight (guard · draw · hit · peel)
- **A / D** — choose the curl (X for a straight stone)
- **Enter** — deliver the stone
- **Hold Space / mouse** — sweep: the stone carries farther and runs straighter
- **R** restart · **M** mute

Six stones per team per end, alternating throws. Only the team closest to the
button scores, one point per stone closer than the opponent's best. The team
that concedes takes the hammer (last stone) in the next end; a blank end keeps
the hammer. Guards in front of the house are protected for the first four
stones of an end, stones that stop short of the hog line are removed, and a
tied match goes to an extra end.

Skip Voss reads the house and simulates candidate draws, guards, freezes and
take-outs with the same physics before choosing her shot — she is good, not
perfect. All sound (granite rumble, take-out clack, brush swish) is synthesized
with WebAudio.

## Layout

- `game/` — the static game: `index.html`, `styles.css`, and ES modules under
  `game/src/` split by job (physics, scoring, AI skip, rendering, input, sound)
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to
  `/output` (or `MAKEFUN_OUTPUT_DIR`) and writes `dossier.json`
- `screenshots/` — real renders of the game in a browser; the first is the cover
- `vendor/makefun-game.ts` — the make.fun kit library, unchanged

MIT licensed; see `LICENSE`.
