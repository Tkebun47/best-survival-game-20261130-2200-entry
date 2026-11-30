// Pulau Senja — the island itself: terrain dressing, resource nodes, the
// day-night clock, wolves, campfires, shelters, and the per-tick simulation.
import {
  BUSH_COUNT,
  CAMPFIRE_HEAL_PER_SECOND,
  CAMPFIRE_WARM_RADIUS,
  DAYLIGHT_FRACTION,
  DAYS_TO_WIN,
  DAY_LENGTH_SECONDS,
  FLOWER_COUNT,
  GRASS_TUFT_COUNT,
  MAX_HEALTH,
  MAX_HUNGER,
  ROCK_COUNT,
  STARVE_DAMAGE_PER_SECOND,
  TREE_COUNT,
  WOLF_BITE_COOLDOWN,
  WOLF_BITE_DAMAGE,
  WOLF_HEALTH,
  WOLF_KEEP_AWAY_RADIUS,
  WOLF_SPEED,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './config.js';
import { createSeededRandom } from './random.js';

export const KIND_TREE = 'tree';
export const KIND_ROCK = 'rock';
export const KIND_BUSH = 'bush';

export const WOLF_STATE_HUNT = 'hunt';
export const WOLF_STATE_CIRCLE = 'circle';
export const WOLF_STATE_FLEE = 'flee';

const EDGE_MARGIN = 90;

/** A fresh island: trees, rocks and berry bushes scattered from the seed. */
export function createWorld(seed) {
  const rng = createSeededRandom(seed);
  const world = {
    seed,
    day: 1,
    // 0.0 = dawn, DAYLIGHT_FRACTION = dusk, 1.0 = next dawn.
    timeOfDay: 0.08,
    trees: [],
    rocks: [],
    bushes: [],
    grass: [],
    flowers: [],
    campfires: [],
    shelters: [],
    wolves: [],
    particles: [],
    floaters: [],
    messages: [],
    wolvesSpawnedTonight: 0,
    nightAnnounced: false,
    won: false,
    over: false,
  };
  const placed = [];
  function farEnough(x, y, minDistance) {
    for (const point of placed) {
      const dx = point.x - x;
      const dy = point.y - y;
      if (dx * dx + dy * dy < minDistance * minDistance) return false;
    }
    return true;
  }
  function scatter(count, minDistance) {
    const points = [];
    let guard = 0;
    while (points.length < count && guard < count * 60) {
      guard += 1;
      const x = rng.range(EDGE_MARGIN, WORLD_WIDTH - EDGE_MARGIN);
      const y = rng.range(EDGE_MARGIN, WORLD_HEIGHT - EDGE_MARGIN);
      if (farEnough(x, y, minDistance)) {
        points.push({ x, y });
        placed.push({ x, y });
      }
    }
    return points;
  }
  for (const point of scatter(TREE_COUNT, 110)) {
    world.trees.push({ kind: KIND_TREE, x: point.x, y: point.y, amount: 3, size: rng.range(0.85, 1.3), sway: rng.range(0, Math.PI * 2) });
  }
  for (const point of scatter(ROCK_COUNT, 120)) {
    world.rocks.push({ kind: KIND_ROCK, x: point.x, y: point.y, amount: 3, size: rng.range(0.8, 1.25) });
  }
  for (const point of scatter(BUSH_COUNT, 110)) {
    world.bushes.push({ kind: KIND_BUSH, x: point.x, y: point.y, amount: 3, size: rng.range(0.85, 1.2) });
  }
  for (let i = 0; i < GRASS_TUFT_COUNT; i += 1) {
    world.grass.push({ x: rng.range(40, WORLD_WIDTH - 40), y: rng.range(40, WORLD_HEIGHT - 40), lean: rng.range(-0.4, 0.4), tall: rng.range(7, 14) });
  }
  for (let i = 0; i < FLOWER_COUNT; i += 1) {
    world.flowers.push({ x: rng.range(40, WORLD_WIDTH - 40), y: rng.range(40, WORLD_HEIGHT - 40), color: rng.pick(['#e8a2b8', '#f2d06b', '#c9a7e8']) });
  }
  return world;
}

/** True while the sun is up. */
export function isDaytime(world) {
  return world.timeOfDay < DAYLIGHT_FRACTION;
}

/** 0 = full daylight, 1 = deepest night; eases in and out at dusk and dawn. */
export function darknessLevel(world) {
  const t = world.timeOfDay;
  if (t < DAYLIGHT_FRACTION - 0.08) return 0;
  if (t < DAYLIGHT_FRACTION + 0.08) return (t - (DAYLIGHT_FRACTION - 0.08)) / 0.16;
  if (t < 0.94) return 1;
  return Math.max(0, (1 - t) / 0.06);
}

/** A short floating label above the world, e.g. "+2 Kayu". */
export function addFloater(world, x, y, text, color) {
  world.floaters.push({ x, y, text, color, life: 1.4 });
}

/** A message in the event log shown at the bottom of the screen. */
export function addMessage(world, text) {
  world.messages.unshift({ text, life: 5 });
  if (world.messages.length > 3) world.messages.length = 3;
}

export function addParticles(world, x, y, count, color, spread = 26, up = -40) {
  for (let i = 0; i < count; i += 1) {
    world.particles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * spread * 2,
      vy: Math.random() * up,
      life: 0.5 + Math.random() * 0.4,
      maxLife: 0.9,
      color,
      size: 2 + Math.random() * 3,
    });
  }
}

