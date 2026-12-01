// Pulau Senja — cooking: raw meat is food, but meat roasted over a
// campfire is a better one. One job only: turn a kill into a meal worth
// staying by the fire for, so the player trades safety for supper.
import { COOKED_MEAT_HUNGER, COOK_RANGE, MAX_HUNGER } from './config.js';
import { addFloater, addMessage, addParticles, nearestCampfire } from './world.js';

/**
 * Roast one raw meat at a nearby campfire: +45 hunger instead of the
 * +30 raw meat gives when eaten straight. Only by a fire, only with meat.
 */
export function tryCookMeat(player, world, sounds) {
  if (player.hunger >= MAX_HUNGER) {
    addMessage(world, 'Perutmu sudah kenyang — tidak perlu memasak.');
    if (sounds) sounds.denied();
    return false;
  }
  if (player.inventory.meat <= 0) {
    addMessage(world, 'Tidak ada daging mentah untuk dimasak — kalahkan serigala dulu.');
    if (sounds) sounds.denied();
    return false;
  }
  const fire = nearestCampfire(world, player.x, player.y, COOK_RANGE);
  if (!fire) {
    addMessage(world, 'Masak butuh api unggun di dekatmu — bangun satu dulu (1).');
    if (sounds) sounds.denied();
    return false;
  }
  player.inventory.meat -= 1;
  player.hunger = Math.min(MAX_HUNGER, player.hunger + COOKED_MEAT_HUNGER);
  player.cooked += 1;
  addFloater(world, player.x, player.y - 40, `+${COOKED_MEAT_HUNGER} Daging Masak`, '#ffb347');
  addParticles(world, fire.x, fire.y - 10, 12, '#ffb347', 36, -70);
  addMessage(world, 'Daging dipanggang di api unggun — jauh lebih mengenyangkan.');
  if (sounds) sounds.cook();
  return true;
}

/** True when the player stands by a fire with raw meat to roast. */
export function canCook(player, world) {
  return player.inventory.meat > 0 && !!nearestCampfire(world, player.x, player.y, COOK_RANGE);
}
