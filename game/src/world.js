// The world: the ship, the enemy waves, the bullets, the pickups and the score.
// One fixed 1/60 s step at a time; nothing here touches the screen or the speaker.
import {
  W, H, STEP, SHIP, BULLET, ENEMIES, ENEMY_BULLET, GRAZE_RADIUS, GRAZE_SCORE,
  COMBO_STEPS, COMBO_MULTIPLIERS, PICKUPS, PICKUP_FALL_SPEED, PICKUP_RADIUS, WAVE,
} from './config.js';

export const EVENT_SHOOT = 'shoot';
export const EVENT_HIT = 'hit';
export const EVENT_GRAZE = 'graze';
export const EVENT_KILL = 'kill';
export const EVENT_PICKUP = 'pickup';
export const EVENT_WAVE = 'wave';
export const EVENT_OVER = 'over';
export const EVENT_SHIELD_BLOCK = 'shield-block';

export function createWorld(random) {
  const world = {
    screen: 'title', // title | play | paused | over
    time: 0,
    ship: { x: W / 2, y: SHIP.y, vx: 0, alive: true },
    bullets: [],       // player shots, travelling up
    enemyBullets: [],  // enemy shots, travelling down
    enemies: [],
    particles: [],
    pickups: [],
    stars: [],
    score: 0,
    combo: 0,          // grazes + kills since the last hit
    comboLevel: 0,     // 0..3 -> multiplier x1..x4
    kills: 0,
    wave: 1,
    waveState: 'fight', // fight | breather
    waveTimer: 0,
    spawnQueue: [],
    spawnTimer: 0,
    lives: SHIP.lives,
    invulnerable: 0,
    shield: false,
    twinTimer: 0,
    magnetTimer: 0,
    shake: 0,
    flash: 0,
    deathCause: '',
    best: 0,
    grazeStreak: 0,
    events: [],
  };

  for (let i = 0; i < 90; i++) {
    world.stars.push({
      x: random.range(0, W), y: random.range(0, H),
      depth: random.range(0.2, 1), size: random.range(1, 2.4),
    });
  }
  return world;
}

function emit(world, type, data) {
  world.events.push({ type, ...data });
}

export function multiplier(world) {
  return COMBO_MULTIPLIERS[world.comboLevel];
}

function recomputeCombo(world) {
  let level = 0;
  for (let i = 0; i < COMBO_STEPS.length; i++) {
    if (world.combo >= COMBO_STEPS[i]) level = i;
  }
  world.comboLevel = level;
}

function addScore(world, base) {
  world.score += base * multiplier(world);
}

export function startGame(world) {
  const keepBest = world.best;
  const rnd = world.__random;
  const fresh = createWorld(rnd);
  Object.assign(world, fresh);
  world.best = keepBest;
  world.screen = 'play';
  world.__random = rnd;
  beginWave(world, 1);
}

// The world keeps its random source on itself so startGame can rebuild cleanly.
export function attachRandom(world, random) {
  world.__random = random;
}

/** Start wave n: fill the spawn queue from the wave plan. Exported for shot staging. */
export function beginWave(world, n) {
  const plan = WAVE.plan(n);
  world.wave = n;
  world.waveState = 'fight';
  world.spawnQueue = [];
  for (let i = 0; i < plan.darts; i++) world.spawnQueue.push('dart');
  for (let i = 0; i < plan.gunners; i++) world.spawnQueue.push('gunner');
  for (let i = 0; i < plan.carriers; i++) world.spawnQueue.push('carrier');
  // Shuffle the queue so the mix is not a neat parade.
  const rnd = world.__random;
  for (let i = world.spawnQueue.length - 1; i > 0; i--) {
    const j = Math.floor(rnd.next() * (i + 1));
    [world.spawnQueue[i], world.spawnQueue[j]] = [world.spawnQueue[j], world.spawnQueue[i]];
  }
  world.spawnTimer = 0.4;
  world.spawnInterval = plan.spawnInterval;
  world.speedScale = plan.speedScale;
  emit(world, EVENT_WAVE, { wave: n });
}

