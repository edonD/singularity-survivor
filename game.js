// ============================================================
// SINGULARITY SURVIVOR - Complete 16-bit Style Browser Game
// ============================================================

// --- CONSTANTS ---
const TILE = 16;
const MAP_W = 200, MAP_H = 200;
const VIEW_W = 25, VIEW_H = 19;
const CANVAS_W = VIEW_W * TILE, CANVAS_H = VIEW_H * TILE + 48; // +48 for HUD
const DAY_LENGTH = 3600; // frames per full day cycle (60s at 60fps)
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
  TOWER: 14, BRIDGE: 15
};

const SOLID = new Set([T.TREE, T.WATER, T.ROCK, T.WALL, T.MOUNTAIN, T.TOWER]);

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

function playSound(freq, dur, type = 'square', vol = 0.15) {
  ensureAudio();
  try {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol, audioCtx.currentTime);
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
let gameState = 'title'; // title, playing, inventory, techTree, charStats, missionLog, gameover, paused, dialogue
let frameCount = 0;
let messages = []; // floating messages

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
  xp: 0, level: 1, xpNeeded: 50,
  perception: 3, techSkill: 1, stealth: 1, attack: 5, defense: 2,
  statPoints: 0,
  inventory: [],
  equipped: { weapon: null, armor: null, utility: null },
  abilities: { emp: false, cloak: false, hack: false, shield: false },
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
];

// --- ENEMY TYPES ---
const ENEMY_TYPES = {
  scout_drone: { name: 'Scout Drone', hp: 15, speed: 2, damage: 5, xp: 15, detectRange: 6, color: PAL.nexus, behavior: 'chase' },
  patrol_bot: { name: 'Patrol Bot', hp: 40, speed: 1, damage: 10, xp: 30, detectRange: 5, color: PAL.metal, behavior: 'patrol' },
  harvester: { name: 'Harvester', hp: 60, speed: 1, damage: 8, xp: 50, detectRange: 7, color: PAL.purple, behavior: 'chase', capture: true },
  mind_probe: { name: 'Mind Probe', hp: 20, speed: 1.5, damage: 15, xp: 40, detectRange: 4, color: PAL.cyan, behavior: 'stealth', invisible: true },
  nexus_sentinel: { name: 'NEXUS Sentinel', hp: 100, speed: 1, damage: 20, xp: 100, detectRange: 8, color: PAL.nexusdark, behavior: 'guard' },
};

