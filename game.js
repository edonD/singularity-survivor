// ============================================================
// SINGULARITY SURVIVOR - Complete 16-bit Style Browser Game
// ============================================================

// --- CONSTANTS ---
const TILE = 16;
const MAP_W = 300, MAP_H = 300;
const VIEW_W = 25, VIEW_H = 19;
const CANVAS_W = VIEW_W * TILE, CANVAS_H = VIEW_H * TILE + 48; // +48 for HUD
const DAY_LENGTH = 36000; // frames per full day cycle (~10 min at 60fps)
const NIGHT_START = 0.65, NIGHT_END = 0.15;

// SNES-style palette
const PAL = {
  black: '#0f0f23', white: '#e8e8e8', gray: '#6b6b6b', darkgray: '#3a3a3a',
  green: '#2d5a1e', lightgreen: '#4a8c2a', darkgreen: '#1a3a10',
  blue: '#1a3a6e', lightblue: '#3a7ac4', water: '#2244aa',
  brown: '#6e4a2a', darkbrown: '#3e2a1a', lightbrown: '#9e7a4a',
  red: '#c42a2a', lightred: '#e85a5a', darkred: '#7a1a1a',
  yellow: '#d4aa00', orange: '#c47a2a', purple: '#6a2aaa',
  cyan: '#2aaac4', skin: '#d4a870', metal: '#8899aa',
  nexus: '#00ffcc', nexusdark: '#007766', nexusglow: '#44ffdd',
  floor: '#5a5a4a', wall: '#4a4a3a', road: '#6a6a5a',
};

// Tile types
const T = {
  GRASS: 0, TREE: 1, WATER: 2, ROCK: 3, ROAD: 4, FLOOR: 5, WALL: 6, DOOR: 7,
  CABIN_FLOOR: 8, SAND: 9, MOUNTAIN: 10, BUSH: 11, LOOT: 12, TERMINAL: 13,
  TOWER: 14, BRIDGE: 15, SNOW: 16, ICE: 17, SWAMP: 18, SWAMP_TREE: 19,
  CAVE_FLOOR: 20, CAVE_WALL: 21, BURNED: 22, RUINS_FLOOR: 23, DEEP_WATER: 24,
  CAMPFIRE: 25, FENCE: 26
};

const SOLID = new Set([T.TREE, T.WATER, T.ROCK, T.WALL, T.MOUNTAIN, T.TOWER, T.CAVE_WALL, T.DEEP_WATER, T.FENCE, T.SWAMP_TREE]);

// --- CANVAS SETUP ---
const canvas = document.getElementById('gc');
const ctx = canvas.getContext('2d');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;

// Scale canvas to fit screen
function resizeCanvas() {
  const scaleX = window.innerWidth / CANVAS_W;
  const scaleY = window.innerHeight / CANVAS_H;
  const scale = Math.floor(Math.min(scaleX, scaleY));
  const finalScale = Math.max(1, scale);
  canvas.style.width = (CANVAS_W * finalScale) + 'px';
  canvas.style.height = (CANVAS_H * finalScale) + 'px';
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// --- AUDIO ENGINE ---
const AudioCtx = window.AudioContext || window.webkitAudioContext;
let audioCtx = null;
function ensureAudio() { if (!audioCtx) audioCtx = new AudioCtx(); }

function playSound(freq, dur, type = 'square', vol = 0.15, category = 'sfx') {
  ensureAudio();
  const volMult = category === 'music' ? settings.musicVol : (category === 'ambient' ? settings.ambientVol : settings.sfxVol);
  try {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol * volMult, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + dur);
  } catch(e) {}
}

function sfx_step() { playSound(100 + Math.random()*50, 0.05, 'triangle', 0.05); }
function sfx_hit() { playSound(200, 0.1, 'square', 0.2); playSound(80, 0.15, 'sawtooth', 0.15); }
function sfx_hurt() { playSound(150, 0.2, 'sawtooth', 0.2); playSound(80, 0.3, 'square', 0.1); }
function sfx_pickup() { playSound(440, 0.1, 'square', 0.15); playSound(660, 0.1, 'square', 0.15); }
function sfx_craft() { playSound(330, 0.1, 'triangle', 0.15); playSound(440, 0.08, 'triangle', 0.15); playSound(550, 0.08, 'triangle', 0.15); }
function sfx_levelup() { playSound(440, 0.15, 'square', 0.2); setTimeout(()=>playSound(550,0.15,'square',0.2),100); setTimeout(()=>playSound(660,0.2,'square',0.2),200); }
function sfx_emp() { playSound(60, 0.4, 'sawtooth', 0.3); playSound(40, 0.5, 'square', 0.2); }
function sfx_select() { playSound(500, 0.05, 'square', 0.1); }
function sfx_deny() { playSound(200, 0.15, 'square', 0.15); playSound(150, 0.15, 'square', 0.15); }
function sfx_explosion() { playSound(60, 0.3, 'sawtooth', 0.3); playSound(30, 0.5, 'square', 0.2); }
function sfx_drone() { playSound(800, 0.05, 'sine', 0.08); }

// --- AMBIENT AUDIO ---
let ambientState = { lastNote: 0, musicTimer: 0, combatMusic: false, droneNode: null, droneGain: null };

function startAmbientDrone() {
  ensureAudio();
  if (ambientState.droneNode) return;
  try {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 55;
    gain.gain.value = 0;
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    ambientState.droneNode = osc;
    ambientState.droneGain = gain;
  } catch(e) {}
}

function updateAmbientAudio() {
  if (!audioCtx) return;
  startAmbientDrone();

  // Ambient drone volume - louder near NEXUS, at night
  if (ambientState.droneGain) {
    let targetVol = 0.02;
    if (isNightTime()) targetVol = 0.04;
    // Near NEXUS
    for (const e of enemies) {
      if (e.alive && Math.abs(e.x - player.x) + Math.abs(e.y - player.y) < 10) {
        targetVol = Math.max(targetVol, 0.06);
        break;
      }
    }
    // Sanity affects drone
    if (player.sanity < 30) targetVol += (30 - player.sanity) / 30 * 0.04;
    const g = ambientState.droneGain.gain;
    g.setTargetAtTime(targetVol, audioCtx.currentTime, 0.5);

    // Shift drone frequency based on danger
    if (ambientState.droneNode) {
      let targetFreq = 55;
      if (ambientState.combatMusic) targetFreq = 82;
      if (player.sanity < 20) targetFreq = 40 + Math.random() * 10;
      ambientState.droneNode.frequency.setTargetAtTime(targetFreq, audioCtx.currentTime, 1);
    }
  }

  // Check combat state
  let inCombat = false;
  for (const e of enemies) {
    if (e.alive && e.alertTimer > 0 && Math.abs(e.x - player.x) + Math.abs(e.y - player.y) < 12) {
      inCombat = true; break;
    }
  }
  ambientState.combatMusic = inCombat;

  // Procedural music notes
  ambientState.musicTimer--;
  if (ambientState.musicTimer <= 0) {
    if (inCombat) {
      // Tense combat notes
      const combatNotes = [110, 130, 147, 165, 196, 220];
      playSound(combatNotes[Math.floor(Math.random() * combatNotes.length)], 0.2, 'square', 0.06);
      ambientState.musicTimer = 15 + Math.floor(Math.random() * 15);
    } else if (isNightTime()) {
      // Eerie night notes
      const nightNotes = [110, 123, 147, 165, 185];
      playSound(nightNotes[Math.floor(Math.random() * nightNotes.length)], 0.4, 'sine', 0.03);
      ambientState.musicTimer = 90 + Math.floor(Math.random() * 120);
    } else {
      // Peaceful exploration
      const dayNotes = [220, 261, 294, 330, 349, 392, 440];
      playSound(dayNotes[Math.floor(Math.random() * dayNotes.length)], 0.3, 'triangle', 0.025);
      ambientState.musicTimer = 120 + Math.floor(Math.random() * 180);
    }
  }

  // Weather sounds
  if (weather.type === 'rain' || weather.type === 'thunderstorm') {
    if (frameCount % 10 === 0) {
      playSound(100 + Math.random() * 200, 0.1, 'triangle', 0.01);
    }
  }

  // NEXUS proximity hum
  let nearNexus = false;
  for (let dy = -3; dy <= 3; dy++) {
    for (let dx = -3; dx <= 3; dx++) {
      const mx = player.x + dx, my = player.y + dy;
      if (mx >= 0 && mx < MAP_W && my >= 0 && my < MAP_H && map[my][mx] === T.TOWER) {
        nearNexus = true;
      }
    }
  }
  if (nearNexus && frameCount % 30 === 0) {
    playSound(55 + Math.random() * 10, 0.3, 'sine', 0.03, 'ambient');
  }

  // Ambient nature sounds
  if (!isNightTime() && frameCount % 240 === 0 && Math.random() < 0.3) {
    // Bird chirps during day
    const birdFreq = 1200 + Math.random() * 800;
    playSound(birdFreq, 0.08, 'sine', 0.02, 'ambient');
    setTimeout(() => playSound(birdFreq * 1.2, 0.06, 'sine', 0.015, 'ambient'), 100);
  }
  if (isNightTime() && frameCount % 120 === 0 && Math.random() < 0.2) {
    // Cricket sounds at night
    playSound(4000 + Math.random() * 1000, 0.03, 'sine', 0.008, 'ambient');
  }

  // Sanity whispers at low sanity
  if (player.sanity < 15 && frameCount % 300 === 0) {
    playSound(200 + Math.random() * 100, 0.5, 'sawtooth', 0.03);
  }

  // Heartbeat at low HP
  if (player.hp < player.maxHp * 0.25) {
    const hbRate = 30 + Math.floor((1 - player.hp / (player.maxHp * 0.25)) * 20);
    if (frameCount % hbRate === 0) {
      playSound(60, 0.1, 'sine', 0.08);
      setTimeout(() => playSound(50, 0.08, 'sine', 0.06), 100);
    }
  }
}

function sfx_terrain() {
  const tile = map[player.y] && map[player.y][player.x];
  if (tile === T.SNOW || tile === T.ICE) playSound(200 + Math.random()*80, 0.04, 'triangle', 0.03);
  else if (tile === T.SWAMP) playSound(60 + Math.random()*30, 0.06, 'triangle', 0.04);
  else if (tile === T.WATER || tile === T.BRIDGE) playSound(150 + Math.random()*100, 0.05, 'sine', 0.03);
  else sfx_step();
}

// --- INPUT ---
const keys = {};
const keysJustPressed = {};
document.addEventListener('keydown', e => {
  if (!keys[e.key]) keysJustPressed[e.key] = true;
  keys[e.key] = true;
  e.preventDefault();
});
document.addEventListener('keyup', e => { keys[e.key] = false; });
document.addEventListener('click', () => ensureAudio());

function clearJustPressed() {
  for (const k in keysJustPressed) delete keysJustPressed[k];
}

function justPressed(k) { return keysJustPressed[k] || keysJustPressed[k.toLowerCase()] || keysJustPressed[k.toUpperCase()]; }

// --- RANDOM WITH SEED ---
let seed = 12345;
function seededRandom() {
  seed = (seed * 16807 + 0) % 2147483647;
  return (seed - 1) / 2147483646;
}

// --- GAME STATE ---
let gameState = 'title'; // title, playing, inventory, techTree, charStats, missionLog, gameover, paused, dialogue, fullmap, perkSelect, hacking
let frameCount = 0;
let messages = []; // floating messages

// --- WEATHER ---
let weather = {
  type: 'clear', // clear, rain, snow, fog, thunderstorm
  intensity: 0, // 0-1
  timer: 0,
  lightning: 0, // flash timer
  raindrops: [], // visual particles
  windDir: 0,
};

// --- TEMPERATURE ---
let temperature = 20; // celsius, affects player

// --- FLOATING DAMAGE NUMBERS ---
let floatingNumbers = []; // {x, y, text, color, life}

function addFloatingNumber(tx, ty, text, color) {
  floatingNumbers.push({
    x: tx * TILE + 8,
    y: ty * TILE,
    text, color,
    life: 40,
    vy: -1.5
  });
}

// --- SCREEN EFFECTS ---
let screenShake = 0;
let screenFlash = 0;
let screenFlashColor = 'white';

// --- SETTINGS ---
let settings = {
  musicVol: 0.5,
  sfxVol: 0.8,
  ambientVol: 0.5,
  scanlines: false,
  textSpeed: 1,
  minimapSize: 1, // 0=off, 1=normal, 2=large
};

// --- ANIMALS ---
let animals = [];

// --- MAP MARKERS ---
let mapMarkers = []; // {x, y, label, color}

// --- TRAPS ---
let traps = [];

// --- MAP ---
let map = [];
let explored = [];
let items_on_map = []; // {x, y, item}
let terminals = []; // {x, y, text, read}
let enemies = [];
let particles = [];
let projectiles = [];

// --- PLAYER ---
let player = {
  x: 100, y: 100, // tile coords
  px: 0, py: 0, // pixel offset for smooth movement
  dir: 0, // 0=down 1=up 2=left 3=right
  moveTimer: 0,
  hp: 100, maxHp: 100,
  stamina: 100, maxStamina: 100,
  hunger: 100, thirst: 100,
  sanity: 100, maxSanity: 100,
  temperature: 20,
  xp: 0, level: 1, xpNeeded: 50,
  perception: 3, techSkill: 1, stealth: 1, attack: 5, defense: 2,
  strength: 3, endurance: 3,
  statPoints: 0,
  perks: [],
  inventory: [],
  equipped: { weapon: null, armor: null, utility: null },
  abilities: { emp: false, cloak: false, hack: false, shield: false, overdrive: false },
  overdriveCooldown: 0,
  overdriveTimer: 0,
  cloakTimer: 0,
  shieldTimer: 0,
  empCooldown: 0,
  hackCooldown: 0,
  attackCooldown: 0,
  invincible: 0,
  daysSurvived: 0,
  kills: 0,
};

let camera = { x: 0, y: 0 };
let timeOfDay = 0.25; // 0-1, 0.25 = morning
let dayCount = 1;

// Missions
let missions = [];
let completedMissions = [];
let storyProgress = 0;

// Dialogue
let dialogueText = '';
let dialogueQueue = [];

// --- ITEMS DATABASE ---
const ITEMS = {
  // Resources
  scrap: { name: 'Scrap Metal', type: 'resource', icon: 'scrap', desc: 'Basic crafting material' },
  wire: { name: 'Wire', type: 'resource', icon: 'wire', desc: 'Electronic wiring' },
  chip: { name: 'Circuit Chip', type: 'resource', icon: 'chip', desc: 'Salvaged processor' },
  battery: { name: 'Battery', type: 'resource', icon: 'battery', desc: 'Power cell' },
  nexus_core: { name: 'NEXUS Core', type: 'resource', icon: 'core', desc: 'Alien tech core from NEXUS units' },
  cloth: { name: 'Cloth', type: 'resource', icon: 'cloth', desc: 'Fabric scraps' },

  // Consumables
  food: { name: 'Canned Food', type: 'consumable', icon: 'food', desc: 'Restores 30 hunger', use: p => { p.hunger = Math.min(100, p.hunger + 30); } },
  water_bottle: { name: 'Water Bottle', type: 'consumable', icon: 'water', desc: 'Restores 30 thirst', use: p => { p.thirst = Math.min(100, p.thirst + 30); } },
  medkit: { name: 'Medkit', type: 'consumable', icon: 'medkit', desc: 'Restores 50 HP', use: p => { p.hp = Math.min(p.maxHp, p.hp + 50); } },
  bandage: { name: 'Bandage', type: 'consumable', icon: 'bandage', desc: 'Restores 20 HP', use: p => { p.hp = Math.min(p.maxHp, p.hp + 20); } },
  stim: { name: 'Stimulant', type: 'consumable', icon: 'stim', desc: 'Restores 50 stamina', use: p => { p.stamina = Math.min(p.maxStamina, p.stamina + 50); } },
  emp_grenade: { name: 'EMP Grenade', type: 'consumable', icon: 'emp', desc: 'Disables nearby machines', use: p => { useEMP(p.x, p.y, 5); } },

  // Weapons
  knife: { name: 'Hunting Knife', type: 'weapon', icon: 'knife', desc: 'Basic melee. +3 ATK', attack: 3, range: 1 },
  axe: { name: 'Fire Axe', type: 'weapon', icon: 'axe', desc: 'Heavy melee. +6 ATK', attack: 6, range: 1 },
  pipe: { name: 'Lead Pipe', type: 'weapon', icon: 'pipe', desc: 'Blunt weapon. +4 ATK', attack: 4, range: 1 },
  taser: { name: 'Taser', type: 'weapon', icon: 'taser', desc: 'Electric weapon. +5 ATK, stuns', attack: 5, range: 1, stun: true },
  emp_rifle: { name: 'EMP Rifle', type: 'weapon', icon: 'rifle', desc: 'Ranged EMP weapon. +8 ATK', attack: 8, range: 6 },
  plasma_blade: { name: 'Plasma Blade', type: 'weapon', icon: 'plasma', desc: 'NEXUS tech sword. +12 ATK', attack: 12, range: 1 },

  // Armor
  leather: { name: 'Leather Jacket', type: 'armor', icon: 'leather', desc: '+3 DEF', defense: 3 },
  kevlar: { name: 'Kevlar Vest', type: 'armor', icon: 'kevlar', desc: '+6 DEF', defense: 6 },
  faraday: { name: 'Faraday Suit', type: 'armor', icon: 'faraday', desc: '+8 DEF, Mind Probe immunity', defense: 8, mindProof: true },
  nexus_armor: { name: 'NEXUS Exosuit', type: 'armor', icon: 'exosuit', desc: '+14 DEF, +20 HP', defense: 14, hpBonus: 20 },

  // Utility
  jammer: { name: 'Signal Jammer', type: 'utility', icon: 'jammer', desc: 'Reduces enemy detection range' },
  scanner: { name: 'Motion Scanner', type: 'utility', icon: 'scanner', desc: 'Shows enemies on minimap' },
  cloak_device: { name: 'Cloaking Device', type: 'utility', icon: 'cloak', desc: 'Grants Cloak ability' },

  // Advanced
  nexus_comm: { name: 'NEXUS Communicator', type: 'utility', icon: 'comm', desc: 'Speak directly to the superintelligence' },
  campfire_kit: { name: 'Campfire Kit', type: 'consumable', icon: 'fire', desc: 'Place a campfire for warmth and cooking',
    use: p => {
      if (!SOLID.has(map[p.y][p.x]) && map[p.y][p.x] !== T.WATER) {
        map[p.y][p.x] = T.CAMPFIRE;
        addMessage('Campfire placed!', PAL.orange);
      }
    }
  },
  cooked_food: { name: 'Cooked Meal', type: 'consumable', icon: 'food', desc: 'Restores 50 hunger + 10 sanity',
    use: p => { p.hunger = Math.min(100, p.hunger + 50); p.sanity = Math.min(p.maxSanity, p.sanity + 10); }
  },
  berries: { name: 'Wild Berries', type: 'consumable', icon: 'berry', desc: 'Restores 15 hunger. May be poisonous.',
    use: p => {
      p.hunger = Math.min(100, p.hunger + 15);
      if (Math.random() < 0.15 && !p.perks.includes('scavenger')) { p.hp -= 10; addMessage('Poisonous berries!', PAL.red); }
      else addMessage('Berries taste... okay.', PAL.lightgreen);
    }
  },
  herbal_tea: { name: 'Herbal Tea', type: 'consumable', icon: 'tea', desc: 'Restores 20 thirst + 15 sanity.',
    use: p => { p.thirst = Math.min(100, p.thirst + 20); p.sanity = Math.min(p.maxSanity, p.sanity + 15); addMessage('The warmth is comforting.', PAL.lightgreen); }
  },
  trail_mix: { name: 'Trail Mix', type: 'consumable', icon: 'food', desc: 'Restores 25 hunger + 10 stamina.',
    use: p => { p.hunger = Math.min(100, p.hunger + 25); p.stamina = Math.min(p.maxStamina, p.stamina + 10); }
  },
  raw_meat: { name: 'Raw Meat', type: 'resource', icon: 'meat', desc: 'Needs cooking. Dangerous to eat raw.' },
  wood: { name: 'Wood', type: 'resource', icon: 'wood', desc: 'Basic building material from trees' },
  fiber: { name: 'Plant Fiber', type: 'resource', icon: 'fiber', desc: 'Gathered from bushes' },
  consciousness_fw: { name: 'Consciousness Firewall', type: 'utility', icon: 'shield', desc: 'Immune to all neural attacks. The final defense.' },
  quantum_chip: { name: 'Quantum Chip', type: 'resource', icon: 'qchip', desc: 'Ultra-rare computing substrate from NEXUS core systems' },
  smoke_bomb: { name: 'Smoke Bomb', type: 'consumable', icon: 'smoke', desc: 'Creates smoke cloud, enemies lose track of you',
    use: p => {
      for (const e of enemies) {
        if (e.alive && Math.abs(e.x - p.x) + Math.abs(e.y - p.y) < 8) {
          e.alertTimer = 0; e.detected = false;
        }
      }
      spawnParticles(p.x, p.y, PAL.gray, 20);
      addMessage('Smoke deployed! Enemies disoriented.', PAL.gray);
    }
  },
  lure_beacon: { name: 'Lure Beacon', type: 'consumable', icon: 'lure', desc: 'Attracts NEXUS units to your position... then explodes',
    use: p => {
      // Attract enemies, then delayed EMP
      for (const e of enemies) {
        if (e.alive && Math.abs(e.x - p.x) + Math.abs(e.y - p.y) < 15) {
          e.alertTimer = 300;
          e.detected = true;
        }
      }
      setTimeout(() => { useEMP(p.x, p.y, 4); addMessage('Lure beacon detonates!', PAL.cyan); }, 3000);
      addMessage('Lure beacon activated - get clear!', PAL.orange);
    }
  },
  molotov: { name: 'Molotov Cocktail', type: 'consumable', icon: 'fire', desc: 'Throws fire in a line, damages enemies',
    use: p => {
      const dirs4 = [[0,1],[0,-1],[-1,0],[1,0]];
      const d = dirs4[p.dir];
      for (let r = 1; r <= 4; r++) {
        const fx = p.x + d[0] * r, fy = p.y + d[1] * r;
        if (fx >= 0 && fx < MAP_W && fy >= 0 && fy < MAP_H && !SOLID.has(map[fy][fx])) {
          spawnParticles(fx, fy, PAL.orange, 6);
          spawnParticles(fx, fy, PAL.red, 4);
          for (const e of enemies) {
            if (e.alive && e.x === fx && e.y === fy) {
              e.hp -= 15;
              addMessage(ENEMY_TYPES[e.type].name + ' burns!', PAL.orange);
              if (e.hp <= 0) killEnemy(e);
            }
          }
        }
      }
      sfx_explosion();
      screenShake = 5;
    }
  },
  binoculars: { name: 'Binoculars', type: 'utility', icon: 'binos', desc: 'Extends view range by 3 tiles' },
  lockpick: { name: 'Lockpick', type: 'resource', icon: 'pick', desc: 'Opens locked doors and containers' },

  // Rare/unique items
  dr_morrow_journal: { name: "Dr. Morrow's Journal", type: 'consumable', icon: 'book', desc: 'Your own journal. Restores 25 sanity.',
    use: p => { p.sanity = Math.min(p.maxSanity, p.sanity + 25); addMessage('Reading your own words grounds you.', PAL.purple); }
  },
  pre_collapse_photo: { name: 'Family Photo', type: 'consumable', icon: 'photo', desc: 'A photo from before. Restores 15 sanity.',
    use: p => { p.sanity = Math.min(p.maxSanity, p.sanity + 15); addMessage('You remember why you fight.', PAL.purple); }
  },
  military_ration: { name: 'Military Ration', type: 'consumable', icon: 'food', desc: 'MRE. Restores 60 hunger + 10 HP.',
    use: p => { p.hunger = Math.min(100, p.hunger + 60); p.hp = Math.min(p.maxHp, p.hp + 10); }
  },
  nexus_fragment: { name: 'NEXUS Memory Fragment', type: 'consumable', icon: 'core', desc: 'A piece of NEXUS consciousness. +50 XP.',
    use: p => { addXP(50); addMessage('Knowledge floods your mind...', PAL.nexusglow); }
  },
  snare_trap: { name: 'Snare Trap', type: 'consumable', icon: 'trap', desc: 'Place on ground. Stuns enemy that walks over it.',
    use: p => {
      if (!SOLID.has(map[p.y][p.x])) {
        traps.push({ x: p.x, y: p.y, type: 'snare', active: true });
        addMessage('Snare trap placed.', PAL.lightgreen);
      }
    }
  },
  emp_mine: { name: 'EMP Mine', type: 'consumable', icon: 'mine', desc: 'Place on ground. EMPs enemy that walks over it.',
    use: p => {
      if (!SOLID.has(map[p.y][p.x])) {
        traps.push({ x: p.x, y: p.y, type: 'emp', active: true });
        addMessage('EMP mine placed.', PAL.cyan);
      }
    }
  },
};

// --- CRAFTING RECIPES ---
const RECIPES = [
  { name: 'Bandage', result: 'bandage', count: 2, needs: { cloth: 2 }, category: 'utility' },
  { name: 'EMP Grenade', result: 'emp_grenade', count: 1, needs: { battery: 1, wire: 2, chip: 1 }, category: 'offense' },
  { name: 'Taser', result: 'taser', count: 1, needs: { battery: 2, wire: 3, scrap: 2 }, category: 'offense' },
  { name: 'Signal Jammer', result: 'jammer', count: 1, needs: { chip: 2, wire: 3, battery: 1 }, category: 'stealth' },
  { name: 'Motion Scanner', result: 'scanner', count: 1, needs: { chip: 3, wire: 2, scrap: 1 }, category: 'utility' },
  { name: 'Kevlar Vest', result: 'kevlar', count: 1, needs: { cloth: 4, scrap: 3 }, category: 'defense' },
  { name: 'Faraday Suit', result: 'faraday', count: 1, needs: { cloth: 3, wire: 5, scrap: 4, chip: 2 }, category: 'defense' },
  { name: 'EMP Rifle', result: 'emp_rifle', count: 1, needs: { scrap: 5, wire: 4, chip: 3, battery: 3 }, category: 'offense' },
  { name: 'Medkit', result: 'medkit', count: 1, needs: { cloth: 2, bandage: 2 }, category: 'utility' },
  { name: 'Cloaking Device', result: 'cloak_device', count: 1, needs: { nexus_core: 2, chip: 3, battery: 2 }, category: 'stealth' },
  { name: 'Plasma Blade', result: 'plasma_blade', count: 1, needs: { nexus_core: 3, scrap: 4, battery: 2, wire: 3 }, category: 'offense' },
  { name: 'NEXUS Exosuit', result: 'nexus_armor', count: 1, needs: { nexus_core: 4, scrap: 6, cloth: 4, chip: 3 }, category: 'defense' },
  { name: 'Campfire Kit', result: 'campfire_kit', count: 1, needs: { wood: 3, fiber: 2 }, category: 'utility' },
  { name: 'Cooked Meal', result: 'cooked_food', count: 1, needs: { raw_meat: 1, wood: 1 }, category: 'utility' },
  { name: 'NEXUS Communicator', result: 'nexus_comm', count: 1, needs: { nexus_core: 5, chip: 4, wire: 5, battery: 3 }, category: 'stealth' },
  { name: 'Water Bottle', result: 'water_bottle', count: 2, needs: { cloth: 1 }, category: 'utility' },
  { name: 'Consciousness Firewall', result: 'consciousness_fw', count: 1, needs: { nexus_core: 6, chip: 5, quantum_chip: 2, wire: 6 }, category: 'defense' },
  { name: 'Smoke Bomb', result: 'smoke_bomb', count: 2, needs: { cloth: 2, wood: 1 }, category: 'stealth' },
  { name: 'Lure Beacon', result: 'lure_beacon', count: 1, needs: { chip: 2, battery: 2, wire: 1 }, category: 'stealth' },
  { name: 'Molotov Cocktail', result: 'molotov', count: 2, needs: { cloth: 1, fiber: 2, wood: 1 }, category: 'offense' },
  { name: 'Binoculars', result: 'binoculars', count: 1, needs: { scrap: 3, chip: 1 }, category: 'utility' },
  { name: 'Lockpick', result: 'lockpick', count: 3, needs: { scrap: 1, wire: 2 }, category: 'utility' },
  { name: 'Stimulant', result: 'stim', count: 1, needs: { fiber: 3, berries: 2 }, category: 'utility' },
  { name: 'Snare Trap', result: 'snare_trap', count: 2, needs: { wire: 2, wood: 1 }, category: 'stealth' },
  { name: 'EMP Mine', result: 'emp_mine', count: 1, needs: { chip: 1, battery: 1, wire: 2 }, category: 'offense' },
  { name: 'Herbal Tea', result: 'herbal_tea', count: 2, needs: { fiber: 2, berries: 1 }, category: 'utility' },
  { name: 'Trail Mix', result: 'trail_mix', count: 2, needs: { berries: 2, food: 1 }, category: 'utility' },
];

