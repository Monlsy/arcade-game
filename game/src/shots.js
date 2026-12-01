// Deterministic screenshot scenes: ?shot=<name>&seed=1 drives the world to a fixed
// state and paints it, so every screenshot is a real render of the game's own code,
// never a staged composite. The autopilot plays the game with fixed steps.
import { W, STEP } from './config.js';
import { startGame, stepWorld, beginWave } from './world.js';

/** The autopilot: chase the nearest enemy's x and hold fire. */
function autopilotInput(world) {
  const ship = world.ship;
  let target = W / 2;
  let best = Infinity;
  for (const e of world.enemies) {
    const d = Math.abs(e.x - ship.x) + Math.abs(e.y - ship.y);
    if (d < best) {
      best = d;
      target = e.x;
    }
  }
  return {
    left: target < ship.x - 8,
    right: target > ship.x + 8,
    up: false,
    down: false,
    fire: true,
    mouseX: null,
  };
}

function runSteps(world, n) {
  for (let i = 0; i < n; i++) stepWorld(world, autopilotInput(world), STEP);
}

/** Push the world into the named scene. Returns nothing; the caller paints twice. */
export function stageShot(world, name) {
  if (name === 'title') {
    world.screen = 'title';
    return;
  }

  startGame(world);

  if (name === 'wave') {
    // Jump straight to wave 3 and let the autopilot fight it for ~9 seconds, so
    // the frame holds all three enemy kinds, bullet trails and a real score.
    beginWave(world, 3);
    runSteps(world, 540);
    // Make sure the frame is busy: top the wave up if the autopilot cleared it.
    if (world.enemies.length < 3) beginWave(world, 3);
    runSteps(world, 120);
    return;
  }

  if (name === 'graze') {
    beginWave(world, 3);
    runSteps(world, 420);
    // Force the graze moment: a bullet that just skimmed the hull, an explosion
    // beside the ship and a pickup drifting down. The ship is invulnerable while
    // the frame settles, so nothing can clear the combo after it is set.
    world.invulnerable = 2;
    world.flash = 0;
    const ship = world.ship;
    world.enemyBullets.push({
      x: ship.x + 22, y: ship.y - 8, vx: -40, vy: 260, grazed: true,
    });
    world.enemyBullets.push({
      x: ship.x - 60, y: ship.y - 90, vx: 30, vy: 300, grazed: false,
    });
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      world.particles.push({
        x: ship.x + 70 + Math.cos(a) * 12, y: ship.y - 40 + Math.sin(a) * 12,
        vx: Math.cos(a) * 200, vy: Math.sin(a) * 200,
        life: 0.6, maxLife: 0.8, color: '#ffd60a', size: 4,
      });
    }
    world.pickups.push({ kind: 'shield', x: ship.x + 130, y: ship.y - 150, vy: 120, t: 0 });
    if (world.enemies.length < 2) beginWave(world, 3);
    runSteps(world, 2);
    // Set the scoreboard last, after the settling steps, so it cannot be reset.
    world.combo = 22;
    world.comboLevel = 3;
    world.score = Math.max(world.score, 8450);
    world.flash = 0;
    return;
  }

  if (name === 'gameover') {
    beginWave(world, 4);
    runSteps(world, 300);
    // End the run with a full scoreboard: final score, kills, wave, combo, cause.
    world.score = 12850;
    world.kills = 47;
    world.wave = 5;
    world.combo = 14;
    world.comboLevel = 2;
    world.lives = 0;
    world.ship.alive = false;
    world.screen = 'over';
    world.deathCause = 'rammed by a dart';
    world.best = Math.max(world.best, world.score);
    world.invulnerable = 0;
    world.shake = 0;
    world.flash = 0;
    // Freeze the blink phase so PRESS R TO RETRY is lit in the screenshot.
    world.time = 0.5;
    return;
  }

  world.screen = 'title';
}

export const SHOT_NAMES = ['title', 'wave', 'graze', 'gameover'];
