// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer paints
// what is there. The game moves between four screens: title, play, paused and over.
//
// ?seed=N fixes the random pattern. ?shot=title|wave|graze|gameover (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, attachRandom, startGame, stepWorld } from './world.js';
import { EVENT_SHOOT, EVENT_HIT, EVENT_GRAZE, EVENT_KILL, EVENT_PICKUP, EVENT_WAVE, EVENT_OVER, EVENT_SHIELD_BLOCK } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const random = createRandom(seed);
const world = createWorld(random);
attachRandom(world, random);
const renderer = createRenderer(canvas);
const input = createInput(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function writeBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Private mode or no storage: the best score just does not persist.
  }
}

world.best = readBest();

function announce(text) {
  status.textContent = text;
}

/** Play the queued world events through the synth, then clear the queue. */
function drainEvents() {
  for (const e of world.events) {
    if (e.type === EVENT_SHOOT) audio.shoot();
    else if (e.type === EVENT_HIT) audio.hit();
    else if (e.type === EVENT_GRAZE) audio.graze();
    else if (e.type === EVENT_KILL) audio.kill();
    else if (e.type === EVENT_PICKUP) audio.pickup();
    else if (e.type === EVENT_WAVE) audio.wave();
    else if (e.type === EVENT_OVER) audio.over();
    else if (e.type === EVENT_SHIELD_BLOCK) audio.shieldBlock();
  }
  world.events.length = 0;
}

function frame(now) {
  const dt = Math.min(MAX_FRAME, (now - frame.last) / 1000 || 0);
  frame.last = now;

  if (world.screen === SCREEN_TITLE) {
    if (input.actionPressed(ACTION_CONFIRM)) {
      audio.unlock();
      startGame(world);
      announce('Wave 1. Fly with arrows or mouse, fire with Space.');
    }
  } else if (world.screen === SCREEN_PLAY) {
    if (input.actionPressed(ACTION_PAUSE)) {
      world.screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  } else if (world.screen === SCREEN_PAUSED) {
    if (input.actionPressed(ACTION_PAUSE)) {
      world.screen = SCREEN_PLAY;
      announce('Resumed.');
    } else if (input.actionPressed(ACTION_RESTART)) {
      startGame(world);
    }
  } else if (world.screen === SCREEN_OVER) {
    if (input.actionPressed(ACTION_RESTART) || input.actionPressed(ACTION_CONFIRM)) {
      audio.unlock();
      startGame(world);
    }
  }

  // Fixed-step the world while playing; the title screen still animates.
  if (world.screen === SCREEN_PLAY) {
    let acc = frame.acc + dt;
    while (acc >= STEP) {
      stepWorld(world, input.state, STEP);
      acc -= STEP;
    }
    frame.acc = acc;
  } else {
    world.time += dt;
    for (const s of world.stars) {
      s.y += s.depth * 24 * dt;
      if (s.y > 720) { s.y = -2; s.x = random.range(0, 1280); }
    }
  }

  if (world.screen === SCREEN_OVER && world.best < world.score) {
    world.best = world.score;
    writeBest(world.best);
  }

  drainEvents();
  renderer.draw(world);
  input.endFrame();
  requestAnimationFrame(frame);
}
frame.last = performance.now();
frame.acc = 0;

if (shot) {
  // A staged scene: paint it twice, then signal the screenshot.
  stageShot(world, shot);
  renderer.draw(world);
  renderer.draw(world);
  window.__shotReady = true;
} else {
  requestAnimationFrame(frame);
}