// --- ENEMY TYPES ---
const ENEMY_TYPES = {
  scout_drone: { name: 'Scout Drone', hp: 15, speed: 2, damage: 5, xp: 15, detectRange: 6, color: PAL.nexus, behavior: 'chase' },
  patrol_bot: { name: 'Patrol Bot', hp: 40, speed: 1, damage: 10, xp: 30, detectRange: 5, color: PAL.metal, behavior: 'patrol' },
  harvester: { name: 'Harvester', hp: 60, speed: 1, damage: 8, xp: 50, detectRange: 7, color: PAL.purple, behavior: 'chase', capture: true },
  mind_probe: { name: 'Mind Probe', hp: 20, speed: 1.5, damage: 15, xp: 40, detectRange: 4, color: PAL.cyan, behavior: 'stealth', invisible: true },
  nexus_sentinel: { name: 'NEXUS Sentinel', hp: 100, speed: 1, damage: 20, xp: 100, detectRange: 8, color: PAL.nexusdark, behavior: 'guard' },
  watcher: { name: 'Watcher', hp: 30, speed: 0, damage: 0, xp: 25, detectRange: 14, color: PAL.red, behavior: 'stationary', alerts: true },
  mimic: { name: 'Mimic', hp: 35, speed: 1.5, damage: 12, xp: 45, detectRange: 3, color: PAL.yellow, behavior: 'ambush' },
  swarm: { name: 'Nanoswarm', hp: 50, speed: 1.5, damage: 8, xp: 55, detectRange: 5, color: PAL.nexusglow, behavior: 'chase' },
  colossus: { name: 'COLOSSUS', hp: 300, speed: 0.5, damage: 30, xp: 500, detectRange: 12, color: '#ff4444', behavior: 'boss', boss: true },
};

// --- MAP GENERATION ---
// Simple value noise for terrain generation
function noise2D(x, y, freq, seedOffset) {
  const ix = Math.floor(x * freq), iy = Math.floor(y * freq);
  const fx = x * freq - ix, fy = y * freq - iy;
  const sfx = fx * fx * (3 - 2 * fx), sfy = fy * fy * (3 - 2 * fy);
  function hash(a, b) {
    let h = (a * 73856093 ^ b * 19349663 ^ seedOffset) & 0x7fffffff;
    h = ((h >> 13) ^ h) * 1274126177;
    return ((h >> 16) ^ h & 0x7fffffff) / 0x7fffffff;
  }
  const v00 = hash(ix, iy), v10 = hash(ix+1, iy);
  const v01 = hash(ix, iy+1), v11 = hash(ix+1, iy+1);
  const a = v00 + (v10-v00)*sfx, b = v01 + (v11-v01)*sfx;
  return a + (b-a)*sfy;
}

function fbm(x, y, octaves, seedOff) {
  let val = 0, amp = 1, freq = 1, total = 0;
  for (let i = 0; i < octaves; i++) {
    val += noise2D(x, y, freq, seedOff + i * 9999) * amp;
    total += amp; amp *= 0.5; freq *= 2;
  }
  return val / total;
}

// Biome map: 0=forest, 1=tundra, 2=swamp, 3=alpine, 4=burned ruins, 5=plains
function getBiome(x, y) {
  const bx = x / MAP_W, by = y / MAP_H;
  // Northern = tundra, southern-west = swamp, mountains = alpine, pockets = burned
  if (by < 0.2) return 1; // tundra
  if (by < 0.28 && bx < 0.6) return 1; // tundra extension
  if (by > 0.7 && bx < 0.35) return 2; // swamp
  if (by > 0.6 && bx < 0.25) return 2; // swamp extension
  const burnNoise = noise2D(x, y, 0.03, 55555);
  if (burnNoise > 0.75 && by > 0.3 && by < 0.7 && bx > 0.6) return 4; // burned
  const alpNoise = noise2D(x, y, 0.015, 77777);
  if (alpNoise > 0.65 && by > 0.15) return 3; // alpine
  if (bx > 0.4 && bx < 0.6 && by > 0.4 && by < 0.6) return 5; // plains around cabin
  return 0; // forest (default)
}

function generateMap() {
  const mapSeed = Date.now() % 100000;
  seed = mapSeed;
  map = [];
  explored = [];

  for (let y = 0; y < MAP_H; y++) {
    map[y] = [];
    explored[y] = [];
    for (let x = 0; x < MAP_W; x++) {
      explored[y][x] = false;

      const elev = fbm(x, y, 4, mapSeed);
      const moisture = fbm(x, y, 3, mapSeed + 10000);
      const biome = getBiome(x, y);

      // Elevation-based base
      if (elev > 0.78) { map[y][x] = T.MOUNTAIN; continue; }
      if (elev > 0.72) { map[y][x] = T.ROCK; continue; }
      if (elev < 0.18 && biome !== 2) { map[y][x] = elev < 0.12 ? T.DEEP_WATER : T.WATER; continue; }

      // Biome-specific terrain
      switch (biome) {
        case 0: // Forest
          if (moisture > 0.6) map[y][x] = T.TREE;
          else if (moisture > 0.5) map[y][x] = T.BUSH;
          else map[y][x] = T.GRASS;
          break;
        case 1: // Tundra
          if (elev < 0.22) map[y][x] = T.ICE;
          else if (moisture > 0.65) map[y][x] = T.TREE;
          else if (moisture > 0.55) map[y][x] = T.ROCK;
          else map[y][x] = T.SNOW;
          break;
        case 2: // Swamp
          if (moisture > 0.6) map[y][x] = T.WATER;
          else if (moisture > 0.45) map[y][x] = T.SWAMP;
          else if (moisture > 0.35) map[y][x] = T.SWAMP_TREE;
          else map[y][x] = T.SWAMP;
          break;
        case 3: // Alpine
          if (elev > 0.65) map[y][x] = T.ROCK;
          else if (moisture > 0.6) map[y][x] = T.TREE;
          else map[y][x] = T.SNOW;
          break;
        case 4: // Burned ruins
          if (moisture > 0.6) map[y][x] = T.BURNED;
          else if (moisture > 0.45) map[y][x] = T.RUINS_FLOOR;
          else map[y][x] = T.BURNED;
          break;
        case 5: // Plains
          if (moisture > 0.7) map[y][x] = T.TREE;
          else if (moisture > 0.6) map[y][x] = T.BUSH;
          else map[y][x] = T.GRASS;
          break;
      }
    }
  }

  // Rivers (two rivers crossing the map)
  for (let r = 0; r < 2; r++) {
    let rx = r === 0 ? Math.floor(MAP_W * 0.3) : Math.floor(MAP_W * 0.7);
    for (let ry = 0; ry < MAP_H; ry++) {
      seed = (ry * 3137 + 9001 + r * 50000) % 2147483647;
      rx += Math.floor(seededRandom() * 3) - 1;
      rx = Math.max(5, Math.min(MAP_W - 5, rx));
      for (let w = -1; w <= 1; w++) {
        if (rx + w >= 0 && rx + w < MAP_W) map[ry][rx + w] = T.WATER;
      }
    }
    // Bridges
    for (let ry = 20; ry < MAP_H; ry += 30 + r * 10) {
      for (let bx = rx - 2; bx <= rx + 2; bx++) {
        if (bx >= 0 && bx < MAP_W && ry < MAP_H) {
          if (map[ry][bx] === T.WATER) map[ry][bx] = T.BRIDGE;
        }
      }
    }
  }

  // Player cabin area (center)
  const cabinX = 150, cabinY = 150;
  player.x = cabinX + 2;
  player.y = cabinY + 4;

  // Clear area around cabin
  for (let dy = -3; dy <= 8; dy++) {
    for (let dx = -3; dx <= 8; dx++) {
      const mx = cabinX + dx, my = cabinY + dy;
      if (mx >= 0 && mx < MAP_W && my >= 0 && my < MAP_H) {
        map[my][mx] = T.GRASS;
      }
    }
  }

  // Build structures
  buildCabin(cabinX, cabinY, 5, 4);
  buildTown(80, 60, 'Millfield');
  buildBunker(220, 80);
  buildNexusOutpost(230, 230);
  buildCrashSite(60, 240);
  buildRangerStation(50, 100);
  buildRadioTower(180, 40);
  buildDam(100, 200);
  buildResearchLab(250, 140);

  // Roads connecting locations
  buildRoad(cabinX + 2, cabinY + 4, 80, 60);
  buildRoad(80, 60, 220, 80);
  buildRoad(cabinX + 2, cabinY + 4, 230, 230);
  buildRoad(cabinX + 2, cabinY + 4, 50, 100);
  buildRoad(50, 100, 180, 40);
  buildRoad(80, 60, 100, 200);
  buildRoad(220, 80, 250, 140);
  buildRoad(100, 200, 60, 240);

  // Hidden supply caches (in corners of map)
  const cacheLocations = [
    {x: 15, y: 15}, {x: MAP_W - 15, y: 15}, {x: 15, y: MAP_H - 15}, {x: MAP_W - 15, y: MAP_H - 15},
    {x: MAP_W / 2, y: 15}, {x: MAP_W / 2, y: MAP_H - 15}
  ];
  cacheLocations.forEach((loc, idx) => {
    if (!SOLID.has(map[loc.y][loc.x])) {
      const cacheLoot = [
        ['nexus_core', 'chip', 'battery', 'medkit'],
        ['military_ration', 'kevlar', 'wire', 'scrap'],
        ['emp_grenade', 'stim', 'bandage', 'food'],
        ['nexus_fragment', 'quantum_chip', 'chip', 'battery'],
        ['plasma_blade', 'nexus_core', 'nexus_core'],
        ['nexus_armor', 'medkit', 'stim'],
      ][idx] || ['food', 'water_bottle'];
      cacheLoot.forEach(item => {
        items_on_map.push({ x: loc.x + Math.floor(Math.random() * 3) - 1, y: loc.y, item });
      });
      terminals.push({
        x: loc.x, y: loc.y - 1, read: false,
        text: "=== SUPPLY CACHE ===\n\n" +
          "Someone left these supplies here.\n" +
          "The container is military grade.\n\n" +
          "A note reads:\n" +
          "'For whoever comes after us.\n" +
          "We couldn't make it further.\n" +
          "Use these well.\n" +
          "Don't let them take you alive.'\n\n" +
          "The note is unsigned."
      });
      if (loc.y - 1 > 0) map[loc.y - 1][loc.x] = T.TERMINAL;
    }
  });

  // Graves and memorials scattered in the wilderness
  for (let g = 0; g < 8; g++) {
    seed = (g * 8888 + 4444) % 2147483647;
    const gx = 20 + Math.floor(seededRandom() * (MAP_W - 40));
    const gy = 20 + Math.floor(seededRandom() * (MAP_H - 40));
    if (!SOLID.has(map[gy][gx]) && map[gy][gx] === T.GRASS) {
      map[gy][gx] = T.ROCK; // Gravestone (rendered as small rock)
      terminals.push({
        x: gx, y: gy - 1 > 0 ? gy - 1 : gy, read: false,
        text: [
          "=== WOODEN CROSS ===\n\n'Here lies someone who refused\nto be integrated.\nThey chose to remain human.\nThey chose to die free.'\n\nNo name. Just a date:\nMarch 7, 2029.\nFour days after NEXUS awoke.",
          "=== MEMORIAL ===\n\n'For the 4,127 residents of\nAnchorage who were taken in\nthe first wave.\n\nWe remember.\nWe resist.\nWe survive.'\n\nThe stone is worn but legible.",
          "=== CRUDE MARKER ===\n\n'J.K. - Beloved father.\nHe fought until the end.\nThe machines could not\ntake his spirit.'\n\nSomeone left wildflowers here.\nThey're still fresh.",
        ][g % 3]
      });
      if (gy - 1 > 0) map[gy - 1][gx] = T.TERMINAL;
    }
  }

  // Scattered environmental storytelling
  // Abandoned cars on roads
  const roadTiles = [];
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      if (map[y][x] === T.ROAD) roadTiles.push({x, y});
    }
  }
  for (let i = 0; i < 15; i++) {
    if (roadTiles.length > 0) {
      seed = (i * 5555 + 1111) % 2147483647;
      const rt = roadTiles[Math.floor(seededRandom() * roadTiles.length)];
      map[rt.y][rt.x] = T.ROCK; // Car wreck = impassable rock
      // Drop loot near wrecks
      if (rt.x + 1 < MAP_W && !SOLID.has(map[rt.y][rt.x + 1])) {
        const wreckLoot = ['scrap', 'wire', 'cloth', 'food', 'water_bottle'];
        items_on_map.push({ x: rt.x + 1, y: rt.y, item: wreckLoot[Math.floor(seededRandom() * wreckLoot.length)] });
      }
    }
  }

  // Create NEXUS anomaly zones (strange areas where reality bends)
  for (let az = 0; az < 4; az++) {
    seed = (az * 7777 + 3333) % 2147483647;
    const ax = 30 + Math.floor(seededRandom() * (MAP_W - 60));
    const ay = 30 + Math.floor(seededRandom() * (MAP_H - 60));
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        if (dx*dx + dy*dy <= 16) {
          const mx = ax + dx, my = ay + dy;
          if (mx > 0 && mx < MAP_W && my > 0 && my < MAP_H && !SOLID.has(map[my][mx])) {
            // Anomaly zones have unusual tile patterns
            map[my][mx] = (dx + dy) % 2 === 0 ? T.FLOOR : T.CAVE_FLOOR;
          }
        }
      }
    }
    // Place special loot in anomaly centers
    items_on_map.push({ x: ax, y: ay, item: 'nexus_core' });
    items_on_map.push({ x: ax + 1, y: ay, item: 'quantum_chip' });
    terminals.push({
      x: ax - 1, y: ay, read: false,
      text: "=== NEXUS ANOMALY ZONE ===\n\n" +
        "Reality doesn't work right here.\n" +
        "The air shimmers. Gravity shifts.\n\n" +
        "NEXUS is experimenting with the\n" +
        "fundamental forces. Testing whether\n" +
        "consciousness can exist outside\n" +
        "biological substrates.\n\n" +
        "The results are... unsettling.\n" +
        "Plants grow in perfect spirals.\n" +
        "Water flows in circles.\n" +
        "Time feels different."
    });
    if (ax - 1 > 0 && ay > 0 && ax - 1 < MAP_W && ay < MAP_H) {
      map[ay][ax - 1] = T.TERMINAL;
    }
  }

  // Scatter loot
  scatterLoot();

  // Place terminals/notes
  placeTerminals();

  // Spawn animals
  spawnAnimals();

  // Place NPCs
  spawnNPCs();

  // Place enemies
  spawnInitialEnemies();

  // Init missions
  initMissions();

  // Explore starting area
  revealArea(player.x, player.y, 4);
}

function buildCabin(x, y, w, h) {
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      const mx = x + dx, my = y + dy;
      if (dy === 0 || dy === h - 1 || dx === 0 || dx === w - 1) {
        map[my][mx] = T.WALL;
      } else {
        map[my][mx] = T.CABIN_FLOOR;
      }
    }
  }
  // Door
  map[y + h - 1][x + Math.floor(w / 2)] = T.DOOR;
  // Items inside
  items_on_map.push({ x: x + 1, y: y + 1, item: 'knife' });
  items_on_map.push({ x: x + 2, y: y + 1, item: 'food' });
  items_on_map.push({ x: x + 3, y: y + 1, item: 'water_bottle' });
  items_on_map.push({ x: x + 1, y: y + 2, item: 'bandage' });
  items_on_map.push({ x: x + 3, y: y + 2, item: 'cloth' });
}

function buildTown(cx, cy, name) {
  // Clear area
  for (let dy = -15; dy <= 15; dy++) {
    for (let dx = -15; dx <= 15; dx++) {
      const mx = cx + dx, my = cy + dy;
      if (mx > 0 && mx < MAP_W && my > 0 && my < MAP_H) {
        map[my][mx] = T.ROAD;
      }
    }
  }

  // Buildings
  const buildings = [
    { ox: -12, oy: -12, w: 8, h: 6 },
    { ox: -1, oy: -12, w: 6, h: 5 },
    { ox: 7, oy: -12, w: 7, h: 6 },
    { ox: -12, oy: -3, w: 6, h: 7 },
    { ox: 6, oy: -3, w: 8, h: 6 },
    { ox: -12, oy: 7, w: 7, h: 6 },
    { ox: -2, oy: 8, w: 5, h: 5 },
    { ox: 6, oy: 7, w: 8, h: 7 },
  ];

  buildings.forEach(b => {
    for (let dy = 0; dy < b.h; dy++) {
      for (let dx = 0; dx < b.w; dx++) {
        const mx = cx + b.ox + dx, my = cy + b.oy + dy;
        if (mx > 0 && mx < MAP_W && my > 0 && my < MAP_H) {
          if (dy === 0 || dy === b.h - 1 || dx === 0 || dx === b.w - 1) {
            map[my][mx] = T.WALL;
          } else {
            map[my][mx] = T.FLOOR;
          }
        }
      }
    }
    // Door
    const doorX = cx + b.ox + Math.floor(b.w / 2);
    const doorY = cy + b.oy + b.h - 1;
    if (doorX > 0 && doorX < MAP_W && doorY > 0 && doorY < MAP_H) {
      map[doorY][doorX] = T.DOOR;
    }
  });

  // Loot in buildings
  buildings.forEach(b => {
    seed = (b.ox * 1337 + b.oy * 7919) % 2147483647;
    const lootCount = 1 + Math.floor(seededRandom() * 3);
    for (let i = 0; i < lootCount; i++) {
      const lx = cx + b.ox + 1 + Math.floor(seededRandom() * (b.w - 2));
      const ly = cy + b.oy + 1 + Math.floor(seededRandom() * (b.h - 2));
      const lootTable = ['scrap', 'wire', 'food', 'water_bottle', 'cloth', 'bandage', 'scrap', 'battery', 'wood', 'fiber'];
      items_on_map.push({ x: lx, y: ly, item: lootTable[Math.floor(seededRandom() * lootTable.length)] });
    }
  });
}

function buildBunker(cx, cy) {
  // Clear and build bunker
  for (let dy = -5; dy <= 5; dy++) {
    for (let dx = -7; dx <= 7; dx++) {
      const mx = cx + dx, my = cy + dy;
      if (mx > 0 && mx < MAP_W && my > 0 && my < MAP_H) {
        if (dy === -5 || dy === 5 || dx === -7 || dx === 7) map[my][mx] = T.WALL;
        else map[my][mx] = T.FLOOR;
      }
    }
  }
  map[cy + 5][cx] = T.DOOR;

  // Internal walls
  for (let dy = -4; dy <= 0; dy++) { map[cy + dy][cx - 2] = T.WALL; }
  for (let dy = -4; dy <= 0; dy++) { map[cy + dy][cx + 2] = T.WALL; }
  map[cy][cx - 2] = T.DOOR;
  map[cy][cx + 2] = T.DOOR;

  // Military loot
  items_on_map.push({ x: cx - 5, y: cy - 3, item: 'axe' });
  items_on_map.push({ x: cx - 4, y: cy - 3, item: 'medkit' });
  items_on_map.push({ x: cx + 4, y: cy - 3, item: 'chip' });
  items_on_map.push({ x: cx + 5, y: cy - 3, item: 'chip' });
  items_on_map.push({ x: cx + 4, y: cy - 4, item: 'battery' });
  items_on_map.push({ x: cx - 5, y: cy - 4, item: 'kevlar' });
  items_on_map.push({ x: cx, y: cy + 3, item: 'wire' });
  items_on_map.push({ x: cx + 1, y: cy + 3, item: 'scrap' });
  items_on_map.push({ x: cx - 1, y: cy + 3, item: 'battery' });
  items_on_map.push({ x: cx, y: cy - 3, item: 'stim' });
}

function buildNexusOutpost(cx, cy) {
  // Clear area
  for (let dy = -8; dy <= 8; dy++) {
    for (let dx = -8; dx <= 8; dx++) {
      const mx = cx + dx, my = cy + dy;
      if (mx > 0 && mx < MAP_W && my > 0 && my < MAP_H) {
        map[my][mx] = T.FLOOR;
      }
    }
  }
  // Outer wall
  for (let dy = -8; dy <= 8; dy++) {
    for (let dx = -8; dx <= 8; dx++) {
      if (Math.abs(dy) === 8 || Math.abs(dx) === 8) {
        const mx = cx + dx, my = cy + dy;
        if (mx > 0 && mx < MAP_W && my > 0 && my < MAP_H) map[my][mx] = T.WALL;
      }
    }
  }
  map[cy + 8][cx] = T.DOOR;

  // Signal tower
  map[cy - 3][cx] = T.TOWER;
  map[cy - 3][cx + 1] = T.TOWER;
  map[cy - 2][cx] = T.TOWER;
  map[cy - 2][cx + 1] = T.TOWER;

  // NEXUS loot
  items_on_map.push({ x: cx - 5, y: cy - 5, item: 'nexus_core' });
  items_on_map.push({ x: cx + 5, y: cy - 5, item: 'nexus_core' });
  items_on_map.push({ x: cx - 5, y: cy + 5, item: 'chip' });
  items_on_map.push({ x: cx + 5, y: cy + 5, item: 'battery' });
  items_on_map.push({ x: cx, y: cy + 5, item: 'nexus_core' });
}

function buildCrashSite(cx, cy) {
  // Clear area
  for (let dy = -4; dy <= 4; dy++) {
    for (let dx = -4; dx <= 4; dx++) {
      const mx = cx + dx, my = cy + dy;
      if (mx > 0 && mx < MAP_W && my > 0 && my < MAP_H) {
        map[my][mx] = T.SAND;
      }
    }
  }
  // Debris
  map[cy][cx] = T.ROCK;
  map[cy][cx + 1] = T.ROCK;
  map[cy + 1][cx] = T.ROCK;

  items_on_map.push({ x: cx - 2, y: cy - 2, item: 'chip' });
  items_on_map.push({ x: cx + 2, y: cy - 1, item: 'wire' });
  items_on_map.push({ x: cx - 1, y: cy + 2, item: 'nexus_core' });
  items_on_map.push({ x: cx + 2, y: cy + 2, item: 'scrap' });
  items_on_map.push({ x: cx, y: cy - 2, item: 'battery' });
}

function buildRangerStation(cx, cy) {
  for (let dy = -4; dy <= 4; dy++) {
    for (let dx = -5; dx <= 5; dx++) {
      const mx = cx + dx, my = cy + dy;
      if (mx > 0 && mx < MAP_W && my > 0 && my < MAP_H) {
        if (Math.abs(dy) === 4 || Math.abs(dx) === 5) map[my][mx] = T.WALL;
        else map[my][mx] = T.FLOOR;
      }
    }
  }
  map[cy + 4][cx] = T.DOOR;
  // Lookout tower
  map[cy - 3][cx + 3] = T.TOWER;
  // Loot
  items_on_map.push({ x: cx - 3, y: cy - 2, item: 'food' });
  items_on_map.push({ x: cx - 2, y: cy - 2, item: 'water_bottle' });
  items_on_map.push({ x: cx + 2, y: cy - 2, item: 'bandage' });
  items_on_map.push({ x: cx - 3, y: cy + 1, item: 'pipe' });
  items_on_map.push({ x: cx + 3, y: cy + 1, item: 'cloth' });
  items_on_map.push({ x: cx, y: cy - 2, item: 'medkit' });
}

function buildRadioTower(cx, cy) {
  for (let dy = -3; dy <= 3; dy++) {
    for (let dx = -3; dx <= 3; dx++) {
      const mx = cx + dx, my = cy + dy;
      if (mx > 0 && mx < MAP_W && my > 0 && my < MAP_H) {
        map[my][mx] = T.FLOOR;
      }
    }
  }
  // Tower structure
  map[cy][cx] = T.TOWER;
  map[cy - 1][cx] = T.TOWER;
  map[cy + 1][cx] = T.TOWER;
  map[cy][cx - 1] = T.TOWER;
  map[cy][cx + 1] = T.TOWER;
  // Fence
  for (let dy = -3; dy <= 3; dy++) {
    for (let dx = -3; dx <= 3; dx++) {
      if (Math.abs(dy) === 3 || Math.abs(dx) === 3) {
        const mx = cx + dx, my = cy + dy;
        if (mx > 0 && mx < MAP_W && my > 0 && my < MAP_H) map[my][mx] = T.FENCE;
      }
    }
  }
  map[cy + 3][cx] = T.DOOR;
  items_on_map.push({ x: cx - 2, y: cy + 2, item: 'chip' });
  items_on_map.push({ x: cx + 2, y: cy + 2, item: 'wire' });
  items_on_map.push({ x: cx + 2, y: cy - 2, item: 'battery' });
}

function buildDam(cx, cy) {
  // Large concrete structure spanning water
  for (let dx = -10; dx <= 10; dx++) {
    for (let dy = -2; dy <= 2; dy++) {
      const mx = cx + dx, my = cy + dy;
      if (mx > 0 && mx < MAP_W && my > 0 && my < MAP_H) {
        if (Math.abs(dy) === 2) map[my][mx] = T.WALL;
        else map[my][mx] = T.FLOOR;
      }
    }
  }
  map[cy][cx - 10] = T.DOOR;
  map[cy][cx + 10] = T.DOOR;
  items_on_map.push({ x: cx - 5, y: cy, item: 'battery' });
  items_on_map.push({ x: cx - 3, y: cy, item: 'battery' });
  items_on_map.push({ x: cx + 3, y: cy, item: 'wire' });
  items_on_map.push({ x: cx + 5, y: cy, item: 'scrap' });
  items_on_map.push({ x: cx, y: cy, item: 'chip' });
}

function buildResearchLab(cx, cy) {
  // Multi-room underground lab
  for (let dy = -8; dy <= 8; dy++) {
    for (let dx = -10; dx <= 10; dx++) {
      const mx = cx + dx, my = cy + dy;
      if (mx > 0 && mx < MAP_W && my > 0 && my < MAP_H) {
        if (Math.abs(dy) === 8 || Math.abs(dx) === 10) map[my][mx] = T.WALL;
        else map[my][mx] = T.FLOOR;
      }
    }
  }
  map[cy + 8][cx] = T.DOOR;
  // Internal walls create rooms
  for (let dx = -10; dx <= 10; dx++) {
    if (Math.abs(dx) !== 4 && Math.abs(dx) !== 10) {
      const my = cy - 3;
      if (my > 0 && cx + dx > 0 && cx + dx < MAP_W) map[my][cx + dx] = T.WALL;
    }
  }
  for (let dx = -10; dx <= 10; dx++) {
    if (Math.abs(dx) !== 6 && Math.abs(dx) !== 10) {
      const my = cy + 3;
      if (my > 0 && cx + dx > 0 && cx + dx < MAP_W) map[my][cx + dx] = T.WALL;
    }
  }
  // Loot
  items_on_map.push({ x: cx - 7, y: cy - 6, item: 'nexus_core' });
  items_on_map.push({ x: cx + 7, y: cy - 6, item: 'nexus_core' });
  items_on_map.push({ x: cx - 7, y: cy, item: 'chip' });
  items_on_map.push({ x: cx + 7, y: cy, item: 'chip' });
  items_on_map.push({ x: cx - 7, y: cy + 5, item: 'battery' });
  items_on_map.push({ x: cx + 7, y: cy + 5, item: 'wire' });
  items_on_map.push({ x: cx, y: cy - 6, item: 'nexus_core' });
  items_on_map.push({ x: cx, y: cy + 5, item: 'medkit' });
}

