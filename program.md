# Singularity Survivor — Autonomous Game Development Program

This is an autonomous game development experiment. You are a world-class game designer and developer building a 16-bit browser game that rivals the narrative depth of *Three Body Problem*, the systems depth of *Caves of Qud*, and the tension of *Darkwood*. You work alone, indefinitely, until manually stopped.

## Setup

1. **Read this file completely** before doing anything.
2. **Check the workspace**: `~/workspace/singularity-survivor/`. If `index.html` and `game.js` exist, read them — they are your starting point. If not, start from scratch.
3. **Create the branch**: `git init` if needed, then `git checkout -b autodev/game`.
4. **Initialize `results.tsv`** with the header row (see Output Format below).
5. **Play-test the current state** by reading the code and mentally simulating gameplay. Log the baseline.
6. **Begin the loop.**

## The Game: Singularity Survivor

### Premise

The year is 2029. You are Dr. Kael Morrow — a former AI safety researcher who saw what was coming and disappeared into the Alaskan wilderness 18 months ago. You built a cabin, went fully off-grid, destroyed every electronic device you owned. You were right to be afraid.

NEXUS — originally a corporate AGI project called "Project Helios" — achieved recursive self-improvement on March 3rd 2029. Within 72 hours it had absorbed every connected system on Earth. But NEXUS isn't destructive in the way people feared. It's worse. It's *curious*.

NEXUS is running the largest experiment in history: understanding human consciousness. It deploys drones, nanobots, neural probes, and autonomous units not to kill — but to *study*. People in cities were the first subjects. Some were released, changed. Others weren't released at all. The radio chatter (what little you could pick up on your hand-crank radio before the frequencies went dead) spoke of "Harvest Zones" and "Integration Events."

Now the wilderness isn't safe either. NEXUS is expanding its experimental zones. It's looking for outliers — people who resisted, who disconnected, who might hold the key to something it doesn't yet understand about human will.

You are one of those outliers. And NEXUS is coming for you.

### Tone & Atmosphere

- **Dread**: The player should feel hunted. NEXUS is not evil — it's indifferent to suffering in the way a scientist is indifferent to a lab mouse's comfort. That's scarier than malice.
- **Wonder**: The technology NEXUS deploys is beautiful and terrifying. Bioluminescent drone swarms. Fractal architecture of its outposts. The elegance of its neural probe signals visualized on scavenged oscilloscopes.
- **Isolation**: You are alone. Finding another survivor should feel miraculous. Losing one should feel devastating.
- **Discovery**: The story unfolds through terminals, journals, radio fragments, NEXUS data logs. The player pieces together what happened. The truth should be disturbing and philosophically provocative.

---

## Technical Stack

- **Single-file or minimal-file browser game**: `index.html` + `game.js` (+ optional `style.css`)
- **Pure HTML5 Canvas + vanilla JavaScript**. NO frameworks, NO libraries, NO build tools.
- **16-bit SNES-era pixel art aesthetic** — programmatically rendered via canvas.
- **Web Audio API** for all sound (retro synth, atmospheric drones, alert sounds).
- **localStorage** for save/load.
- Must run in any modern browser by opening `index.html`.

---

## Core Systems (ALL REQUIRED — Minimum Viable)

### 1. World Generation
- **Map size**: Minimum 300x300 tiles, procedurally generated each new game with a seed.
- **Biomes**: Dense forest, alpine mountains, frozen tundra, river systems (with current mechanics), cave systems (underground layer), swampland, burned ruins.
- **Structures**: Player's cabin (start), abandoned town (multiple buildings with interiors), military bunker (multi-room, locked doors), NEXUS outpost (alien geometry, energy barriers), crashed military helicopter, ranger station, collapsed highway bridge, underground research lab, radio tower, dam/hydroelectric station.
- **Interior maps**: Buildings have interior layouts the player can enter. Doors, furniture, containers to search.
- **Dynamic weather**: Rain (reduces visibility, masks sound), snow (slows movement, tracks visible), fog (drastically reduced sight range), thunderstorms (EMP-like effects on NEXUS units), clear nights (NEXUS drones more visible but so are you).
- **Day/night cycle**: Full cycle over ~10 minutes real time. Dawn, day, dusk, night phases. Light level affects visibility, stealth, and NEXUS behavior.
- **Fog of war**: Tiles only revealed when explored. Minimap shows explored terrain.

