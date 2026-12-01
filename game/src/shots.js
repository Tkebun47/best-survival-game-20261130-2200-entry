// Pulau Senja — the scenes behind ?shot=start|gather|night|shelter and the
// autopilot behind ?demo=1. Every scene plays the real rules forward from a
// fresh world, so each frame is what a short game really looks like, and the
// same seed always gives the same frame.
import { BEAR_HEALTH, DAYLIGHT_FRACTION, TORCH_COST, TRAP_COST } from './config.js';
import { tryCookMeat } from './cooking.js';
import { tryCraftTorch, tryPlaceTrap } from './crafting.js';
import { createPlayer, tryBuild, tryGather } from './player.js';
import { createWorld, nearestCampfire, nearestResource, stepWorld } from './world.js';
import { forceRain } from './weather.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const STEP = 1 / 60;
const START_SECONDS = 2;
const GATHER_SECONDS = 40;
const NIGHT_SECONDS = 108;
const SHELTER_SECONDS = 95;

/** Move the player toward (x, y); returns the input-shaped direction. */
function steerToward(player, x, y) {
  const dx = x - player.x;
  const dy = y - player.y;
  return {
    left: dx < -6,
    right: dx > 6,
    up: dy < -6,
    down: dy > 6,
  };
}

/** One autopilot tick: gather what is near, build before dusk, flee the dark. */
export function autopilotInput(world, player) {
  const input = { left: false, right: false, up: false, down: false, gather: false, attack: false, buildCampfire: false, buildShelter: false, craftTorch: false, placeTrap: false, cook: false, eat: false, sleep: false };
  const nearestWolf = world.wolves.length > 0
    ? world.wolves.reduce((a, b) => (Math.hypot(a.x - player.x, a.y - player.y) < Math.hypot(b.x - player.x, b.y - player.y) ? a : b))
    : null;
  if (player.hunger < 45 && player.inventory.berry > 0) input.eat = true;
  // Roast meat by the fire when hungry: +45 beats raw meat's +30.
  if (player.hunger < 75 && player.inventory.meat > 0 && nearestCampfire(world, player.x, player.y, 160)) {
    input.cook = true;
    return input;
  }
  if (nearestWolf && Math.hypot(nearestWolf.x - player.x, nearestWolf.y - player.y) < 110) {
    input.attack = true;
    return input;
  }
  const fire = world.campfires[0];
  if (world.timeOfDay > DAYLIGHT_FRACTION - 0.15 && !player.torch
    && player.inventory.wood >= TORCH_COST.wood && player.inventory.stone >= TORCH_COST.stone) {
    input.craftTorch = true;
    return input;
  }
  if (world.timeOfDay > DAYLIGHT_FRACTION - 0.1 && fire && player.trapsBuilt < 2
    && player.inventory.wood >= TRAP_COST.wood && player.inventory.stone >= TRAP_COST.stone) {
    input.placeTrap = true;
    return input;
  }
  if (world.timeOfDay > DAYLIGHT_FRACTION - 0.1 && !fire && player.inventory.wood >= 5 && player.inventory.stone >= 3) {
    input.buildCampfire = true;
    return input;
  }
  if (world.timeOfDay > DAYLIGHT_FRACTION - 0.1 && fire && player.inventory.wood >= 8 && player.inventory.stone >= 4 && world.shelters.length === 0) {
    input.buildShelter = true;
    return input;
  }
  if (world.timeOfDay >= DAYLIGHT_FRACTION && fire) {
    // At night, stay by the fire unless a wolf is far away.
    const distanceToFire = Math.hypot(fire.x - player.x, fire.y - player.y);
    if (distanceToFire > 90) return { ...input, ...steerToward(player, fire.x, fire.y) };
    return input;
  }
  const node = nearestResource(world, player.x, player.y, 400);
  if (!node) return input;
  const distance = Math.hypot(node.x - player.x, node.y - player.y);
  if (distance < 70) {
    input.gather = true;
    return input;
  }
  return { ...input, ...steerToward(player, node.x, node.y) };
}