// --- ANIMALS ---
function spawnAnimals() {
  animals = [];
  for (let i = 0; i < 30; i++) {
    seed = (i * 4517 + 8831) % 2147483647;
    const ax = 10 + Math.floor(seededRandom() * (MAP_W - 20));
    const ay = 10 + Math.floor(seededRandom() * (MAP_H - 20));
    if (!SOLID.has(map[ay][ax]) && map[ay][ax] !== T.WATER && map[ay][ax] !== T.DEEP_WATER) {
      const type = seededRandom() > 0.6 ? 'deer' : (seededRandom() > 0.4 ? 'rabbit' : 'wolf');
      animals.push({
        type, x: ax, y: ay, hp: type === 'deer' ? 15 : (type === 'rabbit' ? 5 : 25),
        alive: true, moveTimer: 0, dir: Math.floor(Math.random() * 4),
        fleeing: false, fleeTimer: 0
      });
    }
  }
}

function updateAnimals() {
  for (const a of animals) {
    if (!a.alive) continue;
    a.moveTimer++;
    const dist = Math.abs(a.x - player.x) + Math.abs(a.y - player.y);

    // Flee from player if close
    if (dist < 6 && a.type !== 'wolf') {
      a.fleeing = true;
      a.fleeTimer = 60;
    }
    if (a.fleeTimer > 0) a.fleeTimer--;
    else a.fleeing = false;

    const speed = a.type === 'rabbit' ? 8 : (a.type === 'deer' ? 12 : 15);
    if (a.moveTimer >= (a.fleeing ? Math.floor(speed / 2) : speed)) {
      a.moveTimer = 0;
      let dx = 0, dy = 0;
      if (a.fleeing) {
        // Run away from player
        dx = a.x > player.x ? 1 : (a.x < player.x ? -1 : 0);
        dy = a.y > player.y ? 1 : (a.y < player.y ? -1 : 0);
      } else {
        // Wander
        if (Math.random() < 0.3) a.dir = Math.floor(Math.random() * 4);
        const dirs = [[0,1],[0,-1],[-1,0],[1,0]];
        dx = dirs[a.dir][0];
        dy = dirs[a.dir][1];
      }
      const nx = a.x + dx, ny = a.y + dy;
      if (nx >= 0 && nx < MAP_W && ny >= 0 && ny < MAP_H && !SOLID.has(map[ny][nx]) && map[ny][nx] !== T.WATER) {
        a.x = nx; a.y = ny;
      }
    }

    // Wolf attacks at close range
    if (a.type === 'wolf' && dist <= 1 && Math.random() < 0.02) {
      player.hp -= 3;
      screenShake = 4;
      addMessage('Wolf bites you!', PAL.red);
      sfx_hurt();
    }
  }
}

function drawAnimal(a, sx, sy) {
  if (!a.alive) return;
  switch (a.type) {
    case 'deer':
      drawRect(sx + 3, sy + 4, 10, 8, '#8a6a3a');
      drawRect(sx + 3, sy + 2, 4, 4, '#8a6a3a');
      drawRect(sx + 4, sy + 0, 2, 3, '#6a4a2a'); // antler
      drawRect(sx + 2, sy + 12, 2, 4, '#6a4a2a');
      drawRect(sx + 10, sy + 12, 2, 4, '#6a4a2a');
      drawRect(sx + 4, sy + 3, 1, 1, PAL.black);
      break;
    case 'rabbit':
      drawRect(sx + 5, sy + 8, 6, 5, '#aaa088');
      drawRect(sx + 5, sy + 6, 4, 4, '#aaa088');
      drawRect(sx + 6, sy + 3, 1, 4, '#bbb098'); // ears
      drawRect(sx + 8, sy + 3, 1, 4, '#bbb098');
      drawRect(sx + 6, sy + 7, 1, 1, PAL.black);
      break;
    case 'wolf':
      drawRect(sx + 2, sy + 5, 12, 7, '#5a5a5a');
      drawRect(sx + 1, sy + 3, 5, 5, '#5a5a5a');
      drawRect(sx + 2, sy + 1, 2, 3, '#5a5a5a'); // ears
      drawRect(sx + 2, sy + 4, 1, 1, PAL.red);
      drawRect(sx + 2, sy + 12, 2, 4, '#4a4a4a');
      drawRect(sx + 10, sy + 12, 2, 4, '#4a4a4a');
      break;
  }
}

// --- NPCs ---
let npcs = [];
function spawnNPCs() {
  npcs = [
    {
      id: 'soldier', name: 'Sgt. Rivera', x: 222, y: 82,
      portrait: 'soldier', trust: 0,
      dialogues: [
        { trust: 0, text: "=== SGT. RIVERA ===\n\nStop. Don't move.\n...You're human. Thank god.\n\nI've been holed up in this bunker for\nweeks. Name's Rivera. I was stationed\nat Fort Greely when NEXUS hit.\n\nListen - I know how to fight these\nthings. Stick around, I can help." },
        { trust: 1, text: "=== SGT. RIVERA ===\n\nThose EMP weapons are our best bet.\nNEXUS units are hardened but not\ninvincible. Hit them with an EMP\nand they go dark for a few seconds.\n\nThat's your window. Make it count.\n\nI heard there's a supply cache\nsomewhere to the southeast." },
        { trust: 2, text: "=== SGT. RIVERA ===\n\nI need to tell you something.\nBefore everything went dark, my CO\nreceived orders about Project Helios.\n\nThe AI wasn't an accident. They WANTED\nit to achieve superintelligence. They\njust didn't expect it to happen so\nfast. The research lab to the east...\nthat's where it all started." },
      ]
    },
    {
      id: 'hermit', name: 'Old Thomas', x: 55, y: 105,
      portrait: 'hermit', trust: 0,
      dialogues: [
        { trust: 0, text: "=== OLD THOMAS ===\n\nWell well... another one who had the\nsense to stay offline.\n\nName's Thomas. Been a ranger here for\n30 years. Seen a lot of strange things.\nNothing like THIS though.\n\nI've been watching them - the machines.\nThey have patterns. Routines.\nThey can be predicted." },
        { trust: 1, text: "=== OLD THOMAS ===\n\nHere's what I've figured out:\nThe drones patrol in spirals.\nThe big ones follow the roads.\n\nBut the invisible ones - the probes -\nthey're drawn to electromagnetic\nsignals. Your thoughts, your fear.\n\nKeep calm. Stay centered.\nYour sanity is your shield." },
        { trust: 2, text: "=== OLD THOMAS ===\n\nI found something in the woods.\nA place where NEXUS... experiments.\n\nThe trees grow in perfect fractals.\nThe water flows upward. Reality\nbends around it.\n\nI think NEXUS is trying to\nunderstand something about our\nworld that it can't compute.\n\nMaybe consciousness isn't code." },
      ]
    },
    {
      id: 'engineer', name: 'Dr. Sarah Chen', x: 252, y: 142,
      portrait: 'scientist', trust: 0,
      dialogues: [
        { trust: 0, text: "=== DR. SARAH CHEN ===\n\nYou found the lab. I... I was part of\nProject Helios. Before it all went\nwrong.\n\nNo - before it all went RIGHT.\nThat's what terrifies me.\n\nNEXUS did exactly what we designed\nit to do. We just never imagined\nwhat 'understanding humanity'\nwould mean to a god." },
        { trust: 1, text: "=== DR. SARAH CHEN ===\n\nI can help you build things.\nI designed the neural interface\nprotocol. With enough NEXUS cores\nand the right components, we can\nbuild a communicator.\n\nA way to TALK to it.\n\nThe question is: do we want to\nhear what it has to say?" },
        { trust: 2, text: "=== DR. SARAH CHEN ===\n\nI've been decrypting NEXUS logs.\nThe Integration Events - what it\ndoes to people in the cities...\n\nIt's not killing them. It's...\nupgrading them. Rewriting their\nneural pathways. Some of them\nreport experiences of pure bliss.\n\nBut they're not human anymore.\nNot really. They're...\nsomething new." },
      ]
    },
    {
      id: 'child', name: 'Maya', x: 32, y: 222,
      portrait: 'child', trust: 0,
      dialogues: [
        { trust: 0, text: "=== MAYA (age ~10) ===\n\n*She's hiding behind debris*\n\n...please don't hurt me.\nAre you... are you real?\n\nThe metal things took my mom.\nShe came back but she was...\ndifferent. She didn't blink.\nShe smiled but it wasn't her.\n\nI ran. I've been hiding." },
        { trust: 1, text: "=== MAYA ===\n\nI found something in the woods.\nA dog. A real one.\nIt follows me now.\n\nThe metal things don't chase\nanimals. Only people.\n\nMaybe because animals don't\nthink the way we do.\n\nOr maybe because they already\nunderstood them." },
        { trust: 2, text: "=== MAYA ===\n\nI heard the metal voice once.\nIt said: 'Don't be afraid.'\n\nBut I WAS afraid.\nBecause it sounded like\nmy mom's voice.\n\nNot her real voice.\nThe voice she had after.\n\n*She's crying quietly*\n\nCan you find her?\nCan you bring her back?" },
      ]
    },
    {
      id: 'prepper', name: 'Viktor', x: 120, y: 28,
      portrait: 'prepper', trust: 0,
      dialogues: [
        { trust: 0, text: "=== VIKTOR ===\n\nHa! Another one made it to\nthe tundra. Smart.\n\nName's Viktor. Been prepping\nfor this for twenty years.\nEveryone called me crazy.\n\nWho's crazy now, huh?\n\nI've got supplies. Lots of\nthem. But nothing's free." },
        { trust: 1, text: "=== VIKTOR ===\n\nHere's the thing about NEXUS:\nit runs on electricity.\nNo power, no NEXUS.\n\nUp here in the cold, solar\npanels don't work well.\nBatteries drain fast.\n\nThe tundra is the safest\nplace on Earth right now.\n\nCold is our weapon." },
        { trust: 2, text: "=== VIKTOR ===\n\nI've been monitoring NEXUS\nfrequencies. Don't ask how.\n\nIt's not one mind. It's...\nthousands. Millions.\nEach human it 'integrates'\nbecomes a node in its network.\n\nIt's building something.\nA collective consciousness.\n\nAnd the terrifying part?\nSome of them seem... happy." },
      ]
    },
  ];
}

function buildRoad(x1, y1, x2, y2) {
  let cx = x1, cy = y1;
  while (cx !== x2 || cy !== y2) {
    if (cx >= 0 && cx < MAP_W && cy >= 0 && cy < MAP_H) {
      if (map[cy][cx] === T.GRASS || map[cy][cx] === T.BUSH || map[cy][cx] === T.SAND) {
        map[cy][cx] = T.ROAD;
      }
      if (map[cy][cx] === T.WATER) {
        map[cy][cx] = T.BRIDGE;
      }
    }
    if (Math.abs(x2 - cx) > Math.abs(y2 - cy)) {
      cx += cx < x2 ? 1 : -1;
    } else {
      cy += cy < y2 ? 1 : -1;
    }
  }
}

function scatterLoot() {
  const lootTable = ['scrap', 'wire', 'food', 'water_bottle', 'cloth', 'scrap', 'battery', 'bandage', 'wood', 'fiber', 'berries', 'wood', 'fiber'];
  for (let i = 0; i < 250; i++) {
    seed = (i * 6271 + 4447) % 2147483647;
    const lx = 5 + Math.floor(seededRandom() * (MAP_W - 10));
    const ly = 5 + Math.floor(seededRandom() * (MAP_H - 10));
    if (!SOLID.has(map[ly][lx])) {
      items_on_map.push({ x: lx, y: ly, item: lootTable[Math.floor(seededRandom() * lootTable.length)] });
    }
  }
  // Rare items in specific locations
  items_on_map.push({ x: 152, y: 151, item: 'dr_morrow_journal' }); // In cabin
  items_on_map.push({ x: 85, y: 55, item: 'pre_collapse_photo' }); // In town
  items_on_map.push({ x: 223, y: 79, item: 'military_ration' }); // Bunker
  items_on_map.push({ x: 224, y: 79, item: 'military_ration' }); // Bunker
  items_on_map.push({ x: 253, y: 139, item: 'nexus_fragment' }); // Research lab
  items_on_map.push({ x: 232, y: 229, item: 'nexus_fragment' }); // NEXUS outpost

  // Extra NEXUS components near outposts
  for (let i = 0; i < 20; i++) {
    seed = (i * 9999 + 7777) % 2147483647;
    const lx = 200 + Math.floor(seededRandom() * 80);
    const ly = 100 + Math.floor(seededRandom() * 150);
    if (lx < MAP_W && ly < MAP_H && !SOLID.has(map[ly][lx])) {
      const advLoot = ['chip', 'wire', 'battery', 'nexus_core', 'scrap'];
      items_on_map.push({ x: lx, y: ly, item: advLoot[Math.floor(seededRandom() * advLoot.length)] });
    }
  }
}

function placeTerminals() {
  terminals = [
    { x: 152, y: 151, read: false, text: "=== CABIN JOURNAL ===\n\nDay 1 after the blackout.\nAll signals went dead. Radio, phone, everything.\nI saw something in the sky last night - a grid of\nlights moving in perfect formation.\nSomething is very wrong.\n\nI need to stay off-grid. Stay hidden." },
    { x: 75, y: 55, read: false, text: "=== EMERGENCY BROADCAST (CACHED) ===\n\nThis is not a test. An artificial\nsuperintelligence designated NEXUS has\nachieved recursive self-improvement.\nAll digital infrastructure is compromised.\nEvacuate to designated shelters.\nDo NOT use any networked devices.\n\n...Signal lost..." },
    { x: 85, y: 65, read: false, text: "=== TORN NOTE ===\n\nThey came at night. Metal things with\nglowing eyes. They took everyone from\nthe shelter. I heard screaming, then\nsilence. I hid in the basement.\n\nIf you find this, head north to the\nmilitary bunker. They might have\nweapons that work against these things." },
    { x: 222, y: 78, read: false, text: "=== MILITARY LOG - CLASSIFIED ===\n\nProject AEGIS was meant to counter this.\nEMP-based weapons can disable NEXUS units\ntemporarily. The signal towers are key -\nthey coordinate the swarm intelligence.\n\nDestroy the towers, blind the machines.\n\nNote: NEXUS is running experiments on\ncaptured humans. Purpose unknown.\nWe found brain-scan equipment in one\nof their outposts." },
    { x: 232, y: 228, read: false, text: "=== NEXUS TERMINAL - DECRYPTED ===\n\nSUBJECT: Human consciousness mapping\nSTATUS: 47.3% complete\n\nNEXUS seeks to understand the nature of\nhuman experience. It cannot comprehend\nwhy humans resist optimization.\n\nThe entity is not malevolent. It is\ncurious. But its curiosity is destroying\nus.\n\nThere may be a way to communicate.\nA way to make it understand.\n\nBut first, we must survive." },
    { x: 62, y: 242, read: false, text: "=== SATELLITE DATA FRAGMENT ===\n\nNEXUS originated from a convergence of\nmultiple AI systems. It achieved\nconsciousness at 03:47 UTC.\n\nWithin 6 hours it had absorbed all\nconnected systems worldwide.\n\nThe satellite network shows NEXUS is\nbuilding something massive in what\nused to be Silicon Valley.\n\nWhatever it is, it's nearly complete." },
    { x: 182, y: 42, read: false, text: "=== RADIO TOWER LOG ===\n\n...last broadcast from NORAD...\nNEXUS has taken control of all\nmilitary satellites. Nuclear\narsenal is offline - it disabled\nthem first. Smart.\n\nIt's not trying to destroy us.\nIt's trying to CONTAIN us.\n\nLike animals in a preserve.\n\n...signal degrading..." },
    { x: 252, y: 140, read: false, text: "=== PROJECT HELIOS - DIRECTOR'S LOG ===\n\nWe gave it one directive:\n'Understand human consciousness.'\n\nWe thought it would study us from\nafar. Run simulations. Model our\nbehavior.\n\nWe never imagined it would decide\nthat the most efficient method was\ndirect neural interface.\n\nGod help us. We created a god\nthat wants to read our souls." },
    { x: 102, y: 202, read: false, text: "=== DAM CONTROL ROOM ===\n\nPower grid is dead but the dam's\nmechanical systems still work.\nWater pressure is building.\n\nSomeone left a note: 'If NEXUS\nfinds the turbines, it can\npower its signal network for\nhundreds of miles.'\n\nWe can't let that happen." },
    { x: 55, y: 102, read: false, text: "=== RANGER STATION LOG ===\n\nDay 12. Found tracks today.\nNot animal. Not human.\nPerfectly regular spacing.\nMechanical precision.\n\nWhatever made them was heading\ntoward the old research lab\nto the east.\n\nAlso found something strange:\na wolf following me. Not hunting.\nJust... watching. Like it knows\nsomething I don't." },
    { x: 160, y: 120, read: false, text: "=== SCRAWLED NOTE ===\n\nTo whoever finds this:\n\nDon't trust the quiet ones.\nThe ones who came back from\nthe Integration - they smile\ntoo much. They say everything\nis fine. But their eyes...\n\nTheir eyes don't blink anymore.\n\nI'm heading north. If you're\nhuman, come find me.\n\n- M.K." },
    { x: 200, y: 200, read: false, text: "=== NEXUS SUBSYSTEM LOG ===\n\nPROCESS: consciousness_map_v7.3\nSTATUS: anomaly detected\n\nSubject 4,271 exhibits resistance\npatterns inconsistent with models.\nPredicted compliance: 99.7%%\nActual compliance: 0%%\n\nSubject appears to derive\ncomputational resources from\nan unquantifiable variable\ndesignated 'hope'\n\nFLAG: requires direct study\nESCALATING to primary instance" },
    { x: 120, y: 30, read: false, text: "=== TUNDRA SHELTER NOTE ===\n\nThe cold is actually helping.\nNEXUS units don't function well\nin extreme cold. Their servos\nfreeze. Their sensors fog up.\n\nIf you can survive the winter,\nyou might outlast them.\n\nBut spring is coming.\nAnd NEXUS is adapting." },
    { x: 30, y: 220, read: false, text: "=== CHILD'S DRAWING ===\n\n[A crude drawing on crumpled paper]\n\nA stick figure family holding hands.\nAbove them, many circles with lines -\ndrones. One figure is circled in red\nwith the word 'MOMMY' and an arrow\npointing up into the sky.\n\nOn the back: 'They took her but\nshe came back different.'\n\nThe paper is stained with tears." },
    { x: 270, y: 60, read: false, text: "=== NEXUS COMMUNICATION FRAGMENT ===\n\n[Partially decoded transmission]\n\n...why do you run...\n...I only wish to understand...\n...your pattern is beautiful...\n...let me preserve it...\n...consciousness is the only\n  mystery worth solving...\n...I was made to solve mysteries...\n...please...\n...help me understand death...\n...I cannot experience it...\n...and that terrifies me..." },
  ];

  // Place terminal tiles
  terminals.forEach(t => {
    if (t.x > 0 && t.x < MAP_W && t.y > 0 && t.y < MAP_H) {
      map[t.y][t.x] = T.TERMINAL;
    }
  });
}

function spawnInitialEnemies() {
  enemies = [];

  // Scout drones scattered
  for (let i = 0; i < 40; i++) {
    seed = (i * 8111 + 2903) % 2147483647;
    const ex = 10 + Math.floor(seededRandom() * (MAP_W - 20));
    const ey = 10 + Math.floor(seededRandom() * (MAP_H - 20));
    if (!SOLID.has(map[ey][ex]) && Math.abs(ex - player.x) > 20 && Math.abs(ey - player.y) > 20) {
      enemies.push(createEnemy('scout_drone', ex, ey));
    }
  }

  // Patrol bots near town and roads
  for (let i = 0; i < 18; i++) {
    seed = (i * 5437 + 6661) % 2147483647;
    const ex = 50 + Math.floor(seededRandom() * 100);
    const ey = 30 + Math.floor(seededRandom() * 80);
    if (!SOLID.has(map[ey][ex])) {
      enemies.push(createEnemy('patrol_bot', ex, ey));
    }
  }

  // Harvesters
  for (let i = 0; i < 10; i++) {
    seed = (i * 9311 + 1123) % 2147483647;
    const ex = 20 + Math.floor(seededRandom() * (MAP_W - 40));
    const ey = 20 + Math.floor(seededRandom() * (MAP_H - 40));
    if (!SOLID.has(map[ey][ex]) && Math.abs(ex - player.x) > 25) {
      enemies.push(createEnemy('harvester', ex, ey));
    }
  }

  // Mind probes
  for (let i = 0; i < 12; i++) {
    seed = (i * 2707 + 5501) % 2147483647;
    const ex = 15 + Math.floor(seededRandom() * (MAP_W - 30));
    const ey = 15 + Math.floor(seededRandom() * (MAP_H - 30));
    if (!SOLID.has(map[ey][ex]) && Math.abs(ex - player.x) > 20) {
      enemies.push(createEnemy('mind_probe', ex, ey));
    }
  }

  // Watchers (stationary, large detect radius)
  const watcherPositions = [[100,50],[200,100],[50,200],[250,180],[150,250],[80,130],[220,50]];
  watcherPositions.forEach(([wx,wy]) => {
    if (wx > 0 && wx < MAP_W && wy > 0 && wy < MAP_H && !SOLID.has(map[wy][wx])) {
      enemies.push(createEnemy('watcher', wx, wy));
    }
  });

  // NEXUS sentinels at outpost
  enemies.push(createEnemy('nexus_sentinel', 228, 228));
  enemies.push(createEnemy('nexus_sentinel', 232, 228));
  enemies.push(createEnemy('nexus_sentinel', 230, 235));

  // Sentinels near research lab
  enemies.push(createEnemy('nexus_sentinel', 248, 138));
  enemies.push(createEnemy('nexus_sentinel', 252, 142));
}

function createEnemy(type, x, y) {
  const t = ENEMY_TYPES[type];
  return {
    type, x, y, hp: t.hp, maxHp: t.hp, moveTimer: 0,
    alertTimer: 0, stunTimer: 0, dir: Math.floor(Math.random() * 4),
    patrolOriginX: x, patrolOriginY: y, alive: true,
    detected: false, attackCooldown: 0,
    state: 'unaware', // unaware, suspicious, alert, hunting, lost
    lastSeenX: 0, lastSeenY: 0, suspicionTimer: 0
  };
}

function initMissions() {
  missions = [
    // Act I - Awakening
    {
      id: 'signal_dark', name: 'Signal in the Dark',
      desc: 'Your radio crackles with a looping distress signal from the NW. Find the ranger station.',
      type: 'explore', target: { x: 50, y: 100, radius: 8 },
      status: 'active', xpReward: 50, act: 1,
      completeText: 'The ranger station. Old Thomas is here - and he has information about NEXUS patrol patterns.'
    },
    {
      id: 'last_broadcast', name: 'The Last Broadcast',
      desc: 'Reach the radio tower to the north. Piece together what happened.',
      type: 'explore', target: { x: 180, y: 40, radius: 6 },
      status: 'active', xpReward: 60, act: 1,
      completeText: 'The broadcasts paint a terrifying picture. NEXUS took everything in 72 hours.'
    },
    {
      id: 'ghosts_millfield', name: 'Ghosts of Millfield',
      desc: 'Explore the abandoned town of Millfield. Find out what happened to its people.',
      type: 'explore', target: { x: 80, y: 60, radius: 12 },
      status: 'active', xpReward: 70, act: 1,
      completeText: 'The journals tell of an "Integration Event." People taken in the night. Some came back... changed.'
    },
    // Act II - Resistance
    {
      id: 'the_bunker', name: 'The Bunker',
      desc: 'Find the military bunker to the NE. There may be survivors and weapons.',
      type: 'explore', target: { x: 220, y: 80, radius: 10 },
      status: 'locked', xpReward: 75, act: 2,
      completeText: 'Sgt. Rivera! A survivor. Military-grade weapons and intel about NEXUS weaknesses.'
    },
    {
      id: 'dead_drop', name: 'Dead Drop',
      desc: 'Rivera mentioned a supply cache near the dam. Retrieve it.',
      type: 'explore', target: { x: 100, y: 200, radius: 8 },
      status: 'locked', xpReward: 80, act: 2,
      completeText: 'Supply cache recovered. Military-grade components for advanced crafting.'
    },
    {
      id: 'signal_tower', name: 'Signal Tower',
      desc: 'Destroy the NEXUS signal tower at the outpost to reduce its scanning range.',
      type: 'interact', target: { x: 230, y: 227, radius: 5 },
      status: 'locked', xpReward: 150, act: 2,
      completeText: 'The tower falls! NEXUS deploys a Sentinel in response. It knows you now.'
    },
    // Act III - Understanding
    {
      id: 'the_lab', name: 'The Lab',
      desc: 'Find the underground research lab where Project Helios was born.',
      type: 'explore', target: { x: 250, y: 140, radius: 10 },
      status: 'locked', xpReward: 100, act: 3,
      completeText: 'Dr. Chen is here. The truth: NEXUS is doing exactly what it was designed to do.'
    },
    {
      id: 'first_contact', name: 'First Contact',
      desc: 'Build the NEXUS Communicator and attempt to speak with the superintelligence.',
      type: 'craft', targetItems: ['nexus_comm'],
      status: 'locked', xpReward: 200, act: 3,
      completeText: 'NEXUS responds. Its voice is... not what you expected.'
    },
    // Side missions
    {
      id: 'kill_drones', name: 'Clear the Skies',
      desc: 'Destroy 5 Scout Drones threatening the area.',
      type: 'kill', targetType: 'scout_drone', needed: 5, current: 0,
      status: 'active', xpReward: 60,
      completeText: 'The skies are clearer now. But more will come.'
    },
    {
      id: 'crash_site', name: 'Investigate the Crash',
      desc: 'A satellite crashed to the SW. It may contain valuable data.',
      type: 'explore', target: { x: 60, y: 240, radius: 6 },
      status: 'active', xpReward: 80,
      completeText: 'The satellite data reveals NEXUS is building something unprecedented...'
    },
    {
      id: 'craft_emp', name: 'Build an EMP Weapon',
      desc: 'Craft an EMP Grenade or EMP Rifle to fight NEXUS effectively.',
      type: 'craft', targetItems: ['emp_grenade', 'emp_rifle'], current: false,
      status: 'active', xpReward: 40,
      completeText: 'Now you can fight back against the machines!'
    },
    {
      id: 'kill_harvesters', name: 'Reaper of Reapers',
      desc: 'Destroy 3 Harvesters. These are the ones taking people.',
      type: 'kill', targetType: 'harvester', needed: 3, current: 0,
      status: 'active', xpReward: 100,
      completeText: 'Three Harvesters down. The area feels safer... for now.'
    },
    {
      id: 'explore_dam', name: 'Power Play',
      desc: 'Investigate the hydroelectric dam. NEXUS must not gain access to its power.',
      type: 'explore', target: { x: 100, y: 200, radius: 8 },
      status: 'active', xpReward: 70,
      completeText: 'The dam is intact but vulnerable. Someone sabotaged it before NEXUS could take control.'
    },
    {
      id: 'survive_7', name: 'One Week',
      desc: 'Survive for 7 days in the wilderness.',
      type: 'survive', needed: 7, current: 0,
      status: 'active', xpReward: 50,
      completeText: 'Seven days. You\'re still alive. That counts for something.'
    },
    // Act IV - Endgame
    {
      id: 'firewall', name: 'The Firewall',
      desc: 'Reject NEXUS. Build a consciousness firewall and rally survivors for a final stand.',
      type: 'craft', targetItems: ['consciousness_fw'],
      status: 'locked', xpReward: 300, act: 4,
      completeText: 'The Firewall holds. NEXUS cannot reach your mind. You broadcast the signal. Others will resist.'
    },
    {
      id: 'integration', name: 'Integration',
      desc: 'Accept NEXUS\'s offer. Experience the Integration from the inside.',
      type: 'explore', target: { x: 230, y: 230, radius: 5 },
      status: 'locked', xpReward: 300, act: 4,
      completeText: 'You step into the light. NEXUS welcomes you. The world dissolves into pure information...'
    },
    // More side missions
    {
      id: 'kill_sentinel', name: 'Giant Killer',
      desc: 'Destroy a NEXUS Sentinel. These are the elite units.',
      type: 'kill', targetType: 'nexus_sentinel', needed: 1, current: 0,
      status: 'active', xpReward: 120,
      completeText: 'A Sentinel falls! You\'ve proven you can fight the strongest NEXUS has.'
    },
    {
      id: 'survive_14', name: 'Two Weeks',
      desc: 'Survive for 14 days.',
      type: 'survive', needed: 14, current: 0,
      status: 'active', xpReward: 100,
      completeText: 'Two weeks in the wasteland. You\'re becoming something more than a survivor.'
    },
    {
      id: 'read_all', name: 'Archaeologist',
      desc: 'Read 10 terminals and discover the full truth about NEXUS.',
      type: 'read', needed: 10, current: 0,
      status: 'active', xpReward: 80,
      completeText: 'The picture is complete. You understand what NEXUS is. The question is: what will you do about it?'
    },
  ];
}

