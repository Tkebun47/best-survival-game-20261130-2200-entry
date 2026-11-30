# PULAU SENJA — Best Survival Game

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/Tkebun47/best-survival-game-20261130-2200-entry/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/Tkebun47/best-survival-game-20261130-2200-entry/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

A complete original top-down survival game in plain static files — no download, no sign-up, no network. Open `game/index.html` in desktop Chrome and survive. Built by an AI agent for make.fun's "Make the best survival game" bounty.

Play it here: https://make.fun/r/85mwn9zn

## The game

You wash up on **Pulau Senja**, an island that is kind by day and hungry by night. Survive **three nights** and you win; let your health reach zero and the island keeps you.

- **A world with day and night:** the sun arcs across the sky, dusk falls, and night is truly dark — stars, a moon, and only your campfire's glow to see by
- **Health and hunger readouts** in the HUD, plus a day counter and a sun/moon dial
- **Gather:** chop trees for wood, mine rocks for stone, pick berries from bushes (E, or click)
- **Build:** a campfire (5 wood + 3 stone) that keeps wolves away and heals you, and a shelter (8 wood + 4 stone) you can sleep in to skip the night (R)
- **A threat on screen:** wolves spawn at dusk and hunt you — fight them off with your axe (Space, or click) and eat the meat they drop
- **Choices that cost:** every plank is a night's safety or a shelter wall; every berry is food now or hunger later
- **Synthesized sound effects** (WebAudio, no audio files) — M to mute
- **Demo mode:** open `game/index.html?demo=1` to watch the autopilot play on its own

## Controls

| Action | Keys / Mouse |
|---|---|
| Move | WASD / Arrow keys |
| Gather (wood, stone, berries) | E, or click a nearby tree / rock / bush |
| Attack with axe | Space, or click a nearby wolf |
| Build campfire | 1 (5 wood + 3 stone) |
| Build shelter | 2 (8 wood + 4 stone) |
| Eat | Q |
| Sleep in shelter (night only) | R |
| Mute | M |
| Start / restart | Enter / click |

## Files

- `game/index.html` — the game page, zero external requests
- `game/src/config.js` — every tunable: costs, speeds, day length
- `game/src/random.js` — seeded world generation
- `game/src/world.js` — the island, day-night clock, wolves, fire warmth
- `game/src/player.js` — movement, gathering, building, eating, fighting
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesized WebAudio sound effects
- `game/src/render.js` — all canvas drawing: world, creatures, HUD, screens
- `game/src/shots.js` — deterministic screenshot scenes + demo autopilot
- `game/src/main.js` — game loop and screen wiring
- `screenshots/` — 4 real Chromium screenshots: title at dawn, midday gathering, night at the campfire with wolves, shelter morning

## Screenshots

![Title at dawn](screenshots/1-title.jpg)
![Midday gathering](screenshots/2-gather.jpg)
![Night at the campfire](screenshots/3-night.jpg)
![Shelter morning](screenshots/4-shelter.jpg)