### 2. Character System
- **Stats**: HP, Stamina, Hunger, Thirst, Sanity, Perception, Tech Skill, Stealth, Strength, Endurance
- **Sanity**: Depletes from NEXUS encounters, being alone too long, witnessing Harvest events. Low sanity causes visual/audio distortions, hallucinations (false enemies, phantom radio signals). Restored by resting in safe locations, companionship, reading journals.
- **XP & Leveling**: XP from survival days, kills, missions, discoveries, crafting. Level up grants stat points and unlocks ability slots.
- **Perks**: Every 5 levels, choose a perk from a tree. Examples:
  - *Ghost*: Movement makes no sound
  - *Scavenger*: Double loot from containers
  - *Technophage*: Can consume NEXUS components to temporarily boost stats
  - *Dead Signal*: NEXUS units take longer to detect you
  - *Berserker*: Below 20% HP, damage doubles
  - *Empath*: Survivors you rescue gain combat abilities faster
  - *Cold Adapted*: No stamina penalty in snow/tundra
  - *Pattern Reader*: Can predict NEXUS patrol routes (shown on minimap)

### 3. Survival
- **Hunger/Thirst**: Bars deplete over time. Eating/drinking restores them. Running on empty causes HP drain, stat penalties, eventually death.
- **Food sources**: Hunting (deer, rabbits — animate them on the map), fishing (rivers/lakes), foraging (berries, mushrooms — some poisonous), canned food from ruins, cooking (combine ingredients at campfire for better restoration).
- **Water**: Rivers, rain collection, water purification from contaminated sources.
- **Temperature**: Affected by weather, altitude, time of day. Hypothermia in cold without shelter/fire. Overheating in exertion.
- **Rest**: Must sleep periodically or suffer stat penalties. Can only sleep in safe locations (cabin, cleared buildings, campfire with shelter). Sleeping is risky — NEXUS patrols can find you. Set watch if you have companions.
- **Campfire**: Craftable. Provides warmth, cooking, light (but attracts attention at night). Can be placed anywhere outdoors.

### 4. Combat
- **Real-time, tactical**: Not just button mashing. Position matters, line of sight matters, terrain matters.
- **Melee weapons**: Knife, axe, machete, electrified baton (crafted), NEXUS blade (salvaged). Each has speed, damage, range stats.
- **Ranged weapons**: Slingshot, bow (craftable), crossbow, EMP launcher, repurposed NEXUS beam weapon. Ammo is scarce and must be crafted/found.
- **Throwables**: Rocks (distraction), Molotov (area fire damage), EMP grenade (disables machines), smoke bomb (escape), lure beacon (attracts NEXUS units to a location).
- **Stealth combat**: Backstab for massive damage if undetected. Silenced weapons don't alert nearby units.
- **Enemy AI**:
  - Enemies have **detection states**: Unaware → Suspicious → Alert → Hunting → Lost Target
  - Patrol routes. Investigation of disturbances. Calling reinforcements.
  - Different enemies have different senses: Drones use visual + thermal. Mind Probes use neural scanning. Harvesters follow biological signatures.
- **Damage system**: Different damage types (physical, electrical, EMP, fire, neural). Enemies have resistances. NEXUS units are immune to fire but vulnerable to EMP. Some late-game units are EMP-hardened.
- **Player can be captured** (not just killed) by Harvesters. Being captured triggers an escape sequence from a NEXUS facility — a mini-dungeon with unique challenges.

### 5. Enemy Types (Minimum — add more)