/** The nearest resource node of any kind to (x, y), or null. */
export function nearestResource(world, x, y, maxDistance) {
  let best = null;
  let bestDistance = maxDistance;
  for (const list of [world.trees, world.rocks, world.bushes]) {
    for (const node of list) {
      if (node.amount <= 0) continue;
      const dx = node.x - x;
      const dy = node.y - y;
      const distance = Math.hypot(dx, dy);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = node;
      }
    }
  }
  return best;
}

/** The nearest wolf to (x, y) inside maxDistance, or null. */
export function nearestWolf(world, x, y, maxDistance) {
  let best = null;
  let bestDistance = maxDistance;
  for (const wolf of world.wolves) {
    if (wolf.health <= 0) continue;
    const distance = Math.hypot(wolf.x - x, wolf.y - y);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = wolf;
    }
  }
  return best;
}

export function nearestCampfire(world, x, y, maxDistance) {
  let best = null;
  let bestDistance = maxDistance;
  for (const fire of world.campfires) {
    const distance = Math.hypot(fire.x - x, fire.y - y);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = fire;
    }
  }
  return best;
}

export function nearestShelter(world, x, y, maxDistance) {
  let best = null;
  let bestDistance = maxDistance;
  for (const shelter of world.shelters) {
    const distance = Math.hypot(shelter.x - x, shelter.y - y);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = shelter;
    }
  }
  return best;
}

/** Wolves appear after dusk: two the first night, one more each night after. */
function spawnNightWolves(world, player) {
  const count = 1 + world.day;
  const rng = createSeededRandom(world.seed * 31 + world.day * 7 + 3);
  for (let i = 0; i < count; i += 1) {
    const angle = rng.range(0, Math.PI * 2);
    const distance = rng.range(520, 700);
    world.wolves.push({
      x: Math.min(Math.max(player.x + Math.cos(angle) * distance, 60), WORLD_WIDTH - 60),
      y: Math.min(Math.max(player.y + Math.sin(angle) * distance, 60), WORLD_HEIGHT - 60),
      health: WOLF_HEALTH,
      state: WOLF_STATE_HUNT,
      biteCooldown: 0,
      facing: 1,
      growlTimer: rng.range(0, 2),
    });
  }
  world.wolvesSpawnedTonight = count;
  addMessage(world, `Malam tiba — ${count} serigala mengendus baumu!`);
}

