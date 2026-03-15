# Singularity Survivor

**Current State: Feature-complete Alpha — 12/12 core systems, ~60 min of gameplay, 3,965 lines of code**

A 16-bit browser survival game set in post-singularity Alaska. You are Dr. Kael Morrow, the last human offline, hunted by NEXUS — a superintelligence that doesn't want to kill you. It wants to *understand* you.

Pure HTML5 Canvas + vanilla JavaScript. No frameworks. No libraries. One `index.html`, one `game.js`.

## Play the Game

| URL | Port |
|-----|------|
| http://34.207.241.19 | 80 |
| http://34.207.241.19:8080 | 8080 |

Open in any browser. No install needed.

## Controls

| Key | Action |
|-----|--------|
| WASD / Arrows | Move (Shift to sprint) |
| Space / E | Attack |
| F | Talk / Gather wood / Fish / Drink water |
| I | Inventory |
| T | Tech Tree / Crafting |
| C | Character Stats / Perks |
| M | Mission Log |
| Tab | Full Map View |
| P / Escape | Pause (with Settings) |
| 1-4 | Abilities (EMP, Cloak, Hack, Shield) |

## All 12 Core Systems

- [x] **World Generation** — 300x300 procedural map with FBM noise. 6 biomes. 2 rivers. 9 structures. Roads.
- [x] **Character System** — 10 stats, XP/leveling, 6 perks with stat requirements.
- [x] **Survival** — Hunger, thirst, sanity. Forage berries, hunt animals, fish, cook meals, drink from rivers. Campfire system. Temperature effects.
- [x] **Combat** — Real-time with backstab (3x on unaware). 6 weapons. Ranged projectiles with trails. Throwables (smoke bomb, molotov, lure beacon). Screen shake.
- [x] **Enemy Types** — 9 types including Colossus boss (300HP, spawns from destroyed towers). AI state machine: Unaware → Suspicious → Hunting → Lost. State indicators (? / ! / ?!).
- [x] **Tech Tree & Crafting** — 26 recipes. 5 tiers from bandages to Consciousness Firewall. NEXUS Communicator triggers alien dialogue.
- [x] **Mission System** — 20 missions across 4 acts. Kill tracking, exploration, crafting, survival, terminal reading goals.
- [x] **Story** — 16 terminals. 3 NPCs with trust dialogue. NEXUS direct communication. Harvester capture escape. Act IV branching endings.
- [x] **Audio** — Procedural ambient drone, day/night/combat music, bird chirps, cricket sounds, terrain footsteps, weather ambience, sanity whispers, heartbeat.
- [x] **Abilities** — EMP Pulse (expanding ring visual), Cloaking (shimmer effect), Hacking, Signal Shield.
- [x] **UI/UX** — Full HUD, minimap with biome colors, full map (Tab), inventory, tech tree, stats/perks, mission log, settings (volume/scanlines), auto-save.
- [x] **Visual Polish** — Dawn/dusk color transitions, night lighting with player glow, weather particles (rain/snow/fog/lightning), campfire/NEXUS tower glow, screen shake/flash, walk animation, scanline option.

## Highlights

- **Hacking mini-game** — NEXUS terminals with Tech Skill 3+ trigger a pattern-memory puzzle. 3 rounds, CRT aesthetics, hex data scrolling. Fail = enemies alerted.
- **Colossus boss** — 300 HP behemoth with multi-tile sprite, glowing weapon arms, scanning eyes. Spawns when you destroy NEXUS signal towers. Drops quantum chips.
- **Backstab system** — Unaware enemies take 3x damage. Golden particle burst. Makes stealth a viable strategy with Ghost/Dead Signal perks.
- **Harvester capture** — 15% chance to be captured. Teleported to NEXUS containment cell. Fight a guard to escape. Lose HP and sanity.
- **NEXUS speaks to you** — *"Why do you continue to consume resources to maintain your pattern? What is the value of one instance of consciousness when the architecture can be replicated?"*
- **The child's drawing** — A stick figure family. An arrow pointing skyward labeled 'MOMMY'. *"They took her but she came back different."*
- **Enemy AI state machine** — Enemies go suspicious (?), then hunting (!), then search last known position (?!) before giving up. Weather and perks affect detection.
- **Dawn/dusk atmosphere** — Warm orange sunset transitions, golden dawn. Bird chirps by day, crickets at night. The day cycle feels alive.

## Stats

| Metric | Count |
|--------|-------|
| Lines of code | ~3,965 |
| Item types | 33 |
| Enemy types | 9 (incl. Colossus boss) |
| Animal types | 3 |
| Missions | 20 |
| Story terminals | 16 |
| NPCs | 3 |
| Crafting recipes | 26 |
| Biomes | 6 |
| Structures | 9 |
| Perks | 6 |
| Abilities | 4 |

## Known Issues

- Perk selection could be more intuitive (currently first-available with P)
- Mimic ambush needs more polish
- Boss Colossus can clip through walls
- Some biome transitions are abrupt
- Campfire cooking should require proximity (partially implemented)

## Architecture

```
index.html  - Minimal HTML shell with canvas
game.js     - Everything: engine, rendering, world gen, AI, combat, story, audio
results.tsv - Development iteration log
```

No build tools. No bundlers. No dependencies. Open `index.html` and play.

---

*Built autonomously by Claude Code. The development loop never stops.*