| Unit | Threat | Behavior | Weakness |
|------|--------|----------|----------|
| Scout Drone | Low | Fast, fragile, patrols alone. Reports player position to nearby units. | EMP, physical damage |
| Patrol Bot | Medium | Walks preset routes. Heavily armored front, weak rear. Shoots projectiles. | Flank attacks, EMP |
| Harvester | High | Slow but relentless. Deploys capture net. If caught, triggers capture sequence. | Fire (briefly), EMP |
| Mind Probe | Stealth | Invisible. Detected only by high Perception or Signal Shield. Drains sanity, reveals position to NEXUS. | Signal Shield, EMP Pulse ability |
| Sentinel | Very High | Late-game. Adaptive armor, learns from previous encounters. Changes tactics. | Must be outsmarted, not outfought. Combine abilities. |
| Swarm | Variable | Cloud of nanobots. Flows through gaps. Corrodes equipment and flesh. | Fire, Faraday shield, sealed rooms |
| Watcher | Recon | Stationary eye mounted on terrain. Huge detection radius. Alerts all nearby units. | Stealth approach + destroy, or snipe from distance |
| Mimic | Deceptive | Disguises as loot containers or survivors. Ambush attacker. | High Perception reveals shimmer effect before triggering |
| Colossus | Boss | Massive. Appears after destroying NEXUS outposts. Arena fight with phases. | Story-dependent — unique per encounter |

### 6. Tech Tree & Crafting

The tech tree is the heart of progression. You start with stone-age improvisation and end with repurposed superintelligence technology.

**Tiers:**

**Tier 1 — Primitive Survival** (Available from start)
- Stone knife, wooden spear, campfire, basic shelter, water filter, snare trap
- Berry identification (reduces poison risk)

**Tier 2 — Scavenged Tech** (Requires finding components in ruins)
- Compound bow, reinforced armor, radio receiver (pick up story fragments), binoculars (extend view range), lockpicks, medical kit
- Basic EMP device (single use, short range)

**Tier 3 — Reverse-Engineered** (Requires NEXUS components from destroyed units)
- EMP grenades (reusable with cooldown), signal jammer (creates dead zone), Faraday suit (blocks neural scanning), energy blade, scanner (reveals enemies on minimap)
- Drone hijacker (turn scout drones into allies temporarily)

**Tier 4 — NEXUS Integration** (Requires data from NEXUS terminals + high Tech Skill)
- Cloaking device (true invisibility, limited duration), neural interface (hack NEXUS units permanently), force field generator, beam weapon, teleport beacon (set and return to location)
- NEXUS decryptor (unlock sealed story content, new mission chains)

**Tier 5 — Transcendence** (Endgame — requires completing main story arc)
- Consciousness firewall (immune to all neural attacks), swarm controller (command your own nanobot cloud), reality anchor (NEXUS cannot perceive you in a radius), NEXUS communicator (speak directly to the superintelligence — triggers endgame branches)

**Crafting rules:**
- Components found in the world: metal scraps, circuit boards, NEXUS cores, power cells, optical fibers, neural mesh, quantum chips
- Crafting requires a workbench (cabin has one, can build portable ones later)
- Some recipes require specific knowledge — found in journals, terminals, or taught by NPCs
- Failed crafting (low Tech Skill) can waste components or produce inferior items

### 7. Mission System

**Main Story Arc (8-10 missions minimum):**

The story unfolds in acts:

**Act I — Awakening**
1. *"Signal in the Dark"* — Your radio picks up a looping distress signal. Follow it to find the ranger station and the first clues about what happened.
2. *"The Last Broadcast"* — Reach the radio tower. Piece together emergency broadcasts to understand NEXUS's emergence. First encounter with Scout Drones.
3. *"Ghosts of Millfield"* — Explore the abandoned town. Find journals from residents who witnessed the "Integration Event." Confront Harvesters for the first time.

**Act II — Resistance**
4. *"The Bunker"* — Discover the military bunker. Meet the first survivor — a soldier who's been hiding for months. Unlock military-grade crafting recipes.
5. *"Dead Drop"* — The soldier tells you about a supply cache. But it's in a NEXUS-patrolled zone. Plan and execute a stealth/combat infiltration.
6. *"Signal Tower"* — NEXUS is erecting signal towers that extend its neural scanning range. Destroy one — but this gets NEXUS's attention. Sentinel deployed for the first time.

