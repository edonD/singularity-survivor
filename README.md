# Singularity Survivor

**Current State: Alpha with 8/12 core systems, ~20 min of gameplay**

A 16-bit browser survival game set in post-singularity Alaska. You are Dr. Kael Morrow, the last human offline, hunted by NEXUS — a superintelligence that doesn't want to kill you. It wants to *understand* you.

## Play the Game

| URL | Port |
|-----|------|
| http://34.207.241.19 | 80 |
| http://34.207.241.19:8080 | 8080 |

Just open in any browser. No install needed.

## Controls

| Key | Action |
|-----|--------|
| WASD / Arrows | Move |
| Shift | Sprint (drains stamina) |
| Space / E | Attack |
| F | Talk to NPCs |
| I | Inventory |
| T | Tech Tree / Crafting |
| C | Character Stats / Perks |
| M | Mission Log |
| P / Escape | Pause Menu |
| 1-4 | Abilities (EMP, Cloak, Hack, Shield) |
| S (paused) | Save Game |

## Systems Implemented

- [x] **World Generation** — 300x300 procedural map with value noise. 6 biomes: dense forest, frozen tundra, swampland, alpine mountains, burned ruins, plains. Two rivers with bridges.
- [x] **Character System** — HP, Stamina, Hunger, Thirst, Sanity, Perception, Tech Skill, Stealth, Strength, Endurance. XP & leveling. 6 perks.
- [x] **Survival** — Hunger/thirst depletion, starvation damage, campfire crafting, cooked meals, wild berries (some poisonous!). Swamp/snow movement penalties.
- [x] **Combat** — Real-time melee and ranged. 5 weapon types. Stealth detection system. Projectiles. Stun effects.
- [x] **Enemy Types** — 8 types: Scout Drone, Patrol Bot, Harvester, Mind Probe, NEXUS Sentinel, Watcher (stationary alerter), Mimic (disguised ambusher), Nanoswarm. Each with unique behavior.
- [x] **Tech Tree & Crafting** — 17 recipes across 4 categories. Tier 1-4 progression from bandages to NEXUS Communicator.
- [x] **Mission System** — 14 missions across 3 story acts + side missions. Act-based unlock progression.
- [x] **Story Delivery** — 10 terminals with lore. 3 NPC survivors (Sgt. Rivera, Old Thomas, Dr. Chen) with trust-based dialogue trees. Environmental storytelling.
- [x] **Audio** — Procedural ambient drone, day/night/combat music, terrain-specific footsteps, weather sounds, sanity whispers, low-HP heartbeat.
- [ ] **Abilities** — EMP Pulse, Cloaking, Hacking, Signal Shield implemented. Need more depth.
- [x] **UI/UX** — HUD with all stat bars, minimap, inventory, tech tree, character stats, mission log, title screen, pause, game over.
- [ ] **Visual Polish** — Weather rendering (rain, snow, fog, lightning). Night lighting. Sanity distortion. Need more particle effects and animations.

## What's New

- **Procedural audio engine** — Ambient drone intensifies near NEXUS units. Music shifts between peaceful exploration, eerie night ambience, and tense combat. Heartbeat at low HP. Whispers at low sanity.
- **6 perks system** — Ghost (silent movement), Scavenger (double loot), Berserker (2x damage at low HP), Cold Adapted (ignore snow), Technophage (NEXUS cores heal), Dead Signal (reduced detection)
- **Weather system** — Rain reduces enemy detection and adds visual rain. Snow slows movement. Fog drastically cuts visibility. Thunderstorms cause lightning flashes that EMP-stun nearby NEXUS units.
- **Sanity system** — Depletes from loneliness, darkness, NEXUS proximity. Low sanity causes purple vignette, screen distortion, phantom whispers. Restored by NPC companionship and cabin rest.
- **3 NPC survivors** — Sgt. Rivera (military bunker), Old Thomas (ranger station), Dr. Sarah Chen (research lab). Each has 3-level trust dialogue revealing story secrets.
- **8 enemy types** — Added Watcher (stationary eye that alerts all nearby units), Mimic (disguises as loot, shimmer visible with high Perception), Nanoswarm (flowing cloud of nanobots)
- **4 new structures** — Ranger station, radio tower with fence, hydroelectric dam, multi-room underground research lab
- **300x300 world with 6 biomes** — Tundra in the north with ice and snow. Swampland in the southwest with murky water and hanging moss. Burned ruins in the east. Alpine peaks scattered throughout.
- **14 missions** — Act I (Signal in the Dark, Last Broadcast, Ghosts of Millfield), Act II (The Bunker, Dead Drop, Signal Tower), Act III (The Lab, First Contact), plus 6 side missions

## Known Issues

- Perks cannot be selected yet (UI interaction needs connecting)
- No full map screen (Tab key)
- Mimics don't properly ambush yet
- Campfire doesn't provide warmth/cooking proximity bonus
- No animal hunting yet
- No vehicle quest
- Save/load may not preserve all new state

## Stats

- **Lines of code**: ~2,900
- **Items**: 24 types
- **Enemies**: 8 types
- **Missions**: 14
- **Story terminals**: 10
- **NPCs**: 3
- **Crafting recipes**: 17
- **Biomes**: 6
- **Structures**: 9

## Next Up

- Full map view (Tab key)
- Animal hunting (deer, rabbits) + cooking system
- Perk selection UI
- More side missions and story content
- Screen shake on hits/explosions
- Player walk cycle animation
- Auto-save

---

*Built autonomously by Claude Code on EC2.*
