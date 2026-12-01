// The renderer: neon wireframe sprites, a parallax starfield, particles, and the
// HUD. It only paints what the world holds; it never changes the game.
import { W, H, COLORS, SHIP, ENEMIES, WAVE, COMBO_MULTIPLIERS } from './config.js';
import { multiplier } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cw = window.innerWidth;
    const ch = window.innerHeight;
    canvas.width = Math.floor(cw * dpr);
    canvas.height = Math.floor(ch * dpr);
    scale = Math.min(canvas.width / W, canvas.height / H);
    offsetX = (canvas.width - W * scale) / 2;
    offsetY = (canvas.height - H * scale) / 2;
  }
  window.addEventListener('resize', resize);
  resize();

  function drawGlowCircle(x, y, r, color, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawShip(ship, world, t) {
    const blink = world.invulnerable > 0 && Math.floor(t * 12) % 2 === 0;
    ctx.save();
    ctx.translate(ship.x, ship.y);
    if (blink) ctx.globalAlpha = 0.35;
    // Engine flame.
    const flame = 10 + Math.sin(t * 30) * 4;
    ctx.strokeStyle = COLORS.gold;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, 12);
    ctx.lineTo(0, 12 + flame);
    ctx.lineTo(6, 12);
    ctx.stroke();
    // Hull: a sharp arrowhead.
    ctx.strokeStyle = COLORS.ship;
    ctx.fillStyle = 'rgba(55,246,255,0.18)';
    ctx.lineWidth = 2.5;
    ctx.shadowColor = COLORS.ship;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(13, 12);
    ctx.lineTo(0, 6);
    ctx.lineTo(-13, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = COLORS.shipCore;
    ctx.beginPath();
    ctx.arc(0, -2, 3.5, 0, Math.PI * 2);
    ctx.fill();
    // Shield ring.
    if (world.shield) {
      ctx.strokeStyle = COLORS.pickupShield;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 24 + Math.sin(t * 4) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawEnemy(e, t) {
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.lineWidth = 2.5;
    if (e.kind === 'dart') {
      const angle = e.diving ? Math.atan2(e.vy, e.vx) + Math.PI / 2 : Math.PI;
      ctx.rotate(angle);
      ctx.strokeStyle = COLORS.dart;
      ctx.fillStyle = 'rgba(255,46,136,0.15)';
      ctx.shadowColor = COLORS.dart;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(0, 16);
      ctx.lineTo(13, -11);
      ctx.lineTo(0, -5);
      ctx.lineTo(-13, -11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (e.kind === 'gunner') {
      ctx.rotate(Math.sin(e.t * 1.5 + e.seed) * 0.12);
      ctx.strokeStyle = COLORS.gunner;
      ctx.fillStyle = 'rgba(255,214,10,0.15)';
      ctx.shadowColor = COLORS.gunner;
      ctx.shadowBlur = 12;
      ctx.strokeRect(-15, -15, 30, 30);
      ctx.fillRect(-15, -15, 30, 30);
      ctx.beginPath();
      ctx.moveTo(-15, -15);
      ctx.lineTo(15, 15);
      ctx.moveTo(15, -15);
      ctx.lineTo(-15, 15);
      ctx.stroke();
      ctx.fillStyle = COLORS.gunner;
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.rotate(e.t * 0.4);
      ctx.strokeStyle = COLORS.carrier;
      ctx.fillStyle = 'rgba(255,122,26,0.15)';
      ctx.shadowColor = COLORS.carrier;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const px = Math.cos(a) * 32;
        const py = Math.sin(a) * 32;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Armour ring shows remaining health.
      ctx.strokeStyle = COLORS.text;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2 * (e.hp / ENEMIES.carrier.hp));
      ctx.stroke();
      ctx.fillStyle = COLORS.carrier;
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawPickup(p, t) {
    const bob = Math.sin(t * 5 + p.x) * 3;
    ctx.save();
    ctx.translate(p.x, p.y + bob);
    const color = p.kind === 'shield' ? COLORS.pickupShield : p.kind === 'twin' ? COLORS.pickupTwin : COLORS.pickupMagnet;
    ctx.strokeStyle = color;
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 2;
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = color;
    ctx.font = 'bold 15px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.kind === 'shield' ? 'S' : p.kind === 'twin' ? '2' : 'M', 0, 1);
    ctx.restore();
  }

  function drawHeart(x, y, filled) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(0.9, 0.9);
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.bezierCurveTo(-11, -4, -6, -12, 0, -5);
    ctx.bezierCurveTo(6, -12, 11, -4, 0, 6);
    ctx.closePath();
    if (filled) {
      ctx.fillStyle = '#ff2e63';
      ctx.shadowColor = '#ff2e63';
      ctx.shadowBlur = 10;
      ctx.fill();
    } else {
      ctx.strokeStyle = COLORS.dim;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawHud(world) {
    // Score, top centre, big.
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 44px monospace';
    ctx.shadowColor = COLORS.ship;
    ctx.shadowBlur = 12;
    ctx.fillText(String(world.score).padStart(6, '0'), W / 2, 14);
    ctx.shadowBlur = 0;
    const mult = multiplier(world);
    ctx.font = 'bold 20px monospace';
    ctx.fillStyle = mult > 1 ? COLORS.gold : COLORS.dim;
    ctx.fillText(mult > 1 ? `COMBO x${mult}  (${world.combo})` : 'COMBO x1', W / 2, 64);

    // Lives, top left, as hearts.
    ctx.textAlign = 'left';
    ctx.font = 'bold 15px monospace';
    ctx.fillStyle = COLORS.dim;
    ctx.fillText('LIVES', 28, 20);
    for (let i = 0; i < SHIP.lives; i++) drawHeart(44 + i * 34, 52, i < world.lives);
    if (world.shield) {
      ctx.fillStyle = COLORS.pickupShield;
      ctx.fillText('SHIELD', 28, 76);
    }

    // Wave, top right.
    ctx.textAlign = 'right';
    ctx.font = 'bold 30px monospace';
    ctx.fillStyle = COLORS.text;
    ctx.fillText(`WAVE ${world.wave}`, W - 28, 16);
    ctx.font = 'bold 15px monospace';
    ctx.fillStyle = COLORS.dim;
    ctx.fillText(`KILLS ${world.kills}`, W - 28, 56);
    if (world.waveState === 'breather') {
      ctx.textAlign = 'center';
      ctx.font = 'bold 26px monospace';
      ctx.fillStyle = COLORS.gold;
      ctx.fillText(`WAVE ${world.wave} CLEAR  +${WAVE.clearBonus}   NEXT IN ${Math.ceil(world.waveTimer)}`, W / 2, 120);
    }

    // Pickup timers, bottom left.
    ctx.textAlign = 'left';
    ctx.font = 'bold 15px monospace';
    let py = H - 30;
    if (world.twinTimer > 0) {
      ctx.fillStyle = COLORS.pickupTwin;
      ctx.fillText(`TWIN GUNS ${Math.ceil(world.twinTimer)}s`, 28, py);
      py -= 22;
    }
    if (world.magnetTimer > 0) {
      ctx.fillStyle = COLORS.pickupMagnet;
      ctx.fillText(`MAGNET ${Math.ceil(world.magnetTimer)}s`, 28, py);
      py -= 22;
    }
    // Pause hint, bottom right, clear of the pickup timers.
    ctx.textAlign = 'right';
    ctx.fillStyle = COLORS.dim;
    ctx.fillText('P pause', W - 28, H - 30);
  }

  function drawTitle(world) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 92px monospace';
    ctx.shadowColor = COLORS.dart;
    ctx.shadowBlur = 28;
    ctx.fillText('NEON BREACH', W / 2, 190);
    ctx.shadowBlur = 0;
    ctx.font = 'bold 22px monospace';
    ctx.fillStyle = COLORS.ship;
    ctx.fillText('— A NEON ARCADE SHOOTER —', W / 2, 252);
    ctx.font = '19px monospace';
    ctx.fillStyle = COLORS.dim;
    ctx.fillText('ARROWS / A D to fly   •   MOUSE to steer   •   SPACE / CLICK to fire', W / 2, 470);
    ctx.fillText('Graze enemy fire to build your combo — risk pays.  P pauses.', W / 2, 500);
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 24px monospace';
    if (Math.floor(world.time * 1.6) % 2 === 0) ctx.fillText('PRESS ENTER TO LAUNCH', W / 2, 560);
    if (world.best > 0) {
      ctx.fillStyle = COLORS.text;
      ctx.font = 'bold 20px monospace';
      ctx.fillText(`BEST  ${String(world.best).padStart(6, '0')}`, W / 2, 610);
    }
    // Decorative enemy silhouettes.
    const kinds = ['dart', 'gunner', 'carrier'];
    for (let i = 0; i < 9; i++) {
      const e = { kind: kinds[i % 3], x: 240 + i * 100, y: 340 + Math.sin(i * 1.3) * 14, t: world.time, seed: i, diving: false, vx: 0, vy: 0, hp: ENEMIES[kinds[i % 3]].hp };
      drawEnemy(e, world.time);
    }
  }

  function drawPaused(world) {
    ctx.fillStyle = 'rgba(5,6,15,0.72)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 64px monospace';
    ctx.fillText('PAUSED', W / 2, H / 2 - 30);
    ctx.font = '20px monospace';
    ctx.fillStyle = COLORS.dim;
    ctx.fillText('P to resume   •   R to restart', W / 2, H / 2 + 30);
    void world;
  }

  function drawOver(world) {
    ctx.fillStyle = 'rgba(5,6,15,0.78)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = COLORS.danger;
    ctx.font = 'bold 76px monospace';
    ctx.shadowColor = COLORS.danger;
    ctx.shadowBlur = 24;
    ctx.fillText('GAME OVER', W / 2, 150);
    ctx.shadowBlur = 0;
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 52px monospace';
    ctx.fillText(String(world.score).padStart(6, '0'), W / 2, 250);
    ctx.font = '20px monospace';
    ctx.fillStyle = COLORS.dim;
    ctx.fillText('FINAL SCORE', W / 2, 212);
    const rows = [
      `KILLS  ${world.kills}`,
      `WAVE REACHED  ${world.wave}`,
      `BEST COMBO  x${COMBO_MULTIPLIERS[world.comboLevel]}  (${world.combo})`,
      `BEST  ${String(world.best).padStart(6, '0')}`,
    ];
    rows.forEach((row, i) => {
      ctx.fillStyle = COLORS.text;
      ctx.font = 'bold 24px monospace';
      ctx.fillText(row, W / 2, 320 + i * 40);
    });
    ctx.fillStyle = COLORS.danger;
    ctx.font = '19px monospace';
    ctx.fillText(`Last hit: ${world.deathCause || 'overwhelmed'}`, W / 2, 500);
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 24px monospace';
    if (Math.floor(world.time * 1.6) % 2 === 0) ctx.fillText('PRESS R TO RETRY', W / 2, 560);
  }

  function draw(world) {
    const t = world.time;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
    const shakeX = world.shake > 0 ? (Math.random() - 0.5) * world.shake : 0;
    const shakeY = world.shake > 0 ? (Math.random() - 0.5) * world.shake : 0;
    ctx.save();
    ctx.translate(shakeX, shakeY);

    // Starfield with parallax depth.
    for (const s of world.stars) {
      ctx.globalAlpha = 0.35 + s.depth * 0.6;
      ctx.fillStyle = s.depth > 0.7 ? '#cfe9ff' : '#5d6f9e';
      ctx.fillRect(s.x, s.y, s.size, s.size);
    }
    ctx.globalAlpha = 1;

    // Faint grid floor.
    ctx.strokeStyle = COLORS.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 80) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
    }
    for (let y = 0; y <= H; y += 80) {
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
    }
    ctx.stroke();

    if (world.screen === SCREEN_TITLE) {
      drawTitle(world);
    } else {
      for (const p of world.pickups) drawPickup(p, t);
      for (const e of world.enemies) drawEnemy(e, t);
      for (const b of world.bullets) {
        drawGlowCircle(b.x, b.y, 7, COLORS.bullet, 0.5);
        ctx.fillStyle = COLORS.bullet;
        ctx.fillRect(b.x - 2, b.y - 12, 4, 16);
      }
      for (const b of world.enemyBullets) {
        drawGlowCircle(b.x, b.y, 9, COLORS.enemyBullet, 0.55);
        ctx.fillStyle = '#ffd7de';
        ctx.beginPath();
        ctx.arc(b.x, b.y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const p of world.particles) {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
      ctx.globalAlpha = 1;
      if (world.ship.alive) drawShip(world.ship, world, t);
      drawHud(world);
      if (world.screen === SCREEN_PAUSED) drawPaused(world);
      if (world.screen === SCREEN_OVER) drawOver(world);
    }

    ctx.restore();
    // Red edge flash on a hit.
    if (world.flash > 0) {
      ctx.strokeStyle = `rgba(255,51,85,${Math.min(1, world.flash * 2)})`;
      ctx.lineWidth = 18;
      ctx.strokeRect(0, 0, W, H);
    }
  }

  return { draw, resize };
}