function spawnEnemy(world, kind) {
  const def = ENEMIES[kind];
  const rnd = world.__random;
  const enemy = {
    kind,
    x: rnd.range(60, W - 60),
    y: -40,
    vx: kind === 'gunner' ? (rnd.next() < 0.5 ? -1 : 1) * def.speed : 0,
    vy: def.speed * world.speedScale,
    hp: def.hp,
    radius: def.radius,
    score: def.score,
    fireTimer: rnd.range(0.8, def.fireInterval || 1),
    diveTimer: kind === 'dart' ? rnd.range(1.2, 2.6) : 0,
    diving: false,
    t: 0,
    seed: rnd.next() * Math.PI * 2,
  };
  world.enemies.push(enemy);
}

function spawnParticles(world, x, y, color, count, speed) {
  for (let i = 0; i < count; i++) {
    const a = world.__random.range(0, Math.PI * 2);
    const s = world.__random.range(speed * 0.3, speed);
    world.particles.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
      life: world.__random.range(0.3, 0.8), maxLife: 0.8, color,
      size: world.__random.range(2, 5),
    });
  }
}

function fireShip(world) {
  const ship = world.ship;
  const offsets = world.twinTimer > 0 ? [-10, 10] : [0];
  for (const dx of offsets) {
    world.bullets.push({ x: ship.x + dx, y: ship.y - 20, vx: 0, vy: -BULLET.speed });
  }
  emit(world, EVENT_SHOOT);
}

function fireEnemy(world, enemy) {
  const def = ENEMIES[enemy.kind];
  const ship = world.ship;
  if (enemy.kind === 'carrier') {
    for (const angle of [-0.45, -0.15, 0.15, 0.45]) {
      world.enemyBullets.push({
        x: enemy.x, y: enemy.y + enemy.radius,
        vx: Math.sin(angle) * ENEMY_BULLET.speed,
        vy: Math.cos(angle) * ENEMY_BULLET.speed,
        grazed: false,
      });
    }
  } else {
    const dx = ship.x - enemy.x;
    const dy = ship.y - enemy.y;
    const d = Math.hypot(dx, dy) || 1;
    world.enemyBullets.push({
      x: enemy.x, y: enemy.y + enemy.radius,
      vx: (dx / d) * ENEMY_BULLET.speed,
      vy: (dy / d) * ENEMY_BULLET.speed,
      grazed: false,
    });
  }
  void def;
}

function dropPickup(world, x, y) {
  const rnd = world.__random;
  const roll = rnd.next();
  let kind = null;
  if (roll < PICKUPS.shield.dropChance) kind = 'shield';
  else if (roll < PICKUPS.shield.dropChance + PICKUPS.twin.dropChance) kind = 'twin';
  else if (roll < PICKUPS.shield.dropChance + PICKUPS.twin.dropChance + PICKUPS.magnet.dropChance) kind = 'magnet';
  if (kind) world.pickups.push({ kind, x, y, vy: PICKUP_FALL_SPEED, t: 0 });
}

function killEnemy(world, enemy) {
  world.kills++;
  world.combo++;
  recomputeCombo(world);
  addScore(world, enemy.score);
  spawnParticles(world, enemy.x, enemy.y, enemy.kind === 'dart' ? '#ff2e88' : enemy.kind === 'gunner' ? '#ffd60a' : '#ff7a1a', 22, 320);
  dropPickup(world, enemy.x, enemy.y);
  emit(world, EVENT_KILL, { kind: enemy.kind });
}

function hurtShip(world, cause) {
  if (world.invulnerable > 0 || !world.ship.alive) return;
  if (world.shield) {
    world.shield = false;
    world.invulnerable = 1;
    world.shake = 10;
    world.flash = 0.25;
    emit(world, EVENT_SHIELD_BLOCK);
    return;
  }
  world.lives--;
  world.combo = 0;
  world.comboLevel = 0;
  world.grazeStreak = 0;
  world.invulnerable = SHIP.invulnerableSeconds;
  world.shake = 16;
  world.flash = 0.45;
  world.deathCause = cause;
  spawnParticles(world, world.ship.x, world.ship.y, '#37f6ff', 26, 380);
  emit(world, EVENT_HIT, { cause });
  if (world.lives <= 0) {
    world.ship.alive = false;
    world.screen = 'over';
    world.best = Math.max(world.best, world.score);
    spawnParticles(world, world.ship.x, world.ship.y, '#ffffff', 60, 520);
    emit(world, EVENT_OVER, { score: world.score });
  }
}