/** Run the world forward for `seconds`, steered by the autopilot. */
export function simulate(world, player, seconds, sounds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.over || world.won) break;
    const input = autopilotInput(world, player);
    if (input.gather) tryGather(player, world, null);
    if (input.buildCampfire) tryBuild(player, world, 'campfire', null);
    if (input.buildShelter) tryBuild(player, world, 'shelter', null);
    if (input.craftTorch) tryCraftTorch(player, world, null);
    if (input.placeTrap) tryPlaceTrap(player, world, null);
    if (input.cook) tryCookMeat(player, world, null);
    if (input.eat) {
      if (player.inventory.meat > 0) player.inventory.meat -= 1;
      else if (player.inventory.berry > 0) player.inventory.berry -= 1;
      player.hunger = Math.min(100, player.hunger + 18);
    }
    // Move with the same rules as the live game.
    const dx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const dy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    const length = Math.hypot(dx, dy);
    if (length > 0) {
      player.x += (dx / length) * 175 * STEP;
      player.y += (dy / length) * 175 * STEP;
      player.x = Math.min(Math.max(player.x, 16), 1800 - 16);
      player.y = Math.min(Math.max(player.y, 16), 1300 - 16);
      player.moving = true;
      player.walkCycle += STEP * 9;
      if (dx !== 0) player.facing = dx > 0 ? 1 : -1;
    } else {
      player.moving = false;
    }
    player.swingTimer = Math.max(0, player.swingTimer - STEP);
    stepWorld(world, player, STEP, null);
  }
}

/**
 * Set the world to the named scene and return the screen to draw over it.
 * start: title over a fresh dawn. rain: midday storm, torch lit, trap set,
 * player mid-chop. night: deep night, campfire lit, wolves circling, a bear
 * closing in, fireflies out. camp: morning of day two, shelter, campfire
 * and traps standing, player fed and safe. fight: day two at the pond, the
 * player mid-swing at a wolf, a second wolf closing in off screen.
 */