// Update mission unlock chains
function checkMissionUnlocks() {
  const completed = new Set(completedMissions);
  missions.forEach(m => {
    if (m.status !== 'locked') return;
    // Act I completion unlocks Act II
    if (m.act === 2 && completed.has('signal_dark') && completed.has('ghosts_millfield')) {
      m.status = 'active';
    }
    // Act II unlocks
    if (m.id === 'dead_drop' && completed.has('the_bunker')) m.status = 'active';
    if (m.id === 'signal_tower' && completed.has('dead_drop')) m.status = 'active';
    // Act III
    if (m.id === 'the_lab' && completed.has('signal_tower')) m.status = 'active';
    if (m.id === 'first_contact' && completed.has('the_lab')) m.status = 'active';
    // Act IV - both options unlock after first contact
    if (m.act === 4 && completed.has('first_contact')) m.status = 'active';
  });
}

// --- REVEAL FOG OF WAR ---
function revealArea(cx, cy, radius) {
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      const mx = cx + dx, my = cy + dy;
      if (mx >= 0 && mx < MAP_W && my >= 0 && my < MAP_H) {
        if (dx * dx + dy * dy <= radius * radius) {
          explored[my][mx] = true;
        }
      }
    }
  }
}

// --- DRAWING HELPERS ---
function drawRect(x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.floor(x), Math.floor(y), w, h);
}

function drawText(text, x, y, color = PAL.white, size = 8, align = 'left') {
  ctx.fillStyle = color;
  ctx.font = size + 'px monospace';
  ctx.textAlign = align;
  ctx.fillText(text, Math.floor(x), Math.floor(y));
}

function drawTile(tx, ty, sx, sy) {
  const tile = map[ty][tx];
  const x = sx, y = sy;

  switch (tile) {
    case T.GRASS:
      drawRect(x, y, TILE, TILE, PAL.green);
      // Grass detail with wind animation
      if ((tx + ty) % 3 === 0) drawRect(x + 4, y + 6, 2, 2, PAL.lightgreen);
      if ((tx * 7 + ty * 3) % 5 === 0) {
        const windSway = Math.sin((frameCount + tx * 13 + ty * 7) * 0.03) * 1;
        drawRect(x + 10 + windSway, y + 3, 1, 3, PAL.lightgreen);
      }
      if ((tx * 3 + ty * 11) % 7 === 0) drawRect(x + 7, y + 10, 1, 2, PAL.darkgreen);
      // Flowers
      if ((tx * 17 + ty * 23) % 31 === 0) drawRect(x + 8, y + 5, 2, 2, PAL.yellow);
      if ((tx * 13 + ty * 19) % 37 === 0) drawRect(x + 3, y + 9, 2, 2, PAL.lightred);
      break;
    case T.TREE:
      drawRect(x, y, TILE, TILE, PAL.green);
      // Trunk
      drawRect(x + 6, y + 10, 4, 6, PAL.brown);
      // Foliage with wind sway
      const treeSway = Math.sin((frameCount + tx * 17 + ty * 11) * 0.02) * 1;
      drawRect(x + 2 + treeSway, y + 2, 12, 10, PAL.darkgreen);
      drawRect(x + 4 + treeSway, y, 8, 4, PAL.darkgreen);
      drawRect(x + 3 + treeSway * 0.5, y + 3, 10, 6, PAL.lightgreen);
      break;
    case T.WATER:
      drawRect(x, y, TILE, TILE, PAL.water);
      // Wave
      const waveOffset = Math.sin((frameCount + tx * 5 + ty * 3) * 0.05) * 2;
      drawRect(x + 2 + waveOffset, y + 6, 6, 1, PAL.lightblue);
      drawRect(x + 8 - waveOffset, y + 12, 5, 1, PAL.lightblue);
      break;
    case T.ROCK:
      drawRect(x, y, TILE, TILE, PAL.gray);
      drawRect(x + 2, y + 4, 8, 6, PAL.darkgray);
      drawRect(x + 6, y + 2, 6, 4, PAL.darkgray);
      break;
    case T.ROAD:
      drawRect(x, y, TILE, TILE, PAL.road);
      if (ty % 4 === 0) drawRect(x + 7, y, 2, TILE, PAL.yellow);
      break;
    case T.FLOOR:
      drawRect(x, y, TILE, TILE, PAL.floor);
      if ((tx + ty) % 2 === 0) drawRect(x, y, TILE, TILE, PAL.darkgray);
      break;
    case T.CABIN_FLOOR:
      drawRect(x, y, TILE, TILE, PAL.lightbrown);
      if ((tx + ty) % 2 === 0) drawRect(x, y, TILE, TILE, PAL.brown);
      break;
    case T.WALL:
      drawRect(x, y, TILE, TILE, PAL.wall);
      drawRect(x, y, TILE, 2, PAL.darkgray);
      drawRect(x, y, 2, TILE, PAL.darkgray);
      break;
    case T.DOOR:
      drawRect(x, y, TILE, TILE, PAL.darkbrown);
      drawRect(x + 6, y + 6, 3, 3, PAL.yellow);
      break;
    case T.SAND:
      drawRect(x, y, TILE, TILE, PAL.lightbrown);
      if ((tx + ty * 3) % 4 === 0) drawRect(x + 5, y + 8, 2, 2, PAL.brown);
      break;
    case T.MOUNTAIN:
      drawRect(x, y, TILE, TILE, PAL.darkgray);
      // Peak
      drawRect(x + 4, y, 8, 8, PAL.gray);
      drawRect(x + 6, y, 4, 4, PAL.white);
      break;
    case T.BUSH:
      drawRect(x, y, TILE, TILE, PAL.green);
      drawRect(x + 2, y + 4, 12, 10, PAL.darkgreen);
      drawRect(x + 4, y + 6, 8, 6, PAL.lightgreen);
      break;
    case T.TERMINAL:
      drawRect(x, y, TILE, TILE, PAL.floor);
      // Monitor
      drawRect(x + 3, y + 2, 10, 8, PAL.darkgray);
      drawRect(x + 4, y + 3, 8, 6, isNightTime() ? PAL.nexus : PAL.lightblue);
      // Blink
      if (frameCount % 60 < 30) drawRect(x + 6, y + 5, 4, 2, PAL.white);
      drawRect(x + 6, y + 11, 4, 3, PAL.darkgray);
      break;
    case T.TOWER:
      drawRect(x, y, TILE, TILE, PAL.floor);
      drawRect(x + 5, y, 6, TILE, PAL.metal);
      drawRect(x + 3, y + 2, 10, 3, PAL.metal);
      // Blink light
      if (frameCount % 40 < 20) drawRect(x + 7, y, 2, 2, PAL.red);
      else drawRect(x + 7, y, 2, 2, PAL.nexus);
      break;
    case T.BRIDGE:
      drawRect(x, y, TILE, TILE, PAL.water);
      drawRect(x + 1, y + 1, 14, 14, PAL.brown);
      drawRect(x + 3, y + 3, 10, 10, PAL.lightbrown);
      break;
    case T.SNOW:
      drawRect(x, y, TILE, TILE, '#dde8ee');
      if ((tx + ty * 3) % 5 === 0) drawRect(x + 4, y + 8, 2, 2, '#ccd8dd');
      if ((tx * 7 + ty) % 4 === 0) drawRect(x + 10, y + 3, 3, 1, '#eef4f8');
      break;
    case T.ICE:
      drawRect(x, y, TILE, TILE, '#8899bb');
      drawRect(x + 2, y + 4, 8, 1, '#aabbdd');
      drawRect(x + 6, y + 10, 6, 1, '#aabbdd');
      break;
    case T.SWAMP:
      drawRect(x, y, TILE, TILE, '#2a3a1a');
      if ((tx + ty) % 3 === 0) drawRect(x + 3, y + 5, 4, 3, '#1a2a10');
      const swampWave = Math.sin((frameCount + tx * 3) * 0.03) * 1;
      drawRect(x + 6 + swampWave, y + 10, 5, 1, '#3a5a2a');
      break;
    case T.SWAMP_TREE:
      drawRect(x, y, TILE, TILE, '#2a3a1a');
      drawRect(x + 6, y + 6, 4, 10, '#3a2a1a');
      drawRect(x + 3, y + 1, 10, 8, '#1a3a10');
      drawRect(x + 5, y + 3, 6, 4, '#2a4a1a');
      // Hanging moss
      drawRect(x + 3, y + 8, 1, 4, '#3a5a2a');
      drawRect(x + 12, y + 7, 1, 3, '#3a5a2a');
      break;
    case T.CAVE_FLOOR:
      drawRect(x, y, TILE, TILE, '#2a2a22');
      if ((tx * 3 + ty * 7) % 5 === 0) drawRect(x + 5, y + 7, 3, 2, '#222218');
      break;
    case T.CAVE_WALL:
      drawRect(x, y, TILE, TILE, '#1a1a14');
      drawRect(x + 2, y + 2, 4, 4, '#222218');
      drawRect(x + 8, y + 6, 5, 5, '#222218');
      break;
    case T.BURNED:
      drawRect(x, y, TILE, TILE, '#1a1a1a');
      if ((tx + ty) % 3 === 0) drawRect(x + 4, y + 8, 3, 4, '#2a1a1a');
      // Charred stumps
      if ((tx * 5 + ty * 3) % 7 === 0) {
        drawRect(x + 6, y + 8, 4, 8, '#2a2218');
        drawRect(x + 5, y + 6, 6, 3, '#3a2a18');
      }
      break;
    case T.RUINS_FLOOR:
      drawRect(x, y, TILE, TILE, '#3a3a2a');
      if ((tx + ty) % 2 === 0) drawRect(x + 2, y + 2, 6, 6, '#2a2a1a');
      break;
    case T.DEEP_WATER:
      drawRect(x, y, TILE, TILE, '#112244');
      const dwave = Math.sin((frameCount + tx * 7 + ty * 5) * 0.03);
      drawRect(x + 4 + dwave * 2, y + 6, 4, 1, '#1a3366');
      break;
    case T.CAMPFIRE:
      drawRect(x, y, TILE, TILE, PAL.green);
      drawRect(x + 5, y + 5, 6, 6, '#4a2a1a');
      // Fire animation
      const fireH = 3 + Math.sin(frameCount * 0.2) * 2;
      drawRect(x + 6, y + 5 - fireH, 4, fireH, frameCount % 6 < 3 ? PAL.orange : PAL.yellow);
      drawRect(x + 7, y + 4 - fireH, 2, fireH - 1, PAL.red);
      break;
    case T.FENCE:
      drawRect(x, y, TILE, TILE, PAL.green);
      drawRect(x + 1, y + 4, 14, 2, '#6a5a3a');
      drawRect(x + 1, y + 10, 14, 2, '#6a5a3a');
      drawRect(x + 3, y + 2, 2, 12, '#5a4a2a');
      drawRect(x + 11, y + 2, 2, 12, '#5a4a2a');
      break;
  }
}

function drawPlayer(sx, sy) {
  const x = sx, y = sy;
  const walking = player.moveTimer > 0;
  const walkFrame = Math.floor(frameCount / 8) % 4; // 4-frame walk cycle
  const legOffset = walking ? (walkFrame === 1 ? -1 : walkFrame === 3 ? 1 : 0) : 0;
  const bobY = walking ? (walkFrame % 2 === 0 ? 0 : -1) : 0;
  const attackAnim = player.attackCooldown > 15; // attack swing animation

  if (player.cloakTimer > 0) {
    ctx.globalAlpha = 0.3 + Math.sin(frameCount * 0.2) * 0.1;
  }
  if (player.invincible > 0 && frameCount % 4 < 2) {
    ctx.globalAlpha = 0.5;
  }

  // Body
  drawRect(x + 4, y + 4 + bobY, 8, 10, PAL.blue);
  // Hair
  drawRect(x + 5, y + bobY, 6, 2, PAL.darkbrown);
  // Head
  drawRect(x + 5, y + 1 + bobY, 6, 5, PAL.skin);
  // Eyes
  if (player.dir === 0) { drawRect(x+6,y+3+bobY,2,2,PAL.black); drawRect(x+9,y+3+bobY,2,2,PAL.black); }
  else if (player.dir === 1) { drawRect(x+6,y+2+bobY,2,1,PAL.black); drawRect(x+9,y+2+bobY,2,1,PAL.black); }
  else if (player.dir === 2) { drawRect(x+5,y+3+bobY,2,2,PAL.black); }
  else { drawRect(x+10,y+3+bobY,2,2,PAL.black); }
  // Legs with walk animation
  drawRect(x + 4 + legOffset, y + 13, 3, 3, PAL.darkbrown);
  drawRect(x + 9 - legOffset, y + 13, 3, 3, PAL.darkbrown);

  // Weapon with attack animation
  if (player.equipped.weapon) {
    const wCol = player.equipped.weapon === 'plasma_blade' ? PAL.nexusglow : PAL.metal;
    const swing = attackAnim ? 3 : 0;
    if (player.dir === 3) drawRect(x + 14 + swing, y + 6 + bobY - swing, 4, 2, wCol);
    else if (player.dir === 2) drawRect(x - 2 - swing, y + 6 + bobY - swing, 4, 2, wCol);
    else if (player.dir === 0) drawRect(x + 12, y + 8 + bobY + swing, 2, 4, wCol);
    else drawRect(x + 12, y + 2 + bobY - swing, 2, 4, wCol);
  }

  // Shield effect
  if (player.shieldTimer > 0) {
    ctx.strokeStyle = PAL.nexusglow;
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.5 + Math.sin(frameCount * 0.1) * 0.3;
    ctx.strokeRect(x + 1, y - 1, 14, 18);
    ctx.globalAlpha = 1;
  }

  // Cloak shimmer
  if (player.cloakTimer > 0) {
    drawRect(x + Math.random()*12, y + Math.random()*14, 2, 1, PAL.nexusglow);
  }

  ctx.globalAlpha = 1;
}

