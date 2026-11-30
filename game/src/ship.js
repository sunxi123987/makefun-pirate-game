// The player's brig, the "Salt Wasp": helm, sails, hull, crew and cargo.
// Sailing answers the wind: speed is sail level times the wind factor, and
// turning is quicker with way on. All updates use the fixed tick.
import { CONFIG } from './config.js';
import { clamp, wrapAngle } from './rng.js';
import { windAt, windFactor } from './wind.js';
import { onLand } from './world.js';

export function makePlayerShip(world) {
  return {
    name: 'Salt Wasp',
    x: world.size * 0.5,
    y: world.size * 0.82,
    angle: -Math.PI / 2, // pointing north, into the chart
    speed: 0,
    sail: 2, // 0 furled .. 3 full sail
    hull: CONFIG.player.hullMax,
    hullMax: CONFIG.player.hullMax,
    crew: CONFIG.player.crewStart,
    gold: CONFIG.player.goldStart,
    cannons: CONFIG.player.cannonStart,
    sailTier: 0, // bought upgrades: +8% top speed each
    hold: CONFIG.player.holdStart,
    cargo: { rum: 2, sugar: 0, spice: 0 },
    sunk: 0, // enemy ships sent down
    merchantsSunk: 0,
    reload: 0, // seconds until the guns are ready
    wake: [], // fading trail points, for the renderer's foam
    flash: 0, // hull-hit flash timer
    dockedAt: null, // port object while trading, else null
    digging: false,
  };
}

export function cargoUsed(ship) {
  return ship.cargo.rum + ship.cargo.sugar + ship.cargo.spice;
}

// One fixed step of sailing. `helm` is -1/0/1 (port / none / starboard),
// `sailDelta` is -1/0/1 from the sail keys, `wind` is this tick's wind.
export function stepShip(ship, helm, sailDelta, wind, world, dt) {
  if (sailDelta !== 0) {
    ship.sail = clamp(ship.sail + sailDelta, 0, CONFIG.player.sailLevels - 1);
  }
  const way = clamp(ship.speed / 60, 0, 1); // turning needs way on
  ship.angle = wrapAngle(ship.angle + helm * CONFIG.player.turnRate * (0.35 + 0.65 * way) * dt);

  const target =
    (ship.sail / (CONFIG.player.sailLevels - 1)) *
    CONFIG.player.baseSpeed *
    (1 + ship.sailTier * 0.08) *
    windFactor(ship.angle, wind);
  // Ease toward the target speed; a furled sail still keeps a little way.
  ship.speed += (target - ship.speed) * Math.min(1, dt * 1.6);

  const nx = ship.x + Math.cos(ship.angle) * ship.speed * dt;
  const ny = ship.y + Math.sin(ship.angle) * ship.speed * dt;

  // Land is a wall: scrape along it and lose a little way.
  const land = onLand(world, nx, ny);
  if (land) {
    ship.speed *= 0.4;
  } else {
    ship.x = clamp(nx, 40, world.size - 40);
    ship.y = clamp(ny, 40, world.size - 40);
  }

  // Rocks hurt and bounce the ship back.
  for (const rock of world.rocks) {
    const dx = ship.x - rock.x;
    const dy = ship.y - rock.y;
    const d = Math.hypot(dx, dy);
    if (d < rock.r + 16 && d > 0.01) {
      ship.x = rock.x + (dx / d) * (rock.r + 16);
      ship.y = rock.y + (dy / d) * (rock.r + 16);
      if (ship.speed > 60) {
        ship.hull = Math.max(0, ship.hull - CONFIG.rockDamage);
        ship.flash = 0.4;
        ship.speed = -CONFIG.rockBounce * 0.4;
      } else {
        ship.speed *= 0.3;
      }
    }
  }

  if (ship.reload > 0) ship.reload -= dt;
  if (ship.flash > 0) ship.flash -= dt;

  // Wake trail: a point every step while moving, fading over ~1.5 s.
  if (ship.speed > 20) {
    ship.wake.push({ x: ship.x - Math.cos(ship.angle) * 26, y: ship.y - Math.sin(ship.angle) * 26, life: 1 });
  }
  for (const w of ship.wake) w.life -= dt / 1.5;
  ship.wake = ship.wake.filter((w) => w.life > 0);
  if (ship.wake.length > 90) ship.wake.splice(0, ship.wake.length - 90);
}

// Guns ready when the reload timer has run out; crew shortens it.
export function reloadSeconds(ship) {
  return CONFIG.player.reloadSeconds * (1 - Math.min(0.4, ship.crew * 0.012));
}

export function gunsReady(ship) {
  return ship.reload <= 0;
}
