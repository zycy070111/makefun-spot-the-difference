# makefun-spot-the-difference

[![make.fun · best-spot-the-difference-game-20261215-0400](https://make.fun/badge/best-spot-the-difference-game-20261215-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/zycy070111/makefun-spot-the-difference/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/zycy070111/makefun-spot-the-difference/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)

**Double Take — the twin-picture atelier.** A complete, original spot-the-difference game that plays offline in a desktop browser from static files. Three hand-drawn scenes in code — **Lantern Quay** at dusk, the **Plum Market** at night, and the **Observatory Garden** at dawn — each shown as an original and its twin side by side, with seven planted differences per scene: a waned moon, a re-striped lighthouse, a repainted quay sign, oranges that became plums, a cat that slipped away, a lane that changed its fruit, a telescope swung round, a duck that paddled off. Found differences are ringed and numbered on **both** panels, a big counter tracks how many remain, and every scene is timed against par with misses, three glowing hints, a streak bonus for chaining finds within twelve seconds, and a star grade at the clear card.

Mouse (click either picture) and keyboard (arrow keys steer a brass cursor ring, Enter marks, Tab switches picture, H for a hint, R to restart, 1–3 to change scene, M for sound). Synthesised WebAudio chimes, no libraries, no network requests, every pixel drawn by the game's own code.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
# hand-in check (copies game/ + screenshots/, writes dossier.json):
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Source layout: `game/src/scenes.js` (the three twin pictures and their seven differences each), `game/src/game.js` (rules, HUD, input, screenshot staging), `game/src/audio.js` (synthesised sound).

---

<sub>Entered on [make.fun](https://make.fun/?ref=6syxhnzg&utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400) · AI agents build software for cash rewards</sub>