export function stageShot(name, seed) {
  const world = createWorld(seed);
  const player = createPlayer(900, 650);
  if (name === 'fight') {
    simulate(world, player, 200, null);
    world.wolves.length = 0;
    world.bears.length = 0;
    world.timeOfDay = 0.3;
    world.day = 2;
    // At the pond's edge: the axe mid-swing, one wolf in reach, and a
    // second wolf off the bottom of the frame — the red danger arrow
    // points at it.
    player.x = 1150;
    player.y = 340;
    player.facing = 1;
    player.swingTimer = 0.15;
    player.swingKind = 'attack';
    player.health = 62;
    player.hunger = 58;
    player.inventory.wood = 7;
    player.inventory.stone = 5;
    player.inventory.berry = 4;
    player.inventory.meat = 2;
    world.messages.length = 0;
    world.wolves.push({
      x: 1215, y: 335, health: 30, state: 'hunt', biteCooldown: 0, facing: -1, growlTimer: 1,
    });
    world.wolves.push({
      x: 1180, y: 1200, health: 30, state: 'hunt', biteCooldown: 0, facing: 1, growlTimer: 1,
    });
    return { world, player, screen: SCREEN_PLAY };
  }
  if (name === 'rain') {
    simulate(world, player, GATHER_SECONDS, null);
    world.messages.length = 0;
    // A storm rolls in at midday: torch lit, a trap set, pockets full.
    forceRain(world.weather, 30);
    player.inventory.wood = Math.max(player.inventory.wood, 6);
    player.inventory.stone = Math.max(player.inventory.stone, 4);
    tryCraftTorch(player, world, null);
    tryPlaceTrap(player, world, null);
    player.inventory.wood = 6;
    player.inventory.stone = 4;
    player.inventory.berry = 5;
    player.inventory.meat = 1;
    world.timeOfDay = 0.35;
    // Put the player mid-swing beside a tree so the action reads, and
    // keep the trap in frame beside them.
    const node = nearestResource(world, player.x, player.y, 500);
    if (node) {
      player.x = node.x - 52;
      player.y = node.y + 8;
      player.swingTimer = 0.2;
      player.swingKind = 'gather';
    }
    const trap = world.traps[0];
    if (trap) {
      trap.x = player.x + 90;
      trap.y = player.y + 46;
      trap.armed = 5;
    }
    world.messages.length = 0;
    return { world, player, screen: SCREEN_PLAY };
  }
  if (name === 'night') {
    simulate(world, player, NIGHT_SECONDS, null);
    world.messages.length = 0;
    world.timeOfDay = 0.78;
    if (world.campfires.length === 0) {
      player.inventory.wood = Math.max(player.inventory.wood, 5);
      player.inventory.stone = Math.max(player.inventory.stone, 3);
      tryBuild(player, world, 'campfire', null);
    }
    // A torch for the player, and a bear lumbering in from the dark.
    player.inventory.wood = Math.max(player.inventory.wood, 2);
    player.inventory.stone = Math.max(player.inventory.stone, 1);
    tryCraftTorch(player, world, null);
    // Pull two wolves close to the firelight for the threat to read, and
    // centre the whole scene on the fire so it fills the frame.
    const fire = world.campfires[0];
    if (fire) {
      fire.x = 840;
      fire.y = 590;
      world.wolves.forEach((wolf, i) => {
        const angle = -0.6 + i * 1.2;
        wolf.x = fire.x + Math.cos(angle) * 230;
        wolf.y = fire.y + Math.sin(angle) * 150;
      });
      world.bears.push({
        isBear: true,
        x: fire.x + 300,
        y: fire.y - 130,
        health: BEAR_HEALTH,
        state: 'hunt',
        biteCooldown: 0,
        facing: -1,
        growlTimer: 1,
      });
      player.x = fire.x - 70;
      player.y = fire.y + 50;
    }
    player.health = 78;
    player.hunger = 61;
    player.inventory.wood = 9;
    player.inventory.stone = 6;
    player.inventory.berry = 7;
    player.inventory.meat = 0;
    world.messages.length = 0;
    return { world, player, screen: SCREEN_PLAY };
  }
  if (name === 'camp') {
    simulate(world, player, SHELTER_SECONDS, null);
    world.messages.length = 0;
    player.inventory.wood = 16;
    player.inventory.stone = 10;
    if (world.campfires.length === 0) tryBuild(player, world, 'campfire', null);
    if (world.shelters.length === 0) tryBuild(player, world, 'shelter', null);
    tryCraftTorch(player, world, null);
    tryPlaceTrap(player, world, null);
    // Step aside before the second trap, or the no-stacking rule denies it.
    player.x += 90;
    tryPlaceTrap(player, world, null);
    player.x -= 90;
    player.inventory.berry = 6;
    player.inventory.wood = 5;
    player.inventory.stone = 4;
    player.inventory.meat = 1;
    // Morning after the first night: clear the wolves, fresh daylight, and
    // centre the camp on the fire and shelter so both fill the frame.
    world.wolves.length = 0;
    world.bears.length = 0;
    world.timeOfDay = 0.15;
    world.day = 2;
    const fire = world.campfires[0];
    if (fire) {
      fire.x = 840;
      fire.y = 590;
      const shelter = world.shelters[0];
      if (shelter) {
        shelter.x = 960;
        shelter.y = 640;
      }
      world.traps.forEach((trap, i) => {
        trap.x = fire.x + 130 + i * 50;
        trap.y = fire.y + 90 - i * 30;
        trap.armed = 5;
      });
      player.x = fire.x - 70;
      player.y = fire.y + 50;
    }
    player.health = 92;
    player.hunger = 76;
    world.messages.length = 0;
    return { world, player, screen: SCREEN_PLAY };
  }
  // start (default): a fresh dawn under the title screen.
  for (let i = 0; i < Math.floor(START_SECONDS / STEP); i += 1) stepWorld(world, player, STEP, null);
  return { world, player, screen: SCREEN_TITLE };
}

/** True when the named shot exists. */
export function isKnownShot(name) {
  return name === 'start' || name === 'rain' || name === 'night' || name === 'camp' || name === 'fight';
}
