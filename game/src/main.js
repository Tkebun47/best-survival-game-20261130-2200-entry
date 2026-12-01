// Pulau Senja — entry point: canvas, game loop, screens, and the wiring
// between input, player, world, sound and render. Open game/index.html in a
// desktop browser; ?demo=1 watches the autopilot play, ?shot=start|gather|
// night|shelter stages one fixed scene for screenshots.
import { VIEW_HEIGHT, VIEW_WIDTH, WORLD_HEIGHT, WORLD_WIDTH } from './config.js';
import { createSoundBank } from './audio.js';
import { tryCookMeat } from './cooking.js';
import { stepTraps, tryCraftTorch, tryPlaceTrap } from './crafting.js';
import { createInput } from './input.js';
import { createPlayer, movePlayer, stepPlayer, tryAttack, tryBuild, tryEat, tryGather, trySleep } from './player.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN, drawGame } from './render.js';
import { autopilotInput, isKnownShot, stageShot } from './shots.js';
import { stepWeather } from './weather.js';
import { createWorld, isDaytime, nearestWolf, stepWorld } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');
const params = new URLSearchParams(window.location.search);
const seed = Number.parseInt(params.get('seed') ?? '7', 10) || 7;
const demoMode = params.get('demo') === '1';
const shotName = params.get('shot') ?? '';

const input = createInput(canvas);
const sounds = createSoundBank();
let world;
let player;
let screen;
let timeSeconds = 0;
let lastFrame = performance.now();

function resizeCanvas() {
  canvas.width = VIEW_WIDTH;
  canvas.height = VIEW_HEIGHT;
}

function startNewGame() {
  world = createWorld(seed + Math.floor(Math.random() * 1000));
  player = createPlayer(WORLD_WIDTH / 2, WORLD_HEIGHT / 2);
  screen = SCREEN_PLAY;
  statusLine.textContent = 'Pulau Senja: kumpulkan kayu, batu dan buah sebelum malam.';
}

function stageFixedShot() {
  const staged = stageShot(shotName, seed);
  world = staged.world;
  player = staged.player;
  screen = staged.screen;
}

resizeCanvas();
if (isKnownShot(shotName)) {
  stageFixedShot();
} else if (demoMode) {
  startNewGame();
} else {
  world = createWorld(seed);
  player = createPlayer(WORLD_WIDTH / 2, WORLD_HEIGHT / 2);
  screen = SCREEN_TITLE;
}

function describeState() {
  if (screen === SCREEN_TITLE) return 'Pulau Senja: layar judul. Tekan Enter untuk mulai.';
  if (screen === SCREEN_OVER) return `Game over di hari ke-${world.day}. Tekan Enter untuk main lagi.`;
  if (screen === SCREEN_WIN) return 'Kamu bertahan tiga malam di Pulau Senja!';
  return `Hari ke-${world.day}, ${isDaytime(world) ? 'siang' : 'malam'}. Health ${Math.ceil(player.health)}, lapar ${Math.ceil(player.hunger)}. Kayu ${player.inventory.wood}, batu ${player.inventory.stone}, buah ${player.inventory.berry}.`;
}

/** One frame: read input, step the simulation, draw. */
function frame(now) {
  const dt = Math.min((now - lastFrame) / 1000, 0.05);
  lastFrame = now;
  timeSeconds += dt;

  const actions = input.consumeActions();
  if (actions.mute) {
    const muted = sounds.toggleMute();
    statusLine.textContent = muted ? 'Suara dimatikan.' : 'Suara dinyalakan.';
  }
  if (actions.confirm) sounds.unlock();

  if (screen === SCREEN_TITLE) {
    if (actions.confirm || demoMode) startNewGame();
  } else if (screen === SCREEN_OVER || screen === SCREEN_WIN) {
    if (actions.confirm) {
      world = createWorld(seed + Math.floor(Math.random() * 1000));
      player = createPlayer(WORLD_WIDTH / 2, WORLD_HEIGHT / 2);
      screen = SCREEN_TITLE;
    }
  } else if (screen === SCREEN_PLAY) {
    if (demoMode) {
      const auto = autopilotInput(world, player);
      if (auto.gather) tryGather(player, world, sounds);
      if (auto.attack) tryAttack(player, world, sounds);
      if (auto.buildCampfire) tryBuild(player, world, 'campfire', sounds);
      if (auto.buildShelter) tryBuild(player, world, 'shelter', sounds);
      if (auto.craftTorch) tryCraftTorch(player, world, sounds);
      if (auto.placeTrap) tryPlaceTrap(player, world, sounds);
      if (auto.cook) tryCookMeat(player, world, sounds);
      if (auto.eat) tryEat(player, world, sounds);
      if (auto.sleep) trySleep(player, world, sounds);
      movePlayer(player, world, auto, dt);
    } else {
      if (actions.gather) tryGather(player, world, sounds);
      if (actions.attack) tryAttack(player, world, sounds);
      if (actions.buildCampfire) tryBuild(player, world, 'campfire', sounds);
      if (actions.buildShelter) tryBuild(player, world, 'shelter', sounds);
      if (actions.craftTorch) tryCraftTorch(player, world, sounds);
      if (actions.placeTrap) tryPlaceTrap(player, world, sounds);
      if (actions.cook) tryCookMeat(player, world, sounds);
      if (actions.eat) tryEat(player, world, sounds);
      if (actions.sleep) trySleep(player, world, sounds);
      // Mouse: click a nearby resource to gather it, a wolf to attack it.
      const click = input.consumeClick();
      if (click) {
        const cameraX = Math.min(Math.max(player.x - VIEW_WIDTH / 2, 0), WORLD_WIDTH - VIEW_WIDTH);
        const cameraY = Math.min(Math.max(player.y - VIEW_HEIGHT / 2, 0), WORLD_HEIGHT - VIEW_HEIGHT);
        const worldX = click.x + cameraX;
        const worldY = click.y + cameraY;
        const wolf = nearestWolf(world, worldX, worldY, 60);
        if (wolf && Math.hypot(wolf.x - player.x, wolf.y - player.y) < 120) {
          player.facing = wolf.x >= player.x ? 1 : -1;
          tryAttack(player, world, sounds);
        } else if (Math.hypot(worldX - player.x, worldY - player.y) < 130) {
          tryGather(player, world, sounds);
        }
      }
      movePlayer(player, world, input, dt);
    }
    stepPlayer(player, dt);
    stepWorld(world, player, dt, sounds);
    stepWeather(world.weather, world, dt, sounds);
    stepTraps(world, player, dt, sounds);
    if (world.over) screen = SCREEN_OVER;
    if (world.won) screen = SCREEN_WIN;
    if (Math.floor(timeSeconds * 2) !== Math.floor((timeSeconds - dt) * 2)) statusLine.textContent = describeState();
  }

  drawGame(ctx, world, player, screen, timeSeconds);
  requestAnimationFrame(frame);
}

// For play-testing from the console and from automation: the live state.
window.__pulauSenja = {
  get world() {
    return world;
  },
  get player() {
    return player;
  },
  get screen() {
    return screen;
  },
  startNewGame,
};

requestAnimationFrame(frame);
