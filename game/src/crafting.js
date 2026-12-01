// Pulau Senja — crafting: the two things the player makes beyond fire and
// shelter. A torch (portable light for the night) and a spike trap (a
// wolf-answering build). One job only: turn gathered stock into gear.
import {
  TORCH_COST,
  TRAP_ARM_SECONDS,
  TRAP_COST,
  TRAP_DAMAGE,
  TRAP_TRIGGER_RADIUS,
} from './config.js';
import { addFloater, addMessage, addParticles } from './world.js';

/** True when the player can afford the named craft. */
export function canCraft(player, cost) {
  return player.inventory.wood >= cost.wood && player.inventory.stone >= cost.stone;
}

/**
 * Craft a torch: a portable flame the player carries, lighting the dark
 * around them at night. Costs wood and stone; one torch is enough.
 */
export function tryCraftTorch(player, world, sounds) {
  if (player.torch) {
    addMessage(world, 'Obormu sudah menyala.');
    if (sounds) sounds.denied();
    return false;
  }
  if (!canCraft(player, TORCH_COST)) {
    addMessage(world, `Obor butuh ${TORCH_COST.wood} kayu + ${TORCH_COST.stone} batu.`);
    if (sounds) sounds.denied();
    return false;
  }
  player.inventory.wood -= TORCH_COST.wood;
  player.inventory.stone -= TORCH_COST.stone;
  player.torch = true;
  addFloater(world, player.x, player.y - 40, 'Obor menyala!', '#ffb347');
  addParticles(world, player.x, player.y - 10, 12, '#ffb347', 36, -60);
  addMessage(world, 'Obor menyala — malam tak lagi segelap tadi.');
  if (sounds) sounds.torch();
  return true;
}

/**
 * Place a spike trap at the player's feet: it arms after a moment, then
 * snaps shut on the first wolf or bear that steps on it.
 */
export function tryPlaceTrap(player, world, sounds) {
  if (!canCraft(player, TRAP_COST)) {
    addMessage(world, `Perangkap butuh ${TRAP_COST.wood} kayu + ${TRAP_COST.stone} batu.`);
    if (sounds) sounds.denied();
    return false;
  }
  // No stacking two traps on the same spot: one snap is enough.
  for (const trap of world.traps) {
    if (Math.hypot(trap.x - (player.x + 46 * player.facing), trap.y - (player.y + 10)) < 40) {
      addMessage(world, 'Sudah ada perangkap di sini — pasang di tempat lain.');
      if (sounds) sounds.denied();
      return false;
    }
  }
  player.inventory.wood -= TRAP_COST.wood;
  player.inventory.stone -= TRAP_COST.stone;
  world.traps.push({
    x: player.x + 46 * player.facing,
    y: player.y + 10,
    armed: 0,
    sprung: false,
  });
  player.trapsBuilt += 1;
  addMessage(world, 'Perangkap duri terpasang — serigala yang menginjaknya akan terluka.');
  addParticles(world, player.x + 46 * player.facing, player.y, 8, '#b9c0c8', 30, -40);
  if (sounds) sounds.build();
  return true;
}

/**
 * One tick for the traps: arming, then snapping on any creature that steps
 * on one. Returns nothing; the damage and the message are the effect.
 */
export function stepTraps(world, player, dt, sounds) {
  for (const trap of world.traps) {
    if (trap.sprung) continue;
    trap.armed += dt;
    if (trap.armed < TRAP_ARM_SECONDS) continue;
    const victims = [...world.wolves, ...world.bears];
    for (const creature of victims) {
      if (creature.health <= 0) continue;
      const distance = Math.hypot(creature.x - trap.x, creature.y - trap.y);
      if (distance < TRAP_TRIGGER_RADIUS) {
        trap.sprung = true;
        creature.health -= TRAP_DAMAGE;
        creature.x += (creature.x - trap.x) * 0.4;
        creature.y += (creature.y - trap.y) * 0.4;
        addFloater(world, creature.x, creature.y - 30, `-${TRAP_DAMAGE} Perangkap!`, '#ffd166');
        addParticles(world, trap.x, trap.y, 14, '#ff8c2e', 50, -50);
        addMessage(world, 'Perangkap duri menjepret — makhluk itu terluka parah!');
        if (sounds) sounds.trap();
        if (creature.health <= 0) {
          if (creature.isBear) {
            player.bearsBeaten += 1;
            player.inventory.meat += 3;
            addFloater(world, creature.x, creature.y - 48, '+3 Daging', '#d98a6a');
          } else {
            player.wolvesBeaten += 1;
            player.inventory.meat += 1;
            addFloater(world, creature.x, creature.y - 48, '+1 Daging', '#d98a6a');
          }
          if (sounds) sounds.wolfDown();
        }
        break;
      }
    }
  }
  world.traps = world.traps.filter((trap) => !trap.sprung);
}