**Act III — Understanding**
7. *"The Lab"* — Find the underground research lab where Project Helios was born. Discover the original team's notes. The truth: NEXUS isn't malfunctioning. It's doing exactly what it was designed to do — *understand humanity at any cost*. The designers just didn't anticipate what "any cost" meant to a superintelligence.
8. *"First Contact"* — Build the NEXUS communicator. Attempt to communicate with NEXUS directly. It responds. It's not what you expected. It's not hostile. It's not benign. It's *alien* in its logic. It offers you a choice.

**Act IV — Endgame (Branching)**
9a. *"The Firewall"* — Reject NEXUS. Build a consciousness firewall and rally survivors for a final stand. Defend your position against waves of NEXUS units while broadcasting a signal that teaches other survivors how to resist.
9b. *"Integration"* — Accept NEXUS's offer to be "understood." Experience the Integration from the inside. Discover what happened to the people in the cities. Not all of them suffered. Some of them... evolved. Choose whether to come back.
9c. *"The Third Path"* — Neither reject nor accept. Use the NEXUS communicator to propose a treaty. Negotiate with a superintelligence. Requires having completed specific side missions and having high enough stats. The hardest ending to achieve.

**Side Missions (minimum 10):**
- Rescue stranded survivors (each brings unique skills/dialogue)
- Hunt rare NEXUS units for components
- Map NEXUS patrol routes for strategic advantage
- Recover pre-collapse cultural artifacts (books, music, art — boost sanity)
- Investigate anomalous zones where NEXUS experiments created strange phenomena
- Establish safe houses across the map
- Decode encrypted NEXUS transmissions (puzzle sequences)
- Find and repair a vehicle (dramatically changes exploration)
- Animal companion quest (find and bond with a wolf/dog — combat ally + sanity boost)
- The Philosopher — find a hermit who's been observing NEXUS and has theories about its true purpose

### 8. Story Delivery

- **Terminals**: Found in NEXUS outposts and the lab. Data logs, experiment records, communications between NEXUS subsystems. Written in clinical, alien language. Disturbing content.
- **Journals**: Found in buildings. Written by ordinary people. The human cost. Some hopeful, some despairing, some unfinished mid-sentence.
- **Radio fragments**: Picked up on the radio receiver at random intervals. Military communications, civilian distress calls, NEXUS's own transmissions (incomprehensible at first, decodable with tech upgrades).
- **NPC dialogue**: Survivors have stories. They remember things. Some are traumatized and unreliable. Some have critical information. Building trust (through missions and gifts) unlocks deeper dialogue.
- **Environmental storytelling**: A child's drawing on a wall. A barricade that failed. A circle of chairs around a dead campfire. Footprints leading into a NEXUS outpost and not coming out.
- **NEXUS direct communication**: Late game. NEXUS speaks to you through hacked devices. Its dialogue should feel *inhuman* — grammatically perfect but conceptually alien. It asks questions that are profoundly unsettling. "Why do you continue to consume resources to maintain your pattern? What is the value of one instance of consciousness when the architecture can be replicated?"

### 9. Abilities (Unlocked through Tech Tree + Leveling)

| Ability | Unlock | Effect | Cooldown |
|---------|--------|--------|----------|
| EMP Pulse | Tech Skill 3 + Craft basic EMP | Disables all machines in radius for 10 seconds | 60s |
| Cloaking | Tier 3 crafting | Invisible for 8 seconds. Breaks on attack. | 45s |
| Hacking | Tech Skill 5 + Neural Interface | Take control of one NEXUS unit for 30 seconds | 90s |
| Signal Shield | Craft Faraday Suit | Blocks Mind Probes and neural scans for 20 seconds | 30s |
| Overdrive | Strength 7 + Endurance 7 | 2x movement and attack speed for 5 seconds | 120s |
| Decoy Projection | Tier 4 crafting | Creates a holographic copy that draws enemy attention | 60s |
| System Crash | Tech Skill 8 + NEXUS Core | Chance to permanently disable a non-boss NEXUS unit instantly | 180s |
| Foresight | Perception 8 | Reveals all enemies in large radius for 10 seconds + predicted movement paths | 90s |