/** One simulation tick: clock, hunger, wolves, fire warmth, particles. */
export function stepWorld(world, player, dt, sounds) {
  if (world.over || world.won) return;

  // Clock: a day rolls over at dawn; surviving the third night wins.
  const wasDay = isDaytime(world);
  world.timeOfDay += dt / DAY_LENGTH_SECONDS;
  if (world.timeOfDay >= 1) {
    world.timeOfDay -= 1;
    world.day += 1;
    world.wolvesSpawnedTonight = 0;
    world.nightAnnounced = false;
    world.wolves.length = 0;
    if (world.day > DAYS_TO_WIN) {
      world.won = true;
      addMessage(world, 'Kamu bertahan tiga malam di Pulau Senja!');
      if (sounds) sounds.win();
      return;
    }
    addMessage(world, `Hari ke-${world.day} — kumpulkan kayu dan batu sebelum gelap.`);
  }
  if (wasDay && !isDaytime(world)) {
    spawnNightWolves(world, player);
    if (sounds) sounds.nightfall();
  }

  // Hunger drains; an empty stomach eats health.
  player.hunger = Math.max(0, player.hunger - 0.42 * dt);
  if (player.hunger <= 0) {
    player.health = Math.max(0, player.health - STARVE_DAMAGE_PER_SECOND * dt);
  }

  // A campfire nearby warms and slowly heals.
  const fire = nearestCampfire(world, player.x, player.y, CAMPFIRE_WARM_RADIUS);
  if (fire && player.health > 0) {
    player.health = Math.min(MAX_HEALTH, player.health + CAMPFIRE_HEAL_PER_SECOND * dt);
  }

  // Wolves hunt, circle a campfire's light, and bite when close.
  for (const wolf of world.wolves) {
    if (wolf.health <= 0) continue;
    wolf.biteCooldown = Math.max(0, wolf.biteCooldown - dt);
    wolf.growlTimer -= dt;
    if (wolf.growlTimer <= 0) {
      wolf.growlTimer = 2.5 + Math.random() * 3;
      if (sounds) sounds.growl();
    }
    const dx = player.x - wolf.x;
    const dy = player.y - wolf.y;
    const distance = Math.hypot(dx, dy) || 1;
    const nearFire = nearestCampfire(world, wolf.x, wolf.y, WOLF_KEEP_AWAY_RADIUS);
    wolf.state = nearFire ? WOLF_STATE_CIRCLE : WOLF_STATE_HUNT;
    if (wolf.state === WOLF_STATE_HUNT) {
      wolf.x += (dx / distance) * WOLF_SPEED * dt;
      wolf.y += (dy / distance) * WOLF_SPEED * dt;
      wolf.facing = dx >= 0 ? 1 : -1;
      if (distance < 34 && wolf.biteCooldown <= 0) {
        wolf.biteCooldown = WOLF_BITE_COOLDOWN;
        player.health = Math.max(0, player.health - WOLF_BITE_DAMAGE);
        player.hurtFlash = 0.25;
        addParticles(world, player.x, player.y - 10, 8, '#d94f3d', 40, -30);
        addFloater(world, player.x, player.y - 34, `-${WOLF_BITE_DAMAGE} HP`, '#ff6b5e');
        if (sounds) sounds.hurt();
      }
    } else {
      // Circle the fire's edge, looking for an opening.
      const fireDx = wolf.x - nearFire.x;
      const fireDy = wolf.y - nearFire.y;
      const fireDistance = Math.hypot(fireDx, fireDy) || 1;
      const tangentX = -fireDy / fireDistance;
      const tangentY = fireDx / fireDistance;
      wolf.x += tangentX * WOLF_SPEED * 0.45 * dt + (fireDx / fireDistance) * (WOLF_KEEP_AWAY_RADIUS - fireDistance) * dt * 0.8;
      wolf.y += tangentY * WOLF_SPEED * 0.45 * dt + (fireDy / fireDistance) * (WOLF_KEEP_AWAY_RADIUS - fireDistance) * dt * 0.8;
      wolf.facing = player.x >= wolf.x ? 1 : -1;
    }
    wolf.x = Math.min(Math.max(wolf.x, 30), WORLD_WIDTH - 30);
    wolf.y = Math.min(Math.max(wolf.y, 30), WORLD_HEIGHT - 30);
  }
  world.wolves = world.wolves.filter((wolf) => wolf.health > 0);

  // Particles and floaters fade out.
  for (const particle of world.particles) {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += 60 * dt;
    particle.life -= dt;
  }
  world.particles = world.particles.filter((particle) => particle.life > 0);
  for (const floater of world.floaters) {
    floater.y -= 26 * dt;
    floater.life -= dt;
  }
  world.floaters = world.floaters.filter((floater) => floater.life > 0);
  for (const message of world.messages) message.life -= dt;
  world.messages = world.messages.filter((message) => message.life > 0);

  if (player.health <= 0) {
    world.over = true;
    if (sounds) sounds.lose();
  }
  player.hunger = Math.min(player.hunger, MAX_HUNGER);
}