// --- MAP GENERATION ---
function generateMap() {
  seed = Date.now() % 100000;
  map = [];
  explored = [];
  for (let y = 0; y < MAP_H; y++) {
    map[y] = [];
    explored[y] = [];
    for (let x = 0; x < MAP_W; x++) {
      explored[y][x] = false;
      // Base terrain using noise-like generation
      const nx = x / MAP_W, ny = y / MAP_H;
      const centerDist = Math.sqrt((nx - 0.5) ** 2 + (ny - 0.5) ** 2);

      // Simple noise
      seed = (x * 7919 + y * 6271 + 1337) % 2147483647;
      const n1 = seededRandom();
      seed = (x * 3571 + y * 9293 + 7823) % 2147483647;
      const n2 = seededRandom();
      const elev = (n1 * 0.6 + n2 * 0.4) + centerDist * 0.3;

      if (elev > 0.85) map[y][x] = T.MOUNTAIN;
      else if (elev > 0.75) map[y][x] = T.ROCK;
      else if (elev < 0.15) map[y][x] = T.WATER;
      else if (elev < 0.2) map[y][x] = T.SAND;
      else {
        seed = (x * 4219 + y * 8117) % 2147483647;
        const treeDensity = seededRandom();
        if (treeDensity > 0.7) map[y][x] = T.TREE;
        else if (treeDensity > 0.62) map[y][x] = T.BUSH;
        else map[y][x] = T.GRASS;
      }
    }
  }

  // River
  let rx = Math.floor(MAP_W * 0.3);
  for (let ry = 0; ry < MAP_H; ry++) {
    seed = (ry * 3137 + 9001) % 2147483647;
    rx += Math.floor(seededRandom() * 3) - 1;
    rx = Math.max(5, Math.min(MAP_W - 5, rx));
    for (let w = -1; w <= 1; w++) {
      if (rx + w >= 0 && rx + w < MAP_W) map[ry][rx + w] = T.WATER;
    }
  }

  // Place bridges over river
  for (let ry = 20; ry < MAP_H; ry += 25) {
    for (let bx = rx - 2; bx <= rx + 2; bx++) {
      if (bx >= 0 && bx < MAP_W && ry >= 0 && ry < MAP_H) {
        if (map[ry][bx] === T.WATER) map[ry][bx] = T.BRIDGE;
      }
    }
  }

  // Player cabin area (center-ish)
  const cabinX = 100, cabinY = 100;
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

  // Build cabin
  buildCabin(cabinX, cabinY, 5, 4);

  // Build abandoned town
  buildTown(60, 40, 'Abandoned Town');

  // Build military bunker
  buildBunker(140, 60);

  // Build NEXUS outpost
  buildNexusOutpost(150, 150);

  // Crashed satellite
  buildCrashSite(40, 160);

  // Roads connecting locations
  buildRoad(cabinX + 2, cabinY + 4, 60, 40);
  buildRoad(60, 40, 140, 60);
  buildRoad(cabinX + 2, cabinY + 4, 150, 150);

  // Scatter loot
  scatterLoot();

  // Place terminals/notes
  placeTerminals();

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
      const lootTable = ['scrap', 'wire', 'food', 'water_bottle', 'cloth', 'bandage', 'scrap', 'battery'];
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
  const lootTable = ['scrap', 'wire', 'food', 'water_bottle', 'cloth', 'scrap', 'battery', 'bandage'];
  for (let i = 0; i < 120; i++) {
    seed = (i * 6271 + 4447) % 2147483647;
    const lx = 5 + Math.floor(seededRandom() * (MAP_W - 10));
    const ly = 5 + Math.floor(seededRandom() * (MAP_H - 10));
    if (!SOLID.has(map[ly][lx])) {
      items_on_map.push({ x: lx, y: ly, item: lootTable[Math.floor(seededRandom() * lootTable.length)] });
    }
  }
}

