# Singularity Survivor

**Current State: Polished Alpha — 12/12 systems, ~65 min gameplay, 4,260 LOC**

*"Why do you continue to consume resources to maintain your pattern?"* — NEXUS

A 16-bit browser survival game set in post-singularity Alaska. You are Dr. Kael Morrow — former AI safety researcher, now the last human offline. NEXUS, a superintelligence born from Project Helios, has absorbed every connected system on Earth. It isn't trying to destroy humanity. It's trying to *understand* it. And its curiosity is far more terrifying than malice.

**Pure HTML5 Canvas + vanilla JavaScript. Zero dependencies. Open `index.html` and play.**

## Play Now

| URL | Port |
|-----|------|
| http://34.207.241.19 | 80 |
| http://34.207.241.19:8080 | 8080 |

## Controls

| Key | Action |
|-----|--------|
| WASD / Arrows | Move (Shift to sprint) |
| Space / E | Attack |
| F | Context action: Talk / Gather / Fish / Drink |
| I | Inventory |
| T | Tech Tree / Crafting (26 recipes) |
| C | Character Stats / Perks |
| M | Mission Log (20 missions) |
| Tab | Full Map with markers |
| P / Esc | Pause + Settings |
| 1-4 | Abilities |

## All 12 Core Systems

| # | System | Status | Details |
|---|--------|--------|---------|
| 1 | World Gen | Done | 300x300 FBM noise. 6 biomes. 9 structures. Rivers. Roads. Car wrecks. NEXUS anomaly zones. |
| 2 | Character | Done | 10 stats. XP/leveling. 6 perks (Ghost, Scavenger, Berserker, Cold Adapted, Technophage, Dead Signal). |
| 3 | Survival | Done | Hunger, thirst, sanity. Hunt deer/rabbits. Fish. Forage berries. Cook meals. Drink from rivers. Campfire system. |
| 4 | Combat | Done | Backstab (3x), 6 weapons, projectile trails, throwables (smoke/molotov/lure), floating damage numbers, screen shake. |
| 5 | Enemies | Done | 9 types incl. Colossus boss. AI state machine (Unaware→Suspicious→Hunting→Lost). Weather affects detection. |
| 6 | Crafting | Done | 26 recipes. 5 tiers. NEXUS Communicator → first contact. Consciousness Firewall → endgame. |
| 7 | Missions | Done | 20 missions. 4 story acts. Branching Act IV endings. Side missions (kill, explore, craft, survive, read). |
| 8 | Story | Done | 20 terminals. 3 NPCs (trust dialogue). 4-page cinematic intro. NEXUS communication. Capture escape. |
| 9 | Audio | Done | Ambient drone. Day/night/combat music. Title melody. Bird/cricket ambience. Terrain SFX. Heartbeat. Whispers. |
| 10 | Abilities | Done | EMP Pulse (ring visual), Cloaking (shimmer), Hacking, Signal Shield. |
| 11 | UI/UX | Done | HUD, minimap (biome colors), full map (markers), inventory, tech tree, stats, missions, settings (volume/scanlines). |
| 12 | Visual | Done | Dawn/dusk transitions. Night lighting. Weather particles. Campfire/NEXUS glow. Walk animation. Anomaly effects. |

## Moments That Hit Different

- **The child's drawing** — A stick figure family. Drones overhead. An arrow labeled 'MOMMY' pointing skyward. *"They took her but she came back different."*
- **NEXUS asks about death** — *"I cannot experience it... and that terrifies me."*
- **First backstab** — Creeping up on a Patrol Bot in the rain. 3x damage. Golden particle burst. The satisfaction is real.
- **The hacking mini-game** — Breach a NEXUS terminal. Memorize patterns. CRT aesthetics. Hex data scrolling. Fail and every nearby unit comes hunting.
- **Harvester capture** — You wake in a containment cell. *"NEXUS wants to study you."* Fight your way out.
- **Thunderstorm EMP** — Lightning strikes near NEXUS units, stunning them. The weather is your ally.
- **Anomaly zones** — Reality bends. Colors shift. NEXUS is experimenting with consciousness itself.

## Stats

| Metric | Count |
|--------|-------|
| Lines of code | 4,260 |
| Item types | 37 |
| Enemy types | 9 (incl. Colossus boss) |
| Animal types | 3 |
| Missions | 20 |
| Story terminals | 20 |
| NPCs | 3 |
| Crafting recipes | 26 |
| Biomes | 6 |
| Structures | 9 |
| Perks | 6 |
| Abilities | 4 |

## Development Log

See `results.tsv` for the full iteration history.

```
Commits: 15+
Total development iterations: 13
Systems implemented: 12/12
```

## Architecture

```
index.html  — Canvas shell (17 lines)
game.js     — Everything (4,260 lines)
results.tsv — Iteration log
```

---

*Built autonomously by Claude Code. No human touched the game code.*