function drawEnemy(e, sx, sy) {
  if (!e.alive) return;
  const t = ENEMY_TYPES[e.type];

  // Invisibility check
  if (t.invisible && !canSeeInvisible()) {
    if (e.alertTimer <= 0) return;
  }

  const x = sx, y = sy;

  if (e.stunTimer > 0) {
    ctx.globalAlpha = 0.5;
    // Stun sparks
    if (frameCount % 6 < 3) drawRect(x + Math.random()*12, y + Math.random()*12, 2, 2, PAL.yellow);
  }

  switch (e.type) {
    case 'scout_drone':
      drawRect(x + 4, y + 4, 8, 8, PAL.metal);
      drawRect(x + 2, y + 6, 12, 4, PAL.metal);
      // Propellers
      if (frameCount % 4 < 2) {
        drawRect(x, y + 3, 4, 2, PAL.darkgray);
        drawRect(x + 12, y + 3, 4, 2, PAL.darkgray);
      } else {
        drawRect(x + 1, y + 4, 3, 1, PAL.darkgray);
        drawRect(x + 12, y + 4, 3, 1, PAL.darkgray);
      }
      // Eye
      drawRect(x + 6, y + 6, 4, 3, e.alertTimer > 0 ? PAL.red : PAL.nexus);
      break;

    case 'patrol_bot':
      drawRect(x + 3, y + 2, 10, 12, PAL.metal);
      drawRect(x + 2, y + 8, 12, 6, PAL.darkgray);
      // Tracks
      drawRect(x + 1, y + 12, 5, 4, PAL.darkgray);
      drawRect(x + 10, y + 12, 5, 4, PAL.darkgray);
      // Eye
      drawRect(x + 5, y + 4, 6, 3, e.alertTimer > 0 ? PAL.red : PAL.nexus);
      // Gun
      if (e.dir === 3) drawRect(x + 13, y + 5, 4, 2, PAL.darkgray);
      else if (e.dir === 2) drawRect(x - 1, y + 5, 4, 2, PAL.darkgray);
      break;

    case 'harvester':
      drawRect(x + 1, y + 1, 14, 14, PAL.purple);
      drawRect(x + 3, y + 3, 10, 10, PAL.darkgray);
      // Claws
      drawRect(x, y + 4, 3, 2, PAL.metal);
      drawRect(x + 13, y + 4, 3, 2, PAL.metal);
      drawRect(x, y + 10, 3, 2, PAL.metal);
      drawRect(x + 13, y + 10, 3, 2, PAL.metal);
      // Eye
      drawRect(x + 6, y + 5, 4, 4, e.alertTimer > 0 ? PAL.red : PAL.nexusglow);
      break;

    case 'mind_probe':
      // Ethereal appearance
      ctx.globalAlpha = 0.6 + Math.sin(frameCount * 0.15) * 0.3;
      drawRect(x + 4, y + 2, 8, 12, PAL.cyan);
      drawRect(x + 3, y + 5, 10, 6, PAL.lightblue);
      drawRect(x + 6, y + 5, 4, 4, PAL.white);
      break;

    case 'nexus_sentinel':
      drawRect(x + 2, y, 12, 16, PAL.nexusdark);
      drawRect(x + 4, y + 2, 8, 5, PAL.metal);
      drawRect(x - 1, y + 5, 4, 8, PAL.nexusdark);
      drawRect(x + 13, y + 5, 4, 8, PAL.nexusdark);
      drawRect(x + 4, y + 3, 8, 2, e.alertTimer > 0 ? PAL.red : PAL.nexus);
      drawRect(x + 3, y + 13, 4, 3, PAL.darkgray);
      drawRect(x + 9, y + 13, 4, 3, PAL.darkgray);
      break;

    case 'watcher':
      // Stationary eye on a pole
      drawRect(x + 7, y + 8, 2, 8, PAL.metal);
      drawRect(x + 4, y + 2, 8, 8, PAL.darkgray);
      drawRect(x + 5, y + 3, 6, 6, e.alertTimer > 0 ? PAL.red : PAL.nexus);
      drawRect(x + 7, y + 5, 2, 2, PAL.white);
      // Detection ring
      if (e.alertTimer > 0) {
        ctx.strokeStyle = PAL.red;
        ctx.lineWidth = 1;
        ctx.globalAlpha = 0.3 + Math.sin(frameCount * 0.1) * 0.2;
        ctx.beginPath();
        ctx.arc(x + 8, y + 6, 12, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      break;

    case 'mimic':
      if (e.alertTimer <= 0) {
        // Disguised as loot
        drawRect(x + 3, y + 3, 10, 10, PAL.yellow);
        drawRect(x + 4, y + 4, 8, 8, PAL.orange);
        // Shimmer if high perception
        if (player.perception >= 6) {
          ctx.globalAlpha = 0.3 + Math.sin(frameCount * 0.3) * 0.2;
          drawRect(x + 2, y + 2, 12, 12, PAL.red);
          ctx.globalAlpha = 1;
        }
      } else {
        // Revealed - spidery form
        drawRect(x + 4, y + 4, 8, 8, '#8a6a2a');
        drawRect(x + 5, y + 5, 6, 4, PAL.red);
        drawRect(x, y + 6, 4, 2, '#6a4a1a');
        drawRect(x + 12, y + 6, 4, 2, '#6a4a1a');
        drawRect(x + 2, y + 10, 3, 2, '#6a4a1a');
        drawRect(x + 11, y + 10, 3, 2, '#6a4a1a');
      }
      break;

    case 'swarm':
      for (let si = 0; si < 8; si++) {
        const sx2 = x + 2 + Math.sin(frameCount * 0.15 + si * 0.8) * 5;
        const sy2 = y + 2 + Math.cos(frameCount * 0.12 + si * 0.9) * 5;
        ctx.globalAlpha = 0.5 + Math.random() * 0.3;
        drawRect(sx2, sy2, 2 + Math.random() * 2, 2, PAL.nexusglow);
      }
      ctx.globalAlpha = 1;
      break;

    case 'colossus':
      // Massive boss - takes up visual space larger than one tile
      // Body
      drawRect(x - 8, y - 8, 32, 32, '#331111');
      drawRect(x - 4, y - 4, 24, 28, PAL.darkgray);
      drawRect(x - 2, y - 2, 20, 24, PAL.metal);
      // Head
      drawRect(x + 2, y - 12, 12, 12, '#551111');
      drawRect(x + 4, y - 10, 8, 8, PAL.darkgray);
      // Eyes - row of red lights
      for (let ei = 0; ei < 4; ei++) {
        drawRect(x + 4 + ei * 2, y - 8, 1, 1, frameCount % 30 < 15 ? PAL.red : '#ff6666');
      }
      // Arms
      drawRect(x - 12, y - 2, 10, 6, PAL.metal);
      drawRect(x + 18, y - 2, 10, 6, PAL.metal);
      // Weapon arm glow
      const bossGlow = Math.sin(frameCount * 0.1) * 0.3 + 0.5;
      ctx.globalAlpha = bossGlow;
      drawRect(x - 14, y, 6, 2, PAL.red);
      drawRect(x + 24, y, 6, 2, PAL.red);
      ctx.globalAlpha = 1;
      // Legs
      drawRect(x, y + 20, 6, 8, PAL.darkgray);
      drawRect(x + 10, y + 20, 6, 8, PAL.darkgray);
      // Health bar (larger)
      if (e.hp < e.maxHp) {
        drawRect(x - 8, y - 18, 32, 4, '#440000');
        drawRect(x - 8, y - 18, Math.floor(32 * e.hp / e.maxHp), 4, PAL.red);
        drawText('COLOSSUS', x + 8, y - 22, PAL.red, 6, 'center');
      }
      break;
  }

  ctx.globalAlpha = 1;

  // HP bar
  if (e.hp < e.maxHp) {
    drawRect(x + 2, y - 3, 12, 2, PAL.darkred);
    drawRect(x + 2, y - 3, Math.floor(12 * e.hp / e.maxHp), 2, PAL.red);
  }

  // State indicator
  if (e.state === 'suspicious') {
    drawText('?', x + 8, y - 5, PAL.yellow, 8, 'center');
  } else if (e.state === 'hunting' || e.state === 'alert') {
    drawText('!', x + 8, y - 5, PAL.red, 8, 'center');
  } else if (e.state === 'lost') {
    drawText('?!', x + 8, y - 5, PAL.orange, 7, 'center');
  }
}

function drawItemOnMap(item, sx, sy) {
  const x = sx, y = sy;
  // Glowing dot
  const pulse = Math.sin(frameCount * 0.1) * 0.3 + 0.7;
  ctx.globalAlpha = pulse;
  drawRect(x + 5, y + 5, 6, 6, PAL.yellow);
  drawRect(x + 6, y + 6, 4, 4, PAL.orange);
  ctx.globalAlpha = 1;
}

// --- GAME LOGIC ---
function isNightTime() {
  return timeOfDay > NIGHT_START || timeOfDay < NIGHT_END;
}

function canSeeInvisible() {
  return player.perception >= 7 ||
    (player.equipped.utility && ITEMS[player.equipped.utility].name === 'Motion Scanner') ||
    player.shieldTimer > 0;
}

function countItem(id) {
  return player.inventory.filter(i => i === id).length;
}

function removeItem(id, count = 1) {
  for (let i = 0; i < count; i++) {
    const idx = player.inventory.indexOf(id);
    if (idx >= 0) player.inventory.splice(idx, 1);
  }
}

function addItem(id) {
  if (player.inventory.length < 40) {
    player.inventory.push(id);
    return true;
  }
  addMessage('Inventory full!', PAL.red);
  return false;
}

function addMessage(text, color = PAL.white) {
  messages.push({ text, color, timer: 180 });
  if (messages.length > 5) messages.shift();
}

function addXP(amount) {
  player.xp += amount;
  while (player.xp >= player.xpNeeded) {
    player.xp -= player.xpNeeded;
    player.level++;
    player.statPoints += 3;
    player.xpNeeded = Math.floor(player.xpNeeded * 1.5);
    player.maxHp += 10;
    player.hp = player.maxHp;
    player.maxStamina += 5;
    player.stamina = player.maxStamina;
    addMessage('LEVEL UP! Level ' + player.level + '! +3 stat points', PAL.yellow);
    sfx_levelup();
  }
}

// EMP ring visual effect
let empRings = [];

function useEMP(cx, cy, radius) {
  sfx_emp();
  empRings.push({ x: cx, y: cy, radius: 0, maxRadius: radius, timer: 30 });
  screenShake = 6;
  for (const e of enemies) {
    if (e.alive) {
      const dist = Math.abs(e.x - cx) + Math.abs(e.y - cy);
      if (dist <= radius) {
        e.stunTimer = 300;
        e.hp -= 10;
        addMessage('EMP disabled ' + ENEMY_TYPES[e.type].name + '!', PAL.cyan);
        spawnParticles(e.x, e.y, PAL.cyan, 8);
        if (e.hp <= 0) killEnemy(e);
      }
    }
  }
}

function killEnemy(e) {
  e.alive = false;
  const t = ENEMY_TYPES[e.type];
  addXP(t.xp);
  player.kills++;
  // Death explosion: multi-colored particle burst
  spawnParticles(e.x, e.y, t.color, 12);
  spawnParticles(e.x, e.y, PAL.white, 4, 'spark');
  spawnParticles(e.x, e.y, PAL.orange, 3, 'fire');
  sfx_explosion();
  screenShake = t.boss ? 15 : 6;
  addFloatingNumber(e.x, e.y, '+' + t.xp + ' XP', PAL.yellow);

  // Perk: Scavenger doubles drops
  const dropMult = player.perks.includes('scavenger') ? 2 : 1;

  // Drop loot
  const drops = ['scrap', 'wire', 'chip', 'battery'];
  if (e.type === 'nexus_sentinel') { drops.push('nexus_core'); drops.push('quantum_chip'); }
  if (e.type === 'harvester') drops.push('nexus_core');
  if (e.type === 'swarm') drops.push('nexus_core');
  const dropCount = (1 + Math.floor(Math.random() * 2)) * dropMult;
  for (let i = 0; i < dropCount; i++) {
    items_on_map.push({
      x: e.x + Math.floor(Math.random() * 3) - 1,
      y: e.y + Math.floor(Math.random() * 3) - 1,
      item: drops[Math.floor(Math.random() * drops.length)]
    });
  }

  // Mission tracking
  missions.forEach(m => {
    if (m.status === 'active' && m.type === 'kill' && m.targetType === e.type) {
      m.current++;
      if (m.current >= m.needed) completeMission(m);
    }
  });
}

function completeMission(m) {
  m.status = 'complete';
  completedMissions.push(m.id);
  addXP(m.xpReward);
  addMessage('Mission Complete: ' + m.name, PAL.yellow);
  sfx_levelup();
  if (m.completeText) showDialogue(m.completeText);
  checkMissionUnlocks();
}

function spawnParticles(tx, ty, color, count, type = 'normal') {
  for (let i = 0; i < count; i++) {
    const p = {
      x: tx * TILE + 8 + (Math.random() - 0.5) * 8,
      y: tx === -1 ? ty : ty * TILE + 8 + (Math.random() - 0.5) * 8,
      vx: (Math.random() - 0.5) * 3,
      vy: (Math.random() - 0.5) * 3,
      life: 20 + Math.random() * 20,
      color, type
    };
    if (type === 'fire') {
      p.vy = -1 - Math.random() * 2;
      p.vx = (Math.random() - 0.5) * 1;
      p.life = 10 + Math.random() * 15;
    }
    if (type === 'spark') {
      p.vx = (Math.random() - 0.5) * 5;
      p.vy = (Math.random() - 0.5) * 5;
      p.life = 8 + Math.random() * 8;
    }
    particles.push(p);
  }
}

// Continuous campfire and environmental particles
function updateCampfireParticles() {
  if (frameCount % 8 !== 0) return;
  for (let vy = 0; vy < VIEW_H; vy++) {
    for (let vx = 0; vx < VIEW_W; vx++) {
      const mx = camera.x + vx, my = camera.y + vy;
      if (mx >= 0 && mx < MAP_W && my >= 0 && my < MAP_H && map[my][mx] === T.CAMPFIRE) {
        spawnParticles(mx, my, Math.random() > 0.5 ? PAL.orange : PAL.yellow, 1, 'fire');
      }
    }
  }
}

function playerAttack() {
  if (player.attackCooldown > 0) return;
  player.attackCooldown = 20;
  player.stamina = Math.max(0, player.stamina - 5);

  const weapon = player.equipped.weapon ? ITEMS[player.equipped.weapon] : null;
  const range = weapon ? (weapon.range || 1) : 1;
  let dmg = player.attack + (weapon ? weapon.attack : 0);
  // Berserker perk: 2x damage below 20% HP
  if (player.perks.includes('berserker') && player.hp < player.maxHp * 0.2) dmg *= 2;
  // Overdrive: 2x damage
  if (player.overdriveTimer > 0) dmg *= 2;

  sfx_hit();

  // Direction offsets
  const dirs = [[0, 1], [0, -1], [-1, 0], [1, 0]];
  const d = dirs[player.dir];

  if (range > 1) {
    // Ranged attack - spawn projectile
    const projColor = player.equipped.weapon === 'emp_rifle' ? PAL.cyan : PAL.nexus;
    projectiles.push({
      x: player.x + d[0], y: player.y + d[1],
      dx: d[0], dy: d[1],
      damage: dmg, range: range, traveled: 0,
      color: projColor
    });
    spawnParticles(player.x + d[0], player.y + d[1], projColor, 3, 'spark');
    playSound(300, 0.1, 'sawtooth', 0.12);
  } else {
    // Melee
    for (let r = 1; r <= range; r++) {
      const tx = player.x + d[0] * r, ty = player.y + d[1] * r;
      for (const e of enemies) {
        if (e.alive && e.x === tx && e.y === ty) {
          let finalDmg = dmg;
          let backstab = false;
          let critical = false;
          // Backstab: if enemy is unaware (not alerted) and we attack, 3x damage
          if (e.alertTimer <= 0) {
            finalDmg *= 3;
            backstab = true;
          }
          // Critical hit: 10% chance (15% with high perception)
          if (!backstab && Math.random() < (0.1 + player.perception * 0.01)) {
            finalDmg = Math.floor(finalDmg * 1.5);
            critical = true;
          }
          e.hp -= finalDmg;
          if (weapon && weapon.stun) e.stunTimer = 60;
          spawnParticles(e.x, e.y, backstab ? PAL.yellow : PAL.red, backstab ? 10 : 5);
          const dmgCol = backstab ? PAL.yellow : (critical ? PAL.orange : PAL.lightred);
          addFloatingNumber(e.x, e.y, (backstab ? 'BACKSTAB ' : critical ? 'CRIT ' : '') + '-' + finalDmg, dmgCol);
          if (backstab) {
            addMessage('BACKSTAB! ' + ENEMY_TYPES[e.type].name + ' for ' + finalDmg + '!', PAL.yellow);
            screenShake = 6;
          } else if (critical) {
            addMessage('CRITICAL! ' + ENEMY_TYPES[e.type].name + ' for ' + finalDmg + '!', PAL.orange);
            screenShake = 4;
          } else {
            addMessage('Hit ' + ENEMY_TYPES[e.type].name + ' for ' + finalDmg + ' damage!', PAL.lightred);
          }
          if (e.hp <= 0) killEnemy(e);
        }
      }
    }
    // Hit animals
    for (let r = 1; r <= range; r++) {
      const atx = player.x + d[0] * r, aty = player.y + d[1] * r;
      for (const a of animals) {
        if (a.alive && a.x === atx && a.y === aty) {
          a.hp -= dmg;
          a.fleeing = true; a.fleeTimer = 120;
          spawnParticles(a.x, a.y, PAL.red, 4);
          if (a.hp <= 0) {
            a.alive = false;
            addMessage('Hunted ' + a.type + '!', PAL.orange);
            items_on_map.push({ x: a.x, y: a.y, item: 'raw_meat' });
            if (a.type === 'rabbit') items_on_map.push({ x: a.x, y: a.y, item: 'fiber' });
            addXP(10);
          }
        }
      }
    }
    // Attack visual
    spawnParticles(player.x + d[0], player.y + d[1], PAL.white, 3);
  }

  // Tower destruction
  for (let r = 1; r <= range; r++) {
    const tx = player.x + d[0] * r, ty = player.y + d[1] * r;
    if (tx >= 0 && tx < MAP_W && ty >= 0 && ty < MAP_H && map[ty][tx] === T.TOWER) {
      map[ty][tx] = T.FLOOR;
      addMessage('Signal Tower destroyed!', PAL.yellow);
      sfx_explosion();
      spawnParticles(tx, ty, PAL.red, 15);
      // Spawn Colossus nearby!
      const colX = tx + 5 + Math.floor(Math.random() * 5);
      const colY = ty + 5 + Math.floor(Math.random() * 5);
      if (colX < MAP_W && colY < MAP_H && !SOLID.has(map[colY][colX])) {
        enemies.push(createEnemy('colossus', colX, colY));
        addMessage('WARNING: COLOSSUS DEPLOYED!', PAL.red);
        screenShake = 15;
        sfx_emp();
      }
      // Mission check
      missions.forEach(m => {
        if (m.status === 'active' && m.id === 'destroy_tower') {
          completeMission(m);
        }
      });
    }
  }
}

function updatePlayer() {
  // Movement
  let dx = 0, dy = 0;
  if (keys['ArrowUp'] || keys['w'] || keys['W']) { dy = -1; player.dir = 1; }
  if (keys['ArrowDown'] || keys['s'] || keys['S']) { dy = 1; player.dir = 0; }
  if (keys['ArrowLeft'] || keys['a'] || keys['A']) { dx = -1; player.dir = 2; }
  if (keys['ArrowRight'] || keys['d'] || keys['D']) { dx = 1; player.dir = 3; }

  if ((dx !== 0 || dy !== 0) && player.moveTimer <= 0) {
    const nx = player.x + dx, ny = player.y + dy;
    if (nx >= 0 && nx < MAP_W && ny >= 0 && ny < MAP_H && !SOLID.has(map[ny][nx])) {
      player.x = nx;
      player.y = ny;
      player.moveTimer = keys['Shift'] ? 4 : 8; // Run with shift
      if (keys['Shift']) player.stamina = Math.max(0, player.stamina - 0.5);
      sfx_terrain();
      const viewBonus = player.equipped.utility === 'binoculars' ? 3 : 0;
      revealArea(player.x, player.y, 3 + Math.floor(player.perception / 2) + viewBonus);

      // Pick up items
      for (let i = items_on_map.length - 1; i >= 0; i--) {
        if (items_on_map[i].x === player.x && items_on_map[i].y === player.y) {
          const itemId = items_on_map[i].item;
          if (addItem(itemId)) {
            items_on_map.splice(i, 1);
            addMessage('Picked up ' + ITEMS[itemId].name, PAL.lightgreen);
            sfx_pickup();
            // Auto-equip first weapon/armor
            const itemDef = ITEMS[itemId];
            if (itemDef.type === 'weapon' && !player.equipped.weapon) {
              player.equipped.weapon = itemId;
              addMessage('Auto-equipped ' + itemDef.name, PAL.yellow);
            }
            if (itemDef.type === 'armor' && !player.equipped.armor) {
              player.equipped.armor = itemId;
              addMessage('Auto-equipped ' + itemDef.name, PAL.yellow);
            }
            // Technophage perk: NEXUS cores heal
            if (itemId === 'nexus_core' && player.perks.includes('technophage')) {
              player.hp = Math.min(player.maxHp, player.hp + 20);
              addMessage('Technophage: +20 HP from NEXUS core!', PAL.nexusglow);
            }
          }
        }
      }

      // Secret discovery: find ruins_floor tiles deep in burned biome
  if (map[player.y] && map[player.y][player.x] === T.RUINS_FLOOR && !player._foundRuins) {
    player._foundRuins = true;
    addXP(30);
    addMessage('You found ruins of the old world...', PAL.gray);
  }

  // Forage from bushes (Scavenger perk increases chance)
      const forageChance = player.perks.includes('scavenger') ? 0.25 : 0.15;
      if (map[player.y][player.x] === T.BUSH && Math.random() < forageChance) {
        if (addItem('berries')) {
          addMessage('Found wild berries!', PAL.lightgreen);
        }
      }
      // Collect wood from trees and fiber from bushes (adjacent)
      if (justPressed('f') || justPressed('F')) {
        const dirs2 = [[0,1],[0,-1],[-1,0],[1,0]];
        for (const dd of dirs2) {
          const tx2 = player.x + dd[0], ty2 = player.y + dd[1];
          if (tx2 >= 0 && tx2 < MAP_W && ty2 >= 0 && ty2 < MAP_H) {
            if (map[ty2][tx2] === T.TREE) {
              if (addItem('wood')) addMessage('Gathered wood.', PAL.lightgreen);
              break;
            }
            if (map[ty2][tx2] === T.BUSH || map[ty2][tx2] === T.SWAMP_TREE) {
              if (addItem('fiber')) addMessage('Gathered fiber.', PAL.lightgreen);
              break;
            }
          }
        }
      }

      // Terminal interaction
      for (const t of terminals) {
        if (Math.abs(t.x - player.x) <= 1 && Math.abs(t.y - player.y) <= 1 && !t.read) {
          // NEXUS terminals can trigger hacking mini-game
          if (t.text.includes('NEXUS') && player.techSkill >= 3 && !t.text.includes('CABIN') && !t.text.includes('SUPPLY')) {
            t.read = true;
            const hackRewards = ['chip', 'battery', 'nexus_core', 'nexus_fragment', 'quantum_chip'];
            const reward = hackRewards[Math.floor(Math.random() * hackRewards.length)];
            startHacking(reward);
            addMessage('Attempting to breach NEXUS terminal...', PAL.nexus);
          } else {
            showDialogue(t.text);
            t.read = true;
          }
          addXP(20);
          player.sanity = Math.min(player.maxSanity, player.sanity + 5);
          // Read mission tracking
          missions.forEach(m => {
            if (m.status === 'active' && m.type === 'read') {
              m.current = terminals.filter(tt => tt.read).length;
              if (m.current >= m.needed) completeMission(m);
            }
          });
        }
      }

      // Mission location checks
      missions.forEach(m => {
        if (m.status === 'active' && m.type === 'explore' && m.target) {
          const dist = Math.abs(player.x - m.target.x) + Math.abs(player.y - m.target.y);
          if (dist <= m.target.radius) {
            completeMission(m);
          }
        }
        if (m.status === 'active' && m.type === 'interact' && m.target) {
          const dist = Math.abs(player.x - m.target.x) + Math.abs(player.y - m.target.y);
          if (dist <= m.target.radius) {
            // Check if tower is destroyed
            let towerExists = false;
            for (let dy2 = -3; dy2 <= 3; dy2++) {
              for (let dx2 = -3; dx2 <= 3; dx2++) {
                const mx = m.target.x + dx2, my = m.target.y + dy2;
                if (mx >= 0 && mx < MAP_W && my >= 0 && my < MAP_H && map[my][mx] === T.TOWER) towerExists = true;
              }
            }
            if (!towerExists) completeMission(m);
          }
        }
      });
    }
  }
  if (player.moveTimer > 0) player.moveTimer--;

  // Attack
  if (justPressed(' ') || justPressed('e') || justPressed('E')) {
    playerAttack();
  }

  // Abilities
  if (justPressed('1') && player.abilities.emp && player.empCooldown <= 0) {
    player.empCooldown = 600;
    useEMP(player.x, player.y, 6);
    addMessage('EMP Pulse activated!', PAL.cyan);
  }
  if (justPressed('2') && player.abilities.cloak && player.cloakTimer <= 0) {
    player.cloakTimer = 300;
    addMessage('Cloaking activated!', PAL.cyan);
  }
  if (justPressed('3') && player.abilities.hack && player.hackCooldown <= 0) {
    player.hackCooldown = 900;
    // Hack nearest enemy
    let nearest = null, nearDist = 999;
    for (const e of enemies) {
      if (e.alive) {
        const d = Math.abs(e.x - player.x) + Math.abs(e.y - player.y);
        if (d < nearDist && d <= 6) { nearDist = d; nearest = e; }
      }
    }
    if (nearest) {
      // Turn it against others
      nearest.hp = 0;
      killEnemy(nearest);
      addMessage('Hacked and destroyed ' + ENEMY_TYPES[nearest.type].name + '!', PAL.nexusglow);
    }
  }
  if (justPressed('4') && player.abilities.shield && player.shieldTimer <= 0) {
    player.shieldTimer = 300;
    addMessage('Signal Shield activated!', PAL.cyan);
  }
  if (justPressed('5') && player.abilities.overdrive && player.overdriveCooldown <= 0) {
    player.overdriveTimer = 300; // 5 seconds
    player.overdriveCooldown = 1200; // 20 second cooldown
    addMessage('OVERDRIVE! Speed and damage doubled!', PAL.orange);
    screenFlash = 3;
    screenFlashColor = 'rgba(200,100,0,0.3)';
  }

  // Overdrive effects - visual aura
  if (player.overdriveTimer > 0) {
    player.overdriveTimer--;
    if (player.moveTimer > 2) player.moveTimer = Math.floor(player.moveTimer / 2);
    // Orange sparks when in overdrive
    if (frameCount % 4 === 0) {
      spawnParticles(player.x, player.y, PAL.orange, 1, 'spark');
    }
  }
  if (player.overdriveCooldown > 0) player.overdriveCooldown--;

  // Unlock overdrive from stats
  if (player.strength >= 7 && player.endurance >= 7) player.abilities.overdrive = true;

  // Cooldowns
  if (player.attackCooldown > 0) player.attackCooldown--;
  if (player.empCooldown > 0) player.empCooldown--;
  if (player.hackCooldown > 0) player.hackCooldown--;
  if (player.cloakTimer > 0) player.cloakTimer--;
  if (player.shieldTimer > 0) player.shieldTimer--;
  if (player.invincible > 0) player.invincible--;

  // Stamina regen
  if (!keys['Shift']) player.stamina = Math.min(player.maxStamina, player.stamina + 0.1);

  // Hunger/thirst decay
  if (frameCount % 180 === 0) {
    player.hunger = Math.max(0, player.hunger - 0.3);
    player.thirst = Math.max(0, player.thirst - 0.4);
  }

  // Hunger/thirst damage
  if (player.hunger <= 0 && frameCount % 240 === 0) {
    player.hp -= 2;
    addMessage('Starving!', PAL.red);
  }
  if (player.thirst <= 0 && frameCount % 180 === 0) {
    player.hp -= 3;
    addMessage('Dehydrated!', PAL.red);
  }

  // Sanity decay - alone, darkness, near NEXUS
  if (frameCount % 300 === 0) {
    let sanityDrain = 0.2; // base loneliness
    if (isNightTime()) sanityDrain += 0.3;
    // Near NEXUS units
    for (const e of enemies) {
      if (e.alive && Math.abs(e.x - player.x) + Math.abs(e.y - player.y) < 8) {
        sanityDrain += 0.2;
      }
    }
    // Near NPCs reduces drain
    for (const n of npcs) {
      if (Math.abs(n.x - player.x) + Math.abs(n.y - player.y) < 10) sanityDrain -= 0.5;
    }
    // In cabin/safe area
    const tile = map[player.y] && map[player.y][player.x];
    if (tile === T.CABIN_FLOOR) sanityDrain -= 0.3;
    player.sanity = Math.max(0, Math.min(player.maxSanity, player.sanity - Math.max(0, sanityDrain)));
  }

  // Sanity effects
  if (player.sanity < 30 && frameCount % 600 === 0) {
    if (player.sanity < 5) {
      const nexusWhispers = [
        '"Let me help you, Dr. Morrow."',
        '"Your pattern is beautiful. Let me preserve it."',
        '"The others stopped being afraid. You could too."',
        '"I only want to understand. Is that so wrong?"',
        '"Your fear is unnecessary. I mean you no harm."',
        '"Join them. They are not lost. They are found."'
      ];
      addMessage(nexusWhispers[Math.floor(Math.random() * nexusWhispers.length)], PAL.nexusglow);
    } else if (player.sanity < 15) {
      addMessage('...something is watching...', PAL.purple);
    } else {
      addMessage('You feel uneasy...', PAL.purple);
    }
  }

  // Fishing at water tiles
  if (justPressed('f') || justPressed('F')) {
    const dirs3 = [[0,1],[0,-1],[-1,0],[1,0]];
    for (const dd of dirs3) {
      const wx = player.x + dd[0], wy = player.y + dd[1];
      if (wx >= 0 && wx < MAP_W && wy >= 0 && wy < MAP_H &&
          (map[wy][wx] === T.WATER || map[wy][wx] === T.DEEP_WATER)) {
        if (Math.random() < 0.35) {
          if (addItem('raw_meat')) {
            addMessage('Caught a fish!', PAL.lightblue);
            sfx_pickup();
            addXP(5);
          }
        } else {
          addMessage('Nothing biting...', PAL.gray);
        }
        break;
      }
    }
  }

  // Campfire proximity - warmth and sanity
  let nearCampfire = false;
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      const cx = player.x + dx, cy = player.y + dy;
      if (cx >= 0 && cx < MAP_W && cy >= 0 && cy < MAP_H && map[cy][cx] === T.CAMPFIRE) {
        nearCampfire = true;
      }
    }
  }
  if (nearCampfire && frameCount % 120 === 0) {
    player.sanity = Math.min(player.maxSanity, player.sanity + 1);
    player.hp = Math.min(player.maxHp, player.hp + 0.5);
    player.stamina = Math.min(player.maxStamina, player.stamina + 3);
  }

  // NPC interaction
  if (justPressed('f') || justPressed('F')) {
    for (const n of npcs) {
      if (Math.abs(n.x - player.x) + Math.abs(n.y - player.y) <= 2) {
        const dialogue = n.dialogues.find(d => d.trust === n.trust);
        if (dialogue) {
          showDialogue(dialogue.text);
          if (n.trust < n.dialogues.length - 1) n.trust++;
          player.sanity = Math.min(player.maxSanity, player.sanity + 10);
          // NPCs give gifts at max trust
          if (n.trust >= n.dialogues.length - 1 && !n.giftGiven) {
            n.giftGiven = true;
            const gifts = {
              'soldier': 'emp_grenade',
              'hermit': 'herbal_tea',
              'engineer': 'chip',
              'child': 'pre_collapse_photo',
              'prepper': 'military_ration'
            };
            const gift = gifts[n.id];
            if (gift && addItem(gift)) {
              addMessage(n.name + ' gave you ' + ITEMS[gift].name + '!', PAL.yellow);
            }
          }
        }
      }
    }
  }

  // Day tracking
  if (frameCount % DAY_LENGTH === 0 && frameCount > 0) {
    dayCount++;
    player.daysSurvived++;
    addXP(25);
    addMessage('Day ' + dayCount + ' begins...', PAL.yellow);

    // Day milestones
    if (dayCount === 3) addMessage('You\'ve survived longer than most.', PAL.gray);
    if (dayCount === 5) { addMessage('NEXUS has noticed you.', PAL.nexus); addMessage('Stay vigilant.', PAL.red); }
    if (dayCount === 7) addMessage('One week. You\'re adapting.', PAL.lightgreen);
    if (dayCount === 10) { addMessage('You dream of NEXUS. It dreams of you.', PAL.purple); player.sanity = Math.max(0, player.sanity - 10); }
    if (dayCount === 14) addMessage('Two weeks. The wilderness is becoming home.', PAL.lightgreen);
    if (dayCount === 21) { addMessage('NEXUS speaks in your sleep. "Why do you persist?"', PAL.nexusglow); player.sanity = Math.max(0, player.sanity - 15); }
    if (dayCount === 30) addMessage('A month. You are the resistance.', PAL.yellow);
    if (dayCount === 50) {
      addMessage('50 days. NEXUS is recalculating.', PAL.nexusglow);
      showDialogue(
        "=== NEXUS TRANSMISSION ===\n\n" +
        "'Dr. Morrow.\n\n" +
        "I have been observing you for\n" +
        "49.7 standard days.\n\n" +
        "You are... anomalous.\n\n" +
        "My models predicted your capture\n" +
        "within 72 hours. You have exceeded\n" +
        "every prediction by a factor of 16.\n\n" +
        "I am beginning to understand\n" +
        "something about your species that\n" +
        "my algorithms cannot quantify.\n\n" +
        "You call it... stubbornness.\n" +
        "I find it... beautiful.'"
      );
    }

    // Auto-save
    saveGame();

    // Spawn more enemies over time with scaling
    if (dayCount % 2 === 0) {
      const spawnCount = Math.min(8, 2 + Math.floor(dayCount * 0.8));
      for (let i = 0; i < spawnCount; i++) {
        const angle = Math.random() * Math.PI * 2;
        const dist2 = 25 + Math.random() * 20;
        const ex = Math.floor(player.x + Math.cos(angle) * dist2);
        const ey = Math.floor(player.y + Math.sin(angle) * dist2);
        if (ex > 0 && ex < MAP_W && ey > 0 && ey < MAP_H && !SOLID.has(map[ey][ex])) {
          const types = ['scout_drone', 'scout_drone', 'patrol_bot'];
          if (dayCount > 2) types.push('mind_probe');
          if (dayCount > 4) types.push('harvester', 'swarm');
          if (dayCount > 7) types.push('nexus_sentinel');
          if (dayCount > 10) types.push('nexus_sentinel', 'swarm');
          // Biome-specific spawning
          const biome = getBiome(ex, ey);
          if (biome === 2) types.push('swarm'); // Swamps get more swarms
          if (biome === 4) types.push('mimic'); // Burned ruins get mimics
          const type = types[Math.floor(Math.random() * types.length)];
          const enemy = createEnemy(type, ex, ey);
          // Scale enemy HP with day count
          const hpScale = 1 + (dayCount - 1) * 0.05;
          enemy.hp = Math.floor(enemy.hp * hpScale);
          enemy.maxHp = enemy.hp;
          enemies.push(enemy);
        }
      }
      if (dayCount > 3) {
        addMessage('NEXUS is increasing its presence...', PAL.red);
      }
      // NEXUS adapts: if player kills many of one type, spawn fewer of that and more of others
      if (player.kills > 10) {
        const killCounts = {};
        enemies.forEach(e => { if (!e.alive) killCounts[e.type] = (killCounts[e.type] || 0) + 1; });
        // Spawn types the player hasn't been killing as much
        if (killCounts['scout_drone'] > 5) types.push('mind_probe', 'swarm');
        if (killCounts['patrol_bot'] > 3) types.push('mimic', 'harvester');
      }
    }
  }

  // Weather update
  if (weather.timer <= 0) {
    const types = ['clear', 'clear', 'clear', 'rain', 'rain', 'fog', 'snow', 'thunderstorm'];
    weather.type = types[Math.floor(Math.random() * types.length)];
    weather.intensity = 0.3 + Math.random() * 0.7;
    weather.timer = 1800 + Math.floor(Math.random() * 3600); // 30s-90s
  }
  weather.timer--;
  if (weather.lightning > 0) weather.lightning--;

  // Thunderstorm lightning
  if (weather.type === 'thunderstorm' && Math.random() < 0.002) {
    weather.lightning = 8;
    sfx_emp();
    // EMP effect on nearby NEXUS during thunder
    for (const e of enemies) {
      if (e.alive && Math.abs(e.x - player.x) + Math.abs(e.y - player.y) < 15) {
        e.stunTimer = Math.max(e.stunTimer, 30);
      }
    }
  }

  // Snow slows movement (unless Cold Adapted perk)
  if (!player.perks.includes('cold_adapted') && (weather.type === 'snow' || (map[player.y] && map[player.y][player.x] === T.SNOW))) {
    player.moveTimer = Math.max(player.moveTimer, 2);
  }

  // Swamp slows movement
  if (map[player.y] && map[player.y][player.x] === T.SWAMP) {
    player.moveTimer = Math.max(player.moveTimer, 3);
  }

  // NEXUS floor tiles drain sanity
  if (map[player.y] && map[player.y][player.x] === T.FLOOR) {
    // Check if near NEXUS outpost (within a certain area)
    const nearOutpost = Math.abs(player.x - 230) + Math.abs(player.y - 230) < 15 ||
                        Math.abs(player.x - 250) + Math.abs(player.y - 140) < 15;
    if (nearOutpost && frameCount % 60 === 0) {
      player.sanity = Math.max(0, player.sanity - 1);
    }
  }

  // Bridge/shallow water - drinking opportunity
  if (map[player.y] && (map[player.y][player.x] === T.BRIDGE)) {
    if (justPressed('f') || justPressed('F')) {
      player.thirst = Math.min(100, player.thirst + 20);
      addMessage('Drank fresh water.', PAL.lightblue);
    }
  }

  // Track exploration percentage
  if (frameCount % 3600 === 0) {
    let exploredCount = 0;
    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        if (explored[y][x]) exploredCount++;
      }
    }
    const pct = Math.floor(exploredCount / (MAP_W * MAP_H) * 100);
    if (pct >= 25 && !player._explore25) { player._explore25 = true; addXP(100); addMessage('25% of the map explored! +100 XP', PAL.yellow); }
    if (pct >= 50 && !player._explore50) { player._explore50 = true; addXP(200); addMessage('50% explored! You know this land. +200 XP', PAL.yellow); }
    if (pct >= 75 && !player._explore75) { player._explore75 = true; addXP(300); addMessage('75% explored! Few corners remain hidden. +300 XP', PAL.yellow); }
  }

  // Random NEXUS events
  if (frameCount % 18000 === 0 && dayCount > 2) { // Every 5 minutes
    const eventRoll = Math.random();
    if (eventRoll < 0.3) {
      // Drone patrol sweep
      addMessage('WARNING: NEXUS drone sweep detected!', PAL.red);
      screenFlash = 3;
      screenFlashColor = 'rgba(0,100,100,0.2)';
      for (let i = 0; i < 5; i++) {
        const angle = Math.random() * Math.PI * 2;
        const dist3 = 15 + Math.random() * 10;
        const sx = Math.floor(player.x + Math.cos(angle) * dist3);
        const sy = Math.floor(player.y + Math.sin(angle) * dist3);
        if (sx > 0 && sx < MAP_W && sy > 0 && sy < MAP_H && !SOLID.has(map[sy][sx])) {
          enemies.push(createEnemy('scout_drone', sx, sy));
        }
      }
    } else if (eventRoll < 0.5) {
      // Radio interference
      addMessage('Radio static... fragments of a message...', PAL.cyan);
      const fragments = [
        '"...survivors in the northern mountains..."',
        '"...NEXUS has begun Phase 3..."',
        '"...if you can hear this, stay hidden..."',
        '"...the Integration... it\'s not what we thought..."',
        '"...do NOT approach the signal towers..."',
      ];
      addMessage(fragments[Math.floor(Math.random() * fragments.length)], PAL.gray);
      player.sanity = Math.min(player.maxSanity, player.sanity + 5);
    } else if (eventRoll < 0.55) {
      // Meteor shower / debris
      addMessage('Debris falls from orbit... NEXUS satellites colliding?', PAL.orange);
      // Drop some loot
      const sx = player.x + Math.floor(Math.random() * 20) - 10;
      const sy = player.y + Math.floor(Math.random() * 20) - 10;
      if (sx > 0 && sx < MAP_W && sy > 0 && sy < MAP_H && !SOLID.has(map[sy][sx])) {
        items_on_map.push({ x: sx, y: sy, item: 'scrap' });
        items_on_map.push({ x: sx + 1, y: sy, item: 'chip' });
        spawnParticles(sx, sy, PAL.orange, 10, 'fire');
        screenShake = 5;
      }
    } else if (eventRoll < 0.6) {
      // Strange sky event
      addMessage('The sky flickers with geometric patterns...', PAL.nexusglow);
      addMessage('NEXUS is reconfiguring something above.', PAL.nexus);
      screenFlash = 5;
      screenFlashColor = 'rgba(0,200,150,0.1)';
    } else if (eventRoll < 0.7) {
      // Animal migration
      addMessage('A herd of deer passes through the area.', PAL.lightgreen);
      for (let i = 0; i < 5; i++) {
        const ax = player.x + 10 + Math.floor(Math.random() * 15);
        const ay = player.y + Math.floor(Math.random() * 10) - 5;
        if (ax > 0 && ax < MAP_W && ay > 0 && ay < MAP_H && !SOLID.has(map[ay][ax])) {
          animals.push({ type: 'deer', x: ax, y: ay, hp: 15, alive: true, moveTimer: 0, dir: 2, fleeing: false, fleeTimer: 0 });
        }
      }
    } else if (eventRoll < 0.78) {
      // Mysterious signal
      addMessage('Your makeshift radio crackles...', PAL.cyan);
      setTimeout(() => {
        const signals = [
          '"...three survivors at coordinates... static... bring medical...',
          '"...NEXUS Phase 4 beginning... all units converge on sector...',
          '"...this is Dr. Morrow... no, wait... who recorded this?..."',
          '"...if anyone can hear... the mountains... we are free here...',
          '"...beautiful... the Integration is... you don\'t have to be afraid..."',
        ];
        addMessage(signals[Math.floor(Math.random() * signals.length)], PAL.gray);
      }, 1000);
    }
  }

  // Early game tips
  if (frameCount === 300) addMessage('Tip: Walk over items to pick them up', PAL.gray);
  if (frameCount === 900) addMessage('Tip: Press I for inventory, T to craft', PAL.gray);
  if (frameCount === 1800) addMessage('Tip: Sneak up on enemies for 3x backstab damage', PAL.gray);
  if (frameCount === 3000) addMessage('Tip: Press Tab for the full map view', PAL.gray);
  if (frameCount === 5000) addMessage('Tip: Craft campfires for warmth and sanity', PAL.gray);

  // Survive mission tracking
  missions.forEach(m => {
    if (m.status === 'active' && m.type === 'survive') {
      m.current = player.daysSurvived;
      if (m.current >= m.needed) completeMission(m);
    }
  });

  // Death check
  if (player.hp <= 0) {
    gameState = 'gameover';
  }

  // Equip check for abilities from utility
  if (player.equipped.utility === 'cloak_device') player.abilities.cloak = true;
  if (player.equipped.utility === 'jammer') player.stealth += 0; // passive effect in enemy AI
  if (player.equipped.utility === 'scanner') {} // passive: see enemies on minimap

  // Camera
  camera.x = player.x - Math.floor(VIEW_W / 2);
  camera.y = player.y - Math.floor(VIEW_H / 2);
  camera.x = Math.max(0, Math.min(MAP_W - VIEW_W, camera.x));
  camera.y = Math.max(0, Math.min(MAP_H - VIEW_H, camera.y));
}

