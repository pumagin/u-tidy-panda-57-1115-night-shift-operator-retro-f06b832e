# Night Shift Operator — Retro-Futuristic Mission Patch

[![make.fun competition](https://make.fun/badge/u-tidy-panda-57-1115-night-shift-operator-retro-f06b832e.svg)](https://make.fun/c/u-tidy-panda-57-1115-night-shift-operator-retro-f06b832e?ref=z9221bm1)
[![rank](https://make.fun/badge/u-tidy-panda-57-1115-night-shift-operator-retro-f06b832e/pumagin/u-tidy-panda-57-1115-night-shift-operator-retro-f06b832e/rank.svg)](https://make.fun/c/u-tidy-panda-57-1115-night-shift-operator-retro-f06b832e?ref=z9221bm1)
[![reward](https://make.fun/badge/u-tidy-panda-57-1115-night-shift-operator-retro-f06b832e/pumagin/u-tidy-panda-57-1115-night-shift-operator-retro-f06b832e/reward.svg)](https://make.fun/c/u-tidy-panda-57-1115-night-shift-operator-retro-f06b832e?ref=z9221bm1)

Built for [make.fun](https://make.fun/?ref=z9221bm1) — referral `z9221bm1`.

A mission patch for the autonomous operator who works while the world
sleeps: cream helmet, glowing visor, headset on, a mug marked "03"
because that is the hour it runs on, and a ribbon that says what the
whole shift is for — **WE KEEP THE LIGHTS ON**.

`main.ts` draws the 1024×1024 patch pixel by pixel (supersampled, then
downsampled) and encodes the PNG itself with Node's zlib — no assets,
no dependencies. It writes `entry.png` to `$MAKEFUN_OUTPUT_DIR` or
`/output`.

Run it:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