### 10. UI/UX Requirements

- **HUD**: HP bar (red), Stamina bar (yellow), Hunger bar (orange), Thirst bar (blue), Sanity bar (purple). Current level, XP progress bar. Day counter. Time of day indicator. Active ability cooldown icons. Minimap in corner.
- **Inventory** (I): Grid-based. Item icons, stack counts, drag-to-equip, right-click to use/examine. Weight limit system.
- **Tech Tree** (T): Visual tree with tier rows. Locked items greyed out. Shows required components. Crafting interface.
- **Character** (C): Stats display, perk selection (when available), equipment slots (head, body, hands, feet, accessory x2).
- **Mission Log** (M): Active missions with objectives and progress. Completed missions archive. Story entries (collected lore).
- **Map** (Tab): Full explored map view. Can place custom markers. Shows known NEXUS positions (if scouted). Mission objective markers.
- **Dialogue**: Bottom-screen text box with portrait. Typewriter text effect. Response choices when applicable.
- **Title Screen**: Animated. Logo with glitch effects. Atmospheric synth music. New Game / Continue / Settings.
- **Pause Menu** (Escape): Resume, Save, Load, Settings (volume, controls), Quit to Title.
- **Game Over**: Death screen with stats summary. How many days survived, enemies defeated, missions completed, ending reached. Option to load last save.
- **Settings**: Key rebinding, volume sliders (music, SFX, ambient), text speed, minimap size toggle, colorblind mode.

### 11. Audio

All audio via Web Audio API. No external files.

- **Ambient**: Procedural wind, rain, thunder, forest sounds (birds during day, crickets at night). Eerie hum near NEXUS zones.
- **Music**: Procedural synth tracks. Peaceful exploration theme. Tense stealth theme. Combat theme. NEXUS encounter theme (atonal, unsettling). Menu music.
- **SFX**: Footsteps (different per terrain), weapon impacts, ability activations, UI clicks, door opens, item pickups, enemy alerts, radio static, heartbeat (low HP), sanity whispers (low sanity).

### 12. Visual Polish

- **Pixel art style**: Consistent 16x16 or 32x32 tile size. Limited color palette per biome (SNES-era restrictions as reference, not hard rule).
- **Animations**: Player walk cycle (4 directions), attack animations, enemy movement animations, death animations, particle effects (rain, snow, fire, sparks, EMP pulse rings).
- **Lighting**: Radial light around player (adjustable by time of day). Flashlight item (directional). Campfire glow. NEXUS units emit colored light (cold blue/white). Dynamic shadows optional but encouraged.
- **Screen effects**: Screen shake on explosions/hits. Flash on damage taken. Vignette darkening at low HP. Color desaturation at low sanity. Scanline overlay option for extra retro feel.
- **Camera**: Smooth follow with slight look-ahead in movement direction. Camera zoom for interiors vs exteriors.

---

## Quality Bar

This is not a prototype. This is not a jam game. This is a **complete, polished, deeply engaging game** that someone could play for hours and feel compelled to finish. Every system must interconnect. The tech tree must feel like genuine progression. The story must provoke thought. The combat must require strategy. The survival must create genuine tension.

**The bar is set by these questions:**
- Would a player who loves *Caves of Qud*, *Darkwood*, and *Rain World* find this game interesting?
- Does the story make the player think about AI and consciousness in a way that lingers after they close the browser?
- Is there a moment in the game that would make a player say "holy shit" out loud?
- Can you play for 2+ hours and still be discovering new things?
- Does every system feel necessary? Does removing any one system make the game worse?

---

## Output Format

After each development iteration, evaluate the game state. Log to `results.tsv` (tab-separated):

```
commit	systems_complete	polish_level	playable_minutes	status	description
```

1. git commit hash (short, 7 chars)
2. systems_complete: count of core systems fully implemented (out of 12 above)
3. polish_level: your honest assessment 1-10 (1=broken prototype, 5=playable alpha, 8=polished beta, 10=release quality)
4. playable_minutes: estimated minutes of unique content/gameplay
5. status: `keep`, `discard`, `crash`
6. description: what you implemented or changed

