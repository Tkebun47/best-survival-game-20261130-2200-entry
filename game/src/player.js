// Pulau Senja — the survivor: movement, gathering, building, eating and
// fighting. Everything the player does lives here, not in the render code.
import {
  ATTACK_ARC,
  ATTACK_RANGE,
  ATTACK_SWING_SECONDS,
  AXE_DAMAGE,
  AXE_KNOCKBACK,
  BEAR_MEAT_DROPS,
  BERRIES_PER_BUSH,
  BERRY_HUNGER,
  CAMPFIRE_COST,
  GATHER_RANGE,
  GATHER_SWING_SECONDS,
  MAX_HEALTH,
  MAX_HUNGER,
  MEAT_HUNGER,
  PLAYER_RADIUS,
  PLAYER_SPEED,
  SHELTER_COST,
  STONE_PER_ROCK,
  WOOD_PER_TREE,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './config.js';
import {
  KIND_BUSH,
  KIND_ROCK,
  KIND_TREE,
  addFloater,
  addMessage,
  addParticles,
  nearestCampfire,
  nearestCreature,
  nearestResource,
  nearestShelter,
} from './world.js';

export function createPlayer(x, y) {
  return {
    x,
    y,
    health: 100,
    hunger: 100,
    facing: 1,
    moving: false,
    walkCycle: 0,
    swingTimer: 0,
    swingKind: null,
    hurtFlash: 0,
    inventory: { wood: 0, stone: 0, berry: 0, meat: 0 },
    torch: false,
    campfiresBuilt: 0,
    sheltersBuilt: 0,
    trapsBuilt: 0,
    cooked: 0,
    gathered: 0,
    wolvesBeaten: 0,
    bearsBeaten: 0,
  };
}

/** Move with WASD/arrows; the island's edge and thick trunks block the way. */
export function movePlayer(player, world, input, dt) {
  let dx = 0;
  let dy = 0;
  if (input.left) dx -= 1;
  if (input.right) dx += 1;
  if (input.up) dy -= 1;
  if (input.down) dy += 1;
  const length = Math.hypot(dx, dy);
  player.moving = length > 0;
  if (length === 0) return;
  dx /= length;
  dy /= length;
  if (dx !== 0) player.facing = dx > 0 ? 1 : -1;
  player.walkCycle += dt * 9;
  const nextX = Math.min(Math.max(player.x + dx * PLAYER_SPEED * dt, PLAYER_RADIUS), WORLD_WIDTH - PLAYER_RADIUS);
  const nextY = Math.min(Math.max(player.y + dy * PLAYER_SPEED * dt, PLAYER_RADIUS), WORLD_HEIGHT - PLAYER_RADIUS);
  const blocked = (x, y) => {
    for (const tree of world.trees) {
      if (tree.amount <= 0) continue;
      const tdx = x - tree.x;
      const tdy = y - tree.y;
      if (tdx * tdx + tdy * tdy < 26 * 26) return true;
    }
    for (const rock of world.rocks) {
      if (rock.amount <= 0) continue;
      const rdx = x - rock.x;
      const rdy = y - rock.y;
      if (rdx * rdx + rdy * rdy < 24 * 24) return true;
    }
    // The pines stand thick, and the pond is water, not a path.
    for (const pine of world.pines) {
      const pdx = x - pine.x;
      const pdy = y - pine.y;
      if (pdx * pdx + pdy * pdy < 22 * 22) return true;
    }
    const pondDx = (x - world.pond.x) / world.pond.rx;
    const pondDy = (y - world.pond.y) / world.pond.ry;
    if (pondDx * pondDx + pondDy * pondDy < 0.9) return true;
    return false;
  };
  if (!blocked(nextX, player.y)) player.x = nextX;
  if (!blocked(player.x, nextY)) player.y = nextY;
}

/**
 * Chop, mine or pick the nearest resource node in reach. Returns true when
 * something was gathered.
 */
export function tryGather(player, world, sounds) {
  if (player.swingTimer > 0) return false;
  const node = nearestResource(world, player.x, player.y, GATHER_RANGE);
  if (!node) return false;
  player.swingTimer = GATHER_SWING_SECONDS;
  player.swingKind = 'gather';
  if (node.kind === KIND_TREE) {
    player.inventory.wood += WOOD_PER_TREE;
    player.gathered += WOOD_PER_TREE;
    node.amount -= 1;
    addFloater(world, node.x, node.y - 40, `+${WOOD_PER_TREE} Kayu`, '#e8b25a');
    addParticles(world, node.x, node.y - 20, 10, '#7a9e4f', 30, -50);
    if (sounds) sounds.chop();
    if (node.amount <= 0) addMessage(world, 'Pohon itu tumbang — kayunya habis.');
  } else if (node.kind === KIND_ROCK) {
    player.inventory.stone += STONE_PER_ROCK;
    player.gathered += STONE_PER_ROCK;
    node.amount -= 1;
    addFloater(world, node.x, node.y - 30, `+${STONE_PER_ROCK} Batu`, '#b9c0c8');
    addParticles(world, node.x, node.y - 10, 10, '#9aa2ad', 30, -50);
    if (sounds) sounds.mine();
    if (node.amount <= 0) addMessage(world, 'Batu itu habis ditambang.');
  } else if (node.kind === KIND_BUSH) {
    player.inventory.berry += BERRIES_PER_BUSH;
    player.gathered += BERRIES_PER_BUSH;
    node.amount -= 1;
    addFloater(world, node.x, node.y - 26, `+${BERRIES_PER_BUSH} Buah`, '#e86a7a');
    addParticles(world, node.x, node.y - 10, 8, '#e86a7a', 24, -40);
    if (sounds) sounds.pickup();
    if (node.amount <= 0) addMessage(world, 'Semak itu sudah dipetik habis.');
  }
  return true;
}

/** Swing the axe at the nearest creature in reach: a wolf or a bear. */
export function tryAttack(player, world, sounds) {
  if (player.swingTimer > 0) return false;
  const creature = nearestCreature(world, player.x, player.y, ATTACK_RANGE);
  if (!creature) return false;
  player.swingTimer = ATTACK_SWING_SECONDS;
  player.swingKind = 'attack';
  const dx = creature.x - player.x;
  const dy = creature.y - player.y;
  const distance = Math.hypot(dx, dy) || 1;
  const angleToCreature = Math.atan2(dy, dx);
  const facingAngle = player.facing >= 0 ? 0 : Math.PI;
  let angleDifference = Math.abs(angleToCreature - facingAngle);
  if (angleDifference > Math.PI) angleDifference = Math.PI * 2 - angleDifference;
  if (angleDifference > ATTACK_ARC) return false;
  const isBear = !!creature.isBear;
  creature.health -= AXE_DAMAGE;
  const knockback = isBear ? AXE_KNOCKBACK * 0.05 : AXE_KNOCKBACK * 0.12;
  creature.x += (dx / distance) * knockback;
  creature.y += (dy / distance) * knockback;
  addFloater(world, creature.x, creature.y - 26, `-${AXE_DAMAGE}`, '#ffd166');
  addParticles(world, creature.x, creature.y - 8, 8, '#ffd166', 40, -30);
  if (sounds) sounds.hit();
  if (creature.health <= 0) {
    if (isBear) {
      player.bearsBeaten += 1;
      player.inventory.meat += BEAR_MEAT_DROPS;
      addFloater(world, creature.x, creature.y - 48, `+${BEAR_MEAT_DROPS} Daging`, '#d98a6a');
      addMessage(world, 'Beruang itu tumbang — dagingnya banyak!');
    } else {
      player.wolvesBeaten += 1;
      player.inventory.meat += 1;
      addFloater(world, creature.x, creature.y - 44, '+1 Daging', '#d98a6a');
      addMessage(world, 'Serigala itu kabur tertatih — dagingnya bisa dimakan.');
    }
    if (sounds) sounds.wolfDown();
  }
  return true;
}

/** True when the player can afford the named build. */
export function canAfford(player, cost) {
  return player.inventory.wood >= cost.wood && player.inventory.stone >= cost.stone;
}

/** Build a campfire ('campfire') or a shelter ('shelter') at the player's feet. */
export function tryBuild(player, world, kind, sounds) {
  const cost = kind === 'shelter' ? SHELTER_COST : CAMPFIRE_COST;
  if (!canAfford(player, cost)) {
    addMessage(world, `Butuh ${cost.wood} kayu + ${cost.stone} batu — kumpulkan dulu.`);
    if (sounds) sounds.denied();
    return false;
  }
  player.inventory.wood -= cost.wood;
  player.inventory.stone -= cost.stone;
  if (kind === 'shelter') {
    world.shelters.push({ x: player.x + 46 * player.facing, y: player.y + 10 });
    player.sheltersBuilt += 1;
    addMessage(world, 'Shelter berdiri! Tidur di sini saat malam (R) untuk lewati malam.');
  } else {
    world.campfires.push({ x: player.x + 46 * player.facing, y: player.y + 10, flame: 0 });
    player.campfiresBuilt += 1;
    addMessage(world, 'Api unggun menyala — serigala takut mendekat dan lukamu pulih.');
  }
  addParticles(world, player.x + 46 * player.facing, player.y, 14, '#ffb347', 40, -70);
  if (sounds) sounds.build();
  return true;
}

/** Eat the best food carried: meat first, then berries. */
export function tryEat(player, world, sounds) {
  if (player.hunger >= MAX_HUNGER) {
    addMessage(world, 'Perutmu sudah kenyang.');
    return false;
  }
  if (player.inventory.meat > 0) {
    player.inventory.meat -= 1;
    player.hunger = Math.min(MAX_HUNGER, player.hunger + MEAT_HUNGER);
    addFloater(world, player.x, player.y - 34, `+${MEAT_HUNGER} Lapar`, '#d98a6a');
    if (sounds) sounds.eat();
    return true;
  }
  if (player.inventory.berry > 0) {
    player.inventory.berry -= 1;
    player.hunger = Math.min(MAX_HUNGER, player.hunger + BERRY_HUNGER);
    addFloater(world, player.x, player.y - 34, `+${BERRY_HUNGER} Lapar`, '#e86a7a');
    if (sounds) sounds.eat();
    return true;
  }
  addMessage(world, 'Tidak ada makanan — petik buah dari semak.');
  if (sounds) sounds.denied();
  return false;
}

/**
 * Sleep in the shelter through the night: dawn of the next day, some health
 * back, and a hungrier stomach. Only at night, near a shelter.
 */
export function trySleep(player, world, sounds) {
  const shelter = nearestShelter(world, player.x, player.y, 110);
  if (!shelter) {
    addMessage(world, 'Bangun shelter dulu (tombol 2) untuk bisa tidur.');
    if (sounds) sounds.denied();
    return false;
  }
  if (world.timeOfDay < 0.62) {
    addMessage(world, 'Tidur hanya bisa saat malam tiba.');
    if (sounds) sounds.denied();
    return false;
  }
  world.timeOfDay = 0.02;
  world.day += 1;
  world.wolves.length = 0;
  world.bears.length = 0;
  world.fireflies.length = 0;
  world.wolvesSpawnedTonight = 0;
  player.health = Math.min(MAX_HEALTH, player.health + 25);
  player.hunger = Math.max(0, player.hunger - 20);
  addMessage(world, `Pagi hari ke-${world.day} — kamu bangun segar di shelter.`);
  if (sounds) sounds.sleep();
  return true;
}

/** Per-tick player timers (swing, hurt flash). */
export function stepPlayer(player, dt) {
  player.swingTimer = Math.max(0, player.swingTimer - dt);
  if (player.swingTimer === 0) player.swingKind = null;
  player.hurtFlash = Math.max(0, player.hurtFlash - dt);
}
