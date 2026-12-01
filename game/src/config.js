// NEON BREACH tuning: every number and colour the game uses lives here, so the
// rest of the code reads like the rules and this file reads like the balance sheet.
export const W = 1280;
export const H = 720;
export const STEP = 1 / 60;
export const BEST_KEY = 'neon-breach-best';

// The ship the player flies.
export const SHIP = {
  y: 640,
  radius: 14,
  speed: 460,
  fireInterval: 0.15,
  invulnerableSeconds: 1.5,
  lives: 3,
};

// Player bullets: fast, thin, cyan.
export const BULLET = { speed: 780, radius: 4, damage: 1 };

// Enemy kinds. Each one is a different shape, speed and threat, so the player can
// read the screen at a glance: triangles dive, squares shoot, hexagons soak hits.
export const ENEMIES = {
  dart: { // Triangle interceptor: quick, dives straight at the ship.
    radius: 16, hp: 1, score: 100, speed: 210, diveSpeed: 300, fireInterval: 0,
  },
  gunner: { // Square gun turret: slow, strafes sideways, fires aimed shots.
    radius: 20, hp: 2, score: 150, speed: 70, diveSpeed: 0, fireInterval: 2.0,
  },
  carrier: { // Hexagon mothership: armoured, drifts down, sprays a fan of shots.
    radius: 34, hp: 8, score: 400, speed: 42, diveSpeed: 0, fireInterval: 2.8,
  },
};

export const ENEMY_BULLET = { speed: 270, radius: 5 };

// Graze: an enemy bullet that misses the ship by a hair pays for the risk.
export const GRAZE_RADIUS = 34;
export const GRAZE_SCORE = 25;
export const COMBO_STEPS = [0, 4, 10, 20]; // grazes+kills to reach x1, x2, x3, x4
export const COMBO_MULTIPLIERS = [1, 2, 3, 4];

// Pickups dropped by destroyed enemies. Shield blocks one hit, twin guns double
// fire for 10 s, magnet pulls score orbs (and pickups) toward the ship.
export const PICKUPS = {
  shield: { duration: 0, dropChance: 0.10 },
  twin: { duration: 10, dropChance: 0.10 },
  magnet: { duration: 12, dropChance: 0.08 },
};
export const PICKUP_FALL_SPEED = 120;
export const PICKUP_RADIUS = 14;

// Waves: each wave brings more ships, faster, with denser fire, then a 3 s breather
// and a bonus for clearing it.
export const WAVE = {
  breatherSeconds: 3,
  clearBonus: 500,
  // Per wave: how many of each kind spawn, and how fast the spawner ticks.
  plan: (n) => ({
    darts: 4 + n * 2,
    gunners: n >= 2 ? 1 + n : 0,
    carriers: n >= 3 ? Math.floor((n - 1) / 2) : 0,
    spawnInterval: Math.max(0.45, 1.15 - n * 0.07),
    speedScale: 1 + (n - 1) * 0.09,
  }),
};

// Neon palette: dark void, cyan ship, magenta darts, yellow gunners, orange carriers.
export const COLORS = {
  bg: '#05060f',
  grid: '#101736',
  ship: '#37f6ff',
  shipCore: '#e8feff',
  bullet: '#8ff7ff',
  dart: '#ff2e88',
  gunner: '#ffd60a',
  carrier: '#ff7a1a',
  enemyBullet: '#ff4d6d',
  pickupShield: '#4d7cff',
  pickupTwin: '#37f6ff',
  pickupMagnet: '#c86bff',
  text: '#eaf6ff',
  dim: '#7d8db3',
  danger: '#ff3355',
  gold: '#ffd60a',
};
