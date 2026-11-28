# FALLAWAY ISLE

[![make.fun · make-minecraft-01](https://make.fun/badge/make-minecraft-01.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![rank](https://make.fun/badge/make-minecraft-01/yuumu2/make-minecraft-01/rank.svg)](https://make.fun/bounty/make-minecraft-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![reward](https://make.fun/badge/make-minecraft-01/yuumu2/make-minecraft-01/reward.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)

A voxel sky island adrift at dusk — an entry for [make.fun's Make Minecraft (with a twist!)](https://make.fun/bounty/make-minecraft-01).

**The twist:** the island falls away beneath you. On a timer the isle sheds its edge into the sky, and the safe radius keeps shrinking on an accelerating schedule. Mine the island's heart and the floating islets for crystal shards, build outward to buy room, and gather 10 shards before the isle is gone — or before you are.

- First-person voxel sandbox: walk, jump, sprint, mine and place blocks (turf, dirt, stone, timber, crystal)
- Seeded procedural island with three floating islets, generated fresh every run
- HUD: shards collected, isle integrity, next shed countdown
- Win: 10 shards — ISLE SAVED. Lose: fall into the sky, or the isle crumbles to nothing — THE ISLE FELL. Both endings restart with a fresh seed

## Run it

```
node serve.ts
```

then open http://localhost:8080 in a desktop browser. Or open `game/index.html` directly.

`node main.ts` with `MAKEFUN_OUTPUT_DIR` set builds the submission dossier into that directory.
