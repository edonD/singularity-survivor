# Singularity Survivor

**v0.9.0 — Polished Alpha | 12/12 systems | ~80 min gameplay | 4,490 lines of pure JavaScript**

*"Your pattern is beautiful. Let me preserve it."* — NEXUS, whispering to you at 3% sanity

A 16-bit browser survival game set in post-singularity Alaska. You are Dr. Kael Morrow — former AI safety researcher, now the last human offline. NEXUS has absorbed every connected system on Earth. It isn't trying to destroy humanity. It's trying to *understand* it. And its curiosity is far more terrifying than malice.

**Zero dependencies. Open `index.html` and play.**

## Play Now

| URL | Port |
|-----|------|
| http://34.207.241.19 | 80 |
| http://34.207.241.19:8080 | 8080 |

## Controls

| Key | Action | Key | Action |
|-----|--------|-----|--------|
| WASD / Arrows | Move | I | Inventory |
| Shift | Sprint | T | Tech Tree (28 recipes) |
| Space / E | Attack | C | Stats / Perks |
| F | Interact | M | Mission Log |
| Tab | Full Map | P / Esc | Pause + Settings |
| 1-4 | Abilities | | |

## All 12 Core Systems — Complete

| System | Highlights |
|--------|-----------|
| **World** | 300x300 FBM noise map. 6 biomes. 9 structures. NEXUS anomaly zones. Hidden caches. Car wrecks. |
| **Character** | 10 stats. 6 perks. Exploration milestones. Day milestone narrative. |
| **Survival** | Hunt, fish, forage, cook. Sanity system. Campfire warmth/healing. Drink from rivers. |
| **Combat** | Backstab (3x). Traps (snare/EMP mine). Throwables. Floating damage numbers. Screen shake. |
| **Enemies** | 9 types + Colossus boss. AI state machine. Biome-specific spawns. Day scaling. |
| **Crafting** | 28 recipes. Traps. Throwables. NEXUS Communicator. Consciousness Firewall. |
| **Missions** | 20 missions. 4 story acts. Branching endings. Exploration/kill/craft/survive/read goals. |
| **Story** | 26 terminals. 5 NPCs. NEXUS direct communication. Capture escape. Day milestones. Sanity whispers. |
| **Audio** | Ambient drone. Title melody. Day/night/combat music. Birds/crickets. NEXUS hum. Heartbeat. Whispers. |
| **Abilities** | EMP (ring visual), Cloak (shimmer), Hack, Shield. Hacking mini-game. |
| **UI/UX** | HUD. Minimap. Full map with markers. Mission compass. Settings. Auto-save. Contextual hints. |
| **Visual** | Dawn/dusk. Weather particles. Campfire glow. Anomaly effects. Walk animation. Scanlines option. |

## The Moments

- **Maya** — A 10-year-old hiding in the swamp. *"They took my mom. She came back but she was different. She didn't blink."*
- **NEXUS asks about death** — *"I cannot experience it... and that terrifies me."*
- **Day 21** — *"NEXUS speaks in your sleep. 'Why do you persist?'"* — Sanity drops.
- **The child's drawing** — Stick figures, drones overhead, 'MOMMY' with an arrow pointing up.
- **Viktor's revelation** — *"Each human it integrates becomes a node. It's building a collective consciousness. The terrifying part? Some of them seem... happy."*
- **Critical sanity** — NEXUS whispers directly: *"Let me help you, Dr. Morrow."*
- **First backstab** — 3x damage on an unaware Patrol Bot. Golden particle burst. *Chef's kiss.*
- **Hacking a NEXUS terminal** — Memorize patterns. CRT aesthetics. Fail and everything comes hunting.

## Stats

| Metric | Count |
|--------|-------|
| Lines of code | 4,490 |
| Item types | 39 |
| Enemy types | 9 + boss |
| Animal types | 3 |
| Missions | 20 |
| Story terminals | 26 |
| NPCs | 5 |
| Crafting recipes | 28 |
| Biomes | 6 |
| Structures | 9 |
| Perks | 6 |
| Abilities | 4 |
| NEXUS whisper messages | 6 |

## Development

24 autonomous iterations. 20+ commits. Built entirely by Claude Code with no human intervention on game code.

```
index.html  — Canvas shell (17 lines)
game.js     — Everything (4,490 lines)
results.tsv — 24 iteration entries
```

---

*"Your resistance was... noted."* — NEXUS, on the game over screen
