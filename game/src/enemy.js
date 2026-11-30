// The other sails on the sea: red-sailed raiders that hunt the player, one
// navy frigate with heavier guns, and fat merchantmen sailing port to port.
// Enemy steering is pure pursuit with a little weave; no clocks, no randomness
// outside the seeded world, so a replay hunts the same way.
import { CONFIG } from './config.js';
import { angleDelta, clamp, dist, wrapAngle } from './rng.js';
import { fireEnemyVolley } from './cannon.js';
import { onLand } from './world.js';

export function spawnEnemies(rng, world) {
  const enemies = [];
  const spots = [
    { x: world.size * 0.12, y: world.size * 0.3 },
    { x: world.size * 0.88, y: world.size * 0.55 },
    { x: world.size * 0.3, y: world.size * 0.12 },
    { x: world.size * 0.7, y: world.size * 0.9 },
  ];
  const raiderNames = ['Red Widow', 'Cutthroat', 'Black Eel'];
  for (let i = 0; i < 3; i++) {
    enemies.push(makeRaider(spots[i], rng, raiderNames[i]));
  }
  enemies.push(makeFrigate(spots[3], rng));
  return enemies;
}

function makeRaider(spot, rng, name) {
  return {
    kind: 'raider',
    name,
    x: spot.x,
    y: spot.y,
    angle: rng.range(0, Math.PI * 2),
    speed: 0,
    hull: CONFIG.enemy.raiderHull,
    hullMax: CONFIG.enemy.raiderHull,
    hitRadius: 26,
    side: 'enemy',
    fireTimer: rng.range(1, 2.5),
    weave: rng.range(0, Math.PI * 2),
    sunk: false,
    sinkTimer: 0,
    flash: 0,
    dead: false,
    looted: false,
  };
}

function makeFrigate(spot, rng) {
  const e = makeRaider(spot, rng, 'HMS Ironclad');
  e.hull = CONFIG.enemy.frigateHull;
  e.hullMax = CONFIG.enemy.frigateHull;
  e.hitRadius = 32;
  return e;
}

export function spawnMerchants(world) {
  return world.lanes.map((lane, i) => ({
    kind: 'merchant',
    name: ['Fat Gull', 'Honest Trader', 'Spice Runner'][i],
    from: lane[0],
    to: lane[1],
    t: i * 0.33,
    x: lane[0].x,
    y: lane[0].y,
    angle: 0,
    hull: CONFIG.merchant.hull,
    hullMax: CONFIG.merchant.hull,
    hitRadius: 28,
    side: 'enemy',
    speed: CONFIG.merchant.speed,
    sunk: false,
    sinkTimer: 0,
    flash: 0,
    dead: false,
    looted: false,
    fleeing: false,
  }));
}

// One fixed step for a hunter. It closes on the player, weaves to stay off a
// straight line, and fires when the player is inside its guns.
export function stepEnemy(e, player, cannon, world, dt, tick) {
  if (e.sunk) {
    e.sinkTimer -= dt;
    if (e.sinkTimer <= 0) e.dead = true;
    return;
  }
  if (e.flash > 0) e.flash -= dt;
  const d = dist(e.x, e.y, player.x, player.y);
  const top = e.kind === 'frigate' ? CONFIG.enemy.frigateSpeed : CONFIG.enemy.raiderSpeed;
  if (d < CONFIG.enemy.chaseRange && player.hull > 0) {
    const weave = Math.sin(tick * 0.02 + e.weave) * 0.35;
    const want = Math.atan2(player.y - e.y, player.x - e.x) + weave;
    e.angle = wrapAngle(e.angle + clamp(angleDelta(e.angle, want), -1.4 * dt, 1.4 * dt));
    e.speed += (top - e.speed) * Math.min(1, dt * 1.2);
    e.fireTimer -= dt;
    if (d < CONFIG.enemy.fireRange && e.fireTimer <= 0) {
      fireEnemyVolley(cannon, e, player.x, player.y);
      e.fireTimer = CONFIG.enemy.fireCooldownSeconds;
    }
  } else {
    // No prey in sight: drift in a slow patrol circle.
    e.angle = wrapAngle(e.angle + 0.12 * dt);
    e.speed += (top * 0.4 - e.speed) * Math.min(1, dt);
  }
  const nx = e.x + Math.cos(e.angle) * e.speed * dt;
  const ny = e.y + Math.sin(e.angle) * e.speed * dt;
  // Hunters steer around land rather than beaching themselves.
  if (!onLand(world, nx, ny)) {
    e.x = clamp(nx, 40, CONFIG.worldSize - 40);
    e.y = clamp(ny, 40, CONFIG.worldSize - 40);
  } else {
    e.angle = wrapAngle(e.angle + 0.9 * dt);
  }
}

// Merchants plod their lane; a shot nearby makes them flee from the player.
export function stepMerchant(m, player, dt, tick) {
  if (m.sunk) {
    m.sinkTimer -= dt;
    if (m.sinkTimer <= 0) m.dead = true;
    return;
  }
  if (m.flash > 0) m.flash -= dt;
  const d = dist(m.x, m.y, player.x, player.y);
  if (d < 260) m.fleeing = true;
  if (m.fleeing) {
    const away = Math.atan2(m.y - player.y, m.x - player.x);
    m.angle = wrapAngle(m.angle + clamp(angleDelta(m.angle, away), -1.6 * dt, 1.6 * dt));
    m.x = clamp(m.x + Math.cos(m.angle) * m.speed * 1.25 * dt, 40, CONFIG.worldSize - 40);
    m.y = clamp(m.y + Math.sin(m.angle) * m.speed * 1.25 * dt, 40, CONFIG.worldSize - 40);
    return;
  }
  m.t += (dt * m.speed) / dist(m.from.x, m.from.y, m.to.x, m.to.y);
  if (m.t >= 1) {
    const tmp = m.from;
    m.from = m.to;
    m.to = tmp;
    m.t = 0;
  }
  m.x = m.from.x + (m.to.x - m.from.x) * m.t;
  m.y = m.from.y + (m.to.y - m.from.y) * m.t;
  m.angle = Math.atan2(m.to.y - m.from.y, m.to.x - m.from.x);
}

// A hit on a ship: lose hull, flash, and sink with a timer when it reaches 0.
export function damageShip(ship, amount, tick) {
  ship.hull -= amount;
  ship.flash = 0.25;
  if (ship.hull <= 0 && !ship.sunk) {
    ship.sunk = true;
    ship.sinkTimer = 1.6;
  }
}