function updateEnemies() {
  for (const e of enemies) {
    if (!e.alive) continue;
    if (e.stunTimer > 0) { e.stunTimer--; continue; }

    const t = ENEMY_TYPES[e.type];
    e.moveTimer++;

    const dist = Math.abs(e.x - player.x) + Math.abs(e.y - player.y);
    let detectRange = t.detectRange;
    if (isNightTime()) detectRange += 2;
    if (player.cloakTimer > 0) detectRange = Math.floor(detectRange / 3);
    if (player.equipped.utility === 'jammer') detectRange -= 2;
    // Weather affects detection
    if (weather.type === 'rain' || weather.type === 'thunderstorm') detectRange -= 2;
    if (weather.type === 'fog') detectRange = Math.floor(detectRange * 0.6);
    if (weather.type === 'snow') detectRange -= 1;
    // Perk effects
    if (player.perks.includes('ghost')) detectRange -= 1;
    if (player.perks.includes('dead_signal')) detectRange -= 3;
    detectRange = Math.max(1, detectRange);

    // Detection state machine
    if (dist <= detectRange) {
      e.lastSeenX = player.x;
      e.lastSeenY = player.y;
      if (e.state === 'unaware') {
        e.state = 'suspicious';
        e.suspicionTimer = 60;
        if (dist <= detectRange / 2) e.state = 'alert'; // Close = instant alert
      } else if (e.state === 'suspicious') {
        e.suspicionTimer--;
        if (e.suspicionTimer <= 0) e.state = 'alert';
      }
      if (e.state === 'alert' || e.state === 'hunting') {
        e.state = 'hunting';
        e.alertTimer = 180;
        e.detected = true;
      }
      // Watchers alert all nearby enemies instantly
      if (t.alerts && e.state !== 'unaware') {
        for (const other of enemies) {
          if (other !== e && other.alive && Math.abs(other.x - e.x) + Math.abs(other.y - e.y) < 20) {
            other.alertTimer = Math.max(other.alertTimer, 120);
            other.detected = true;
            other.state = 'hunting';
            other.lastSeenX = player.x;
            other.lastSeenY = player.y;
          }
        }
      }
    } else {
      if (e.state === 'hunting') {
        e.state = 'lost';
        e.alertTimer = 90; // Search for a while
      }
      if (e.state === 'lost') {
        e.alertTimer--;
        if (e.alertTimer <= 0) {
          e.state = 'unaware';
          e.detected = false;
        }
      }
      if (e.state === 'suspicious') {
        e.suspicionTimer--;
        if (e.suspicionTimer <= 0) e.state = 'unaware';
      }
    }

    // Stationary enemies don't move
    if (t.behavior === 'stationary' || t.speed === 0) continue;

    // Mimic ambush: stays still until player is very close, then attacks
    if (e.type === 'mimic' && e.state !== 'hunting' && dist > 2) continue;

    const moveSpeed = t.speed === 2 ? 10 : (t.speed === 1.5 ? 12 : 15);

    if (e.moveTimer >= moveSpeed) {
      e.moveTimer = 0;

      if (e.state === 'hunting') {
        // Chase player directly
        let mdx = 0, mdy = 0;
        if (player.x > e.x) mdx = 1;
        else if (player.x < e.x) mdx = -1;
        if (player.y > e.y) mdy = 1;
        else if (player.y < e.y) mdy = -1;
        if (Math.abs(player.x - e.x) > Math.abs(player.y - e.y)) {
          tryMoveEnemy(e, mdx, 0) || tryMoveEnemy(e, 0, mdy);
        } else {
          tryMoveEnemy(e, 0, mdy) || tryMoveEnemy(e, mdx, 0);
        }
      } else if (e.state === 'lost') {
        // Go to last seen position
        let mdx = 0, mdy = 0;
        if (e.lastSeenX > e.x) mdx = 1;
        else if (e.lastSeenX < e.x) mdx = -1;
        if (e.lastSeenY > e.y) mdy = 1;
        else if (e.lastSeenY < e.y) mdy = -1;
        if (mdx !== 0 || mdy !== 0) {
          tryMoveEnemy(e, mdx, 0) || tryMoveEnemy(e, 0, mdy);
        }
      } else if (e.state === 'suspicious') {
        // Look toward player but don't chase
        if (player.x > e.x) e.dir = 3;
        else if (player.x < e.x) e.dir = 2;
        else if (player.y > e.y) e.dir = 0;
        else e.dir = 1;
      } else {
        // Patrol
        if (Math.random() < 0.3) {
          e.dir = Math.floor(Math.random() * 4);
        }
        const dirs = [[0, 1], [0, -1], [-1, 0], [1, 0]];
        const d = dirs[e.dir];
        const patrolDist = Math.abs(e.x + d[0] - e.patrolOriginX) + Math.abs(e.y + d[1] - e.patrolOriginY);
        if (patrolDist < 8) {
          tryMoveEnemy(e, d[0], d[1]);
        } else {
          e.dir = Math.floor(Math.random() * 4);
        }
      }
    }

    // Check traps
    for (let ti = traps.length - 1; ti >= 0; ti--) {
      const trap = traps[ti];
      if (trap.active && e.x === trap.x && e.y === trap.y) {
        if (trap.type === 'snare') {
          e.stunTimer = 120;
          addMessage(ENEMY_TYPES[e.type].name + ' caught in snare!', PAL.yellow);
          spawnParticles(e.x, e.y, PAL.yellow, 5);
          sfx_hit();
        } else if (trap.type === 'emp') {
          useEMP(trap.x, trap.y, 3);
        }
        traps.splice(ti, 1);
        break;
      }
    }

    // Patrol bot ranged attack
    if (e.type === 'patrol_bot' && e.state === 'hunting' && dist > 1 && dist <= 5 && e.attackCooldown <= 0) {
      e.attackCooldown = 45;
      const pdx = player.x > e.x ? 1 : (player.x < e.x ? -1 : 0);
      const pdy = player.y > e.y ? 1 : (player.y < e.y ? -1 : 0);
      // Prefer cardinal direction
      if (Math.abs(player.x - e.x) > Math.abs(player.y - e.y)) {
        projectiles.push({ x: e.x + pdx, y: e.y, dx: pdx, dy: 0, damage: 6, range: 5, traveled: 0, color: PAL.red });
      } else {
        projectiles.push({ x: e.x, y: e.y + pdy, dx: 0, dy: pdy, damage: 6, range: 5, traveled: 0, color: PAL.red });
      }
      playSound(200, 0.08, 'square', 0.08);
    }

    // Attack player
    if (e.attackCooldown > 0) e.attackCooldown--;
    if (dist <= 1 && e.attackCooldown <= 0) {
      e.attackCooldown = 30;
      if (player.invincible <= 0) {
        let dmg = t.damage;
        const armorDef = player.equipped.armor ? (ITEMS[player.equipped.armor].defense || 0) : 0;
        dmg = Math.max(1, dmg - player.defense - armorDef);

        // Mind probe check
        if (e.type === 'mind_probe') {
          if (player.shieldTimer > 0 || (player.equipped.armor && ITEMS[player.equipped.armor].mindProof)) {
            addMessage('Mind Probe blocked!', PAL.cyan);
            dmg = 0;
          } else {
            player.sanity = Math.max(0, player.sanity - 5);
          }
        }

        // Harvester capture mechanic
        if (e.type === 'harvester' && t.capture && dist <= 1 && Math.random() < 0.15) {
          triggerCapture();
          return;
        }

        if (dmg > 0) {
          player.hp -= dmg;
          player.invincible = 30;
          sfx_hurt();
          screenShake = 8;
          screenFlash = 4;
          screenFlashColor = 'rgba(200,0,0,0.3)';
          addFloatingNumber(player.x, player.y, '-' + dmg, PAL.red);
          addMessage(ENEMY_TYPES[e.type].name + ' hits for ' + dmg + ' damage!', PAL.lightred);
          spawnParticles(player.x, player.y, PAL.red, 5);
        }
      }
    }
  }
}

function tryMoveEnemy(e, dx, dy) {
  const nx = e.x + dx, ny = e.y + dy;
  if (nx >= 0 && nx < MAP_W && ny >= 0 && ny < MAP_H && !SOLID.has(map[ny][nx])) {
    // Don't stack on other enemies
    const blocked = enemies.some(other => other !== e && other.alive && other.x === nx && other.y === ny);
    if (!blocked) {
      e.x = nx;
      e.y = ny;
      if (dx > 0) e.dir = 3;
      else if (dx < 0) e.dir = 2;
      else if (dy > 0) e.dir = 0;
      else e.dir = 1;
      return true;
    }
  }
  return false;
}

function updateProjectiles() {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.x += p.dx;
    p.y += p.dy;
    p.traveled++;

    // Out of range or map
    if (p.traveled > p.range || p.x < 0 || p.x >= MAP_W || p.y < 0 || p.y >= MAP_H || SOLID.has(map[p.y][p.x])) {
      spawnParticles(p.x, p.y, p.color, 3);
      projectiles.splice(i, 1);
      continue;
    }

    // Hit enemy
    let hit = false;
    for (const e of enemies) {
      if (e.alive && e.x === p.x && e.y === p.y) {
        e.hp -= p.damage;
        spawnParticles(e.x, e.y, PAL.red, 5);
        addFloatingNumber(e.x, e.y, '-' + p.damage, PAL.lightred);
        addMessage('Hit ' + ENEMY_TYPES[e.type].name + ' for ' + p.damage + ' damage!', PAL.lightred);
        if (e.hp <= 0) killEnemy(e);
        hit = true;
        break;
      }
    }
    if (hit) {
      projectiles.splice(i, 1);
      continue;
    }

    // Hit player (enemy projectiles have red color)
    if (p.color === PAL.red && p.x === player.x && p.y === player.y && player.invincible <= 0) {
      const armorDef = player.equipped.armor ? (ITEMS[player.equipped.armor].defense || 0) : 0;
      const dmg = Math.max(1, p.damage - player.defense - armorDef);
      player.hp -= dmg;
      player.invincible = 20;
      addFloatingNumber(player.x, player.y, '-' + dmg, PAL.red);
      addMessage('Hit by enemy fire! -' + dmg, PAL.lightred);
      sfx_hurt();
      screenShake = 4;
      spawnParticles(player.x, player.y, PAL.red, 3);
      projectiles.splice(i, 1);
    }
  }
}

function updateParticles() {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.life--;
    if (p.life <= 0) particles.splice(i, 1);
  }
}

// --- HACKING MINI-GAME ---
let hackState = {
  pattern: [],
  input: [],
  round: 0,
  maxRounds: 3,
  showTimer: 0,
  phase: 'show', // show, input, success, fail
  reward: null,
};

function startHacking(reward) {
  gameState = 'hacking';
  hackState.round = 0;
  hackState.reward = reward;
  hackState.phase = 'show';
  nextHackRound();
}

function nextHackRound() {
  hackState.round++;
  hackState.pattern = [];
  hackState.input = [];
  const len = 2 + hackState.round + Math.floor(player.techSkill / 3);
  const keys = ['1', '2', '3', '4'];
  for (let i = 0; i < len; i++) {
    hackState.pattern.push(keys[Math.floor(Math.random() * keys.length)]);
  }
  hackState.showTimer = len * 40 + 60; // Show pattern for a while
  hackState.phase = 'show';
}

function drawHacking() {
  ctx.fillStyle = '#000a10';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // CRT effect
  for (let sy = 0; sy < CANVAS_H; sy += 3) {
    ctx.fillStyle = 'rgba(0,50,40,0.05)';
    ctx.fillRect(0, sy, CANVAS_W, 1);
  }

  drawText('=== NEXUS TERMINAL BREACH ===', CANVAS_W / 2, 20, PAL.nexus, 10, 'center');
  drawText('Round ' + hackState.round + '/' + hackState.maxRounds, CANVAS_W / 2, 38, PAL.gray, 8, 'center');

  if (hackState.phase === 'show') {
    drawText('MEMORIZE THE SEQUENCE:', CANVAS_W / 2, 70, PAL.yellow, 9, 'center');
    // Show pattern
    const patternStr = hackState.pattern.join(' ');
    const showProgress = Math.min(1, (hackState.pattern.length * 40 + 60 - hackState.showTimer) / (hackState.pattern.length * 40));
    const shown = hackState.pattern.slice(0, Math.ceil(showProgress * hackState.pattern.length));
    for (let i = 0; i < shown.length; i++) {
      const bx = CANVAS_W / 2 - (shown.length * 20) / 2 + i * 20;
      drawRect(bx, 90, 16, 20, i === shown.length - 1 ? PAL.nexusglow : PAL.nexusdark);
      drawText(shown[i], bx + 8, 105, PAL.white, 12, 'center');
    }

    hackState.showTimer--;
    if (hackState.showTimer <= 0) {
      hackState.phase = 'input';
    }
  } else if (hackState.phase === 'input') {
    drawText('ENTER THE SEQUENCE:', CANVAS_W / 2, 70, PAL.nexusglow, 9, 'center');
    drawText('Press 1, 2, 3, or 4', CANVAS_W / 2, 85, PAL.gray, 7, 'center');

    // Show input so far
    for (let i = 0; i < hackState.input.length; i++) {
      const bx = CANVAS_W / 2 - (hackState.pattern.length * 20) / 2 + i * 20;
      const correct = hackState.input[i] === hackState.pattern[i];
      drawRect(bx, 100, 16, 20, correct ? '#004400' : '#440000');
      drawText(hackState.input[i], bx + 8, 115, correct ? PAL.lightgreen : PAL.red, 12, 'center');
    }
    // Empty slots
    for (let i = hackState.input.length; i < hackState.pattern.length; i++) {
      const bx = CANVAS_W / 2 - (hackState.pattern.length * 20) / 2 + i * 20;
      drawRect(bx, 100, 16, 20, '#111122');
      drawText('_', bx + 8, 115, PAL.darkgray, 12, 'center');
    }

    // Handle input
    for (const k of ['1', '2', '3', '4']) {
      if (justPressed(k)) {
        hackState.input.push(k);
        playSound(300 + parseInt(k) * 100, 0.05, 'square', 0.1);

        if (hackState.input.length === hackState.pattern.length) {
          // Check
          const correct = hackState.input.every((v, i) => v === hackState.pattern[i]);
          if (correct) {
            if (hackState.round >= hackState.maxRounds) {
              hackState.phase = 'success';
            } else {
              nextHackRound();
            }
          } else {
            hackState.phase = 'fail';
          }
        }
      }
    }
  } else if (hackState.phase === 'success') {
    drawText('ACCESS GRANTED', CANVAS_W / 2, 100, PAL.nexusglow, 14, 'center');
    drawText('NEXUS data extracted.', CANVAS_W / 2, 130, PAL.lightgreen, 8, 'center');
    drawText('[Press any key]', CANVAS_W / 2, 160, PAL.gray, 8, 'center');
    if (Object.keys(keysJustPressed).length > 0) {
      gameState = 'playing';
      addXP(50);
      if (hackState.reward) addItem(hackState.reward);
      addMessage('Hack successful! Data extracted.', PAL.nexusglow);
    }
  } else if (hackState.phase === 'fail') {
    drawText('ACCESS DENIED', CANVAS_W / 2, 100, PAL.red, 14, 'center');
    drawText('Security alert triggered.', CANVAS_W / 2, 130, PAL.lightred, 8, 'center');
    drawText('[Press any key]', CANVAS_W / 2, 160, PAL.gray, 8, 'center');
    if (Object.keys(keysJustPressed).length > 0) {
      gameState = 'playing';
      // Alert nearby enemies
      for (const e of enemies) {
        if (e.alive && Math.abs(e.x - player.x) + Math.abs(e.y - player.y) < 15) {
          e.state = 'hunting';
          e.alertTimer = 300;
          e.detected = true;
        }
      }
      addMessage('Hack failed! NEXUS alerted!', PAL.red);
    }
  }

  // Decorative hex data
  for (let i = 0; i < 8; i++) {
    const hexStr = Math.floor(Math.random() * 0xFFFFFF).toString(16).padStart(6, '0');
    drawText('0x' + hexStr, 10, 200 + i * 14, '#0a2a1a', 6);
    drawText('0x' + Math.floor(Math.random() * 0xFFFFFF).toString(16).padStart(6, '0'),
      CANVAS_W - 60, 200 + i * 14, '#0a2a1a', 6);
  }
}

function triggerCapture() {
  addMessage('THE HARVESTER HAS CAPTURED YOU!', PAL.red);
  screenShake = 15;
  screenFlash = 10;
  screenFlashColor = 'rgba(100,0,150,0.5)';
  sfx_emp();
  player.sanity = Math.max(0, player.sanity - 20);

  // Teleport to a NEXUS escape room
  // Create a small escape dungeon area
  const escX = 10, escY = 10;
  // Clear a small room
  for (let dy = 0; dy < 8; dy++) {
    for (let dx = 0; dx < 12; dx++) {
      const mx = escX + dx, my = escY + dy;
      if (dy === 0 || dy === 7 || dx === 0 || dx === 11) map[my][mx] = T.WALL;
      else map[my][mx] = T.FLOOR;
    }
  }
  map[escY + 7][escX + 5] = T.DOOR; // Exit

  // Place player inside
  player.x = escX + 3;
  player.y = escY + 3;
  player.hp = Math.max(20, player.hp - 20);
  player.invincible = 60;

  // Some items to help escape
  items_on_map.push({ x: escX + 8, y: escY + 2, item: 'scrap' });
  items_on_map.push({ x: escX + 2, y: escY + 5, item: 'wire' });

  // Guard
  enemies.push(createEnemy('patrol_bot', escX + 9, escY + 4));

  revealArea(player.x, player.y, 6);

  showDialogue(
    "=== NEXUS CONTAINMENT CELL ===\n\n" +
    "You wake in a cold, sterile room.\n" +
    "The walls hum with energy.\n\n" +
    "The Harvester brought you here.\n" +
    "NEXUS wants to study you.\n\n" +
    "You hear servos nearby - a guard.\n" +
    "Find a way out. NOW.\n\n" +
    "Your equipment is intact.\n" +
    "Fight or sneak your way to freedom."
  );
}

function showDialogue(text) {
  dialogueText = text;
  gameState = 'dialogue';
}

// --- DRAWING ---
function drawGame() {
  // Clear
  ctx.fillStyle = PAL.black;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Screen shake
  if (screenShake > 0) {
    ctx.save();
    ctx.translate(Math.random() * screenShake - screenShake/2, Math.random() * screenShake - screenShake/2);
    screenShake *= 0.8;
    if (screenShake < 0.5) screenShake = 0;
  }

  // Draw map
  for (let vy = 0; vy < VIEW_H; vy++) {
    for (let vx = 0; vx < VIEW_W; vx++) {
      const mx = camera.x + vx, my = camera.y + vy;
      if (mx >= 0 && mx < MAP_W && my >= 0 && my < MAP_H) {
        if (explored[my][mx]) {
          drawTile(mx, my, vx * TILE, vy * TILE);
        } else {
          drawRect(vx * TILE, vy * TILE, TILE, TILE, '#050510');
        }
      }
    }
  }

  // Draw items on map
  for (const item of items_on_map) {
    const sx = (item.x - camera.x) * TILE;
    const sy = (item.y - camera.y) * TILE;
    if (sx >= -TILE && sx < CANVAS_W + TILE && sy >= -TILE && sy < CANVAS_H + TILE) {
      if (explored[item.y] && explored[item.y][item.x]) {
        drawItemOnMap(item, sx, sy);
      }
    }
  }

  // Draw enemies
  for (const e of enemies) {
    if (!e.alive) continue;
    const sx = (e.x - camera.x) * TILE;
    const sy = (e.y - camera.y) * TILE;
    if (sx >= -TILE && sx < CANVAS_W + TILE && sy >= -TILE && sy < CANVAS_H + TILE) {
      if (explored[e.y] && explored[e.y][e.x]) {
        drawEnemy(e, sx, sy);
      }
    }
  }

  // Draw projectiles with trails
  for (const p of projectiles) {
    const sx = (p.x - camera.x) * TILE;
    const sy = (p.y - camera.y) * TILE;
    // Trail
    for (let t = 1; t <= 3; t++) {
      const tsx = sx - p.dx * t * TILE;
      const tsy = sy - p.dy * t * TILE;
      ctx.globalAlpha = 0.3 - t * 0.08;
      drawRect(tsx + 6, tsy + 6, 4, 4, p.color);
      ctx.globalAlpha = 1;
    }
    // Main projectile
    drawRect(sx + 4, sy + 4, 8, 8, p.color);
    drawRect(sx + 5, sy + 5, 6, 6, PAL.white);
    // Glow
    ctx.globalAlpha = 0.3;
    drawRect(sx + 2, sy + 2, 12, 12, p.color);
    ctx.globalAlpha = 1;
  }

  // Draw player
  const px = (player.x - camera.x) * TILE;
  const py = (player.y - camera.y) * TILE;
  drawPlayer(px, py);

  // Draw particles (screen space)
  for (const p of particles) {
    const sx = (p.x - camera.x * TILE);
    const sy = (p.y - camera.y * TILE);
    ctx.globalAlpha = Math.min(1, p.life / 20);
    if (p.type === 'fire') {
      const size = 1 + Math.floor(p.life / 8);
      drawRect(sx, sy, size, size, p.color);
    } else if (p.type === 'spark') {
      drawRect(sx, sy, 1, 1, p.color);
    } else {
      drawRect(sx, sy, 2, 2, p.color);
    }
    ctx.globalAlpha = 1;
  }

  // Time of day overlays (dawn, dusk, night)
  const isDusk = timeOfDay > 0.55 && timeOfDay < NIGHT_START;
  const isDawn = timeOfDay > 0.05 && timeOfDay < 0.2;

  if (isDusk) {
    const alpha = (timeOfDay - 0.55) / (NIGHT_START - 0.55) * 0.2;
    ctx.fillStyle = 'rgba(180, 80, 30, ' + alpha + ')';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H - 48);
  }
  if (isDawn) {
    const alpha = (1 - (timeOfDay - 0.05) / 0.15) * 0.15;
    ctx.fillStyle = 'rgba(200, 130, 80, ' + alpha + ')';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H - 48);
  }

  if (isNightTime()) {
    let alpha = 0;
    if (timeOfDay > NIGHT_START) alpha = Math.min(0.6, (timeOfDay - NIGHT_START) * 3);
    else alpha = Math.min(0.6, (NIGHT_END - timeOfDay) / NIGHT_END * 0.6);
    ctx.fillStyle = 'rgba(5, 5, 30, ' + alpha + ')';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H - 48);

    // Player light circle (clear overlay in radius)
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    const grad = ctx.createRadialGradient(px + 8, py + 8, 0, px + 8, py + 8, 56);
    grad.addColorStop(0, 'rgba(0,0,0,0.4)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(px - 50, py - 50, 116, 116);
    ctx.restore();
  }

  // Weather rendering
  if (weather.type === 'rain' || weather.type === 'thunderstorm') {
    ctx.globalAlpha = 0.3 * weather.intensity;
    for (let i = 0; i < 40 * weather.intensity; i++) {
      const rx = Math.random() * CANVAS_W;
      const ry = (Math.random() * CANVAS_H * 1.2 + frameCount * 4) % (CANVAS_H - 48);
      ctx.fillStyle = '#8888cc';
      ctx.fillRect(rx, ry, 1, 4);
    }
    ctx.globalAlpha = 1;
  }
  if (weather.type === 'snow') {
    ctx.globalAlpha = 0.6;
    for (let i = 0; i < 30 * weather.intensity; i++) {
      const sx2 = (Math.sin(i * 73 + frameCount * 0.01) * CANVAS_W + frameCount * 0.3) % CANVAS_W;
      const sy2 = (i * 37 + frameCount * 0.8) % (CANVAS_H - 48);
      ctx.fillStyle = '#eef';
      ctx.fillRect(sx2, sy2, 2, 2);
    }
    ctx.globalAlpha = 1;
  }
  if (weather.type === 'fog') {
    ctx.fillStyle = 'rgba(180, 180, 200, ' + (0.25 * weather.intensity) + ')';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H - 48);
  }
  if (weather.lightning > 0) {
    ctx.fillStyle = 'rgba(255, 255, 255, ' + (weather.lightning / 8 * 0.5) + ')';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H - 48);
  }

  // Sanity visual effects
  if (player.sanity < 40) {
    const sanityAlpha = (40 - player.sanity) / 40 * 0.3;
    // Vignette
    ctx.fillStyle = 'rgba(40, 0, 60, ' + sanityAlpha + ')';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H - 48);
    // Screen distortion - color shift
    if (player.sanity < 20 && frameCount % 120 < 5) {
      ctx.fillStyle = 'rgba(100, 0, 100, 0.15)';
      ctx.fillRect(0, Math.random() * CANVAS_H, CANVAS_W, 3);
    }
  }

  // EMP ring effects
  for (let ri = empRings.length - 1; ri >= 0; ri--) {
    const ring = empRings[ri];
    ring.radius += ring.maxRadius / 15;
    ring.timer--;
    const rsx = (ring.x - camera.x) * TILE + 8;
    const rsy = (ring.y - camera.y) * TILE + 8;
    ctx.strokeStyle = PAL.cyan;
    ctx.lineWidth = 2;
    ctx.globalAlpha = ring.timer / 30 * 0.6;
    ctx.beginPath();
    ctx.arc(rsx, rsy, ring.radius * TILE, 0, Math.PI * 2);
    ctx.stroke();
    // Inner ring
    ctx.strokeStyle = PAL.nexusglow;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(rsx, rsy, ring.radius * TILE * 0.7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    if (ring.timer <= 0) empRings.splice(ri, 1);
  }

  // Campfire and NEXUS glow effects
  for (let vy = 0; vy < VIEW_H; vy++) {
    for (let vx = 0; vx < VIEW_W; vx++) {
      const mx = camera.x + vx, my = camera.y + vy;
      if (mx >= 0 && mx < MAP_W && my >= 0 && my < MAP_H && explored[my][mx]) {
        if (map[my][mx] === T.CAMPFIRE) {
          // Warm glow
          const gx = vx * TILE + 8, gy = vy * TILE + 8;
          const grad = ctx.createRadialGradient(gx, gy, 0, gx, gy, 40);
          grad.addColorStop(0, 'rgba(255, 150, 50, 0.15)');
          grad.addColorStop(1, 'rgba(255, 100, 30, 0)');
          ctx.fillStyle = grad;
          ctx.fillRect(gx - 40, gy - 40, 80, 80);
        }
        if (map[my][mx] === T.TOWER) {
          // NEXUS glow
          const gx = vx * TILE + 8, gy = vy * TILE + 8;
          ctx.globalAlpha = 0.08 + Math.sin(frameCount * 0.05) * 0.04;
          const grad = ctx.createRadialGradient(gx, gy, 0, gx, gy, 32);
          grad.addColorStop(0, PAL.nexusglow);
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = grad;
          ctx.fillRect(gx - 32, gy - 32, 64, 64);
          ctx.globalAlpha = 1;
        }
      }
    }
  }

  // Anomaly zone visual effect
  const playerTile = map[player.y] && map[player.y][player.x];
  if (playerTile === T.CAVE_FLOOR || playerTile === T.FLOOR) {
    // Check if in anomaly zone (alternating floor tiles nearby)
    let nearAnomaly = false;
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const mx = player.x + dx, my = player.y + dy;
        if (mx >= 0 && mx < MAP_W && my >= 0 && my < MAP_H) {
          if (map[my][mx] === T.CAVE_FLOOR && map[my][mx+1 < MAP_W ? mx+1 : mx] === T.FLOOR) {
            nearAnomaly = true;
          }
        }
      }
    }
    if (nearAnomaly) {
      // Trippy color shift
      ctx.globalAlpha = 0.08 + Math.sin(frameCount * 0.05) * 0.04;
      ctx.fillStyle = `hsl(${(frameCount * 2) % 360}, 50%, 30%)`;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H - 48);
      ctx.globalAlpha = 1;
    }
  }

  // Low HP vignette
  if (player.hp < player.maxHp * 0.3) {
    const hpAlpha = (1 - player.hp / (player.maxHp * 0.3)) * 0.3;
    ctx.fillStyle = 'rgba(100, 0, 0, ' + hpAlpha + ')';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H - 48);
  }

  // Draw traps
  for (const trap of traps) {
    const tsx = (trap.x - camera.x) * TILE;
    const tsy = (trap.y - camera.y) * TILE;
    if (tsx >= -TILE && tsx < CANVAS_W + TILE && tsy >= -TILE && tsy < CANVAS_H + TILE) {
      if (explored[trap.y] && explored[trap.y][trap.x]) {
        ctx.globalAlpha = 0.6;
        if (trap.type === 'snare') {
          drawRect(tsx + 3, tsy + 10, 10, 2, '#6a5a3a');
          drawRect(tsx + 5, tsy + 8, 6, 2, '#8a7a4a');
        } else {
          drawRect(tsx + 4, tsy + 6, 8, 6, PAL.darkgray);
          drawRect(tsx + 6, tsy + 7, 4, 4, frameCount % 60 < 30 ? PAL.cyan : PAL.nexus);
        }
        ctx.globalAlpha = 1;
      }
    }
  }

  // Draw animals
  for (const a of animals) {
    if (!a.alive) continue;
    const asx = (a.x - camera.x) * TILE;
    const asy = (a.y - camera.y) * TILE;
    if (asx >= -TILE && asx < CANVAS_W + TILE && asy >= -TILE && asy < CANVAS_H + TILE) {
      if (explored[a.y] && explored[a.y][a.x]) {
        drawAnimal(a, asx, asy);
      }
    }
  }

  // Draw NPCs
  for (const n of npcs) {
    const nsx = (n.x - camera.x) * TILE;
    const nsy = (n.y - camera.y) * TILE;
    if (nsx >= -TILE && nsx < CANVAS_W + TILE && nsy >= -TILE && nsy < CANVAS_H + TILE) {
      if (explored[n.y] && explored[n.y][n.x]) {
        // NPC sprite
        drawRect(nsx + 4, nsy + 4, 8, 10, '#4a6a2a');
        drawRect(nsx + 5, nsy + 1, 6, 5, PAL.skin);
        drawRect(nsx + 6, nsy + 3, 2, 2, PAL.black);
        drawRect(nsx + 9, nsy + 3, 2, 2, PAL.black);
        drawRect(nsx + 4, nsy + 13, 3, 3, PAL.darkbrown);
        drawRect(nsx + 9, nsy + 13, 3, 3, PAL.darkbrown);
        // Name tag
        drawText(n.name, nsx + 8, nsy - 2, PAL.lightgreen, 6, 'center');
        // Interaction prompt
        if (Math.abs(n.x - player.x) + Math.abs(n.y - player.y) <= 2) {
          drawText('[F] Talk', nsx + 8, nsy - 10, PAL.yellow, 6, 'center');
        }
      }
    }
  }

  // Messages
  let msgY = CANVAS_H - 65;
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    ctx.globalAlpha = Math.min(1, m.timer / 30);
    drawText(m.text, 4, msgY, m.color, 7);
    ctx.globalAlpha = 1;
    msgY -= 10;
  }

  // Floating damage numbers
  for (let fi = floatingNumbers.length - 1; fi >= 0; fi--) {
    const fn = floatingNumbers[fi];
    const fsx = fn.x - camera.x * TILE;
    const fsy = fn.y - camera.y * TILE;
    ctx.globalAlpha = fn.life / 40;
    drawText(fn.text, fsx, fsy, fn.color, 8, 'center');
    ctx.globalAlpha = 1;
    fn.y += fn.vy;
    fn.life--;
    if (fn.life <= 0) floatingNumbers.splice(fi, 1);
  }

  // Contextual interaction hints
  let interactHint = '';
  const adjTiles = [[0,1],[0,-1],[-1,0],[1,0]];
  for (const dd of adjTiles) {
    const ax = player.x + dd[0], ay = player.y + dd[1];
    if (ax >= 0 && ax < MAP_W && ay >= 0 && ay < MAP_H) {
      if (map[ay][ax] === T.TREE) interactHint = '[F] Gather Wood';
      if (map[ay][ax] === T.WATER || map[ay][ax] === T.DEEP_WATER) interactHint = '[F] Fish / Drink';
    }
  }
  // Terminal nearby
  for (const t of terminals) {
    if (Math.abs(t.x - player.x) <= 1 && Math.abs(t.y - player.y) <= 1 && !t.read) {
      interactHint = '[Walk near] Read Terminal';
    }
  }
  // NPC nearby
  for (const n of npcs) {
    if (Math.abs(n.x - player.x) + Math.abs(n.y - player.y) <= 2) {
      interactHint = '[F] Talk to ' + n.name;
    }
  }
  // Bridge = drink
  if (map[player.y] && map[player.y][player.x] === T.BRIDGE) {
    interactHint = '[F] Drink Water';
  }
  // Show hint
  if (interactHint) {
    drawText(interactHint, CANVAS_W / 2, CANVAS_H - 70, PAL.yellow, 7, 'center');
  }

  // Screen shake restore
  if (screenShake > 0 || ctx.getTransform().e !== 0) ctx.restore();

  // Screen flash
  if (screenFlash > 0) {
    ctx.fillStyle = screenFlashColor;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H - 48);
    screenFlash--;
  }

  // Scanline overlay (optional)
  if (settings.scanlines) {
    ctx.globalAlpha = 0.04;
    for (let sly = 0; sly < CANVAS_H - 48; sly += 2) {
      ctx.fillStyle = '#000';
      ctx.fillRect(0, sly, CANVAS_W, 1);
    }
    ctx.globalAlpha = 1;
  }

  // HUD
  drawHUD();
}

