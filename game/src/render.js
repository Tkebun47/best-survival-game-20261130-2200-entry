// Pulau Senja — every pixel: the island, its creatures, the firelight, the
// HUD, and the title / game-over / victory screens. All drawing is plain
// canvas 2D so the game needs no image files at all.
import {
  CAMPFIRE_COST,
  CAMPFIRE_LIGHT_RADIUS,
  DAYS_TO_WIN,
  MAX_HEALTH,
  MAX_HUNGER,
  SHELTER_COST,
  TORCH_COST,
  TORCH_LIGHT_RADIUS,
  TRAP_COST,
  VIEW_HEIGHT,
  VIEW_WIDTH,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './config.js';
import { darknessLevel, isDaytime, nearestCampfire } from './world.js';
import { firelightFactor, isRaining } from './weather.js';
import { drawDangerArrows } from './danger.js';
import { canCook } from './cooking.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const DAY_GROUND_TOP = [126, 168, 92];
const DAY_GROUND_BOTTOM = [96, 138, 70];
const NIGHT_GROUND_TOP = [34, 48, 52];
const NIGHT_GROUND_BOTTOM = [22, 32, 40];

function mixColor(a, b, t) {
  return `rgb(${Math.round(a[0] + (b[0] - a[0]) * t)},${Math.round(a[1] + (b[1] - a[1]) * t)},${Math.round(a[2] + (b[2] - a[2]) * t)})`;
}

function cameraFor(player, viewWidth, viewHeight) {
  return {
    x: Math.min(Math.max(player.x - viewWidth / 2, 0), WORLD_WIDTH - viewWidth),
    y: Math.min(Math.max(player.y - viewHeight / 2, 0), WORLD_HEIGHT - viewHeight),
  };
}

function drawGround(ctx, world, camera, darkness, viewWidth, viewHeight) {
  const gradient = ctx.createLinearGradient(0, 0, 0, viewHeight);
  gradient.addColorStop(0, mixColor(DAY_GROUND_TOP, NIGHT_GROUND_TOP, darkness));
  gradient.addColorStop(1, mixColor(DAY_GROUND_BOTTOM, NIGHT_GROUND_BOTTOM, darkness));
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, viewWidth, viewHeight);

  // Mown patches and darker clearings break the flat green.
  ctx.save();
  ctx.translate(-camera.x, -camera.y);
  for (let i = 0; i < 46; i += 1) {
    const px = ((i * 397) % WORLD_WIDTH) + 60;
    const py = ((i * 251) % WORLD_HEIGHT) + 50;
    ctx.fillStyle = darkness > 0.5 ? 'rgba(0,0,0,0.12)' : 'rgba(60,90,40,0.10)';
    ctx.beginPath();
    ctx.ellipse(px, py, 90 + (i % 5) * 22, 55 + (i % 3) * 18, (i % 7) * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // The beach ring: sand where the island meets the sea.
  ctx.strokeStyle = darkness > 0.5 ? '#5c5648' : '#d9c48a';
  ctx.lineWidth = 46;
  ctx.beginPath();
  ctx.ellipse(WORLD_WIDTH / 2, WORLD_HEIGHT / 2, WORLD_WIDTH / 2 - 8, WORLD_HEIGHT / 2 - 8, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = darkness > 0.5 ? '#16242e' : '#3f7d8c';
  ctx.lineWidth = 200;
  ctx.beginPath();
  ctx.ellipse(WORLD_WIDTH / 2, WORLD_HEIGHT / 2, WORLD_WIDTH / 2 + 110, WORLD_HEIGHT / 2 + 110, 0, 0, Math.PI * 2);
  ctx.stroke();

  for (const tuft of world.grass) {
    ctx.strokeStyle = darkness > 0.5 ? '#3d5240' : '#5d8a44';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tuft.x, tuft.y);
    ctx.lineTo(tuft.x + tuft.lean * 6, tuft.y - tuft.tall);
    ctx.moveTo(tuft.x + 4, tuft.y);
    ctx.lineTo(tuft.x + 4 + tuft.lean * 6, tuft.y - tuft.tall * 0.8);
    ctx.stroke();
  }
  for (const flower of world.flowers) {
    ctx.fillStyle = flower.color;
    ctx.beginPath();
    ctx.arc(flower.x, flower.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f7e9a0';
    ctx.beginPath();
    ctx.arc(flower.x, flower.y, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawTree(ctx, tree, time) {
  const sway = Math.sin(time * 0.9 + tree.sway) * 2;
  const s = tree.size;
  if (tree.amount <= 0) {
    ctx.fillStyle = '#6b4a2f';
    ctx.fillRect(tree.x - 7 * s, tree.y - 8, 14 * s, 8);
    ctx.fillStyle = '#8a6a45';
    ctx.beginPath();
    ctx.ellipse(tree.x, tree.y - 8, 11 * s, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  ctx.fillStyle = '#5d3f27';
  ctx.fillRect(tree.x - 4 * s, tree.y - 6, 8 * s, 16);
  ctx.fillStyle = '#2f6b34';
  for (let layer = 0; layer < 3; layer += 1) {
    const width = (34 - layer * 9) * s;
    const top = tree.y - 14 - layer * 20 * s;
    ctx.beginPath();
    ctx.moveTo(tree.x + sway * (layer + 1) * 0.3 - width / 2, top + 26 * s);
    ctx.lineTo(tree.x + sway * (layer + 1) * 0.3, top);
    ctx.lineTo(tree.x + sway * (layer + 1) * 0.3 + width / 2, top + 26 * s);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.beginPath();
  ctx.moveTo(tree.x + sway * 0.3 - 14 * s, tree.y - 30 * s);
  ctx.lineTo(tree.x + sway * 0.3, tree.y - 56 * s);
  ctx.lineTo(tree.x + sway * 0.3 - 4 * s, tree.y - 28 * s);
  ctx.closePath();
  ctx.fill();
}

function drawRock(ctx, rock) {
  const s = rock.size;
  ctx.fillStyle = rock.amount > 0 ? '#8d97a3' : '#6d7681';
  ctx.beginPath();
  ctx.ellipse(rock.x, rock.y, 22 * s, 16 * s, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.ellipse(rock.x - 6 * s, rock.y - 5 * s, 10 * s, 6 * s, 0.2, 0, Math.PI * 2);
  ctx.fill();
  if (rock.amount > 0) {
    ctx.fillStyle = '#c8ccd2';
    ctx.beginPath();
    ctx.arc(rock.x + 10 * s, rock.y - 8 * s, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBush(ctx, bush) {
  const s = bush.size;
  ctx.fillStyle = '#3f7a3a';
  ctx.beginPath();
  ctx.arc(bush.x - 10 * s, bush.y, 13 * s, 0, Math.PI * 2);
  ctx.arc(bush.x + 10 * s, bush.y, 13 * s, 0, Math.PI * 2);
  ctx.arc(bush.x, bush.y - 8 * s, 14 * s, 0, Math.PI * 2);
  ctx.fill();
  if (bush.amount > 0) {
    ctx.fillStyle = '#e86a7a';
    for (const [ox, oy] of [[-12, -6], [4, -12], [12, 2], [-2, 4]]) {
      ctx.beginPath();
      ctx.arc(bush.x + ox * s, bush.y + oy * s, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** The pond: still blue water with a shimmer that moves with the time. */
function drawPond(ctx, pond, time) {
  const gradient = ctx.createRadialGradient(pond.x, pond.y, 10, pond.x, pond.y, pond.rx);
  gradient.addColorStop(0, '#4f8fa8');
  gradient.addColorStop(0.7, '#35708a');
  gradient.addColorStop(1, '#2a5d75');
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.ellipse(pond.x, pond.y, pond.rx, pond.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(217,196,138,0.85)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.ellipse(pond.x, pond.y, pond.rx, pond.ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Sun glints drifting across the water.
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  for (let i = 0; i < 7; i += 1) {
    const gx = pond.x - pond.rx * 0.6 + ((i * 53 + time * 12) % (pond.rx * 1.2));
    const gy = pond.y - pond.ry * 0.5 + ((i * 37) % (pond.ry * 0.9));
    ctx.beginPath();
    ctx.ellipse(gx, gy, 12, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Lily pads and reeds at the rim.
  ctx.fillStyle = '#3f7a3a';
  for (const [ox, oy] of [[-120, -40], [90, 60], [40, -70], [-50, 70]]) {
    ctx.beginPath();
    ctx.ellipse(pond.x + ox, pond.y + oy, 14, 6, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#5d8a44';
  ctx.lineWidth = 3;
  for (const [ox, oy] of [[-pond.rx + 8, -20], [pond.rx - 14, 30], [-pond.rx + 30, 50]]) {
    ctx.beginPath();
    ctx.moveTo(pond.x + ox, pond.y + oy);
    ctx.lineTo(pond.x + ox + 4, pond.y + oy - 26);
    ctx.moveTo(pond.x + ox + 8, pond.y + oy);
    ctx.lineTo(pond.x + ox + 12, pond.y + oy - 22);
    ctx.stroke();
  }
}

/** A pine: tall, dark, and nothing like the round broadleaf trees. */
function drawPine(ctx, pine, time) {
  const sway = Math.sin(time * 0.7 + pine.sway) * 1.5;
  const s = pine.size;
  ctx.fillStyle = '#4a3220';
  ctx.fillRect(pine.x - 5 * s, pine.y - 4, 10 * s, 14);
  ctx.fillStyle = '#1f4d2a';
  for (let layer = 0; layer < 3; layer += 1) {
    const width = (44 - layer * 12) * s;
    const top = pine.y - 18 - layer * 26 * s;
    ctx.beginPath();
    ctx.moveTo(pine.x + sway * (layer + 1) * 0.3 - width / 2, top + 32 * s);
    ctx.lineTo(pine.x + sway * (layer + 1) * 0.3, top);
    ctx.lineTo(pine.x + sway * (layer + 1) * 0.3 + width / 2, top + 32 * s);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.beginPath();
  ctx.moveTo(pine.x + sway * 0.3 - 16 * s, pine.y - 40 * s);
  ctx.lineTo(pine.x + sway * 0.3, pine.y - 72 * s);
  ctx.lineTo(pine.x + sway * 0.3 - 5 * s, pine.y - 36 * s);
  ctx.closePath();
  ctx.fill();
}

function drawShelter(ctx, shelter) {
  ctx.fillStyle = '#7a5a34';
  ctx.beginPath();
  ctx.moveTo(shelter.x - 34, shelter.y + 14);
  ctx.lineTo(shelter.x, shelter.y - 34);
  ctx.lineTo(shelter.x + 34, shelter.y + 14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5d7a44';
  ctx.beginPath();
  ctx.moveTo(shelter.x - 30, shelter.y + 12);
  ctx.lineTo(shelter.x, shelter.y - 28);
  ctx.lineTo(shelter.x + 30, shelter.y + 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2c2118';
  ctx.beginPath();
  ctx.moveTo(shelter.x - 12, shelter.y + 14);
  ctx.lineTo(shelter.x, shelter.y - 8);
  ctx.lineTo(shelter.x + 12, shelter.y + 14);
  ctx.closePath();
  ctx.fill();
}

function drawCampfire(ctx, fire, time, darkness, weather) {
  const lightScale = firelightFactor(weather);
  ctx.fillStyle = '#7d838c';
  for (let i = 0; i < 7; i += 1) {
    const angle = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(fire.x + Math.cos(angle) * 20, fire.y + Math.sin(angle) * 12, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#5d3f27';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(fire.x - 12, fire.y + 4);
  ctx.lineTo(fire.x + 12, fire.y - 4);
  ctx.moveTo(fire.x - 12, fire.y - 4);
  ctx.lineTo(fire.x + 12, fire.y + 4);
  ctx.stroke();
  const flicker = 1 + Math.sin(time * 11 + fire.x) * 0.14 + Math.sin(time * 23) * 0.07;
  const glow = ctx.createRadialGradient(fire.x, fire.y - 8, 4, fire.x, fire.y - 8, 60 * flicker);
  glow.addColorStop(0, 'rgba(255,214,120,0.9)');
  glow.addColorStop(0.5, 'rgba(255,140,50,0.45)');
  glow.addColorStop(1, 'rgba(255,120,30,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(fire.x, fire.y - 8, 60 * flicker, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff8c2e';
  ctx.beginPath();
  ctx.moveTo(fire.x - 11 * flicker, fire.y + 2);
  ctx.quadraticCurveTo(fire.x - 7 * flicker, fire.y - 26 * flicker, fire.x, fire.y - 34 * flicker);
  ctx.quadraticCurveTo(fire.x + 7 * flicker, fire.y - 26 * flicker, fire.x + 11 * flicker, fire.y + 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd76e';
  ctx.beginPath();
  ctx.moveTo(fire.x - 6 * flicker, fire.y + 2);
  ctx.quadraticCurveTo(fire.x - 3 * flicker, fire.y - 14 * flicker, fire.x, fire.y - 20 * flicker);
  ctx.quadraticCurveTo(fire.x + 3 * flicker, fire.y - 14 * flicker, fire.x + 6 * flicker, fire.y + 2);
  ctx.closePath();
  ctx.fill();
  if (darkness > 0.2) {
    const halo = ctx.createRadialGradient(fire.x, fire.y - 8, 10, fire.x, fire.y - 8, CAMPFIRE_LIGHT_RADIUS * lightScale);
    halo.addColorStop(0, `rgba(255,180,80,${0.30 * darkness})`);
    halo.addColorStop(1, 'rgba(255,180,80,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(fire.x, fire.y - 8, CAMPFIRE_LIGHT_RADIUS * lightScale, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** A spike trap: wooden jaws, half-buried, waiting to snap. */
function drawTrap(ctx, trap) {
  if (trap.sprung) return;
  const ready = trap.armed >= 1.2;
  ctx.strokeStyle = '#8a5a2e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(trap.x - 16, trap.y + 6);
  ctx.lineTo(trap.x, trap.y - 10);
  ctx.lineTo(trap.x + 16, trap.y + 6);
  ctx.closePath();
  ctx.stroke();
  ctx.fillStyle = ready ? '#c98f4e' : '#7a6a55';
  for (const [ox, oy] of [[-12, -2], [0, -8], [12, -2]]) {
    ctx.beginPath();
    ctx.moveTo(trap.x + ox - 3, trap.y + oy + 6);
    ctx.lineTo(trap.x + ox, trap.y + oy - 4);
    ctx.lineTo(trap.x + ox + 3, trap.y + oy + 6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(trap.x, trap.y + 8, 18, 5, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** The bear: twice a wolf, brown, humped, and unbothered by firelight. */
function drawBear(ctx, bear, time, darkness) {
  const bob = Math.sin(time * 6 + bear.x) * 1.5;
  ctx.save();
  ctx.translate(bear.x, bear.y + bob);
  ctx.scale(bear.facing, 1);
  // Body: big brown hump.
  ctx.fillStyle = '#6b4a2f';
  ctx.beginPath();
  ctx.ellipse(0, -16, 36, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7d5a3a';
  ctx.beginPath();
  ctx.ellipse(-6, -32, 20, 14, -0.3, 0, Math.PI * 2);
  ctx.fill();
  // Head with round ears and a pale snout.
  ctx.fillStyle = '#6b4a2f';
  ctx.beginPath();
  ctx.arc(30, -24, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(22, -36, 6, 0, Math.PI * 2);
  ctx.arc(34, -38, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c9a87a';
  ctx.beginPath();
  ctx.ellipse(42, -20, 8, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  const eyeColor = darkness > 0.4 ? '#ffb347' : '#1d2126';
  ctx.fillStyle = eyeColor;
  ctx.beginPath();
  ctx.arc(33, -28, 2.6, 0, Math.PI * 2);
  ctx.fill();
  // Heavy legs, slow gait.
  ctx.strokeStyle = '#5a3d26';
  ctx.lineWidth = 7;
  const legSwing = Math.sin(time * 6 + bear.x) * 4;
  ctx.beginPath();
  ctx.moveTo(-20, 0);
  ctx.lineTo(-20 + legSwing, 16);
  ctx.moveTo(18, 0);
  ctx.lineTo(18 - legSwing, 16);
  ctx.stroke();
  ctx.restore();
}

function drawWolf(ctx, wolf, time, darkness) {
  const bob = Math.sin(time * 10 + wolf.x) * 1.5;
  const s = 1;
  ctx.save();
  ctx.translate(wolf.x, wolf.y + bob);
  ctx.scale(wolf.facing, 1);
  ctx.fillStyle = '#5a6068';
  ctx.beginPath();
  ctx.ellipse(0, -8, 24 * s, 12 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-22 * s, -12);
  ctx.lineTo(-30 * s, -22);
  ctx.lineTo(-26 * s, -8);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(20 * s, -16, 11 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(14 * s, -26);
  ctx.lineTo(17 * s, -34);
  ctx.lineTo(21 * s, -25);
  ctx.closePath();
  ctx.moveTo(24 * s, -26);
  ctx.lineTo(27 * s, -34);
  ctx.lineTo(30 * s, -25);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3d4248';
  ctx.beginPath();
  ctx.ellipse(26 * s, -13, 7 * s, 4.5 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  const eyeColor = darkness > 0.4 ? '#ff5a4e' : '#1d2126';
  ctx.fillStyle = eyeColor;
  ctx.beginPath();
  ctx.arc(23 * s, -19, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#4a5058';
  ctx.lineWidth = 4;
  const legSwing = Math.sin(time * 12 + wolf.x) * 4;
  ctx.beginPath();
  ctx.moveTo(-12, 2);
  ctx.lineTo(-12 + legSwing, 12);
  ctx.moveTo(12, 2);
  ctx.lineTo(12 - legSwing, 12);
  ctx.stroke();
  ctx.restore();
}

function drawPlayer(ctx, player, time) {
  const legSwing = player.moving ? Math.sin(player.walkCycle) * 6 : 0;
  ctx.save();
  ctx.translate(player.x, player.y);
  if (player.hurtFlash > 0) ctx.globalAlpha = 0.55 + Math.sin(time * 40) * 0.25;
  ctx.strokeStyle = '#3a2c20';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-6, 0);
  ctx.lineTo(-6 + legSwing, 12);
  ctx.moveTo(6, 0);
  ctx.lineTo(6 - legSwing, 12);
  ctx.stroke();
  // Body: teal tunic with a brown satchel.
  ctx.fillStyle = '#2e7d6b';
  ctx.beginPath();
  ctx.ellipse(0, -14, 13, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7a5a34';
  ctx.fillRect(player.facing >= 0 ? 4 : -14, -18, 10, 9);
  // Head and wide-brimmed hat.
  ctx.fillStyle = '#e8b98a';
  ctx.beginPath();
  ctx.arc(0, -34, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6b4a2f';
  ctx.beginPath();
  ctx.ellipse(0, -40, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-7, -50, 14, 10);
  // Axe: rests on the shoulder, swings out when gathering or attacking.
  const swing = player.swingTimer > 0 ? Math.sin((1 - player.swingTimer / 0.7) * Math.PI) * -1.4 : -0.25;
  ctx.save();
  ctx.translate(player.facing * 12, -22);
  ctx.rotate(player.facing * swing);
  ctx.strokeStyle = '#7a5a34';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(player.facing * 14, -14);
  ctx.stroke();
  ctx.fillStyle = '#b9c0c8';
  ctx.beginPath();
  ctx.moveTo(player.facing * 14, -14);
  ctx.lineTo(player.facing * 22, -20);
  ctx.lineTo(player.facing * 22, -8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.restore();
  // Soft shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + 13, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawFloaters(ctx, world, camera) {
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px system-ui, sans-serif';
  for (const floater of world.floaters) {
    ctx.globalAlpha = Math.min(1, floater.life);
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.lineWidth = 3;
    ctx.strokeText(floater.text, floater.x - camera.x, floater.y - camera.y);
    ctx.fillStyle = floater.color;
    ctx.fillText(floater.text, floater.x - camera.x, floater.y - camera.y);
  }
  ctx.globalAlpha = 1;
}

function drawNightOverlay(ctx, world, camera, darkness, viewWidth, viewHeight) {
  if (darkness <= 0) return;
  ctx.fillStyle = `rgba(8,14,28,${0.62 * darkness})`;
  ctx.fillRect(0, 0, viewWidth, viewHeight);
  // Stars.
  if (darkness > 0.4) {
    ctx.fillStyle = `rgba(255,255,255,${0.8 * darkness})`;
    for (let i = 0; i < 60; i += 1) {
      const sx = ((i * 173) % viewWidth) + ((i * 7) % 13);
      const sy = ((i * 97) % (viewHeight * 0.45)) + 8;
      const twinkle = 0.5 + Math.sin(i * 3.1) * 0.5;
      ctx.globalAlpha = twinkle * darkness;
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
    // Moon, clear of the HUD panels.
    ctx.fillStyle = '#f2ead0';
    ctx.beginPath();
    ctx.arc(viewWidth - 110, 150, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(8,14,28,0.25)';
    ctx.beginPath();
    ctx.arc(viewWidth - 118, 142, 7, 0, Math.PI * 2);
    ctx.arc(viewWidth - 102, 158, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Fireflies: tiny green-gold lights drifting out of the bushes at night. */
function drawFireflies(ctx, world, camera, time) {
  for (const fly of world.fireflies) {
    const pulse = 0.4 + 0.6 * Math.abs(Math.sin(time * 2 + fly.phase));
    ctx.globalAlpha = pulse;
    const glow = ctx.createRadialGradient(fly.x - camera.x, fly.y - camera.y, 1, fly.x - camera.x, fly.y - camera.y, 9);
    glow.addColorStop(0, 'rgba(190,255,120,0.9)');
    glow.addColorStop(1, 'rgba(190,255,120,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(fly.x - camera.x, fly.y - camera.y, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** The torch's portable light: a warm halo that follows the player. */
function drawTorchGlow(ctx, player, camera, darkness) {
  if (!player.torch) return;
  const glow = ctx.createRadialGradient(player.x - camera.x, player.y - 16 - camera.y, 6, player.x - camera.x, player.y - 16 - camera.y, TORCH_LIGHT_RADIUS);
  glow.addColorStop(0, `rgba(255,190,90,${0.28 + 0.12 * darkness})`);
  glow.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(player.x - camera.x, player.y - 16 - camera.y, TORCH_LIGHT_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  // The torch itself, in the player's hand.
  ctx.strokeStyle = '#7a5a34';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(player.x - camera.x + player.facing * 12, player.y - 22 - camera.y);
  ctx.lineTo(player.x - camera.x + player.facing * 18, player.y - 34 - camera.y);
  ctx.stroke();
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.arc(player.x - camera.x + player.facing * 18, player.y - 38 - camera.y, 5, 0, Math.PI * 2);
  ctx.fill();
}

/** Rain: slanting streaks, a darker sky, and the lightning flash. */
function drawRain(ctx, world, viewWidth, viewHeight) {
  if (!isRaining(world.weather)) return;
  ctx.fillStyle = 'rgba(20,32,48,0.18)';
  ctx.fillRect(0, 0, viewWidth, viewHeight);
  ctx.strokeStyle = 'rgba(174,194,224,0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (const drop of world.weather.drops) {
    ctx.moveTo(drop.x, drop.y);
    ctx.lineTo(drop.x - 6, drop.y + drop.length);
  }
  ctx.stroke();
  if (world.weather.flash > 0) {
    ctx.fillStyle = `rgba(220,230,255,${0.35 * world.weather.flash})`;
    ctx.fillRect(0, 0, viewWidth, viewHeight);
  }
}

/**
 * Minimap, bottom right: the whole island at a glance — player, fires,
 * shelter, traps, and every red dot hunting you. The danger, before it
 * arrives on screen.
 */
function drawMinimap(ctx, world, player, viewWidth, viewHeight) {
  const mapWidth = 168;
  const mapHeight = 122;
  const x = viewWidth - mapWidth - 16;
  const y = viewHeight - mapHeight - 16;
  ctx.fillStyle = 'rgba(10,16,12,0.66)';
  ctx.beginPath();
  ctx.roundRect(x - 6, y - 6, mapWidth + 12, mapHeight + 12, 8);
  ctx.fill();
  const scaleX = mapWidth / WORLD_WIDTH;
  const scaleY = mapHeight / WORLD_HEIGHT;
  const dot = (wx, wy) => [x + wx * scaleX, y + wy * scaleY];
  ctx.fillStyle = 'rgba(126,168,92,0.5)';
  ctx.fillRect(x, y, mapWidth, mapHeight);
  ctx.strokeStyle = 'rgba(217,196,138,0.7)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 3, y + 3, mapWidth - 6, mapHeight - 6);
  for (const fire of world.campfires) {
    const [px, py] = dot(fire.x, fire.y);
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(px, py, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const shelter of world.shelters) {
    const [px, py] = dot(shelter.x, shelter.y);
    ctx.fillStyle = '#8fe388';
    ctx.fillRect(px - 3, py - 3, 6, 6);
  }
  for (const trap of world.traps) {
    const [px, py] = dot(trap.x, trap.y);
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(px, py, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const wolf of world.wolves) {
    const [px, py] = dot(wolf.x, wolf.y);
    ctx.fillStyle = '#ff5a4e';
    ctx.beginPath();
    ctx.arc(px, py, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const bear of world.bears) {
    const [px, py] = dot(bear.x, bear.y);
    ctx.fillStyle = '#c0392b';
    ctx.beginPath();
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  const [playerX, playerY] = dot(player.x, player.y);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(playerX, playerY, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2e7d6b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(playerX, playerY, 5.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#e8f0e4';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('PETA — merah: bahaya', x, y - 10);
}

function bar(ctx, x, y, width, height, fraction, fill, label, valueText) {
  ctx.fillStyle = 'rgba(10,14,12,0.72)';
  ctx.beginPath();
  ctx.roundRect(x - 4, y - 4, width + 8, height + 8, 6);
  ctx.fill();
  ctx.fillStyle = '#20261f';
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 4);
  ctx.fill();
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(0, width * fraction), height, 4);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 8, y + height / 2 + 5);
  ctx.textAlign = 'right';
  ctx.fillText(valueText, x + width - 8, y + height / 2 + 5);
  ctx.textAlign = 'left';
}

function inventoryIcon(ctx, kind, x, y) {
  if (kind === 'wood') {
    ctx.fillStyle = '#8a5a2e';
    ctx.fillRect(x - 8, y - 3, 16, 7);
    ctx.fillStyle = '#c98f4e';
    ctx.beginPath();
    ctx.arc(x + 8, y, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'stone') {
    ctx.fillStyle = '#9aa2ad';
    ctx.beginPath();
    ctx.ellipse(x, y, 8, 6, 0.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'berry') {
    ctx.fillStyle = '#e86a7a';
    ctx.beginPath();
    ctx.arc(x - 4, y + 2, 4, 0, Math.PI * 2);
    ctx.arc(x + 4, y - 2, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'meat') {
    ctx.fillStyle = '#c98a5e';
    ctx.beginPath();
    ctx.ellipse(x, y, 8, 5, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f2ead0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 7, y - 3);
    ctx.lineTo(x + 11, y - 7);
    ctx.stroke();
  }
}

function drawHud(ctx, world, player, viewWidth) {
  const panel = { x: 16, y: 14, width: 300 };
  ctx.fillStyle = 'rgba(10,16,12,0.62)';
  ctx.beginPath();
  ctx.roundRect(panel.x - 8, panel.y - 8, panel.width + 16, 136, 10);
  ctx.fill();
  bar(ctx, panel.x, panel.y, 300, 20, player.health / MAX_HEALTH, player.health < 30 ? '#e0483c' : '#58b368', 'HEALTH', `${Math.ceil(player.health)}`);
  bar(ctx, panel.x, panel.y + 30, 300, 20, player.hunger / MAX_HUNGER, player.hunger < 30 ? '#e08a2e' : '#e8a13c', 'HUNGER', `${Math.ceil(player.hunger)}`);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px system-ui, sans-serif';
  const objective = world.day > DAYS_TO_WIN
    ? 'Kamu bertahan!'
    : `Bertahan ${DAYS_TO_WIN} malam — malam ke-${world.day} ${isDaytime(world) ? 'siang' : 'malam'}`;
  ctx.fillText(objective, panel.x, panel.y + 78);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(player.campfiresBuilt === 0 && player.sheltersBuilt === 0
    ? 'Kumpulkan kayu + batu, lalu bangun api unggun (1)'
    : player.sheltersBuilt === 0
      ? 'Api unggun menyala — bangun shelter (2) untuk tidur'
      : 'Tidur di shelter (R) saat malam untuk lewati malam',
  panel.x, panel.y + 100);
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = player.torch ? '#ffb347' : '#9aa2ad';
  ctx.fillText(player.torch ? 'Obor menyala — malam lebih terang' : 'Obor belum dibuat (3): 2 kayu + 1 batu', panel.x, panel.y + 118);

  // Day / night dial, top centre.
  const dialX = viewWidth / 2;
  ctx.fillStyle = 'rgba(10,16,12,0.62)';
  ctx.beginPath();
  ctx.roundRect(dialX - 110, 8, 220, 72, 10);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`HARI ${world.day}`, dialX, 28);
  const arcCenterY = 64;
  const arcRadius = 24;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(dialX, arcCenterY, arcRadius, Math.PI, 0);
  ctx.stroke();
  const orbX = dialX + Math.cos(Math.PI + world.timeOfDay * Math.PI) * arcRadius;
  const orbY = arcCenterY - Math.sin(world.timeOfDay * Math.PI) * arcRadius;
  ctx.fillStyle = isDaytime(world) ? '#ffd94d' : '#e8e4d0';
  ctx.beginPath();
  ctx.arc(orbX, orbY, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = '#cfe3d0';
  ctx.fillText(isRaining(world.weather) ? 'HUJAN' : (isDaytime(world) ? 'SIANG' : 'MALAM'), dialX, 78);
  ctx.textAlign = 'left';

  // Inventory, top right.
  const slots = [
    ['wood', 'Kayu', player.inventory.wood],
    ['stone', 'Batu', player.inventory.stone],
    ['berry', 'Buah', player.inventory.berry],
    ['meat', 'Daging', player.inventory.meat],
  ];
  const slotSize = 62;
  const slotsX = viewWidth - 16 - slots.length * (slotSize + 8);
  ctx.fillStyle = 'rgba(10,16,12,0.62)';
  ctx.beginPath();
  ctx.roundRect(slotsX - 8, 6, slots.length * (slotSize + 8) + 8, 78, 10);
  ctx.fill();
  slots.forEach(([kind, label, count], i) => {
    const x = slotsX + i * (slotSize + 8);
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.beginPath();
    ctx.roundRect(x, 14, slotSize, slotSize, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, 14, slotSize, slotSize);
    inventoryIcon(ctx, kind, x + slotSize / 2, 38);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(count), x + slotSize / 2, 68);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = '#cfe3d0';
    ctx.fillText(label, x + slotSize / 2, 80);
  });
  ctx.textAlign = 'left';

  // Build bar, bottom centre.
  const affordFire = player.inventory.wood >= CAMPFIRE_COST.wood && player.inventory.stone >= CAMPFIRE_COST.stone;
  const affordShelter = player.inventory.wood >= SHELTER_COST.wood && player.inventory.stone >= SHELTER_COST.stone;
  const affordTorch = !player.torch && player.inventory.wood >= TORCH_COST.wood && player.inventory.stone >= TORCH_COST.stone;
  const affordTrap = player.inventory.wood >= TRAP_COST.wood && player.inventory.stone >= TRAP_COST.stone;
  const buildText = `[1] Api ${CAMPFIRE_COST.wood}k+${CAMPFIRE_COST.stone}b  [2] Shelter ${SHELTER_COST.wood}k+${SHELTER_COST.stone}b  [3] Obor ${TORCH_COST.wood}k+${TORCH_COST.stone}b  [4] Perangkap ${TRAP_COST.wood}k+${TRAP_COST.stone}b  [C] Masak  [Q] Makan  [E] Kumpul  [Spasi] Serang`;
  ctx.font = 'bold 14px system-ui, sans-serif';
  const buildWidth = ctx.measureText(buildText).width + 28;
  ctx.fillStyle = 'rgba(10,16,12,0.66)';
  ctx.beginPath();
  ctx.roundRect((viewWidth - buildWidth) / 2, VIEW_HEIGHT - 46, buildWidth, 32, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(buildText, viewWidth / 2, VIEW_HEIGHT - 24);
  const craftStates = [
    [affordFire, 'Api unggun siap dibangun'],
    [affordShelter, 'Shelter siap dibangun'],
    [affordTorch, 'Obor siap dibuat'],
    [affordTrap, 'Perangkap siap dipasang'],
    [canCook(player, world), 'Daging bisa dimasak di api (C)'],
  ].filter(([ready]) => ready);
  ctx.fillStyle = '#8fe388';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(craftStates.length > 0 ? craftStates.map(([, text]) => text).join('  •  ') : 'Kumpulkan kayu + batu untuk membangun', viewWidth / 2, VIEW_HEIGHT - 56);
  ctx.textAlign = 'left';

  // Event messages, bottom left.
  ctx.font = '13px system-ui, sans-serif';
  world.messages.forEach((message, i) => {
    ctx.globalAlpha = Math.min(1, message.life);
    ctx.fillStyle = '#ffe9b0';
    ctx.fillText(message.text, 16, VIEW_HEIGHT - 70 - i * 20);
  });
  ctx.globalAlpha = 1;

  // Low hunger warning.
  if (player.hunger < 30 && !world.over && !world.won) {
    ctx.fillStyle = '#ff8a5e';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Kamu lapar! Makan buah (Q) sebelum kelaparan.', viewWidth / 2, 96);
    ctx.textAlign = 'left';
  }
}

function overlayPanel(ctx, viewWidth, viewHeight) {
  ctx.fillStyle = 'rgba(8,14,12,0.66)';
  ctx.fillRect(0, 0, viewWidth, viewHeight);
}

function bigTitle(ctx, text, y, size, color) {
  ctx.font = `bold ${size}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillText(text, VIEW_WIDTH / 2 + 3, y + 3);
  ctx.fillStyle = color;
  ctx.fillText(text, VIEW_WIDTH / 2, y);
  ctx.textAlign = 'left';
}

function drawTitleScreen(ctx, world, player, time) {
  overlayPanel(ctx, VIEW_WIDTH, VIEW_HEIGHT);
  bigTitle(ctx, 'PULAU SENJA', 190, 84, '#ffd94d');
  ctx.font = '20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8f0e4';
  ctx.fillText('Terdampar di pulau antah-berantah. Bertahanlah tiga malam.', VIEW_WIDTH / 2, 236);
  ctx.fillText('Kumpulkan kayu, batu, dan buah. Bangun api unggun dan shelter.', VIEW_WIDTH / 2, 266);
  ctx.fillText('Saat malam tiba, serigala keluar berburu — dan dari malam kedua, beruang.', VIEW_WIDTH / 2, 296);
  ctx.fillText('Hujan bisa turun kapan saja: api meredup, serigala melambat.', VIEW_WIDTH / 2, 324);
  const lines = [
    'WASD / Panah — bergerak',
    'E / Klik — kumpul kayu, batu, buah',
    'Spasi / Klik makhluk — serang dengan kapak',
    '1 — bangun Api Unggun (5 kayu + 3 batu)',
    '2 — bangun Shelter (8 kayu + 4 batu)',
    '3 — buat Obor (2 kayu + 1 batu, cahaya ikut kemana-mana)',
    '4 — pasang Perangkap Duri (3 kayu + 2 batu)',
    'C — masak daging di api unggun (+45 lapar, daging mentah cuma +30)',
    'Q — makan      R — tidur di shelter (malam)      M — bisu',
  ];
  ctx.font = '16px system-ui, sans-serif';
  lines.forEach((line, i) => {
    ctx.fillStyle = '#cfe3d0';
    ctx.fillText(line, VIEW_WIDTH / 2, 372 + i * 26);
  });
  const pulse = 0.65 + Math.sin(time * 3) * 0.35;
  ctx.globalAlpha = pulse;
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('KLIK ATAU TEKAN ENTER UNTUK MULAI', VIEW_WIDTH / 2, 620);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function drawEndScreen(ctx, world, player, won) {
  overlayPanel(ctx, VIEW_WIDTH, VIEW_HEIGHT);
  bigTitle(ctx, won ? 'KAMU BERTAHAN!' : 'KAMU TIDAK SELAMAT', won ? 240 : 240, 64, won ? '#8fe388' : '#ff6b5e');
  ctx.font = '19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8f0e4';
  if (won) {
    ctx.fillText(`Tiga malam di Pulau Senja kau lewati — api unggunmu tak pernah padam.`, VIEW_WIDTH / 2, 300);
  } else {
    ctx.fillText(`Pulau Senja menelanmu di hari ke-${world.day}.`, VIEW_WIDTH / 2, 300);
  }
  const stats = [
    `Hari bertahan: ${world.day}`,
    `Sumber daya dikumpulkan: ${player.gathered}`,
    `Api unggun dibangun: ${player.campfiresBuilt}    Shelter: ${player.sheltersBuilt}    Perangkap: ${player.trapsBuilt}`,
    `Serigala dikalahkan: ${player.wolvesBeaten}    Beruang dikalahkan: ${player.bearsBeaten}`,
    `Daging dimasak di api unggun: ${player.cooked}`,
  ];
  ctx.font = '17px system-ui, sans-serif';
  stats.forEach((line, i) => {
    ctx.fillStyle = '#cfe3d0';
    ctx.fillText(line, VIEW_WIDTH / 2, 360 + i * 30);
  });
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('Tekan ENTER untuk main lagi', VIEW_WIDTH / 2, 540);
  ctx.textAlign = 'left';
}

/** Draw one frame. `screen` is title / play / over / win; `time` is seconds. */
export function drawGame(ctx, world, player, screen, time) {
  const viewWidth = VIEW_WIDTH;
  const viewHeight = VIEW_HEIGHT;
  const darkness = darknessLevel(world);
  const camera = cameraFor(player, viewWidth, viewHeight);

  drawGround(ctx, world, camera, darkness, viewWidth, viewHeight);

  ctx.save();
  ctx.translate(-camera.x, -camera.y);
  const drawables = [];
  drawables.push({ y: world.pond.y, draw: () => drawPond(ctx, world.pond, time) });
  for (const pine of world.pines) drawables.push({ y: pine.y, draw: () => drawPine(ctx, pine, time) });
  for (const tree of world.trees) drawables.push({ y: tree.y, draw: () => drawTree(ctx, tree, time) });
  for (const rock of world.rocks) drawables.push({ y: rock.y, draw: () => drawRock(ctx, rock) });
  for (const bush of world.bushes) drawables.push({ y: bush.y, draw: () => drawBush(ctx, bush) });
  for (const shelter of world.shelters) drawables.push({ y: shelter.y, draw: () => drawShelter(ctx, shelter) });
  for (const trap of world.traps) drawables.push({ y: trap.y, draw: () => drawTrap(ctx, trap) });
  for (const fire of world.campfires) drawables.push({ y: fire.y, draw: () => drawCampfire(ctx, fire, time, darkness, world.weather) });
  for (const wolf of world.wolves) drawables.push({ y: wolf.y, draw: () => drawWolf(ctx, wolf, time, darkness) });
  for (const bear of world.bears) drawables.push({ y: bear.y, draw: () => drawBear(ctx, bear, time, darkness) });
  drawables.push({ y: player.y, draw: () => drawPlayer(ctx, player, time) });
  drawables.sort((a, b) => a.y - b.y);
  for (const item of drawables) item.draw();

  for (const particle of world.particles) {
    ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  drawFloaters(ctx, world, camera);
  ctx.restore();

  drawNightOverlay(ctx, world, camera, darkness, viewWidth, viewHeight);
  drawFireflies(ctx, world, camera, time);
  drawTorchGlow(ctx, player, camera, darkness);
  drawRain(ctx, world, viewWidth, viewHeight);

  if (screen === SCREEN_PLAY || screen === SCREEN_OVER || screen === SCREEN_WIN) {
    drawHud(ctx, world, player, viewWidth);
    drawMinimap(ctx, world, player, viewWidth, viewHeight);
  }
  // Arrows last, so they sit on top of the HUD panels, never behind them.
  if (screen === SCREEN_PLAY) drawDangerArrows(ctx, world, player, time);
  if (screen === SCREEN_TITLE) drawTitleScreen(ctx, world, player, time);
  if (screen === SCREEN_OVER) drawEndScreen(ctx, world, player, false);
  if (screen === SCREEN_WIN) drawEndScreen(ctx, world, player, true);
}
