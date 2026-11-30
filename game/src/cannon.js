// Cannon fire: the volley, the balls in the air and the arc on the water.
// A volley fans out from the ship toward the aim point; the arc the renderer
// draws is this same cone, so what you see is what the guns will do.
import { CONFIG } from './config.js';
import { clamp, dist } from './rng.js';

export function makeCannonState() {
  return { balls: [], splashes: [] };
}

// Fire a volley from `ship` toward the world point (tx, ty). Returns how many
// balls left the muzzles (0 when the guns are still reloading).
export function fireVolley(state, ship, tx, ty) {
  if (ship.reload > 0) return 0;
  const aim = Math.atan2(ty - ship.y, tx - ship.x);
  const count = ship.cannons;
  const spread = CONFIG.player.cannonSpread;
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0 : (i / (count - 1)) * 2 - 1; // -1..1 across the cone
    const a = aim + t * spread;
    const side = i % 2 === 0 ? 1 : -1; // alternate broadside muzzles
    const px = ship.x + Math.cos(ship.angle + (side * Math.PI) / 2) * 10;
    const py = ship.y + Math.sin(ship.angle + (side * Math.PI) / 2) * 10;
    state.balls.push({
      x: px,
      y: py,
      vx: Math.cos(a) * CONFIG.player.ballSpeed,
      vy: Math.sin(a) * CONFIG.player.ballSpeed,
      life: CONFIG.player.cannonRange / CONFIG.player.ballSpeed + 0.15,
      damage: CONFIG.player.ballDamage,
      fromPlayer: true,
    });
  }
  ship.reload = CONFIG.player.reloadSeconds * (1 - Math.min(0.4, ship.crew * 0.012));
  return count;
}

// Enemy guns fire a cruder broadside at the player.
export function fireEnemyVolley(state, enemy, tx, ty) {
  const aim = Math.atan2(ty - enemy.y, tx - enemy.x);
  for (let i = -1; i <= 1; i++) {
    const a = aim + i * 0.14;
    state.balls.push({
      x: enemy.x + Math.cos(a) * 18,
      y: enemy.y + Math.sin(a) * 18,
      vx: Math.cos(a) * 460,
      vy: Math.sin(a) * 460,
      life: 0.85,
      damage: 1,
      fromPlayer: false,
    });
  }
}

// Step every ball; returns the hits it scored this tick so the caller can
// apply damage, spawn bursts and pay out loot.
export function stepCannonballs(state, dt, targets) {
  const hits = [];
  for (const b of state.balls) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    for (const t of targets) {
      if (t.sunk || t.dead) continue;
      // A ball never hits its own side: player balls hit 'enemy' targets,
      // enemy balls hit the 'player' target.
      if (t.side === (b.fromPlayer ? 'player' : 'enemy')) continue;
      if (dist(b.x, b.y, t.x, t.y) < t.hitRadius) {
        hits.push({ ball: b, target: t });
        b.life = 0;
        break;
      }
    }
  }
  for (const b of state.balls) {
    if (b.life <= 0 && b.x > 0) state.splashes.push({ x: b.x, y: b.y, life: 1, big: b.fromPlayer });
  }
  state.balls = state.balls.filter((b) => b.life > 0);
  for (const s of state.splashes) s.life -= dt * 2.2;
  state.splashes = state.splashes.filter((s) => s.life > 0);
  return hits;
}

// The firing cone, for the renderer: origin, aim angle, range and half-spread.
export function firingArc(ship, tx, ty) {
  return {
    x: ship.x,
    y: ship.y,
    angle: Math.atan2(ty - ship.y, tx - ship.x),
    range: CONFIG.player.cannonRange,
    spread: CONFIG.player.cannonSpread,
    ready: ship.reload <= 0,
    reloadFrac: clamp(1 - ship.reload / CONFIG.player.reloadSeconds, 0, 1),
  };
}