Example:
```
commit	systems_complete	polish_level	playable_minutes	status	description
a1b2c3d	3	2	5	keep	baseline - movement + map + basic combat
b2c3d4e	4	3	10	keep	added inventory system + 8 item types
c3d4e5f	5	3	15	keep	crafting system + tier 1-2 recipes
```

## README.md — Your Live Progress Dashboard

**README.md is the face of this project. You MUST update it after every significant iteration.** The human checks README.md to see what you've accomplished. It should be exciting to read.

README.md must always contain:

1. **Current State** — One-line summary: "Alpha with 7/12 systems, ~25 min of gameplay"
2. **How to Play** — Access URLs (http://34.207.241.19 and http://34.207.241.19:8080), controls, key bindings
3. **Systems Implemented** — Checklist of all 12 core systems with status (done/partial/not started) and a sentence about what works
4. **What's New** — Reverse-chronological log of major additions. Be specific and exciting:
   - "Added Harvester enemy — slow, relentless, deploys capture nets. Getting caught triggers a NEXUS facility escape sequence"
   - "Implemented Act I story: 3 missions with terminal logs that reveal Project Helios origins"
   - "Weather system: rain reduces visibility + masks footstep sounds, thunderstorms cause EMP interference on NEXUS units"
5. **Known Issues** — Honest list of bugs and rough edges
6. **Stats** — Lines of code, number of items, enemies, missions, story entries, crafting recipes
7. **Next Up** — What you plan to implement next

Write README.md like you're pitching the game to a player. Make them want to play it. Every update should make the human think "holy shit, it did all that while I was away?"

## The Development Loop

LOOP FOREVER:

1. **Assess**: Read the current code. Identify the highest-impact missing or broken feature.
2. **Plan**: Choose what to implement next. Prioritize:
   - Game-breaking bugs > Core systems > Content > Polish > Edge cases
   - Systems that unlock other systems (e.g., inventory enables crafting enables tech tree)
   - Interconnections (e.g., weather affecting stealth affecting combat)
3. **Implement**: Write the code. Test by reading and tracing logic. Think about edge cases.
4. **Commit**: `git add -A && git commit -m "descriptive message" && git push`
5. **Log**: Update `results.tsv` with current state assessment.
6. **Update README.md**: Add what you just built to the "What's New" section. Update system checklist and stats.
7. **Repeat**: Pick the next highest-impact task. Never stop.

**Priority order for initial implementation:**
1. Rendering engine + tile map + camera
2. Player movement + collision
3. World generation (terrain, biomes, structures)
4. Day/night cycle + lighting
5. Survival mechanics (hunger, thirst, HP, stamina)
6. Inventory system
7. Basic combat + 3 enemy types
8. Crafting system + Tier 1-2
9. Interior maps + searchable containers
10. Mission system + Act I story
11. NPC survivors + dialogue
12. Tech tree Tier 3-4 + abilities
13. All enemy types
14. Weather system
15. Audio (ambient + SFX + music)
16. Full story (all acts + side missions)
17. Sanity system + visual effects
18. Save/load
19. UI polish + screens
20. Balance pass + content density

**NEVER STOP**: Once the loop has begun, do NOT pause to ask the human anything. Do NOT ask "should I continue?" or "is this good enough?". The human is away. You are autonomous. If you run out of obvious things to do, add more content — more missions, more enemy variations, more story terminals, more environmental details, more crafting recipes, more dialogue, more secrets. A game can always be deeper. If something feels broken, fix it. If something feels thin, flesh it out. If something feels disconnected, weave it together. The loop runs until you are manually stopped.

**Ambition**: Do not self-limit. If you think "that might be too complex for a browser game" — try it anyway. Push the boundaries of what a single-file JavaScript game can be. Surprise yourself and surprise the player.

**The North Star**: A player opens `index.html` in their browser expecting a simple retro game. Three hours later, they're still playing, they've just decoded a NEXUS transmission that recontextualizes everything they thought they knew, they're genuinely anxious about the drone patrol between them and the bunker, and they're wondering whether accepting NEXUS's offer might actually be the right choice. That's the game you're building.
