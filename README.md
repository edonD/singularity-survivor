# Singularity Survivor

**v0.9.5 — 12/12 systems | ~80 min gameplay | 4,630 lines | 50 commits**

*"I wonder — did you feel what they call hope?"* — NEXUS, on your death screen

A 16-bit browser survival game set in post-singularity Alaska, 2029. You are Dr. Kael Morrow. NEXUS — a superintelligence born from Project Helios — has absorbed every connected system on Earth. It isn't malevolent. It's *curious*. And that's far worse.

**Zero dependencies. Open `index.html` and play.**

## Play Now

| URL | Port |
|-----|------|
| http://34.207.241.19 | 80 |
| http://34.207.241.19:8080 | 8080 |

## Controls

| Key | Action | Key | Action |
|-----|--------|-----|--------|
| WASD | Move (Shift=Sprint) | I | Inventory (41 items) |
| Space/E | Attack | T | Craft (30 recipes) |
| F | Interact/Fish/Gather | C | Stats/Perks (6) |
| Tab | Full Map (+markers) | M | 20 Missions |
| 1-4 | Abilities | P/Esc | Pause+Settings |

## Complete System Overview

**World** — 300x300 FBM noise. 6 biomes. 9 structures. NEXUS anomaly zones. Hidden supply caches. Car wrecks. Wind-animated trees and wildflowers.

**Combat** — Backstab (3x). Critical hits (1.5x, scales with Perception). Patrol Bots fire projectiles. Traps (snare + EMP mine). Throwables (smoke bomb, molotov, lure beacon). Floating damage numbers.

**Enemies** — 9 types + Colossus boss. AI state machine (Unaware→Suspicious→Hunting→Lost with ? / ! / ?! indicators). NEXUS adapts spawn types based on your kill patterns. Biome-specific enemies. Day scaling.

**Survival** — Hunt 3 animal types. Fish. Forage berries (Scavenger perk = no poison). Cook meals, brew herbal tea. Campfire heals HP/stamina/sanity. NEXUS outposts drain sanity. Drink from rivers.

**Story** — 26 terminals. 5 NPCs with trust dialogue + gifts. 4-page cinematic intro. NEXUS direct communication. Harvester capture escape. Hacking mini-game. Day milestones. NEXUS whispers at critical sanity. 6 death quotes.

**Audio** — Procedural drone, title melody, day/night/combat music, bird/cricket ambience, terrain footsteps, NEXUS proximity hum, weather sounds, heartbeat, sanity whispers.

**UI** — HUD with stealth indicator (Hidden/Noticed/HUNTED). Mission compass arrow. Minimap with biome colors. Full map with custom markers. Settings (3 volume sliders + scanlines). Contextual F-key hints. Auto-save.

## What Makes It Special

| Moment | Why It Hits |
|--------|-------------|
| Maya's story | A 10-year-old: *"They took my mom. She came back but she didn't blink."* |
| NEXUS on death | *"I wonder — did you feel what they call hope?"* |
| Day 21 | *"NEXUS speaks in your sleep."* Sanity drops. |
| Critical sanity | NEXUS whispers: *"Join them. They are not lost. They are found."* |
| Viktor's revelation | *"Each integrated human becomes a node. Some seem... happy."* |
| First backstab | 3x damage. Golden burst. The stealth build validates. |
| NEXUS adapts | Kill too many drones? It sends mind probes instead. |
| Anomaly zones | Reality bends. Colors shift. *Consciousness outside biological substrates.* |

## Stats

| Metric | Count | Metric | Count |
|--------|-------|--------|-------|
| Lines of code | 4,630 | Enemy types | 9 + boss |
| Items | 41 | Missions | 20 |
| Recipes | 30 | Story terminals | 26 |
| NPCs | 5 | NEXUS whispers | 6 |
| Biomes | 6 | Perks | 6 |
| Structures | 9 | Animals | 3 |
| Abilities | 4 | Death quotes | 6 |

## Development

50 autonomous commits. 35 logged iterations. Built entirely by Claude Code.

```
index.html  — 17 lines
game.js     — 4,630 lines (everything)
results.tsv — iteration log
```

---

*The development loop never stops. NEXUS adapts. So does the game.*