/** Advance the world one fixed step. `input` is the input state; `firing` is held fire. */
export function stepWorld(world, input, dt = STEP) {
  world.time += dt;
  for (const s of world.stars) {
    s.y += s.depth * 24 * dt;
    if (s.y > H) { s.y = -2; s.x = world.__random.range(0, W); }
  }
  for (const p of world.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.98;
    p.vy *= 0.98;
    p.life -= dt;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 40);
  if (world.flash > 0) world.flash = Math.max(0, world.flash - dt);
  if (world.screen !== 'play') return;

  const ship = world.ship;
  if (world.invulnerable > 0) world.invulnerable -= dt;
  if (world.twinTimer > 0) world.twinTimer -= dt;
  if (world.magnetTimer > 0) world.magnetTimer -= dt;

  // Steering: keys move the ship; the mouse pulls it toward the pointer.
  const accel = SHIP.speed;
  if (input.left) ship.x -= accel * dt;
  if (input.right) ship.x += accel * dt;
  if (input.up) ship.y -= accel * 0.7 * dt;
  if (input.down) ship.y += accel * 0.7 * dt;
  if (input.mouseX != null && !input.left && !input.right) {
    const dx = input.mouseX - ship.x;
    ship.x += Math.max(-accel * dt, Math.min(accel * dt, dx * 10 * dt));
  }
  ship.x = Math.max(24, Math.min(W - 24, ship.x));
  ship.y = Math.max(H - 220, Math.min(H - 40, ship.y));

  // Firing.
  world.fireTimer = (world.fireTimer ?? 0) - dt;
  if (input.fire && world.fireTimer <= 0) {
    fireShip(world);
    world.fireTimer = SHIP.fireInterval;
  }

  // Spawning.
  if (world.waveState === 'fight' && world.spawnQueue.length > 0) {
    world.spawnTimer -= dt;
    if (world.spawnTimer <= 0) {
      spawnEnemy(world, world.spawnQueue.shift());
      world.spawnTimer = world.spawnInterval;
    }
  }

  // Enemies move and shoot.
  for (const e of world.enemies) {
    e.t += dt;
    if (e.kind === 'dart') {
      e.diveTimer -= dt;
      if (e.diveTimer <= 0 && !e.diving) {
        e.diving = true;
        const dx = ship.x - e.x;
        const dy = ship.y - e.y;
        const d = Math.hypot(dx, dy) || 1;
        e.vx = (dx / d) * ENEMIES.dart.diveSpeed;
        e.vy = (dy / d) * ENEMIES.dart.diveSpeed;
      }
      if (!e.diving) {
        e.y += e.vy * dt;
        e.x += Math.sin(e.t * 2 + e.seed) * 40 * dt;
      } else {
        e.x += e.vx * dt;
        e.y += e.vy * dt;
      }
    } else if (e.kind === 'gunner') {
      e.y += e.vy * 0.6 * dt;
      e.x += e.vx * dt;
      if (e.x < 40 || e.x > W - 40) e.vx *= -1;
      e.fireTimer -= dt;
      if (e.fireTimer <= 0 && e.y > 0 && e.y < H * 0.6) {
        fireEnemy(world, e);
        e.fireTimer = ENEMIES.gunner.fireInterval;
      }
    } else {
      e.y += e.vy * dt;
      e.x += Math.sin(e.t * 0.8 + e.seed) * 30 * dt;
      e.fireTimer -= dt;
      if (e.fireTimer <= 0 && e.y > 0) {
        fireEnemy(world, e);
        e.fireTimer = ENEMIES.carrier.fireInterval;
      }
    }
  }
  world.enemies = world.enemies.filter((e) => e.y < H + 80 && e.y > -120 && e.x > -80 && e.x < W + 80);

  // Player bullets.
  for (const b of world.bullets) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
  }
  world.bullets = world.bullets.filter((b) => b.y > -20);

  // Enemy bullets.
  for (const b of world.enemyBullets) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
  }
  world.enemyBullets = world.enemyBullets.filter((b) => b.y < H + 20 && b.x > -20 && b.x < W + 20);

  // Player bullets vs enemies.
  for (const b of world.bullets) {
    for (const e of world.enemies) {
      if (e.hp <= 0) continue;
      const d = Math.hypot(b.x - e.x, b.y - e.y);
      if (d < e.radius + BULLET.radius) {
        b.y = -9999;
        e.hp -= BULLET.damage;
        spawnParticles(world, b.x, b.y, '#8ff7ff', 4, 160);
        if (e.hp <= 0) killEnemy(world, e);
        break;
      }
    }
  }
  world.bullets = world.bullets.filter((b) => b.y > -20);
  world.enemies = world.enemies.filter((e) => e.hp > 0);

  // Enemy bullets vs ship: graze pays, a hit hurts.
  if (ship.alive) {
    for (const b of world.enemyBullets) {
      const d = Math.hypot(b.x - ship.x, b.y - ship.y);
      if (!b.grazed && d < GRAZE_RADIUS && d >= SHIP.radius + ENEMY_BULLET.radius) {
        b.grazed = true;
        world.combo++;
        world.grazeStreak++;
        recomputeCombo(world);
        addScore(world, GRAZE_SCORE);
        spawnParticles(world, ship.x, ship.y, '#ffd60a', 6, 200);
        emit(world, EVENT_GRAZE, { combo: world.combo });
      }
      if (d < SHIP.radius + ENEMY_BULLET.radius) {
        b.y = H + 999;
        hurtShip(world, 'enemy fire');
      }
    }
    world.enemyBullets = world.enemyBullets.filter((b) => b.y < H + 20);
  }

  // Enemies ramming the ship.
  if (ship.alive) {
    for (const e of world.enemies) {
      const d = Math.hypot(e.x - ship.x, e.y - ship.y);
      if (d < e.radius + SHIP.radius - 4) {
        e.hp = 0;
        spawnParticles(world, e.x, e.y, '#ff3355', 20, 300);
        hurtShip(world, e.kind === 'dart' ? 'rammed by a dart' : `rammed by a ${e.kind}`);
      }
    }
    world.enemies = world.enemies.filter((e) => e.hp > 0);
  }

  // Pickups fall, drift toward the ship under magnet, and are collected on touch.
  for (const p of world.pickups) {
    p.t += dt;
    p.y += p.vy * dt;
    if (world.magnetTimer > 0 && ship.alive) {
      const dx = ship.x - p.x;
      const dy = ship.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      p.x += (dx / d) * 320 * dt;
      p.y += (dy / d) * 320 * dt;
    }
    if (ship.alive && Math.hypot(p.x - ship.x, p.y - ship.y) < PICKUP_RADIUS + SHIP.radius) {
      p.y = H + 999;
      if (p.kind === 'shield') world.shield = true;
      if (p.kind === 'twin') world.twinTimer = PICKUPS.twin.duration;
      if (p.kind === 'magnet') world.magnetTimer = PICKUPS.magnet.duration;
      addScore(world, 50);
      emit(world, EVENT_PICKUP, { kind: p.kind });
    }
  }
  world.pickups = world.pickups.filter((p) => p.y < H + 20);

  // Wave cleared: breather, bonus, then the next wave.
  if (world.waveState === 'fight' && world.spawnQueue.length === 0 && world.enemies.length === 0) {
    world.waveState = 'breather';
    world.waveTimer = WAVE.breatherSeconds;
    addScore(world, WAVE.clearBonus);
  }
  if (world.waveState === 'breather') {
    world.waveTimer -= dt;
    if (world.waveTimer <= 0) beginWave(world, world.wave + 1);
  }
}
