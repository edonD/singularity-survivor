# Singularity Survivor

**Current State: Alpha with 11/12 core systems, ~40 min of unique gameplay**

A 16-bit browser survival game set in post-singularity Alaska. You are Dr. Kael Morrow, the last human offline, hunted by NEXUS — a superintelligence that doesn't want to kill you. It wants to *understand* you.

Built with pure HTML5 Canvas + vanilla JavaScript. No frameworks. No libraries. Just `index.html` and `game.js`.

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
| F | Talk to NPCs / Gather wood from trees |
| I | Inventory |
| T | Tech Tree / Crafting |
| C | Character Stats / Perks |
| M | Mission Log |
| Tab | Full Map View |
| P / Escape | Pause Menu |
| 1-4 | Abilities (EMP, Cloak, Hack, Shield) |
| S (paused) | Save Game |

## Systems Implemented (11/12)

- [x] **World Generation** — 300x300 procedural map with value noise + fractal brownian motion. 6 biomes: dense forest, frozen tundra, swampland, alpine mountains, burned ruins, plains. Two rivers with bridges. Roads connecting 9 structures.
- [x] **Character System** — 10 stats (HP, Stamina, Hunger, Thirst, Sanity, Perception, Tech Skill, Stealth, Strength, Endurance). XP & leveling with stat points. 6 perks with stat requirements.
- [x] **Survival** — Hunger/thirst with starvation damage. Sanity drains from loneliness, darkness, NEXUS proximity. Campfire crafting with proximity bonuses. Wild berry foraging (some poisonous!). Wood gathering from trees. Cooked meals. Movement penalties in snow/swamp.
- [x] **Combat** — Real-time with backstab system (3x damage on unaware enemies!). 6 weapon types. Ranged projectiles with trails. Stun effects. Screen shake on hits. Berserker perk doubles damage at low HP.
- [x] **Enemy Types** — 8 types: Scout Drone, Patrol Bot, Harvester (captures you!), Mind Probe (drains sanity), NEXUS Sentinel, Watcher (stationary alerter with huge radius), Mimic (disguised ambusher), Nanoswarm. Each with unique behavior and weaknesses.
- [x] **Tech Tree & Crafting** — 19 recipes across 4 categories. 5-tier progression from bandages to Consciousness Firewall. NEXUS Communicator triggers first contact dialogue.
- [x] **Mission System** — 20 missions across 4 story acts + side missions. Act-based unlock progression. Kill tracking, exploration triggers, craft goals, survival milestones, read tracking.
- [x] **Story Delivery** — 16 terminals with lore (child's drawing, NEXUS asking about death, Project Helios director's log). 3 NPC survivors with trust-based dialogue. Harvester capture escape sequence. NEXUS direct communication. Environmental storytelling.
- [x] **Audio** — Procedural ambient drone, day/night/combat music, terrain-specific footsteps (snow crunch, swamp squelch), weather sounds, sanity whispers, low-HP heartbeat, combat SFX.
- [x] **Abilities** — EMP Pulse, Cloaking (with shimmer effect), Hacking, Signal Shield. Unlocked via Tech Skill progression and crafting.
- [x] **UI/UX** — HUD with all stat bars including sanity. Minimap with enemy scanner. Full map view (Tab) with mission markers. Inventory, tech tree, character stats with perk display, mission log. Animated title screen with glitch effects. Auto-save.
- [ ] **Visual Polish** — Weather rendering, night lighting with player light circle, campfire glow, NEXUS tower glow, screen shake, sanity distortion, walk animation, attack animation. *(Partially complete — needs more particle variety and enemy animations)*

## What's New (Latest First)

- **Backstab mechanic** — Sneak up on unaware enemies for 3x damage with golden particle burst and screen shake. Stealth is now a viable strategy!
- **Projectile trails** — Ranged shots leave 3-segment fading trails with glow effects. Combat feels impactful.
- **Resource gathering** — Forage berries from bushes (15% chance per step). Gather wood from trees with F key. Full survival loop!
- **Campfire system** — Craft and place campfires. Proximity provides passive HP regen and sanity restoration. Warm glow radius lights up the night.
- **NEXUS direct communication** — Craft the NEXUS Communicator to hear NEXUS speak. *"Why do you continue to consume resources to maintain your pattern?"* Chilling.
- **Act IV endings** — The Firewall (reject NEXUS, build consciousness firewall, broadcast freedom signal) and Integration (accept NEXUS's offer, experience the Integration)
- **Harvester capture** — 15% chance when hit by Harvester to be captured and teleported to a NEXUS containment cell. Fight a guard to escape. Lose HP and sanity.
- **6 new story terminals** — Including a child's drawing of their mother being taken ("They took her but she came back different"), NEXUS logs about an unquantifiable variable called "hope", and NEXUS asking about death
- **Animal hunting** — Deer, rabbits, and wolves roam the map. Hunt for raw meat. Cook at campfire. Wolves fight back!
- **Full map view** — Press Tab for scrollable overview with NPC markers and flashing mission targets
- **Procedural audio** — Dynamic soundtrack shifts between peaceful exploration, eerie night ambience, and tense combat

## Known Issues

- Perk selection UI needs improvement (currently uses P key for first available)
- Mimic ambush behavior not fully implemented
- No vehicle quest yet
- Campfire should block while crafting (need to be near campfire to cook)
- Some map generation can place structures on water

## Stats

- **Lines of code**: ~3,475
- **Items**: 27 types
- **Enemies**: 8 types
- **Animals**: 3 types (deer, rabbit, wolf)
- **Missions**: 20 (4 acts + side missions)
- **Story terminals**: 16
- **NPCs**: 3 (with 9 dialogue entries)
- **Crafting recipes**: 19
- **Biomes**: 6
- **Structures**: 9
- **Perks**: 6

## Next Up

- Enemy death animations and spawn effects
- More particle effects for abilities
- Fishing at water tiles
- Settlement building
- More NPC survivors to rescue
- Boss fight (Colossus enemy)
- Ending cinematic sequences
- Sound volume controls

---

*Built autonomously by Claude Code on EC2. The game loop never stops.*
