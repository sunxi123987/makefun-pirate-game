// Everything the eye sees: the charted sea, the ships, the cannon arc, the
// crew and cargo panels, the trade table and the title screens. Canvas only,
// drawn from the simulation state, so a screenshot is the game itself.
import { CONFIG } from './config.js';
import { clamp, dist } from './rng.js';
import { compassPoint } from './wind.js';
import { cargoUsed } from './ship.js';
import { firingArc } from './cannon.js';

const SEA_DEEP = '#0b3547';
const SEA_SHALLOW = '#14607a';
const SAND = '#d9b77c';
const SAND_DARK = '#b98f56';
const PARCHMENT = 'rgba(232, 214, 170, 0.92)';
const INK = '#2a1f14';
const GOLD = '#e8b64c';
const PANEL = 'rgba(16, 28, 38, 0.82)';

// A small helper for text with a soft shadow, readable over the sea.
function label(ctx, text, x, y, size, color, align = 'left', font = 'Georgia') {
  ctx.font = `${size}px ${font}, serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillText(text, x + 1, y + 1);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, color) {
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 4);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w * clamp(frac, 0, 1), h, 4);
  ctx.fill();
}

// ---------------------------------------------------------------- the sea

function drawSea(ctx, cam, tick, world) {
  const { w, h } = { w: CONFIG.viewWidth, h: CONFIG.viewHeight };
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, SEA_DEEP);
  grad.addColorStop(0.5, '#0e4258');
  grad.addColorStop(1, SEA_SHALLOW);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Chart rhumb lines: faint great-circle spokes from the sea's heart.
  ctx.save();
  ctx.strokeStyle = 'rgba(232, 214, 170, 0.07)';
  ctx.lineWidth = 1;
  const cx = world.size / 2 - cam.x;
  const cy = world.size / 2 - cam.y;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * 3200, cy + Math.sin(a) * 3200);
    ctx.stroke();
  }
  // Chart grid, every 400 px of sea.
  ctx.strokeStyle = 'rgba(232, 214, 170, 0.05)';
  for (let gx = 0; gx <= world.size; gx += 400) {
    ctx.beginPath();
    ctx.moveTo(gx - cam.x, -cam.y);
    ctx.lineTo(gx - cam.x, world.size - cam.y);
    ctx.stroke();
  }
  for (let gy = 0; gy <= world.size; gy += 400) {
    ctx.beginPath();
    ctx.moveTo(-cam.x, gy - cam.y);
    ctx.lineTo(world.size - cam.x, gy - cam.y);
    ctx.stroke();
  }
  ctx.restore();

  // Swell: deterministic sine strokes that breathe with the tick.
  ctx.strokeStyle = 'rgba(190, 230, 240, 0.16)';
  ctx.lineWidth = 2;
  const t = tick * 0.016;
  for (let i = 0; i < 26; i++) {
    const wx = ((i * 397 + 120) % world.size) - cam.x;
    const wy = ((i * 631 + 80) % world.size) - cam.y;
    const phase = t * 0.7 + i * 1.7;
    ctx.beginPath();
    ctx.moveTo(wx - 26, wy + Math.sin(phase) * 6);
    ctx.quadraticCurveTo(wx, wy + Math.sin(phase + 1) * 10, wx + 26, wy + Math.sin(phase + 2) * 6);
    ctx.stroke();
  }

  // The edge of the charted sea: a parchment border with a warning.
  ctx.strokeStyle = 'rgba(232, 182, 76, 0.5)';
  ctx.lineWidth = 3;
  ctx.setLineDash([18, 10]);
  ctx.strokeRect(4 - cam.x, 4 - cam.y, world.size - 8, world.size - 8);
  ctx.setLineDash([]);
  label(ctx, 'HERE BE SEA MONSTERS', world.size / 2 - cam.x, 30 - cam.y, 15, 'rgba(232,182,76,0.7)', 'center');
}

// ---------------------------------------------------------------- islands

function drawIsland(ctx, isle, cam, tick) {
  const x = isle.x - cam.x;
  const y = isle.y - cam.y;
  ctx.beginPath();
  for (let k = 0; k <= 8; k++) {
    const a = (k % 8) / 8 * Math.PI * 2;
    const r = isle.r * isle.bumps[k % 8];
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (k === 0) ctx.moveTo(px, py);
    else ctx.quadraticCurveTo(x + Math.cos(a - 0.35) * r * 1.05, y + Math.sin(a - 0.35) * r * 1.05, px, py);
  }
  ctx.closePath();
  ctx.fillStyle = SAND;
  ctx.fill();
  ctx.strokeStyle = SAND_DARK;
  ctx.lineWidth = 3;
  ctx.stroke();
  // Inner green: the jungle heart of the island.
  ctx.beginPath();
  ctx.arc(x, y, isle.r * 0.55, 0, Math.PI * 2);
  ctx.fillStyle = '#4a7a3f';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x - isle.r * 0.2, y + isle.r * 0.1, isle.r * 0.3, 0, Math.PI * 2);
  ctx.fillStyle = '#5d8f4a';
  ctx.fill();
  // Palms: a dot trunk and a star of fronds.
  for (let p = 0; p < isle.palms; p++) {
    const pa = (p / isle.palms) * Math.PI * 2 + 0.4;
    const px = x + Math.cos(pa) * isle.r * 0.78;
    const py = y + Math.sin(pa) * isle.r * 0.78;
    ctx.strokeStyle = '#2f5d2a';
    ctx.lineWidth = 2;
    for (let f = 0; f < 5; f++) {
      const fa = pa + (f / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + Math.cos(fa) * 9, py + Math.sin(fa) * 9);
      ctx.stroke();
    }
    ctx.fillStyle = '#3a2a18';
    ctx.beginPath();
    ctx.arc(px, py, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  label(ctx, isle.name, x, y - isle.r - 14, 14, PARCHMENT, 'center');
}

function drawPort(ctx, port, cam) {
  const x = port.x - cam.x;
  const y = port.y - cam.y;
  // Wooden jetty and rooftops.
  ctx.fillStyle = '#6b4a2a';
  ctx.fillRect(x - 26, y - 6, 52, 12);
  ctx.fillStyle = '#8a5a30';
  for (let i = -1; i <= 1; i++) {
    ctx.fillRect(x + i * 18 - 7, y - 22, 14, 16);
    ctx.fillStyle = '#a33327';
    ctx.beginPath();
    ctx.moveTo(x + i * 18 - 9, y - 22);
    ctx.lineTo(x + i * 18, y - 32);
    ctx.lineTo(x + i * 18 + 9, y - 22);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#8a5a30';
  }
  // Anchor mark and name.
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y + 22, 7, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, y + 15);
  ctx.lineTo(x, y + 29);
  ctx.stroke();
  label(ctx, port.name, x, y + 44, 14, PARCHMENT, 'center');
}

function drawTreasure(ctx, treasure, cam, tick) {
  const x = treasure.x - cam.x;
  const y = treasure.y - cam.y;
  if (treasure.dug) return;
  // The red X that marks the spot, pulsing gently.
  const pulse = 1 + Math.sin(tick * 0.05) * 0.12;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(pulse, pulse);
  ctx.strokeStyle = '#c0392b';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-13, -13);
  ctx.lineTo(13, 13);
  ctx.moveTo(13, -13);
  ctx.lineTo(-13, 13);
  ctx.stroke();
  ctx.restore();
  label(ctx, 'X MARKS THE SPOT', x, y - 26, 12, '#ff8a7a', 'center');
}

// ---------------------------------------------------------------- ships

function drawShip(ctx, x, y, angle, scale, opts) {
  // opts: hull color, sail color, flag color, name, sinking (0..1), flash
  const s = scale;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle + Math.PI / 2); // ship art points up; angle 0 is east
  if (opts.sinking > 0) {
    ctx.rotate(opts.sinking * 0.5);
    ctx.globalAlpha = 1 - opts.sinking * 0.8;
    ctx.translate(0, opts.sinking * 14);
  }
  // Hull: a long pointed boat with a gold waterline.
  ctx.beginPath();
  ctx.moveTo(0, -30 * s);
  ctx.quadraticCurveTo(13 * s, -12 * s, 11 * s, 12 * s);
  ctx.quadraticCurveTo(9 * s, 26 * s, 0, 30 * s);
  ctx.quadraticCurveTo(-9 * s, 26 * s, -11 * s, 12 * s);
  ctx.quadraticCurveTo(-13 * s, -12 * s, 0, -30 * s);
  ctx.closePath();
  ctx.fillStyle = opts.flash > 0 ? '#ffffff' : opts.hull;
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Deck planks.
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(-8 * s, i * 9 * s);
    ctx.lineTo(8 * s, i * 9 * s);
    ctx.stroke();
  }
  // Stern castle and bow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(-8 * s, 16 * s, 16 * s, 9 * s);
  // Masts and sails: two billowing sails, fore and main.
  ctx.strokeStyle = '#3a2a18';
  ctx.lineWidth = 2.5 * s;
  ctx.beginPath();
  ctx.moveTo(0, -22 * s);
  ctx.lineTo(0, 24 * s);
  ctx.stroke();
  const billow = Math.sin((opts.tick ?? 0) * 0.05 + x * 0.01) * 2 * s;
  ctx.fillStyle = opts.sail;
  ctx.beginPath();
  ctx.moveTo(0, -20 * s);
  ctx.quadraticCurveTo(15 * s + billow, -12 * s, 12 * s, -2 * s);
  ctx.quadraticCurveTo(0, 2 * s, -12 * s, -2 * s);
  ctx.quadraticCurveTo(-15 * s - billow, -12 * s, 0, -20 * s);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, 2 * s);
  ctx.quadraticCurveTo(12 * s + billow, 8 * s, 10 * s, 18 * s);
  ctx.quadraticCurveTo(0, 21 * s, -10 * s, 18 * s);
  ctx.quadraticCurveTo(-12 * s - billow, 8 * s, 0, 2 * s);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Flag at the masthead.
  ctx.fillStyle = opts.flag;
  ctx.beginPath();
  ctx.moveTo(0, -24 * s);
  ctx.lineTo(13 * s, -21 * s);
  ctx.lineTo(0, -18 * s);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  if (opts.name) label(ctx, opts.name, x, y + 42 * s, 12, '#e8d6aa', 'center');
}

function drawWake(ctx, ship, cam) {
  for (const w of ship.wake) {
    ctx.fillStyle = `rgba(210, 235, 245, ${0.35 * w.life})`;
    ctx.beginPath();
    ctx.arc(w.x - cam.x, w.y - cam.y, 3 + (1 - w.life) * 6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRock(ctx, rock, cam) {
  const x = rock.x - cam.x;
  const y = rock.y - cam.y;
  ctx.fillStyle = '#3d4a52';
  ctx.beginPath();
  ctx.moveTo(x - rock.r, y + rock.r * 0.4);
  ctx.lineTo(x - rock.r * 0.5, y - rock.r);
  ctx.lineTo(x + rock.r * 0.6, y - rock.r * 0.7);
  ctx.lineTo(x + rock.r, y + rock.r * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(210,235,245,0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y, rock.r + 4, 0.3, Math.PI * 1.4);
  ctx.stroke();
}

function drawChest(ctx, chest, cam, tick) {
  const bob = Math.sin(tick * 0.04 + chest.bob) * 3;
  const x = chest.x - cam.x;
  const y = chest.y - cam.y + bob;
  ctx.fillStyle = '#6b4a2a';
  ctx.fillRect(x - 10, y - 7, 20, 13);
  ctx.fillStyle = GOLD;
  ctx.fillRect(x - 2, y - 7, 4, 13);
  ctx.strokeStyle = '#3a2a18';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x - 10, y - 7, 20, 13);
  ctx.fillStyle = 'rgba(232,182,76,0.85)';
  ctx.beginPath();
  ctx.arc(x, y - 8, 2.5 + Math.sin(tick * 0.08) * 1, 0, Math.PI * 2);
  ctx.fill();
}

// ---------------------------------------------------------------- cannon arc

function drawCannonArc(ctx, ship, aimWorld, cam) {
  const arc = firingArc(ship, aimWorld.x, aimWorld.y);
  const x = arc.x - cam.x;
  const y = arc.y - cam.y;
  // Range ring, dashed gold, with the cone filled faintly.
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.arc(x, y, arc.range, arc.angle - arc.spread, arc.angle + arc.spread);
  ctx.closePath();
  ctx.fillStyle = arc.ready ? 'rgba(232,182,76,0.10)' : 'rgba(232,182,76,0.04)';
  ctx.fill();
  ctx.setLineDash([10, 8]);
  ctx.strokeStyle = arc.ready ? GOLD : 'rgba(232,182,76,0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.setLineDash([]);
  // Aim line and the reload ring around the ship.
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(arc.angle) * arc.range, y + Math.sin(arc.angle) * arc.range);
  ctx.strokeStyle = 'rgba(232,182,76,0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, 34, -Math.PI / 2, -Math.PI / 2 + arc.reloadFrac * Math.PI * 2);
  ctx.strokeStyle = arc.ready ? '#7ee787' : GOLD;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
  if (!arc.ready) label(ctx, 'RELOADING…', x, y - 52, 12, GOLD, 'center');
}

// ---------------------------------------------------------------- HUD

function drawStatusPanel(ctx, ship, tick) {
  panel(ctx, 12, 12, 252, 108);
  label(ctx, '⚓ SALT WASP', 24, 30, 16, GOLD);
  label(ctx, `Gold  ${ship.gold}`, 24, 54, 15, '#f5e9c8');
  label(ctx, `Crew  ${ship.crew}    Guns  ${ship.cannons}`, 24, 76, 14, '#f5e9c8');
  label(ctx, 'Hull', 24, 98, 13, '#cbb98a');
  bar(ctx, 66, 91, 150, 13, ship.hull / ship.hullMax, ship.hull > 40 ? '#7ee787' : '#e5534b');
  label(ctx, `${ship.hull}/${ship.hullMax}`, 222, 98, 12, '#f5e9c8');
}

function drawWindCompass(ctx, wind, ship) {
  const cx = CONFIG.viewWidth - 66;
  const cy = 66;
  panel(ctx, cx - 54, 12, 108, 108);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.stroke();
  label(ctx, 'N', 0, -44, 11, '#cbb98a', 'center');
  // Wind arrow: points where the wind blows toward.
  ctx.rotate(wind.direction + Math.PI / 2);
  ctx.fillStyle = '#7ec8e3';
  ctx.beginPath();
  ctx.moveTo(0, -26);
  ctx.lineTo(7, 6);
  ctx.lineTo(0, 0);
  ctx.lineTo(-7, 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  label(ctx, `WIND ${compassPoint(wind.direction)}`, cx, cy + 44, 12, '#7ec8e3', 'center');
  const sailName = ['Furled', 'Half sail', 'Full sail', 'Full sail'][ship.sail] ?? 'Full sail';
  label(ctx, `Sails: ${sailName}`, cx, 132, 12, '#cbb98a', 'center');
}

function drawCargoPanel(ctx, ship) {
  const y0 = CONFIG.viewHeight - 118;
  panel(ctx, 12, y0, 240, 106);
  label(ctx, 'CARGO & CREW', 24, y0 + 18, 13, GOLD);
  const used = cargoUsed(ship);
  label(ctx, `Rum ${ship.cargo.rum}   Sugar ${ship.cargo.sugar}   Spice ${ship.cargo.spice}`, 24, y0 + 42, 14, '#f5e9c8');
  label(ctx, `Hold ${used}/${ship.hold}    Crew ${ship.crew}/${CONFIG.player.crewMax}`, 24, y0 + 64, 13, '#cbb98a');
  bar(ctx, 24, y0 + 78, 216, 10, used / ship.hold, '#d9a441');
  label(ctx, 'WASD sail · Click fire · E dock · R restart', 24, y0 + 100, 11, '#8fa8b5');
}

function drawMinimap(ctx, world, player, enemies, merchants) {
  const size = 150;
  const x0 = CONFIG.viewWidth - size - 12;
  const y0 = CONFIG.viewHeight - size - 12;
  panel(ctx, x0 - 6, y0 - 6, size + 12, size + 12);
  const k = size / world.size;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, y0, size, size);
  ctx.clip();
  ctx.fillStyle = '#0e4258';
  ctx.fillRect(x0, y0, size, size);
  for (const isle of world.islands) {
    ctx.fillStyle = SAND;
    ctx.beginPath();
    ctx.arc(x0 + isle.x * k, y0 + isle.y * k, Math.max(3, isle.r * k), 0, Math.PI * 2);
    ctx.fill();
  }
  for (const p of world.ports) {
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.arc(x0 + p.x * k, y0 + p.y * k, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  if (!world.treasure.dug) {
    ctx.strokeStyle = '#ff6b5e';
    ctx.lineWidth = 2;
    const tx = x0 + world.treasure.x * k;
    const ty = y0 + world.treasure.y * k;
    ctx.beginPath();
    ctx.moveTo(tx - 4, ty - 4);
    ctx.lineTo(tx + 4, ty + 4);
    ctx.moveTo(tx + 4, ty - 4);
    ctx.lineTo(tx - 4, ty + 4);
    ctx.stroke();
  }
  for (const m of merchants) {
    if (m.dead) continue;
    ctx.fillStyle = '#d9c9a3';
    ctx.beginPath();
    ctx.arc(x0 + m.x * k, y0 + m.y * k, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const e of enemies) {
    if (e.dead) continue;
    ctx.fillStyle = e.sunk ? '#666' : '#e5534b';
    ctx.beginPath();
    ctx.arc(x0 + e.x * k, y0 + e.y * k, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x0 + player.x * k, y0 + player.y * k, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x0 + player.x * k, y0 + player.y * k, 6.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  label(ctx, 'CHART', x0 + size / 2, y0 - 16, 11, '#cbb98a', 'center');
}

function drawObjective(ctx, game) {
  const text =
    game.state === 'win'
      ? '🏴‍☠️ PIRATE LEGEND! Press R to sail again.'
      : game.state === 'over'
        ? '💀 The Salt Wasp went down. Press R to sail again.'
        : game.world.treasure.dug
          ? `Sink raiders and reach ${CONFIG.winGold} gold — ${game.player.gold}/${CONFIG.winGold}`
          : `Find the X on Dead Man Isle, sink raiders, reach ${CONFIG.winGold} gold — ${game.player.gold}/${CONFIG.winGold}`;
  label(ctx, text, CONFIG.viewWidth / 2, 24, 15, '#f5e9c8', 'center');
  if (game.message) {
    label(ctx, game.message, CONFIG.viewWidth / 2, 52, 15, GOLD, 'center');
  }
}

// ---------------------------------------------------------------- overlays

function drawDockPrompt(ctx, port) {
  label(ctx, `Press E to dock at ${port.name}`, CONFIG.viewWidth / 2, CONFIG.viewHeight - 140, 16, GOLD, 'center');
}

function drawTradePanel(ctx, trade, ship) {
  const w = 560;
  const h = 470;
  const x0 = (CONFIG.viewWidth - w) / 2;
  const y0 = (CONFIG.viewHeight - h) / 2;
  ctx.fillStyle = 'rgba(6, 12, 18, 0.6)';
  ctx.fillRect(0, 0, CONFIG.viewWidth, CONFIG.viewHeight);
  panel(ctx, x0, y0, w, h);
  label(ctx, `${trade.port.name} — TRADING POST`, x0 + 24, y0 + 30, 18, GOLD);
  label(ctx, `Your gold: ${ship.gold}    Hull: ${ship.hull}/${ship.hullMax}    Crew: ${ship.crew}`, x0 + 24, y0 + 56, 14, '#f5e9c8');
  let y = y0 + 92;
  for (const [key, good] of Object.entries(CONFIG.goods)) {
    const price = trade.port.prices[key];
    label(ctx, `${good.name} — ${price}g each · you hold ${ship.cargo[key]}`, x0 + 24, y, 15, '#f5e9c8');
    trade.buttons.push({ id: `buy-${key}`, x: x0 + 330, y: y - 13, w: 92, h: 26, text: `Buy 1` });
    trade.buttons.push({ id: `sell-${key}`, x: x0 + 432, y: y - 13, w: 92, h: 26, text: `Sell 1` });
    y += 40;
  }
  const rows = [
    ['hire', `Hire a sailor — ${CONFIG.trade.crewCost}g`],
    ['repair', `Repair hull — ${CONFIG.trade.repairCostPerHull}g per point`],
    ['cannons', `+2 cannons — ${CONFIG.trade.cannonCost}g`],
    ['sails', `Faster sails — ${CONFIG.trade.sailCost}g`],
    ['hold', `Bigger hold (+10) — ${CONFIG.trade.holdCost}g`],
  ];
  for (const [id, text] of rows) {
    label(ctx, text, x0 + 24, y, 15, '#f5e9c8');
    trade.buttons.push({ id, x: x0 + 432, y: y - 13, w: 92, h: 26, text: 'Buy' });
    y += 36;
  }
  trade.buttons.push({ id: 'leave', x: x0 + w / 2 - 60, y: y + 6, w: 120, h: 30, text: 'Set sail (E)' });
  for (const b of trade.buttons) {
    ctx.fillStyle = '#274b5f';
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, b.w, b.h, 6);
    ctx.fill();
    ctx.stroke();
    label(ctx, b.text, b.x + b.w / 2, b.y + b.h / 2 + 1, 13, '#f5e9c8', 'center');
  }
  if (trade.message) label(ctx, trade.message, x0 + w / 2, y0 + h - 18, 14, GOLD, 'center');
}

function drawTitle(ctx, game) {
  ctx.fillStyle = 'rgba(6, 14, 22, 0.72)';
  ctx.fillRect(0, 0, CONFIG.viewWidth, CONFIG.viewHeight);
  label(ctx, '☠ BLACKPOWDER TIDE ☠', CONFIG.viewWidth / 2, 190, 52, GOLD, 'center');
  label(ctx, 'A pirate game of wind, guns and gold', CONFIG.viewWidth / 2, 250, 20, '#f5e9c8', 'center');
  const lines = [
    'WASD / arrows — helm and sails (mind the wind: running before it is fast, into it is slow)',
    'Mouse — aim the cannon arc, click to fire a broadside',
    'E — dock at a port to trade rum, sugar and spice, hire crew, repair and upgrade',
    'Find the X on Dead Man Isle, sink the red-sailed raiders, reach 1000 gold to become a legend.',
  ];
  lines.forEach((line, i) => label(ctx, line, CONFIG.viewWidth / 2, 320 + i * 30, 16, '#cbb98a', 'center'));
  label(ctx, 'Press SPACE or click to set sail', CONFIG.viewWidth / 2, 480, 20, '#7ee787', 'center');
}

function drawEndScreen(ctx, game) {
  ctx.fillStyle = 'rgba(6, 12, 18, 0.66)';
  ctx.fillRect(0, 0, CONFIG.viewWidth, CONFIG.viewHeight);
  if (game.state === 'win') {
    label(ctx, '🏴‍☠️ PIRATE LEGEND 🏴‍☠️', CONFIG.viewWidth / 2, 280, 46, GOLD, 'center');
    label(ctx, `The Salt Wasp holds ${game.player.gold} gold. Songs will be sung of Captain Mara Voss.`, CONFIG.viewWidth / 2, 340, 18, '#f5e9c8', 'center');
  } else {
    label(ctx, '💀 THE SALT WASP WENT DOWN 💀', CONFIG.viewWidth / 2, 280, 40, '#e5534b', 'center');
    label(ctx, `The sea keeps ${game.player.gold} gold and ${game.player.sunk} sunken raiders.`, CONFIG.viewWidth / 2, 340, 18, '#f5e9c8', 'center');
  }
  label(ctx, `Raiders sunk: ${game.player.sunk}    Merchants sunk: ${game.player.merchantsSunk}`, CONFIG.viewWidth / 2, 380, 16, '#cbb98a', 'center');
  label(ctx, 'Press R to sail again', CONFIG.viewWidth / 2, 430, 18, '#7ee787', 'center');
}

// ---------------------------------------------------------------- the frame

export function render(ctx, game) {
  const { world, player, camera, tick } = game;
  ctx.clearRect(0, 0, CONFIG.viewWidth, CONFIG.viewHeight);
  drawSea(ctx, camera, tick, world);
  for (const isle of world.islands) drawIsland(ctx, isle, camera, tick);
  drawTreasure(ctx, world.treasure, camera, tick);
  for (const p of world.ports) drawPort(ctx, p, camera);
  for (const rock of world.rocks) drawRock(ctx, rock, camera);
  for (const chest of world.chests) {
    if (!chest.taken) drawChest(ctx, chest, camera, tick);
  }
  drawWake(ctx, player, camera);

  // Cannon arc on the water, under the ships.
  if (game.state === 'play' && !game.trade.open) {
    drawCannonArc(ctx, player, game.aimWorld, camera);
  }

  // Ships, nearest the camera last is unnecessary; draw all.
  for (const m of game.merchants) {
    if (m.dead) continue;
    drawShip(ctx, m.x - camera.x, m.y - camera.y, m.angle, 0.9, {
      hull: '#7a5a34',
      sail: '#d9c9a3',
      flag: '#e8b64c',
      name: m.fleeing ? `${m.name} (fleeing!)` : m.name,
      sinking: m.sunk ? Math.min(1, 1.6 - m.sinkTimer) : 0,
      flash: m.flash,
      tick,
    });
  }
  for (const e of game.enemies) {
    if (e.dead) continue;
    drawShip(ctx, e.x - camera.x, e.y - camera.y, e.angle, e.kind === 'frigate' ? 1.25 : 1.0, {
      hull: '#3a2a2e',
      sail: e.kind === 'frigate' ? '#5a6a7a' : '#a33327',
      flag: '#e5534b',
      name: e.sunk ? '' : e.name,
      sinking: e.sunk ? Math.min(1, 1.6 - e.sinkTimer) : 0,
      flash: e.flash,
      tick,
    });
    if (!e.sunk) {
      bar(ctx, e.x - camera.x - 22, e.y - camera.y - 44, 44, 5, e.hull / e.hullMax, '#e5534b');
    }
  }
  drawShip(ctx, player.x - camera.x, player.y - camera.y, player.angle, 1.0, {
    hull: player.flash > 0 ? '#ffffff' : '#1d2733',
    sail: '#f2e8c9',
    flag: '#111111',
    name: '',
    sinking: 0,
    flash: player.flash,
    tick,
  });

  // Cannonballs, splashes and bursts.
  for (const b of game.cannon.balls) {
    ctx.fillStyle = '#111111';
    ctx.beginPath();
    ctx.arc(b.x - camera.x, b.y - camera.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(232,182,76,0.8)';
    ctx.beginPath();
    ctx.arc(b.x - camera.x, b.y - camera.y, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const s of game.cannon.splashes) {
    ctx.strokeStyle = `rgba(210,235,245,${0.8 * s.life})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.x - camera.x, s.y - camera.y, (1 - s.life) * 16 + 3, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const p of game.particles) {
    ctx.fillStyle = p.color;
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.beginPath();
    ctx.arc(p.x - camera.x, p.y - camera.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const pop of game.popups) {
    label(ctx, pop.text, pop.x - camera.x, pop.y - camera.y, 16, GOLD, 'center');
  }

  // HUD panels, always on top.
  drawStatusPanel(ctx, player, tick);
  drawWindCompass(ctx, game.wind, player);
  drawCargoPanel(ctx, player);
  drawMinimap(ctx, world, player, game.enemies, game.merchants);
  drawObjective(ctx, game);

  if (game.state === 'play' && !game.trade.open) {
    const port = game.nearPort;
    if (port) drawDockPrompt(ctx, port);
    if (game.digging) {
      label(ctx, `Digging up the treasure… ${Math.round(game.digProgress * 100)}%`, CONFIG.viewWidth / 2, CONFIG.viewHeight - 170, 16, GOLD, 'center');
    }
  }
  if (game.trade.open) drawTradePanel(ctx, game.trade, player);
  if (game.state === 'title') drawTitle(ctx, game);
  if (game.state === 'win' || game.state === 'over') drawEndScreen(ctx, game);
}