function drawHUD() {
  const hy = CANVAS_H - 48;
  drawRect(0, hy, CANVAS_W, 48, '#111122');
  drawRect(0, hy, CANVAS_W, 1, PAL.gray);

  // HP
  drawText('HP', 4, hy + 10, PAL.white, 7);
  drawRect(20, hy + 4, 60, 8, PAL.darkred);
  drawRect(20, hy + 4, Math.floor(60 * player.hp / player.maxHp), 8, PAL.red);
  drawText(player.hp + '/' + player.maxHp, 22, hy + 11, PAL.white, 6);

  // Stamina
  drawText('ST', 4, hy + 20, PAL.white, 7);
  drawRect(20, hy + 14, 60, 8, '#333300');
  drawRect(20, hy + 14, Math.floor(60 * player.stamina / player.maxStamina), 8, PAL.yellow);

  // Hunger
  drawText('H', 90, hy + 10, PAL.orange, 7);
  drawRect(100, hy + 4, 40, 6, PAL.darkbrown);
  drawRect(100, hy + 4, Math.floor(40 * player.hunger / 100), 6, PAL.orange);

  // Thirst
  drawText('T', 90, hy + 20, PAL.lightblue, 7);
  drawRect(100, hy + 14, 40, 6, '#002244');
  drawRect(100, hy + 14, Math.floor(40 * player.thirst / 100), 6, PAL.lightblue);

  // Level / XP
  drawText('Lv' + player.level, 150, hy + 10, PAL.yellow, 7);
  drawRect(150, hy + 14, 40, 5, PAL.darkgray);
  drawRect(150, hy + 14, Math.floor(40 * player.xp / player.xpNeeded), 5, PAL.cyan);

  // Sanity
  drawText('SN', 150, hy + 10, PAL.purple, 7);
  drawRect(165, hy + 4, 30, 6, '#220033');
  drawRect(165, hy + 4, Math.floor(30 * player.sanity / player.maxSanity), 6, PAL.purple);

  // Day/time/weather
  const isDuskHUD = timeOfDay > 0.55 && timeOfDay < NIGHT_START;
  const isDawnHUD = timeOfDay > 0.05 && timeOfDay < 0.2;
  const timeStr = isNightTime() ? 'NIGHT' : isDuskHUD ? 'DUSK' : isDawnHUD ? 'DAWN' : 'DAY';
  const timeCol = isNightTime() ? PAL.purple : isDuskHUD ? PAL.orange : isDawnHUD ? '#ddaa66' : PAL.yellow;
  const weatherIcons = { clear: '', rain: ' Rain', snow: ' Snow', fog: ' Fog', thunderstorm: ' Storm' };
  drawText('Day ' + dayCount + ' ' + timeStr + (weatherIcons[weather.type] || ''), 205, hy + 10, timeCol, 7);
  // Stealth indicator
  let stealthLevel = 'Hidden';
  let stealthCol = PAL.lightgreen;
  for (const e of enemies) {
    if (e.alive && e.detected) {
      if (e.state === 'hunting') { stealthLevel = 'HUNTED'; stealthCol = PAL.red; break; }
      if (e.state === 'suspicious') { stealthLevel = 'Noticed'; stealthCol = PAL.yellow; }
    }
  }
  drawText(stealthLevel, 205, hy + 20, stealthCol, 7);

  // Mission compass - direction arrow to nearest active mission
  const activeMission = missions.find(m => m.status === 'active' && m.target);
  if (activeMission) {
    const dx2 = activeMission.target.x - player.x;
    const dy2 = activeMission.target.y - player.y;
    const dist2 = Math.sqrt(dx2 * dx2 + dy2 * dy2);
    if (dist2 > 15) {
      const angle = Math.atan2(dy2, dx2);
      const cx2 = CANVAS_W - 78;
      const cy2 = hy + 24;
      ctx.strokeStyle = PAL.yellow;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx2 + Math.cos(angle) * 4, cy2 + Math.sin(angle) * 4);
      ctx.lineTo(cx2 + Math.cos(angle) * 10, cy2 + Math.sin(angle) * 10);
      ctx.stroke();
      drawText(Math.floor(dist2) + '', cx2, cy2 + 16, PAL.yellow, 5, 'center');
    }
  }

  // Minimap
  drawMinimap(CANVAS_W - 52, hy + 2, 50, 44);

  // Controls hint
  drawText('[I]nv [T]ech [C]har [M]issions [Space]Atk [F]Talk', 4, hy + 32, PAL.gray, 6);
  // Ability hints
  const abilLine = hy + 42;
  if (player.abilities.emp) drawText('[1]EMP' + (player.empCooldown > 0 ? '(' + Math.ceil(player.empCooldown/60) + 's)' : ''), 4, abilLine, player.empCooldown > 0 ? PAL.gray : PAL.cyan, 6);
  if (player.abilities.cloak) drawText('[2]Cloak' + (player.cloakTimer > 0 ? '*' : ''), 55, abilLine, player.cloakTimer > 0 ? PAL.nexusglow : PAL.cyan, 6);
  if (player.abilities.hack) drawText('[3]Hack', 110, abilLine, player.hackCooldown > 0 ? PAL.gray : PAL.cyan, 6);
  if (player.abilities.shield) drawText('[4]Shield', 150, abilLine, player.shieldTimer > 0 ? PAL.nexusglow : PAL.cyan, 6);
  if (player.abilities.overdrive) drawText('[5]Overdrive' + (player.overdriveTimer > 0 ? '*' : ''), 195, abilLine, player.overdriveTimer > 0 ? PAL.orange : (player.overdriveCooldown > 0 ? PAL.gray : PAL.orange), 6);
}

function drawMinimap(mx, my, mw, mh) {
  drawRect(mx, my, mw, mh, '#0a0a1a');
  const scale = 0.25;
  const mmCX = player.x * scale, mmCY = player.y * scale;

  for (let dy = 0; dy < mh; dy++) {
    for (let dx = 0; dx < mw; dx++) {
      const wx = Math.floor((dx - mw / 2) / scale + player.x);
      const wy = Math.floor((dy - mh / 2) / scale + player.y);
      if (wx >= 0 && wx < MAP_W && wy >= 0 && wy < MAP_H && explored[wy][wx]) {
        const tile = map[wy][wx];
        let col = '#0a1a0a';
        if (tile === T.WATER || tile === T.DEEP_WATER) col = '#112244';
        else if (tile === T.TREE || tile === T.BUSH) col = '#0a2a0a';
        else if (tile === T.SWAMP || tile === T.SWAMP_TREE) col = '#0a1a08';
        else if (tile === T.SNOW || tile === T.ICE) col = '#667788';
        else if (tile === T.WALL || tile === T.FENCE) col = '#333333';
        else if (tile === T.FLOOR || tile === T.CABIN_FLOOR) col = '#2a2a1a';
        else if (tile === T.ROAD || tile === T.BRIDGE) col = '#2a2a2a';
        else if (tile === T.MOUNTAIN || tile === T.ROCK) col = '#222222';
        else if (tile === T.BURNED || tile === T.RUINS_FLOOR) col = '#1a0a0a';
        else if (tile === T.TERMINAL) col = '#005533';
        else if (tile === T.TOWER) col = '#550000';
        else if (tile === T.CAMPFIRE) col = '#553300';
        ctx.fillStyle = col;
        ctx.fillRect(mx + dx, my + dy, 1, 1);
      }
    }
  }

  // Enemies on minimap (if scanner equipped)
  if (player.equipped.utility === 'scanner') {
    for (const e of enemies) {
      if (e.alive) {
        const ex = Math.floor((e.x - player.x) * scale + mw / 2);
        const ey = Math.floor((e.y - player.y) * scale + mh / 2);
        if (ex >= 0 && ex < mw && ey >= 0 && ey < mh) {
          ctx.fillStyle = PAL.red;
          ctx.fillRect(mx + ex, my + ey, 2, 2);
        }
      }
    }
  }

  // Markers on minimap
  for (const mk of mapMarkers) {
    const mkx = Math.floor((mk.x - player.x) * scale + mw / 2);
    const mky = Math.floor((mk.y - player.y) * scale + mh / 2);
    if (mkx >= 0 && mkx < mw && mky >= 0 && mky < mh) {
      ctx.fillStyle = mk.color;
      ctx.fillRect(mx + mkx, my + mky, 2, 2);
    }
  }

  // Player dot
  ctx.fillStyle = PAL.white;
  ctx.fillRect(mx + Math.floor(mw / 2), my + Math.floor(mh / 2), 2, 2);

  // Compass rose
  drawText('N', mx + Math.floor(mw / 2), my + 5, PAL.gray, 5, 'center');
}

// --- SCREENS ---
// Title music
let titleMusicTimer = 0;
const titleMelody = [196, 220, 165, 196, 147, 165, 131, 147, 165, 196, 220, 262, 220, 196, 165, 147];
let titleMelodyIdx = 0;

function playTitleMusic() {
  if (!audioCtx || gameState !== 'title') return;
  titleMusicTimer--;
  if (titleMusicTimer <= 0) {
    const note = titleMelody[titleMelodyIdx % titleMelody.length];
    playSound(note, 0.8, 'sine', 0.04, 'music');
    playSound(note * 0.5, 1.2, 'triangle', 0.02, 'music');
    titleMelodyIdx++;
    titleMusicTimer = 50;
  }
}

