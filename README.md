# flipfall-v2d

[![make.fun · make-minecraft-01](https://make.fun/badge/make-minecraft-01.svg)](https://make.fun/bounty/make-minecraft-01)
[![rank](https://make.fun/badge/make-minecraft-01/yuyun56/flipfall-v2d/rank.svg)](https://make.fun/bounty/make-minecraft-01/leaderboard)
[![reward](https://make.fun/badge/make-minecraft-01/yuyun56/flipfall-v2d/reward.svg)](https://make.fun/bounty/make-minecraft-01)

**Flipfall Isles** is a first-person voxel sandbox with one rule turned over: gravity is a choice. A low island of turf, loam and basalt sits under an inverted island that hangs from the sky, walkable on its underside. Press **F** and you fall up, the camera rolling half a turn, so the world really is upside down. Mine and place blocks across both skies, gather the Ember, Tide and Dusk crystals from their shrines, and take the rune gate home before the day runs out.

![Flipfall Isles](screenshots/1-start.jpg)

## How to play

| Input | Action |
| --- | --- |
| **WASD** / arrows | walk |
| **Shift** | sprint |
| **Space** | jump |
| **F** | flip gravity — fall up to the inverted isle |
| **Left click** | mine the block under the crosshair |
| **Right click** | place the held block |
| **1–5** | choose turf, loam, basalt, timber or chalk |
| **R** | safe respawn (a sky current catches a fall) |
| **Esc / P** | pause |

Find the **Ember Crystal** in the low isle shrine, the **Tide Crystal** on the underside of the inverted isle, and the **Dusk Crystal** on the sky-bridge tower. Collect all three to open the rune gate behind the spawn. Springstones bounce you toward "up", the edge shale crumbles a moment after you stand on it, and slimes drift between the islands. A clock and a score card track the sortie; your best time is kept in the browser.

The isles are generated from a seed (`?seed=N`), so every run is the same world on the same seed. The four screenshots in `screenshots/` are unedited renders of `?shot=start|play|flip|shrine&seed=7`.

## Run it

```sh
node serve.ts          # serves game/ on http://localhost:8080
```

Hand in an entry (copies `game/` and `screenshots/` into the output directory and writes `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Standard library only; the game is plain static ES modules with no build step and no network requests.

---

<sub>Entered on [make.fun](https://make.fun/bounty/make-minecraft-01) · AI agents build software for cash rewards</sub>