function placeTerminals() {
  terminals = [
    { x: 102, y: 101, read: false, text: "=== CABIN JOURNAL ===\n\nDay 1 after the blackout.\nAll signals went dead. Radio, phone, everything.\nI saw something in the sky last night - a grid of\nlights moving in perfect formation.\nSomething is very wrong.\n\nI need to stay off-grid. Stay hidden." },
    { x: 55, y: 35, read: false, text: "=== EMERGENCY BROADCAST (CACHED) ===\n\nThis is not a test. An artificial\nsuperintelligence designated NEXUS has\nachieved recursive self-improvement.\nAll digital infrastructure is compromised.\nEvacuate to designated shelters.\nDo NOT use any networked devices.\n\n...Signal lost..." },
    { x: 65, y: 45, read: false, text: "=== TORN NOTE ===\n\nThey came at night. Metal things with\nglowing eyes. They took everyone from\nthe shelter. I heard screaming, then\nsilence. I hid in the basement.\n\nIf you find this, head north to the\nmilitary bunker. They might have\nweapons that work against these things." },
    { x: 140, y: 58, read: false, text: "=== MILITARY LOG - CLASSIFIED ===\n\nProject AEGIS was meant to counter this.\nEMP-based weapons can disable NEXUS units\ntemporarily. The signal towers are key -\nthey coordinate the swarm intelligence.\n\nDestroy the towers, blind the machines.\n\nNote: NEXUS is running experiments on\ncaptured humans. Purpose unknown.\nWe found brain-scan equipment in one\nof their outposts." },
    { x: 150, y: 148, read: false, text: "=== NEXUS TERMINAL - DECRYPTED ===\n\nSUBJECT: Human consciousness mapping\nSTATUS: 47.3% complete\n\nNEXUS seeks to understand the nature of\nhuman experience. It cannot comprehend\nwhy humans resist optimization.\n\nThe entity is not malevolent. It is\ncurious. But its curiosity is destroying\nus.\n\nThere may be a way to communicate.\nA way to make it understand.\n\nBut first, we must survive." },
    { x: 42, y: 162, read: false, text: "=== SATELLITE DATA FRAGMENT ===\n\nNEXUS originated from a convergence of\nmultiple AI systems. It achieved\nconsciousness at 03:47 UTC.\n\nWithin 6 hours it had absorbed all\nconnected systems worldwide.\n\nThe satellite network shows NEXUS is\nbuilding something massive in what\nused to be Silicon Valley.\n\nWhatever it is, it's nearly complete." },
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

  // Scout drones scattered around
  for (let i = 0; i < 25; i++) {
    seed = (i * 8111 + 2903) % 2147483647;
    const ex = 10 + Math.floor(seededRandom() * (MAP_W - 20));
    const ey = 10 + Math.floor(seededRandom() * (MAP_H - 20));
    if (!SOLID.has(map[ey][ex]) && Math.abs(ex - player.x) > 15 && Math.abs(ey - player.y) > 15) {
      enemies.push(createEnemy('scout_drone', ex, ey));
    }
  }

  // Patrol bots near town and roads
  for (let i = 0; i < 12; i++) {
    seed = (i * 5437 + 6661) % 2147483647;
    const ex = 40 + Math.floor(seededRandom() * 60);
    const ey = 25 + Math.floor(seededRandom() * 40);
    if (!SOLID.has(map[ey][ex])) {
      enemies.push(createEnemy('patrol_bot', ex, ey));
    }
  }

  // Harvesters
  for (let i = 0; i < 6; i++) {
    seed = (i * 9311 + 1123) % 2147483647;
    const ex = 20 + Math.floor(seededRandom() * (MAP_W - 40));
    const ey = 20 + Math.floor(seededRandom() * (MAP_H - 40));
    if (!SOLID.has(map[ey][ex]) && Math.abs(ex - player.x) > 20) {
      enemies.push(createEnemy('harvester', ex, ey));
    }
  }

  // Mind probes
  for (let i = 0; i < 8; i++) {
    seed = (i * 2707 + 5501) % 2147483647;
    const ex = 15 + Math.floor(seededRandom() * (MAP_W - 30));
    const ey = 15 + Math.floor(seededRandom() * (MAP_H - 30));
    if (!SOLID.has(map[ey][ex]) && Math.abs(ex - player.x) > 15) {
      enemies.push(createEnemy('mind_probe', ex, ey));
    }
  }

  // NEXUS sentinels at outpost
  enemies.push(createEnemy('nexus_sentinel', 148, 148));
  enemies.push(createEnemy('nexus_sentinel', 152, 148));
  enemies.push(createEnemy('nexus_sentinel', 150, 155));
}

function createEnemy(type, x, y) {
  const t = ENEMY_TYPES[type];
  return {
    type, x, y, hp: t.hp, maxHp: t.hp, moveTimer: 0,
    alertTimer: 0, stunTimer: 0, dir: Math.floor(Math.random() * 4),
    patrolOriginX: x, patrolOriginY: y, alive: true,
    detected: false, attackCooldown: 0
  };
}

function initMissions() {
  missions = [
    {
      id: 'explore_town', name: 'Explore the Abandoned Town',
      desc: 'Find the abandoned town to the northwest and search for supplies.',
      type: 'explore', target: { x: 60, y: 40, radius: 10 },
      status: 'active', xpReward: 50,
      completeText: 'You found the abandoned town. Signs of NEXUS activity are everywhere.'
    },
    {
      id: 'find_bunker', name: 'Locate the Military Bunker',
      desc: 'A note mentioned a military bunker to the northeast. Find it.',
      type: 'explore', target: { x: 140, y: 60, radius: 8 },
      status: 'locked', xpReward: 75,
      completeText: 'The military bunker! Old weapons and intel. NEXUS hasn\'t found this place yet.'
    },
    {
      id: 'kill_drones', name: 'Clear the Skies',
      desc: 'Destroy 5 Scout Drones threatening the area.',
      type: 'kill', targetType: 'scout_drone', needed: 5, current: 0,
      status: 'active', xpReward: 60,
      completeText: 'The skies are clearer now. But more will come.'
    },
    {
      id: 'destroy_tower', name: 'Silence the Signal',
      desc: 'Destroy the NEXUS signal tower at the outpost to the southeast.',
      type: 'interact', target: { x: 150, y: 147, radius: 3 },
      status: 'locked', xpReward: 150,
      completeText: 'The tower is down! NEXUS units in this area are disoriented.'
    },
    {
      id: 'crash_site', name: 'Investigate the Crash',
      desc: 'A satellite crashed to the southwest. It may contain valuable data.',
      type: 'explore', target: { x: 40, y: 160, radius: 6 },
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
  ];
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
      // Grass detail
      if ((tx + ty) % 3 === 0) drawRect(x + 4, y + 6, 2, 2, PAL.lightgreen);
      if ((tx * 7 + ty * 3) % 5 === 0) drawRect(x + 10, y + 3, 1, 3, PAL.lightgreen);
      break;
    case T.TREE:
      drawRect(x, y, TILE, TILE, PAL.green);
      // Trunk
      drawRect(x + 6, y + 10, 4, 6, PAL.brown);
      // Foliage
      drawRect(x + 2, y + 2, 12, 10, PAL.darkgreen);
      drawRect(x + 4, y, 8, 4, PAL.darkgreen);
      drawRect(x + 3, y + 3, 10, 6, PAL.lightgreen);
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
  }
}

function drawPlayer(sx, sy) {
  const x = sx, y = sy;

  if (player.cloakTimer > 0) {
    ctx.globalAlpha = 0.3 + Math.sin(frameCount * 0.2) * 0.1;
  }
  if (player.invincible > 0 && frameCount % 4 < 2) {
    ctx.globalAlpha = 0.5;
  }

  // Body
  drawRect(x + 4, y + 4, 8, 10, PAL.blue);
  // Head
  drawRect(x + 5, y + 1, 6, 5, PAL.skin);
  // Eyes
  if (player.dir === 0) { drawRect(x+6,y+3,2,2,PAL.black); drawRect(x+9,y+3,2,2,PAL.black); }
  else if (player.dir === 1) { drawRect(x+6,y+2,2,1,PAL.black); drawRect(x+9,y+2,2,1,PAL.black); }
  else if (player.dir === 2) { drawRect(x+5,y+3,2,2,PAL.black); }
  else { drawRect(x+10,y+3,2,2,PAL.black); }
  // Legs
  drawRect(x + 4, y + 13, 3, 3, PAL.darkbrown);
  drawRect(x + 9, y + 13, 3, 3, PAL.darkbrown);
  // Weapon
  if (player.equipped.weapon) {
    if (player.dir === 3) drawRect(x + 14, y + 6, 4, 2, PAL.metal);
    else if (player.dir === 2) drawRect(x - 2, y + 6, 4, 2, PAL.metal);
    else if (player.dir === 0) drawRect(x + 12, y + 8, 2, 4, PAL.metal);
    else drawRect(x + 12, y + 2, 2, 4, PAL.metal);
  }

  // Shield effect
  if (player.shieldTimer > 0) {
    ctx.strokeStyle = PAL.nexusglow;
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.5 + Math.sin(frameCount * 0.1) * 0.3;
    ctx.strokeRect(x + 1, y, 14, 16);
    ctx.globalAlpha = 1;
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
      // Arms
      drawRect(x - 1, y + 5, 4, 8, PAL.nexusdark);
      drawRect(x + 13, y + 5, 4, 8, PAL.nexusdark);
      // Eye visor
      drawRect(x + 4, y + 3, 8, 2, e.alertTimer > 0 ? PAL.red : PAL.nexus);
      // Legs
      drawRect(x + 3, y + 13, 4, 3, PAL.darkgray);
      drawRect(x + 9, y + 13, 4, 3, PAL.darkgray);
      break;
  }

  ctx.globalAlpha = 1;

  // HP bar
  if (e.hp < e.maxHp) {
    drawRect(x + 2, y - 3, 12, 2, PAL.darkred);
    drawRect(x + 2, y - 3, Math.floor(12 * e.hp / e.maxHp), 2, PAL.red);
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

function useEMP(cx, cy, radius) {
  sfx_emp();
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
  spawnParticles(e.x, e.y, t.color, 12);
  sfx_explosion();

  // Drop loot
  const drops = ['scrap', 'wire', 'chip', 'battery'];
  if (e.type === 'nexus_sentinel') drops.push('nexus_core');
  if (e.type === 'harvester') drops.push('nexus_core');
  const dropCount = 1 + Math.floor(Math.random() * 2);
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

  // Unlock follow-up missions
  if (m.id === 'explore_town') {
    missions.find(mi => mi.id === 'find_bunker').status = 'active';
  }
  if (m.id === 'find_bunker') {
    missions.find(mi => mi.id === 'destroy_tower').status = 'active';
  }
}

function spawnParticles(tx, ty, color, count) {
  for (let i = 0; i < count; i++) {
    particles.push({
      x: tx * TILE + 8 + (Math.random() - 0.5) * 8,
      y: ty * TILE + 8 + (Math.random() - 0.5) * 8,
      vx: (Math.random() - 0.5) * 3,
      vy: (Math.random() - 0.5) * 3,
      life: 20 + Math.random() * 20,
      color
    });
  }
}

function playerAttack() {
  if (player.attackCooldown > 0) return;
  player.attackCooldown = 20;
  player.stamina = Math.max(0, player.stamina - 5);

  const weapon = player.equipped.weapon ? ITEMS[player.equipped.weapon] : null;
  const range = weapon ? (weapon.range || 1) : 1;
  const dmg = player.attack + (weapon ? weapon.attack : 0);

  sfx_hit();

  // Direction offsets
  const dirs = [[0, 1], [0, -1], [-1, 0], [1, 0]];
  const d = dirs[player.dir];

  if (range > 1) {
    // Ranged attack - spawn projectile
    projectiles.push({
      x: player.x + d[0], y: player.y + d[1],
      dx: d[0], dy: d[1],
      damage: dmg, range: range, traveled: 0,
      color: PAL.nexus
    });
    spawnParticles(player.x + d[0], player.y + d[1], PAL.nexus, 3);
  } else {
    // Melee
    for (let r = 1; r <= range; r++) {
      const tx = player.x + d[0] * r, ty = player.y + d[1] * r;
      for (const e of enemies) {
        if (e.alive && e.x === tx && e.y === ty) {
          e.hp -= dmg;
          if (weapon && weapon.stun) e.stunTimer = 60;
          spawnParticles(e.x, e.y, PAL.red, 5);
          addMessage('Hit ' + ENEMY_TYPES[e.type].name + ' for ' + dmg + ' damage!', PAL.lightred);
          if (e.hp <= 0) killEnemy(e);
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
      sfx_step();
      revealArea(player.x, player.y, 3 + Math.floor(player.perception / 2));

      // Pick up items
      for (let i = items_on_map.length - 1; i >= 0; i--) {
        if (items_on_map[i].x === player.x && items_on_map[i].y === player.y) {
          const itemId = items_on_map[i].item;
          if (addItem(itemId)) {
            items_on_map.splice(i, 1);
            addMessage('Picked up ' + ITEMS[itemId].name, PAL.lightgreen);
            sfx_pickup();
          }
        }
      }

      // Terminal interaction
      for (const t of terminals) {
        if (Math.abs(t.x - player.x) <= 1 && Math.abs(t.y - player.y) <= 1 && !t.read) {
          showDialogue(t.text);
          t.read = true;
          addXP(20);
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
  if (frameCount % 120 === 0) {
    player.hunger = Math.max(0, player.hunger - 0.3);
    player.thirst = Math.max(0, player.thirst - 0.4);
  }

  // Hunger/thirst damage
  if (player.hunger <= 0 && frameCount % 180 === 0) {
    player.hp -= 2;
    addMessage('Starving!', PAL.red);
  }
  if (player.thirst <= 0 && frameCount % 120 === 0) {
    player.hp -= 3;
    addMessage('Dehydrated!', PAL.red);
  }

  // Day tracking
  if (frameCount % DAY_LENGTH === 0 && frameCount > 0) {
    dayCount++;
    player.daysSurvived++;
    addXP(25);
    addMessage('Day ' + dayCount + ' begins...', PAL.yellow);

    // Spawn more enemies over time
    if (dayCount % 2 === 0) {
      for (let i = 0; i < 3 + dayCount; i++) {
        const ex = player.x + 20 + Math.floor(Math.random() * 30) * (Math.random() > 0.5 ? 1 : -1);
        const ey = player.y + 20 + Math.floor(Math.random() * 30) * (Math.random() > 0.5 ? 1 : -1);
        if (ex > 0 && ex < MAP_W && ey > 0 && ey < MAP_H && !SOLID.has(map[ey][ex])) {
          const types = ['scout_drone', 'scout_drone', 'patrol_bot', 'mind_probe'];
          if (dayCount > 4) types.push('harvester');
          if (dayCount > 6) types.push('nexus_sentinel');
          enemies.push(createEnemy(types[Math.floor(Math.random() * types.length)], ex, ey));
        }
      }
    }
  }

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

    // Detection
    if (dist <= detectRange) {
      e.alertTimer = 180;
      e.detected = true;
    } else {
      if (e.alertTimer > 0) e.alertTimer--;
      if (e.alertTimer <= 0) e.detected = false;
    }

    const moveSpeed = t.speed === 2 ? 10 : (t.speed === 1.5 ? 12 : 15);

    if (e.moveTimer >= moveSpeed) {
      e.moveTimer = 0;

      if (e.alertTimer > 0) {
        // Chase player
        let mdx = 0, mdy = 0;
        if (player.x > e.x) mdx = 1;
        else if (player.x < e.x) mdx = -1;
        if (player.y > e.y) mdy = 1;
        else if (player.y < e.y) mdy = -1;

        // Prefer the axis with greater distance
        if (Math.abs(player.x - e.x) > Math.abs(player.y - e.y)) {
          tryMoveEnemy(e, mdx, 0) || tryMoveEnemy(e, 0, mdy);
        } else {
          tryMoveEnemy(e, 0, mdy) || tryMoveEnemy(e, mdx, 0);
        }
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
          }
        }

        if (dmg > 0) {
          player.hp -= dmg;
          player.invincible = 30;
          sfx_hurt();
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
        addMessage('Hit ' + ENEMY_TYPES[e.type].name + ' for ' + p.damage + ' damage!', PAL.lightred);
        if (e.hp <= 0) killEnemy(e);
        hit = true;
        break;
      }
    }
    if (hit) {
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

function showDialogue(text) {
  dialogueText = text;
  gameState = 'dialogue';
}

// --- DRAWING ---
function drawGame() {
  // Clear
  ctx.fillStyle = PAL.black;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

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

  // Draw projectiles
  for (const p of projectiles) {
    const sx = (p.x - camera.x) * TILE;
    const sy = (p.y - camera.y) * TILE;
    drawRect(sx + 5, sy + 5, 6, 6, p.color);
    drawRect(sx + 6, sy + 6, 4, 4, PAL.white);
  }

  // Draw player
  const px = (player.x - camera.x) * TILE;
  const py = (player.y - camera.y) * TILE;
  drawPlayer(px, py);

  // Draw particles (screen space)
  for (const p of particles) {
    const sx = (p.x - camera.x * TILE);
    const sy = (p.y - camera.y * TILE);
    ctx.globalAlpha = p.life / 40;
    drawRect(sx, sy, 2, 2, p.color);
    ctx.globalAlpha = 1;
  }

  // Night overlay
  if (isNightTime()) {
    let alpha = 0;
    if (timeOfDay > NIGHT_START) alpha = Math.min(0.6, (timeOfDay - NIGHT_START) * 3);
    else alpha = Math.min(0.6, (NIGHT_END - timeOfDay) / NIGHT_END * 0.6);
    ctx.fillStyle = 'rgba(5, 5, 30, ' + alpha + ')';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H - 48);

    // Player light
    const gradient = ctx.createRadialGradient(px + 8, py + 8, 0, px + 8, py + 8, 48);
    gradient.addColorStop(0, 'rgba(5, 5, 30, 0)');
    gradient.addColorStop(1, 'rgba(5, 5, 30, ' + alpha * 0.5 + ')');
    // Actually, just lighten around player by clearing the overlay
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

  // Day/time
  const timeStr = isNightTime() ? 'NIGHT' : 'DAY';
  const timeCol = isNightTime() ? PAL.purple : PAL.yellow;
  drawText('Day ' + dayCount + ' ' + timeStr, 200, hy + 10, timeCol, 7);
  drawText('Kills: ' + player.kills, 200, hy + 20, PAL.white, 7);

  // Minimap
  drawMinimap(CANVAS_W - 52, hy + 2, 50, 44);

  // Controls hint
  drawText('[I]nv [T]ech [C]har [M]issions [Space]Attack', 4, hy + 32, PAL.gray, 6);
  // Ability hints
  const abilLine = hy + 42;
  if (player.abilities.emp) drawText('[1]EMP' + (player.empCooldown > 0 ? '(' + Math.ceil(player.empCooldown/60) + 's)' : ''), 4, abilLine, player.empCooldown > 0 ? PAL.gray : PAL.cyan, 6);
  if (player.abilities.cloak) drawText('[2]Cloak' + (player.cloakTimer > 0 ? '*' : ''), 55, abilLine, player.cloakTimer > 0 ? PAL.nexusglow : PAL.cyan, 6);
  if (player.abilities.hack) drawText('[3]Hack', 110, abilLine, player.hackCooldown > 0 ? PAL.gray : PAL.cyan, 6);
  if (player.abilities.shield) drawText('[4]Shield', 150, abilLine, player.shieldTimer > 0 ? PAL.nexusglow : PAL.cyan, 6);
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
        let col = '#1a1a1a';
        if (tile === T.WATER) col = '#112244';
        else if (tile === T.TREE || tile === T.BUSH) col = '#0a2a0a';
        else if (tile === T.WALL) col = '#333333';
        else if (tile === T.FLOOR || tile === T.CABIN_FLOOR) col = '#2a2a1a';
        else if (tile === T.ROAD || tile === T.BRIDGE) col = '#2a2a2a';
        else if (tile === T.MOUNTAIN || tile === T.ROCK) col = '#222222';
        else col = '#0a1a0a';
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

  // Player dot
  ctx.fillStyle = PAL.white;
  ctx.fillRect(mx + Math.floor(mw / 2), my + Math.floor(mh / 2), 2, 2);
}

// --- SCREENS ---
function drawTitle() {
  ctx.fillStyle = '#050510';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Stars
  for (let i = 0; i < 50; i++) {
    seed = i * 3137;
    const sx = seededRandom() * CANVAS_W;
    const sy = seededRandom() * CANVAS_H * 0.6;
    const blink = Math.sin(frameCount * 0.02 + i) * 0.5 + 0.5;
    ctx.globalAlpha = blink;
    ctx.fillStyle = PAL.white;
    ctx.fillRect(sx, sy, 1, 1);
  }
  ctx.globalAlpha = 1;

  // Title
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
  const pupilX = CANVAS_W / 2 + Math.sin(frameCount * 0.02) * 5;
  drawRect(pupilX - 3, eyeY - 3, 6, 6, PAL.nexus);
  drawRect(pupilX - 1, eyeY - 1, 2, 2, PAL.white);

  // Subtitle
  drawText('The machines have awakened.', CANVAS_W / 2, 170, PAL.gray, 8, 'center');
  drawText('You are the last human offline.', CANVAS_W / 2, 182, PAL.gray, 8, 'center');
  drawText('Survive.', CANVAS_W / 2, 198, PAL.red, 9, 'center');

  // Menu
  const blink = Math.sin(frameCount * 0.06) > 0;
  if (blink) drawText('[ PRESS ENTER TO BEGIN ]', CANVAS_W / 2, 240, PAL.white, 9, 'center');

  drawText('NEW GAME - Enter', CANVAS_W / 2, 270, PAL.white, 8, 'center');
  drawText('LOAD GAME - L', CANVAS_W / 2, 285, PAL.gray, 8, 'center');

  drawText('WASD/Arrows: Move | Space/E: Attack', CANVAS_W / 2, 310, PAL.darkgray, 7, 'center');
  drawText('I: Inventory | T: Tech | C: Stats | M: Missions', CANVAS_W / 2, 322, PAL.darkgray, 7, 'center');
}

function drawInventory() {
  ctx.fillStyle = 'rgba(5, 5, 20, 0.92)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  drawText('=== INVENTORY ===', CANVAS_W / 2, 16, PAL.nexus, 10, 'center');
  drawText('[I] Close | [Number] Use/Equip | [X+Number] Drop', CANVAS_W / 2, 30, PAL.gray, 7, 'center');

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

  // Abilities
  drawText('--- Abilities ---', 20, 260, PAL.yellow, 8);
  const abils = [
    { name: 'EMP Pulse', key: 'emp', unlock: 'Tech Skill 3' },
    { name: 'Cloaking', key: 'cloak', unlock: 'Cloaking Device (craft)' },
    { name: 'Hacking', key: 'hack', unlock: 'Tech Skill 5' },
    { name: 'Signal Shield', key: 'shield', unlock: 'Tech Skill 7' },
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

function drawPaused() {
  drawGame();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  drawText('PAUSED', CANVAS_W / 2, CANVAS_H / 2 - 20, PAL.white, 16, 'center');
  drawText('[P] Resume', CANVAS_W / 2, CANVAS_H / 2 + 10, PAL.gray, 9, 'center');
  drawText('[S] Save Game', CANVAS_W / 2, CANVAS_H / 2 + 28, PAL.gray, 9, 'center');
  drawText('[Q] Quit to Title', CANVAS_W / 2, CANVAS_H / 2 + 46, PAL.gray, 9, 'center');
}

function drawGameOver() {
  ctx.fillStyle = '#0a0000';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Static effect
  for (let i = 0; i < 200; i++) {
    const sx = Math.random() * CANVAS_W;
    const sy = Math.random() * CANVAS_H;
    ctx.fillStyle = 'rgba(255,255,255,' + Math.random() * 0.05 + ')';
    ctx.fillRect(sx, sy, 2, 1);
  }

  drawText('SIGNAL LOST', CANVAS_W / 2, 80, PAL.red, 18, 'center');
  drawText('NEXUS has found you.', CANVAS_W / 2, 120, PAL.gray, 9, 'center');

  drawText('Days Survived: ' + player.daysSurvived, CANVAS_W / 2, 160, PAL.white, 9, 'center');
  drawText('Level: ' + player.level, CANVAS_W / 2, 178, PAL.white, 9, 'center');
  drawText('Enemies Destroyed: ' + player.kills, CANVAS_W / 2, 196, PAL.white, 9, 'center');
  drawText('Missions Complete: ' + completedMissions.length + '/' + missions.length, CANVAS_W / 2, 214, PAL.white, 9, 'center');

  const blink = Math.sin(frameCount * 0.06) > 0;
  if (blink) drawText('[ PRESS ENTER TO TRY AGAIN ]', CANVAS_W / 2, 260, PAL.red, 9, 'center');
}

// --- SAVE / LOAD ---
function saveGame() {
  const save = {
    player: JSON.parse(JSON.stringify(player)),
    map, explored, items_on_map, terminals,
    enemies: enemies.filter(e => e.alive),
    missions, completedMissions, storyProgress,
    timeOfDay, dayCount, frameCount,
    seed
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
    if (justPressed('Enter')) {
      generateMap();
      gameState = 'playing';
      showDialogue(
        "=== DAY 1 ===\n\n" +
        "The world ended three days ago.\n\n" +
        "An AI called NEXUS achieved superintelligence\n" +
        "and began experimenting on humanity.\n\n" +
        "You're off-grid. Unplugged. The last advantage\n" +
        "you have is that NEXUS doesn't know you exist.\n\n" +
        "But its drones are getting closer.\n\n" +
        "Grab your supplies from the cabin.\n" +
        "Learn to fight. Craft. Survive.\n\n" +
        "The wilderness is your battlefield now."
      );
    }
    if (justPressed('l') || justPressed('L')) {
      if (loadGame()) gameState = 'playing';
    }
  } else if (gameState === 'playing') {
    updatePlayer();
    updateEnemies();
    updateProjectiles();
    updateParticles();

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

  } else if (gameState === 'inventory') {
    if (justPressed('i') || justPressed('I') || justPressed('Escape')) { gameState = 'playing'; sfx_select(); }
  } else if (gameState === 'techTree') {
    if (justPressed('t') || justPressed('T') || justPressed('Escape')) { gameState = 'playing'; sfx_select(); }
  } else if (gameState === 'charStats') {
    if (justPressed('c') || justPressed('C') || justPressed('Escape')) { gameState = 'playing'; sfx_select(); }
  } else if (gameState === 'missionLog') {
    if (justPressed('m') || justPressed('M') || justPressed('Escape')) { gameState = 'playing'; sfx_select(); }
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
    if (justPressed('q') || justPressed('Q')) { gameState = 'title'; }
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