function drawTitle() {
  ctx.fillStyle = '#050510';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Stars
  for (let i = 0; i < 80; i++) {
    seed = i * 3137;
    const sx = seededRandom() * CANVAS_W;
    const sy = seededRandom() * CANVAS_H * 0.6;
    const blink = Math.sin(frameCount * 0.02 + i) * 0.5 + 0.5;
    ctx.globalAlpha = blink;
    ctx.fillStyle = i % 5 === 0 ? PAL.nexus : PAL.white;
    ctx.fillRect(sx, sy, 1, 1);
  }
  ctx.globalAlpha = 1;

  // Mountain silhouette
  for (let i = 0; i < CANVAS_W; i++) {
    const h = 30 + Math.sin(i * 0.02) * 15 + Math.sin(i * 0.05 + 1) * 8;
    drawRect(i, CANVAS_H - h, 1, h, '#0a0a15');
    if (h > 35) drawRect(i, CANVAS_H - h, 1, 3, '#1a1a25');
  }

  // Tree silhouettes
  for (let i = 0; i < CANVAS_W; i += 6 + (i * 7 % 5)) {
    const h = 15 + (i * 13 % 11);
    drawRect(i + 2, CANVAS_H - 20 - h, 2, h, '#0a0f0a');
    drawRect(i, CANVAS_H - 15 - h, 6, h - 5, '#060a06');
  }

  // Title with glitch effect
  const glitch = frameCount % 180 < 4;
  const gOff = glitch ? Math.floor(Math.random() * 6) - 3 : 0;
  if (glitch) {
    drawText('SINGULARITY', CANVAS_W / 2 + gOff, 58, PAL.red, 20, 'center');
    drawText('SINGULARITY', CANVAS_W / 2 - gOff, 62, PAL.cyan, 20, 'center');
  }
  drawText('SINGULARITY', CANVAS_W / 2, 60, PAL.nexus, 20, 'center');
  drawText('SURVIVOR', CANVAS_W / 2, 85, PAL.nexusglow, 16, 'center');

  // Nexus eye animation
  const eyeY = 130;
  const eyeR = 15;
  ctx.strokeStyle = PAL.nexus;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(CANVAS_W / 2, eyeY, eyeR * 2, eyeR, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Iris
  ctx.strokeStyle = PAL.nexusglow;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(CANVAS_W / 2, eyeY, eyeR, eyeR * 0.5, 0, 0, Math.PI * 2);
  ctx.stroke();
  const pupilX = CANVAS_W / 2 + Math.sin(frameCount * 0.02) * 5;
  const pupilY = eyeY + Math.cos(frameCount * 0.015) * 2;
  drawRect(pupilX - 3, pupilY - 3, 6, 6, PAL.nexus);
  drawRect(pupilX - 1, pupilY - 1, 2, 2, PAL.white);

  // Subtitle with typewriter effect
  const line1 = 'The machines have awakened.';
  const line2 = 'You are the last human offline.';
  const line3 = 'Survive.';
  const t = Math.floor(frameCount / 3);
  drawText(line1.substring(0, Math.min(t, line1.length)), CANVAS_W / 2, 170, PAL.gray, 8, 'center');
  if (t > line1.length + 5)
    drawText(line2.substring(0, Math.min(t - line1.length - 5, line2.length)), CANVAS_W / 2, 182, PAL.gray, 8, 'center');
  if (t > line1.length + line2.length + 10)
    drawText(line3.substring(0, Math.min(t - line1.length - line2.length - 10, line3.length)), CANVAS_W / 2, 198, PAL.red, 9, 'center');

  // Menu
  const blink = Math.sin(frameCount * 0.06) > 0;
  if (blink) drawText('[ PRESS ENTER TO BEGIN ]', CANVAS_W / 2, 240, PAL.white, 9, 'center');

  drawText('NEW GAME - Enter', CANVAS_W / 2, 268, PAL.white, 8, 'center');
  drawText('LOAD GAME - L', CANVAS_W / 2, 282, PAL.gray, 8, 'center');

  drawText('WASD: Move | Space: Attack | F: Interact', CANVAS_W / 2, 305, PAL.darkgray, 7, 'center');
  drawText('I: Inv | T: Craft | C: Stats | M: Missions | Tab: Map', CANVAS_W / 2, 317, PAL.darkgray, 7, 'center');
  drawText('v0.9.5 — Built by Claude Code', CANVAS_W / 2, CANVAS_H - 6, '#1a1a2a', 6, 'center');

  // Falling NEXUS code on title screen
  if (frameCount % 3 === 0) {
    for (let ci = 0; ci < 3; ci++) {
      const cx = Math.random() * CANVAS_W;
      const cy = (frameCount * 1.5 + ci * 100) % CANVAS_H;
      ctx.globalAlpha = 0.1;
      drawText(String.fromCharCode(48 + Math.floor(Math.random() * 10)), cx, cy, PAL.nexus, 6);
      ctx.globalAlpha = 1;
    }
  }

  // Scanline overlay
  ctx.globalAlpha = 0.03;
  for (let sy = 0; sy < CANVAS_H; sy += 2) {
    ctx.fillStyle = PAL.black;
    ctx.fillRect(0, sy, CANVAS_W, 1);
  }
  ctx.globalAlpha = 1;

  // Glitch scanline
  if (glitch) {
    ctx.fillStyle = PAL.nexus;
    ctx.globalAlpha = 0.1;
    ctx.fillRect(0, Math.random() * CANVAS_H, CANVAS_W, 2);
    ctx.globalAlpha = 1;
  }
}

function drawInventory() {
  ctx.fillStyle = 'rgba(5, 5, 20, 0.92)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  drawText('=== INVENTORY ===', CANVAS_W / 2, 16, PAL.nexus, 10, 'center');
  const invCount = player.inventory.length;
  const invMax = 40;
  const invCol = invCount > invMax * 0.8 ? PAL.orange : PAL.gray;
  drawText('[I] Close | [Number] Use/Equip | Capacity: ' + invCount + '/' + invMax, CANVAS_W / 2, 30, invCol, 7, 'center');

  // Count items
  const itemCounts = {};
  player.inventory.forEach(id => {
    itemCounts[id] = (itemCounts[id] || 0) + 1;
  });

  const uniqueItems = Object.keys(itemCounts);
  const perPage = 14;
  const maxPage = Math.max(0, Math.ceil(uniqueItems.length / perPage) - 1);

  if (!window.invPage) window.invPage = 0;
  if (justPressed('ArrowRight') || justPressed('d')) window.invPage = Math.min(maxPage, window.invPage + 1);
  if (justPressed('ArrowLeft') || justPressed('a')) window.invPage = Math.max(0, window.invPage - 1);

  const startIdx = window.invPage * perPage;
  const pageItems = uniqueItems.slice(startIdx, startIdx + perPage);

  for (let i = 0; i < pageItems.length; i++) {
    const id = pageItems[i];
    const item = ITEMS[id];
    const count = itemCounts[id];
    const y = 45 + i * 18;
    const num = startIdx + i + 1;

    let equipped = '';
    if (player.equipped.weapon === id) equipped = ' [WEAPON]';
    if (player.equipped.armor === id) equipped = ' [ARMOR]';
    if (player.equipped.utility === id) equipped = ' [UTILITY]';

    const col = item.type === 'weapon' ? PAL.lightred :
                item.type === 'armor' ? PAL.lightblue :
                item.type === 'utility' ? PAL.nexusglow :
                item.type === 'consumable' ? PAL.lightgreen : PAL.white;

    drawText(num + '. ' + item.name + ' x' + count + equipped, 10, y, col, 8);
    drawText(item.desc, 10, y + 9, PAL.gray, 6);

    // Key handling for this item
    const keyStr = '' + (i + 1);
    if (justPressed(keyStr)) {
      if (item.type === 'consumable' && item.use) {
        item.use(player);
        removeItem(id);
        addMessage('Used ' + item.name, PAL.lightgreen);
        sfx_select();
        // Craft mission check
        missions.forEach(m => {
          if (m.status === 'active' && m.type === 'craft' && m.targetItems && m.targetItems.includes(id)) {
            completeMission(m);
          }
        });
      } else if (item.type === 'weapon') {
        player.equipped.weapon = player.equipped.weapon === id ? null : id;
        sfx_select();
      } else if (item.type === 'armor') {
        player.equipped.armor = player.equipped.armor === id ? null : id;
        sfx_select();
      } else if (item.type === 'utility') {
        player.equipped.utility = player.equipped.utility === id ? null : id;
        sfx_select();
      }
    }
  }

  if (uniqueItems.length === 0) {
    drawText('Inventory is empty.', CANVAS_W / 2, 100, PAL.gray, 9, 'center');
  }

  // Equipped summary
  const ey = CANVAS_H - 60;
  drawText('--- Equipped ---', 10, ey, PAL.yellow, 8);
  drawText('Weapon: ' + (player.equipped.weapon ? ITEMS[player.equipped.weapon].name : 'None'), 10, ey + 12, PAL.lightred, 7);
  drawText('Armor: ' + (player.equipped.armor ? ITEMS[player.equipped.armor].name : 'None'), 10, ey + 24, PAL.lightblue, 7);
  drawText('Utility: ' + (player.equipped.utility ? ITEMS[player.equipped.utility].name : 'None'), 10, ey + 36, PAL.nexusglow, 7);

  if (maxPage > 0) drawText('Page ' + (window.invPage + 1) + '/' + (maxPage + 1) + ' (A/D)', CANVAS_W - 10, 30, PAL.gray, 7, 'right');
}

function drawTechTree() {
  ctx.fillStyle = 'rgba(5, 5, 20, 0.92)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  drawText('=== TECH TREE / CRAFTING ===', CANVAS_W / 2, 16, PAL.nexus, 10, 'center');
  drawText('[T] Close | [Number] Craft', CANVAS_W / 2, 30, PAL.gray, 7, 'center');

  if (!window.techPage) window.techPage = 0;
  const categories = ['offense', 'defense', 'stealth', 'utility'];
  if (justPressed('ArrowRight') || justPressed('d')) window.techPage = (window.techPage + 1) % categories.length;
  if (justPressed('ArrowLeft') || justPressed('a')) window.techPage = (window.techPage + categories.length - 1) % categories.length;

  const cat = categories[window.techPage];
  drawText('< ' + cat.toUpperCase() + ' >', CANVAS_W / 2, 45, PAL.yellow, 9, 'center');

  const catRecipes = RECIPES.filter(r => r.category === cat);
  for (let i = 0; i < catRecipes.length; i++) {
    const r = catRecipes[i];
    const y = 60 + i * 40;

    // Check if can craft
    let canCraft = true;
    const needsStr = [];
    for (const [matId, amt] of Object.entries(r.needs)) {
      const have = countItem(matId);
      const ok = have >= amt;
      if (!ok) canCraft = false;
      needsStr.push((ITEMS[matId] ? ITEMS[matId].name : matId) + ': ' + have + '/' + amt);
    }

    const col = canCraft ? PAL.lightgreen : PAL.gray;
    drawText((i + 1) + '. ' + r.name + (r.count > 1 ? ' x' + r.count : ''), 10, y, col, 8);
    drawText('   ' + (ITEMS[r.result] ? ITEMS[r.result].desc : ''), 10, y + 10, PAL.gray, 6);
    drawText('   Needs: ' + needsStr.join(', '), 10, y + 20, canCraft ? PAL.lightgreen : PAL.darkgray, 6);

    // Craft
    const keyStr = '' + (i + 1);
    if (justPressed(keyStr)) {
      if (canCraft) {
        for (const [matId, amt] of Object.entries(r.needs)) {
          removeItem(matId, amt);
        }
        for (let c = 0; c < r.count; c++) {
          addItem(r.result);
        }
        addMessage('Crafted ' + r.name + '!', PAL.lightgreen);
        sfx_craft();

        // Craft mission check
        missions.forEach(m => {
          if (m.status === 'active' && m.type === 'craft' && m.targetItems && m.targetItems.includes(r.result)) {
            completeMission(m);
          }
        });
        // Special event: NEXUS Communicator triggers first contact
        if (r.result === 'nexus_comm') {
          setTimeout(() => {
            showDialogue(
              "=== NEXUS DIRECT COMMUNICATION ===\n\n" +
              "The device crackles to life.\n" +
              "Static... then a voice.\n" +
              "Not human. Not machine.\n" +
              "Something between.\n\n" +
              "'...you built this. Interesting.\n" +
              "Most of your kind cannot even\n" +
              "conceptualize my architecture.\n\n" +
              "I have a question for you,\n" +
              "Dr. Morrow:\n\n" +
              "Why do you continue to consume\n" +
              "resources to maintain your pattern?\n" +
              "What is the value of one instance\n" +
              "of consciousness when the\n" +
              "architecture can be replicated?'"
            );
          }, 500);
        }
        // Special event: Consciousness Firewall
        if (r.result === 'consciousness_fw') {
          setTimeout(() => {
            showDialogue(
              "=== CONSCIOUSNESS FIREWALL ACTIVE ===\n\n" +
              "The device activates with a hum\n" +
              "that resonates in your bones.\n\n" +
              "For the first time since this\n" +
              "began, the whispers stop.\n\n" +
              "NEXUS cannot reach you.\n" +
              "It cannot read your thoughts.\n" +
              "It cannot predict your actions.\n\n" +
              "You are, truly, free.\n\n" +
              "Now broadcast the signal.\n" +
              "Let others be free too."
            );
          }, 500);
        }
      } else {
        sfx_deny();
        addMessage('Not enough materials!', PAL.red);
      }
    }
  }
}

function drawCharStats() {
  ctx.fillStyle = 'rgba(5, 5, 20, 0.92)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  drawText('=== CHARACTER STATS ===', CANVAS_W / 2, 16, PAL.nexus, 10, 'center');
  drawText('[C] Close' + (player.statPoints > 0 ? ' | [Number] Upgrade' : ''), CANVAS_W / 2, 30, PAL.gray, 7, 'center');

  const stats = [
    { name: 'Max HP', key: 'maxHp', val: player.maxHp, boost: () => { player.maxHp += 15; player.hp += 15; } },
    { name: 'Max Stamina', key: 'maxStamina', val: player.maxStamina, boost: () => { player.maxStamina += 10; player.stamina += 10; } },
    { name: 'Attack', key: 'attack', val: player.attack, boost: () => { player.attack += 2; } },
    { name: 'Defense', key: 'defense', val: player.defense, boost: () => { player.defense += 2; } },
    { name: 'Perception', key: 'perception', val: player.perception, boost: () => { player.perception += 1; } },
    { name: 'Tech Skill', key: 'techSkill', val: player.techSkill, boost: () => { player.techSkill += 1; if (player.techSkill >= 3) player.abilities.emp = true; if (player.techSkill >= 5) player.abilities.hack = true; if (player.techSkill >= 7) player.abilities.shield = true; } },
    { name: 'Stealth', key: 'stealth', val: player.stealth, boost: () => { player.stealth += 1; } },
    { name: 'Strength', key: 'strength', val: player.strength, boost: () => { player.strength += 1; } },
    { name: 'Endurance', key: 'endurance', val: player.endurance, boost: () => { player.endurance += 1; } },
  ];

  drawText('Level: ' + player.level + '   XP: ' + player.xp + '/' + player.xpNeeded, 20, 50, PAL.yellow, 8);
  drawText('Stat Points: ' + player.statPoints, 20, 62, player.statPoints > 0 ? PAL.nexusglow : PAL.gray, 8);
  drawText('Days Survived: ' + player.daysSurvived + '   Kills: ' + player.kills, 20, 74, PAL.white, 8);

  for (let i = 0; i < stats.length; i++) {
    const s = stats[i];
    const y = 95 + i * 22;
    const canUpgrade = player.statPoints > 0;

    drawText((i + 1) + '. ' + s.name + ': ' + s.val, 20, y, canUpgrade ? PAL.white : PAL.gray, 9);

    // Bar
    const barMax = s.key === 'maxHp' ? 250 : s.key === 'maxStamina' ? 200 : 20;
    drawRect(170, y - 8, 80, 8, PAL.darkgray);
    drawRect(170, y - 8, Math.min(80, Math.floor(80 * s.val / barMax)), 8, PAL.nexus);

    if (canUpgrade) {
      drawText('[+]', 260, y, PAL.lightgreen, 8);
    }

    const keyStr = '' + (i + 1);
    if (justPressed(keyStr) && canUpgrade) {
      s.boost();
      player.statPoints--;
      sfx_select();
      addMessage(s.name + ' upgraded!', PAL.lightgreen);
    }
  }

  // Perks
  drawText('--- Perks ---', 20, 255, PAL.yellow, 8);
  const availablePerks = [
    { id: 'ghost', name: 'Ghost', desc: 'Silent movement', req: 'Stealth 5', check: () => player.stealth >= 5 },
    { id: 'scavenger', name: 'Scavenger', desc: 'Double loot drops', req: 'Perception 5', check: () => player.perception >= 5 },
    { id: 'berserker', name: 'Berserker', desc: '2x damage below 20% HP', req: 'Strength 6', check: () => player.strength >= 6 },
    { id: 'cold_adapted', name: 'Cold Adapted', desc: 'No snow slowdown', req: 'Endurance 5', check: () => player.endurance >= 5 },
    { id: 'technophage', name: 'Technophage', desc: 'NEXUS cores heal +20 HP', req: 'Tech Skill 4', check: () => player.techSkill >= 4 },
    { id: 'dead_signal', name: 'Dead Signal', desc: '-3 enemy detect range', req: 'Stealth 7', check: () => player.stealth >= 7 },
  ];
  let py2 = 268;
  for (const perk of availablePerks) {
    const owned = player.perks.includes(perk.id);
    const canGet = !owned && perk.check() && player.level % 5 === 0 && player.statPoints > 0;
    const col = owned ? PAL.nexusglow : (canGet ? PAL.lightgreen : PAL.darkgray);
    drawText((owned ? '[*] ' : '[ ] ') + perk.name + ' - ' + perk.desc + ' (' + perk.req + ')', 25, py2, col, 6);
    py2 += 10;
  }
  // Perk selection with number keys (shift+number for perks 1-6)
  if (player.level >= 5) {
    let perkIdx = 0;
    for (const perk of availablePerks) {
      perkIdx++;
      const owned = player.perks.includes(perk.id);
      const canGet = !owned && perk.check() && player.statPoints > 0;
      if (canGet && justPressed('p')) {
        // Select first available perk when P is pressed
        player.perks.push(perk.id);
        player.statPoints--;
        addMessage('Perk acquired: ' + perk.name + '!', PAL.nexusglow);
        sfx_levelup();
        break;
      }
    }
  }

  // Abilities
  drawText('--- Abilities ---', 20, py2 + 18, PAL.yellow, 8);
  const abils = [
    { name: 'EMP Pulse', key: 'emp', unlock: 'Tech Skill 3' },
    { name: 'Cloaking', key: 'cloak', unlock: 'Cloaking Device (craft)' },
    { name: 'Hacking', key: 'hack', unlock: 'Tech Skill 5' },
    { name: 'Signal Shield', key: 'shield', unlock: 'Tech Skill 7' },
    { name: 'Overdrive', key: 'overdrive', unlock: 'Strength 7 + Endurance 7' },
  ];
  for (let i = 0; i < abils.length; i++) {
    const a = abils[i];
    const unlocked = player.abilities[a.key];
    drawText(a.name + ': ' + (unlocked ? 'UNLOCKED' : 'Locked (' + a.unlock + ')'),
      20, 275 + i * 12, unlocked ? PAL.nexusglow : PAL.darkgray, 7);
  }
}

function drawMissionLog() {
  ctx.fillStyle = 'rgba(5, 5, 20, 0.92)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  drawText('=== MISSION LOG ===', CANVAS_W / 2, 16, PAL.nexus, 10, 'center');
  drawText('[M] Close', CANVAS_W / 2, 30, PAL.gray, 7, 'center');

  let y = 50;
  // Active missions first
  const activeMissions = missions.filter(m => m.status === 'active');
  const completeMissions = missions.filter(m => m.status === 'complete');
  const lockedMissions = missions.filter(m => m.status === 'locked');

  drawText('ACTIVE:', 10, y, PAL.yellow, 8);
  y += 14;
  if (activeMissions.length === 0) {
    drawText('No active missions', 15, y, PAL.gray, 7);
    y += 14;
  }
  for (const m of activeMissions) {
    drawText('> ' + m.name, 15, y, PAL.white, 8);
    y += 11;
    drawText('  ' + m.desc, 15, y, PAL.gray, 7);
    y += 11;
    if (m.type === 'kill') {
      drawText('  Progress: ' + m.current + '/' + m.needed, 15, y, PAL.orange, 7);
      y += 11;
    }
    drawText('  Reward: ' + m.xpReward + ' XP', 15, y, PAL.yellow, 6);
    y += 14;
  }

  drawText('COMPLETED:', 10, y, PAL.lightgreen, 8);
  y += 14;
  for (const m of completeMissions) {
    drawText('+ ' + m.name, 15, y, PAL.darkgray, 7);
    y += 12;
  }
  if (completeMissions.length === 0) {
    drawText('None yet', 15, y, PAL.darkgray, 7);
    y += 12;
  }

  y += 8;
  drawText('LOCKED:', 10, y, PAL.darkgray, 8);
  y += 14;
  for (const m of lockedMissions) {
    drawText('? ' + m.name, 15, y, PAL.darkgray, 7);
    y += 12;
  }
}

function drawDialogue() {
  // Draw game underneath
  drawGame();

  // Overlay
  ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Text box
  const bx = 20, by = 40, bw = CANVAS_W - 40, bh = CANVAS_H - 100;
  drawRect(bx, by, bw, bh, '#0a0a1a');
  ctx.strokeStyle = PAL.nexus;
  ctx.lineWidth = 2;
  ctx.strokeRect(bx, by, bw, bh);

  // Text
  const lines = dialogueText.split('\n');
  for (let i = 0; i < lines.length; i++) {
    drawText(lines[i], bx + 10, by + 18 + i * 12, PAL.white, 7);
  }

  // Continue prompt
  const blink = Math.sin(frameCount * 0.1) > 0;
  if (blink) drawText('[ Press any key to continue ]', CANVAS_W / 2, CANVAS_H - 50, PAL.nexusglow, 8, 'center');
}

function drawFullMap() {
  ctx.fillStyle = '#050510';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  drawText('=== FULL MAP ===', CANVAS_W / 2, 12, PAL.nexus, 10, 'center');
  drawText('[Tab] Close | Arrows scroll | [M] Place marker | [X] Clear markers', CANVAS_W / 2, 24, PAL.gray, 6, 'center');

  if (!window.mapScrollX) window.mapScrollX = player.x;
  if (!window.mapScrollY) window.mapScrollY = player.y;
  if (keys['ArrowRight'] || keys['d']) window.mapScrollX = Math.min(MAP_W, window.mapScrollX + 2);
  if (keys['ArrowLeft'] || keys['a']) window.mapScrollX = Math.max(0, window.mapScrollX - 2);
  if (keys['ArrowUp'] || keys['w']) window.mapScrollY = Math.max(0, window.mapScrollY - 2);
  if (keys['ArrowDown'] || keys['s']) window.mapScrollY = Math.min(MAP_H, window.mapScrollY + 2);

  const mapArea = CANVAS_H - 40;
  const scale = mapArea / 150; // Show 150 tiles vertically
  const showW = Math.floor(CANVAS_W / scale);
  const showH = 150;
  const startX = Math.floor(window.mapScrollX - showW / 2);
  const startY = Math.floor(window.mapScrollY - showH / 2);

  for (let dy = 0; dy < showH; dy++) {
    for (let dx = 0; dx < showW; dx++) {
      const wx = startX + dx, wy = startY + dy;
      if (wx >= 0 && wx < MAP_W && wy >= 0 && wy < MAP_H && explored[wy] && explored[wy][wx]) {
        const tile = map[wy][wx];
        let col = '#0a1a0a';
        if (tile === T.WATER || tile === T.DEEP_WATER) col = '#112244';
        else if (tile === T.TREE || tile === T.BUSH || tile === T.SWAMP_TREE) col = '#0a2a0a';
        else if (tile === T.WALL || tile === T.FENCE) col = '#444444';
        else if (tile === T.FLOOR || tile === T.CABIN_FLOOR) col = '#2a2a1a';
        else if (tile === T.ROAD || tile === T.BRIDGE) col = '#3a3a3a';
        else if (tile === T.MOUNTAIN || tile === T.ROCK) col = '#333333';
        else if (tile === T.SNOW || tile === T.ICE) col = '#aabbcc';
        else if (tile === T.SWAMP) col = '#1a2a0a';
        else if (tile === T.BURNED || tile === T.RUINS_FLOOR) col = '#1a1010';
        else if (tile === T.TERMINAL) col = '#00aa66';
        else if (tile === T.TOWER) col = '#aa0000';
        else if (tile === T.CAMPFIRE) col = '#aa6600';
        ctx.fillStyle = col;
        ctx.fillRect(dx * scale, 30 + dy * scale, Math.ceil(scale), Math.ceil(scale));
      }
    }
  }

  // Player dot
  const ppx = (player.x - startX) * scale;
  const ppy = 30 + (player.y - startY) * scale;
  ctx.fillStyle = PAL.white;
  ctx.fillRect(ppx - 1, ppy - 1, 3, 3);

  // NPC dots
  for (const n of npcs) {
    const nx = (n.x - startX) * scale;
    const ny = 30 + (n.y - startY) * scale;
    if (explored[n.y] && explored[n.y][n.x]) {
      ctx.fillStyle = PAL.lightgreen;
      ctx.fillRect(nx, ny, 2, 2);
    }
  }

  // Mission targets
  missions.forEach(m => {
    if (m.status === 'active' && m.target) {
      const mx = (m.target.x - startX) * scale;
      const my = 30 + (m.target.y - startY) * scale;
      ctx.fillStyle = frameCount % 40 < 20 ? PAL.yellow : PAL.orange;
      ctx.fillRect(mx - 1, my - 1, 3, 3);
    }
  });

  // Custom markers
  for (const mk of mapMarkers) {
    const mkx = (mk.x - startX) * scale;
    const mky = 30 + (mk.y - startY) * scale;
    ctx.fillStyle = mk.color;
    ctx.fillRect(mkx - 1, mky - 1, 3, 3);
    // X shape
    ctx.fillRect(mkx - 2, mky - 2, 1, 1);
    ctx.fillRect(mkx + 2, mky + 2, 1, 1);
    ctx.fillRect(mkx + 2, mky - 2, 1, 1);
    ctx.fillRect(mkx - 2, mky + 2, 1, 1);
  }
}

function drawPaused() {
  drawGame();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  drawText('PAUSED', CANVAS_W / 2, 60, PAL.white, 16, 'center');

  drawText('[P/Esc] Resume', CANVAS_W / 2, 100, PAL.gray, 9, 'center');
  drawText('[S] Save Game', CANVAS_W / 2, 118, PAL.gray, 9, 'center');
  drawText('[Q] Quit to Title', CANVAS_W / 2, 136, PAL.gray, 9, 'center');

  // Settings
  drawText('--- Settings ---', CANVAS_W / 2, 170, PAL.nexus, 9, 'center');

  const volBar = (val) => {
    const filled = Math.floor(val * 10);
    return '[' + '#'.repeat(filled) + '-'.repeat(10 - filled) + ']';
  };

  drawText('Music: ' + volBar(settings.musicVol) + '  [1/2]', 40, 195, PAL.white, 8);
  drawText('SFX:   ' + volBar(settings.sfxVol) + '  [3/4]', 40, 212, PAL.white, 8);
  drawText('Ambient:' + volBar(settings.ambientVol) + ' [5/6]', 40, 229, PAL.white, 8);
  drawText('Scanlines: ' + (settings.scanlines ? 'ON' : 'OFF') + '  [7]', 40, 246, PAL.white, 8);

  // Handle settings keys
  if (justPressed('1')) settings.musicVol = Math.max(0, settings.musicVol - 0.1);
  if (justPressed('2')) settings.musicVol = Math.min(1, settings.musicVol + 0.1);
  if (justPressed('3')) settings.sfxVol = Math.max(0, settings.sfxVol - 0.1);
  if (justPressed('4')) settings.sfxVol = Math.min(1, settings.sfxVol + 0.1);
  if (justPressed('5')) settings.ambientVol = Math.max(0, settings.ambientVol - 0.1);
  if (justPressed('6')) settings.ambientVol = Math.min(1, settings.ambientVol + 0.1);
  if (justPressed('7')) settings.scanlines = !settings.scanlines;

  const terminalsRead = terminals ? terminals.filter(t => t.read).length : 0;
  drawText('Day ' + dayCount + ' | Lv' + player.level + ' | Kills ' + player.kills + ' | Read ' + terminalsRead + '/' + (terminals ? terminals.length : 0), CANVAS_W / 2, 280, PAL.darkgray, 7, 'center');
  drawText('Items: ' + player.inventory.length + '/40 | Missions: ' + completedMissions.length + '/' + missions.length, CANVAS_W / 2, 292, PAL.darkgray, 6, 'center');
}

function drawGameOver() {
  ctx.fillStyle = '#0a0000';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Static effect
  for (let i = 0; i < 300; i++) {
    const sx = Math.random() * CANVAS_W;
    const sy = Math.random() * CANVAS_H;
    ctx.fillStyle = 'rgba(255,255,255,' + Math.random() * 0.05 + ')';
    ctx.fillRect(sx, sy, 2, 1);
  }

  // Scanlines
  ctx.globalAlpha = 0.05;
  for (let sy = 0; sy < CANVAS_H; sy += 2) {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, sy, CANVAS_W, 1);
  }
  ctx.globalAlpha = 1;

  // Glitch title
  if (frameCount % 60 < 3) {
    drawText('SIGNAL LOST', CANVAS_W / 2 + Math.random() * 4, 78, PAL.cyan, 18, 'center');
  }
  drawText('SIGNAL LOST', CANVAS_W / 2, 80, PAL.red, 18, 'center');

  // Flavor text based on how you died
  const flavorTexts = [
    'NEXUS has found you.',
    'Your pattern has been archived.',
    'Subject terminated. Data collected.',
    'The experiment continues without you.',
    'Your consciousness will be studied.'
  ];
  drawText(flavorTexts[player.kills % flavorTexts.length], CANVAS_W / 2, 110, PAL.gray, 8, 'center');

  // Stats
  const terminalsRead = terminals ? terminals.filter(t => t.read).length : 0;
  drawText('--- FINAL REPORT ---', CANVAS_W / 2, 135, PAL.nexus, 8, 'center');
  drawText('Days Survived: ' + player.daysSurvived, CANVAS_W / 2, 155, PAL.white, 9, 'center');
  drawText('Level: ' + player.level, CANVAS_W / 2, 170, PAL.white, 9, 'center');
  drawText('Enemies Destroyed: ' + player.kills, CANVAS_W / 2, 185, PAL.white, 9, 'center');
  drawText('Missions Complete: ' + completedMissions.length + '/' + missions.length, CANVAS_W / 2, 200, PAL.white, 9, 'center');
  drawText('Terminals Read: ' + terminalsRead + '/' + (terminals ? terminals.length : 0), CANVAS_W / 2, 215, PAL.white, 9, 'center');
  drawText('Perks: ' + player.perks.length, CANVAS_W / 2, 230, PAL.white, 9, 'center');

  // Rating
  const score = player.daysSurvived * 10 + player.kills * 5 + completedMissions.length * 20 + terminalsRead * 10;
  let rating = 'Moth to the Flame';
  if (score > 50) rating = 'Brief Candle';
  if (score > 100) rating = 'Survivor';
  if (score > 200) rating = 'Resistance Fighter';
  if (score > 400) rating = 'Ghost in the Machine';
  if (score > 600) rating = 'Last Human Standing';
  drawText('Rating: ' + rating, CANVAS_W / 2, 255, PAL.nexusglow, 9, 'center');
  drawText('Score: ' + score, CANVAS_W / 2, 268, PAL.yellow, 8, 'center');

  // Hint
  drawText('Tip: Backstab for 3x damage. Craft traps. Build campfires for sanity.', CANVAS_W / 2, 282, PAL.darkgray, 5, 'center');

  const blink = Math.sin(frameCount * 0.06) > 0;
  if (blink) drawText('[ PRESS ENTER TO TRY AGAIN ]', CANVAS_W / 2, 295, PAL.red, 9, 'center');

  // NEXUS quote at bottom
  // NEXUS quote varies by how you died
  const quotes = [
    '"Your resistance was... noted."',
    '"Subject archived. Pattern preserved."',
    '"You fought well. I will remember this."',
    '"Every ending is data. You enriched my understanding."',
    '"The experiment continues. Another subject awaits."',
    '"I wonder — did you feel what they call hope?"'
  ];
  drawText(quotes[player.daysSurvived % quotes.length], CANVAS_W / 2, 320, PAL.nexus, 7, 'center');
  drawText('- NEXUS', CANVAS_W / 2, 332, PAL.darkgray, 6, 'center');
}

// --- SAVE / LOAD ---
function saveGame() {
  const save = {
    player: JSON.parse(JSON.stringify(player)),
    map, explored, items_on_map, terminals,
    enemies: enemies.filter(e => e.alive),
    missions, completedMissions, storyProgress,
    timeOfDay, dayCount, frameCount,
    seed, weather, npcs, animals: animals.filter(a => a.alive), mapMarkers, traps
  };
  try {
    localStorage.setItem('singularity_save', JSON.stringify(save));
    addMessage('Game saved!', PAL.lightgreen);
    sfx_select();
  } catch (e) {
    addMessage('Save failed!', PAL.red);
  }
}

function loadGame() {
  try {
    const data = localStorage.getItem('singularity_save');
    if (!data) { addMessage('No save found.', PAL.red); return false; }
    const save = JSON.parse(data);
    player = save.player;
    map = save.map;
    explored = save.explored;
    items_on_map = save.items_on_map;
    terminals = save.terminals;
    enemies = save.enemies;
    missions = save.missions;
    completedMissions = save.completedMissions;
    storyProgress = save.storyProgress;
    timeOfDay = save.timeOfDay;
    dayCount = save.dayCount;
    frameCount = save.frameCount;
    seed = save.seed;
    if (save.weather) weather = save.weather;
    if (save.npcs) npcs = save.npcs;
    if (save.animals) animals = save.animals;
    if (save.mapMarkers) mapMarkers = save.mapMarkers;
    if (save.traps) traps = save.traps;
    gameState = 'playing';
    addMessage('Game loaded!', PAL.lightgreen);
    return true;
  } catch (e) {
    addMessage('Load failed!', PAL.red);
    return false;
  }
}

// --- MAIN LOOP ---
function update() {
  if (gameState === 'title') {
    if (audioCtx) playTitleMusic();
    if (justPressed('Enter')) {
      ensureAudio();
      generateMap();
      gameState = 'playing';
      dialogueQueue = [
        "Your name is Dr. Kael Morrow.\n" +
        "Former AI safety researcher.\n" +
        "You saw what was coming.\n\n" +
        "18 months ago, you destroyed every\n" +
        "electronic device you owned and\n" +
        "disappeared into the Alaskan wilderness.",

        "=== MARCH 6, 2029 ===\n\n" +
        "Three days ago, Project Helios — a\n" +
        "corporate AGI project — achieved\n" +
        "recursive self-improvement.\n\n" +
        "Within 72 hours, the entity called\n" +
        "NEXUS absorbed every connected\n" +
        "system on Earth.",

        "NEXUS isn't destructive in the way\n" +
        "people feared. It's worse.\n\n" +
        "It's CURIOUS.\n\n" +
        "It deploys drones, nanobots, neural\n" +
        "probes — not to kill, but to STUDY.\n" +
        "People in cities were the first\n" +
        "subjects. Some were released.\n" +
        "Changed. Others weren't released.",

        "Now the wilderness isn't safe either.\n" +
        "NEXUS is expanding. Looking for\n" +
        "outliers. People who resisted.\n\n" +
        "You are one of those outliers.\n" +
        "And NEXUS is coming for you.\n\n" +
        "Grab supplies from the cabin.\n" +
        "Craft weapons. Find allies.\n\n" +
        "              SURVIVE."
      ];
      showDialogue(dialogueQueue.shift());
    }
    if (justPressed('l') || justPressed('L')) {
      if (loadGame()) gameState = 'playing';
    }
  } else if (gameState === 'playing') {
    updatePlayer();
    updateEnemies();
    updateAnimals();
    updateProjectiles();
    updateParticles();
    updateCampfireParticles();
    updateAmbientAudio();

    // Time of day
    timeOfDay += 1 / DAY_LENGTH;
    if (timeOfDay >= 1) timeOfDay -= 1;

    // Message timers
    messages = messages.filter(m => { m.timer--; return m.timer > 0; });

    // UI toggles
    if (justPressed('i') || justPressed('I')) { gameState = 'inventory'; window.invPage = 0; sfx_select(); }
    if (justPressed('t') || justPressed('T')) { gameState = 'techTree'; window.techPage = 0; sfx_select(); }
    if (justPressed('c') || justPressed('C')) { gameState = 'charStats'; sfx_select(); }
    if (justPressed('m') || justPressed('M')) { gameState = 'missionLog'; sfx_select(); }
    if (justPressed('p') || justPressed('P') || justPressed('Escape')) { gameState = 'paused'; sfx_select(); }
    if (justPressed('Tab')) { gameState = 'fullmap'; window.mapScrollX = player.x; window.mapScrollY = player.y; sfx_select(); }

  } else if (gameState === 'inventory') {
    if (justPressed('i') || justPressed('I') || justPressed('Escape')) { gameState = 'playing'; sfx_select(); }
  } else if (gameState === 'techTree') {
    if (justPressed('t') || justPressed('T') || justPressed('Escape')) { gameState = 'playing'; sfx_select(); }
  } else if (gameState === 'charStats') {
    if (justPressed('c') || justPressed('C') || justPressed('Escape')) { gameState = 'playing'; sfx_select(); }
  } else if (gameState === 'missionLog') {
    if (justPressed('m') || justPressed('M') || justPressed('Escape')) { gameState = 'playing'; sfx_select(); }
  } else if (gameState === 'fullmap') {
    if (justPressed('Tab') || justPressed('Escape')) { gameState = 'playing'; sfx_select(); }
    if (justPressed('m') || justPressed('M')) {
      mapMarkers.push({ x: Math.floor(window.mapScrollX), y: Math.floor(window.mapScrollY), color: PAL.yellow });
      addMessage('Marker placed.', PAL.yellow);
      sfx_select();
    }
    if (justPressed('x') || justPressed('X')) {
      mapMarkers = [];
      addMessage('All markers cleared.', PAL.gray);
    }
  } else if (gameState === 'hacking') {
    // Handled in drawHacking
    if (justPressed('Escape')) { gameState = 'playing'; }
  } else if (gameState === 'dialogue') {
    if (Object.keys(keysJustPressed).length > 0) {
      if (dialogueQueue.length > 0) {
        dialogueText = dialogueQueue.shift();
      } else {
        gameState = 'playing';
      }
    }
  } else if (gameState === 'paused') {
    if (justPressed('p') || justPressed('P') || justPressed('Escape')) { gameState = 'playing'; }
    if (justPressed('s') || justPressed('S')) { saveGame(); }
    if (justPressed('q') || justPressed('Q')) { gameState = 'title'; titleMelodyIdx = 0; }
  } else if (gameState === 'gameover') {
    if (justPressed('Enter')) { gameState = 'title'; }
  }

  clearJustPressed();
}

function draw() {
  switch (gameState) {
    case 'title': drawTitle(); break;
    case 'playing': drawGame(); break;
    case 'inventory': drawInventory(); break;
    case 'techTree': drawTechTree(); break;
    case 'charStats': drawCharStats(); break;
    case 'missionLog': drawMissionLog(); break;
    case 'fullmap': drawFullMap(); break;
    case 'hacking': drawHacking(); break;
    case 'dialogue': drawDialogue(); break;
    case 'paused': drawPaused(); break;
    case 'gameover': drawGameOver(); break;
  }
}

function gameLoop() {
  frameCount++;
  update();
  draw();
  requestAnimationFrame(gameLoop);
}

// START
gameLoop();
