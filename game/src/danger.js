// Pulau Senja — danger arrows: the camera cannot show what is off screen,
// so the game points at it. One job only: draw a red arrow at the screen
// edge toward every wolf or bear hunting outside the viewport, so the
// player sees the danger before it arrives.
import { VIEW_HEIGHT, VIEW_WIDTH, WORLD_HEIGHT, WORLD_WIDTH } from './config.js';

/** The camera the renderer uses: clamped to the island's edges. */
function cameraFor(player) {
  return {
    x: Math.min(Math.max(player.x - VIEW_WIDTH / 2, 0), WORLD_WIDTH - VIEW_WIDTH),
    y: Math.min(Math.max(player.y - VIEW_HEIGHT / 2, 0), WORLD_HEIGHT - VIEW_HEIGHT),
  };
}

/**
 * One red arrow per off-screen creature, pinned to the viewport edge in
 * the creature's direction, with its distance in steps. Nothing is drawn
 * while the creature is already on screen.
 */
export function drawDangerArrows(ctx, world, player, time) {
  const camera = cameraFor(player);
  const creatures = [
    ...world.wolves.filter((wolf) => wolf.health > 0),
    ...world.bears.filter((bear) => bear.health > 0),
  ];
  const margin = 30;
  for (const creature of creatures) {
    const screenX = creature.x - camera.x;
    const screenY = creature.y - camera.y;
    if (screenX > -margin && screenX < VIEW_WIDTH + margin && screenY > -margin && screenY < VIEW_HEIGHT + margin) continue;
    const edgeX = Math.min(Math.max(screenX, 34), VIEW_WIDTH - 34);
    const edgeY = Math.min(Math.max(screenY, 34), VIEW_HEIGHT - 34);
    const angle = Math.atan2(screenY - edgeY, screenX - edgeX);
    const pulse = 0.75 + Math.sin(time * 6 + creature.x) * 0.25;
    const distance = Math.round(Math.hypot(creature.x - player.x, creature.y - player.y) / 50);
    ctx.save();
    ctx.translate(edgeX, edgeY);
    ctx.rotate(angle);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = creature.isBear ? '#c0392b' : '#ff5a4e';
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-10, -11);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-10, 11);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    // The label goes below the arrow, unless the build bar is in the way.
    const labelY = edgeY + 30 > VIEW_HEIGHT - 14 ? edgeY - 26 : edgeY + 30;
    ctx.fillText(creature.isBear ? `BERUANG ${distance}` : `SERIGALA ${distance}`, edgeX, labelY);
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }
}
