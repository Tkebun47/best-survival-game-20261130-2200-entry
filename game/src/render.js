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
  VIEW_HEIGHT,
  VIEW_WIDTH,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './config.js';
import { darknessLevel, isDaytime } from './world.js';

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

function drawCampfire(ctx, fire, time, darkness) {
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
    const halo = ctx.createRadialGradient(fire.x, fire.y - 8, 10, fire.x, fire.y - 8, CAMPFIRE_LIGHT_RADIUS);
    halo.addColorStop(0, `rgba(255,180,80,${0.30 * darkness})`);
    halo.addColorStop(1, 'rgba(255,180,80,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(fire.x, fire.y - 8, CAMPFIRE_LIGHT_RADIUS, 0, Math.PI * 2);
    ctx.fill();
  }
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
  ctx.roundRect(panel.x - 8, panel.y - 8, panel.width + 16, 118, 10);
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
  ctx.fillText(isDaytime(world) ? 'SIANG' : 'MALAM', dialX, 78);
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
  const buildText = `[1] Api Unggun ${CAMPFIRE_COST.wood} kayu+${CAMPFIRE_COST.stone} batu    [2] Shelter ${SHELTER_COST.wood} kayu+${SHELTER_COST.stone} batu    [Q] Makan    [E] Kumpul    [Spasi] Serang`;
  ctx.font = 'bold 14px system-ui, sans-serif';
  const buildWidth = ctx.measureText(buildText).width + 28;
  ctx.fillStyle = 'rgba(10,16,12,0.66)';
  ctx.beginPath();
  ctx.roundRect((viewWidth - buildWidth) / 2, VIEW_HEIGHT - 46, buildWidth, 32, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(buildText, viewWidth / 2, VIEW_HEIGHT - 24);
  ctx.fillStyle = affordFire ? '#8fe388' : '#9aa2ad';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(affordFire ? 'Api unggun siap dibangun' : 'Api unggun belum cukup bahan', viewWidth / 2 - 190, VIEW_HEIGHT - 56);
  ctx.fillStyle = affordShelter ? '#8fe388' : '#9aa2ad';
  ctx.textAlign = 'right';
  ctx.fillText(affordShelter ? 'Shelter siap dibangun' : 'Shelter belum cukup bahan', viewWidth / 2 + 190, VIEW_HEIGHT - 56);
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
  ctx.fillText('Saat malam tiba, serigala keluar berburu.', VIEW_WIDTH / 2, 296);
  const lines = [
    'WASD / Panah — bergerak',
    'E / Klik — kumpul kayu, batu, buah',
    'Spasi / Klik serigala — serang dengan kapak',
    '1 — bangun Api Unggun (5 kayu + 3 batu)',
    '2 — bangun Shelter (8 kayu + 4 batu)',
    'Q — makan      R — tidur di shelter (malam)      M — bisu',
  ];
  ctx.font = '16px system-ui, sans-serif';
  lines.forEach((line, i) => {
    ctx.fillStyle = '#cfe3d0';
    ctx.fillText(line, VIEW_WIDTH / 2, 360 + i * 28);
  });
  const pulse = 0.65 + Math.sin(time * 3) * 0.35;
  ctx.globalAlpha = pulse;
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('KLIK ATAU TEKAN ENTER UNTUK MULAI', VIEW_WIDTH / 2, 580);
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
    `Api unggun dibangun: ${player.campfiresBuilt}    Shelter: ${player.sheltersBuilt}`,
    `Serigala dikalahkan: ${player.wolvesBeaten}`,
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
  for (const tree of world.trees) drawables.push({ y: tree.y, draw: () => drawTree(ctx, tree, time) });
  for (const rock of world.rocks) drawables.push({ y: rock.y, draw: () => drawRock(ctx, rock) });
  for (const bush of world.bushes) drawables.push({ y: bush.y, draw: () => drawBush(ctx, bush) });
  for (const shelter of world.shelters) drawables.push({ y: shelter.y, draw: () => drawShelter(ctx, shelter) });
  for (const fire of world.campfires) drawables.push({ y: fire.y, draw: () => drawCampfire(ctx, fire, time, darkness) });
  for (const wolf of world.wolves) drawables.push({ y: wolf.y, draw: () => drawWolf(ctx, wolf, time, darkness) });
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

  if (screen === SCREEN_PLAY || screen === SCREEN_OVER || screen === SCREEN_WIN) {
    drawHud(ctx, world, player, viewWidth);
  }
  if (screen === SCREEN_TITLE) drawTitleScreen(ctx, world, player, time);
  if (screen === SCREEN_OVER) drawEndScreen(ctx, world, player, false);
  if (screen === SCREEN_WIN) drawEndScreen(ctx, world, player, true);
}
