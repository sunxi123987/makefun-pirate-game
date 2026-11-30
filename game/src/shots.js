// Deterministic screenshot scenes: ?shot=cover|battle|port|treasure&seed=1
// Each one poses the same game in a lively moment, runs a fixed number of
// ticks so wakes, balls and bursts are real, then the page renders one frame
// and stops. The shots are the game playing itself, never a mock-up.
import { CONFIG } from './config.js';
import { stepGame, addPopup, burst } from './game.js';
import { fireVolley } from './cannon.js';
import { damageShip } from './enemy.js';
import { openTrade } from './trade.js';

function sailForward(game, ticks, helm = 0) {
  for (let i = 0; i < ticks; i++) {
    stepGame(game, { helm, sailDelta: 0, fire: false, aimX: 640, aimY: 200, dock: false }, CONFIG.tickSeconds);
  }
}

function aimAt(game, tx, ty) {
  game.aimWorld = { x: tx, y: ty };
}

// The cover: the Salt Wasp under full sail on the charted sea, a red-sailed
// raider on the horizon, the cannon arc drawn toward it, balls in the air,
// the treasure X on an island behind, cargo and crew panels on screen.
export function shotCover(game) {
  const p = game.player;
  p.x = game.world.size * 0.62;
  p.y = game.world.size * 0.62;
  p.angle = 0; // sailing east across open water
  p.sail = 3;
  p.gold = 214;
  p.cargo = { rum: 6, sugar: 4, spice: 2 };
  p.crew = 16;
  game.state = 'play';
  sailForward(game, 240);
  // Pose the other sails around the player after the sail-in, so the chase
  // does not pile them onto the player's hull.
  const raider = game.enemies[0];
  raider.x = p.x + 480;
  raider.y = p.y - 280;
  raider.angle = Math.PI * 0.8;
  raider.fireTimer = 3;
  const frigate = game.enemies[3];
  frigate.x = p.x + 720;
  frigate.y = p.y + 300;
  frigate.angle = Math.PI * 1.15;
  const merchant = game.merchants[0];
  merchant.x = p.x - 520;
  merchant.y = p.y + 180;
  merchant.angle = Math.PI * 0.5;
  aimAt(game, raider.x, raider.y);
  fireVolley(game.cannon, p, raider.x, raider.y);
  sailForward(game, 18);
  aimAt(game, raider.x, raider.y);
  addPopup(game, raider.x, raider.y - 40, 'The Red Widow!');
}

// Battle: broadsides at close range, a raider going down in fire.
export function shotBattle(game) {
  const p = game.player;
  p.x = game.world.size * 0.3;
  p.y = game.world.size * 0.6;
  p.angle = -Math.PI * 0.2;
  p.sail = 3;
  p.gold = 486;
  p.cargo = { rum: 8, sugar: 2, spice: 5 };
  p.crew = 20;
  p.cannons = 8;
  game.state = 'play';
  sailForward(game, 200);
  // Pose the hunters around the player in open water after the sail-in.
  const r1 = game.enemies[0];
  r1.x = p.x + 320;
  r1.y = p.y - 160;
  r1.angle = Math.PI * 0.9;
  r1.fireTimer = 3;
  const r2 = game.enemies[1];
  r2.x = p.x - 280;
  r2.y = p.y + 220;
  r2.angle = -Math.PI * 0.3;
  r2.fireTimer = 3;
  const frigate = game.enemies[3];
  frigate.x = p.x + 560;
  frigate.y = p.y + 260;
  frigate.angle = Math.PI;
  frigate.fireTimer = 3;
  aimAt(game, r1.x, r1.y);
  fireVolley(game.cannon, p, r1.x, r1.y);
  sailForward(game, 16);
  damageShip(r2, 2, game.tick);
  burst(game, r2.x, r2.y, '#e5534b', 26, 170);
  burst(game, r2.x, r2.y, '#e8b64c', 16, 130);
  addPopup(game, r2.x, r2.y - 40, 'Hit! Hull 1/3');
  sailForward(game, 8);
  aimAt(game, r1.x, r1.y);
}

// Port: docked at Port Gull with the trading post open.
export function shotPort(game) {
  const p = game.player;
  const port = game.world.ports[0];
  p.x = port.x + 60;
  p.y = port.y + 90;
  p.angle = Math.PI * 0.75;
  p.sail = 0;
  p.speed = 0;
  p.gold = 342;
  p.cargo = { rum: 4, sugar: 7, spice: 1 };
  p.crew = 14;
  p.hull = 72;
  game.state = 'play';
  sailForward(game, 60);
  openTrade(game.trade, port);
  game.trade.message = 'Welcome to Port Gull, captain.';
}

// Treasure: the X on Dead Man Isle, the dig half done, a chest afloat nearby.
export function shotTreasure(game) {
  const p = game.player;
  const t = game.world.treasure;
  const isle = game.world.islands[t.island];
  // Anchor just off the shore, in the water beside the X: outside the
  // island's lumpy edge in this direction, by the world's own rule.
  const ang = Math.atan2(t.y - isle.y, t.x - isle.x);
  const seg = Math.floor(((ang + Math.PI) / (Math.PI * 2)) * 8) % 8;
  const shore = isle.r * isle.bumps[seg];
  p.x = isle.x + Math.cos(ang) * (shore + 34);
  p.y = isle.y + Math.sin(ang) * (shore + 34);
  p.angle = ang - Math.PI / 2;
  p.sail = 1;
  p.gold = 128;
  p.cargo = { rum: 3, sugar: 0, spice: 2 };
  const chest = game.world.chests[0];
  chest.x = p.x + 240;
  chest.y = p.y - 120;
  const raider = game.enemies[1];
  raider.x = p.x + 560;
  raider.y = p.y - 320;
  raider.angle = Math.PI * 0.7;
  raider.fireTimer = 3;
  game.state = 'play';
  sailForward(game, 120);
  // Hold the pose after the sail-in: the dig happens at the anchored spot.
  p.x = isle.x + Math.cos(ang) * (shore + 34);
  p.y = isle.y + Math.sin(ang) * (shore + 34);
  p.angle = ang - Math.PI / 2;
  game.digging = true;
  game.digProgress = 0.62;
  addPopup(game, t.x, t.y + 44, 'X marks the spot!');
  burst(game, t.x, t.y, '#e8b64c', 10, 90);
}

const SHOTS = { cover: shotCover, battle: shotBattle, port: shotPort, treasure: shotTreasure };

export function setupShot(game, name) {
  const fn = SHOTS[name];
  if (!fn) return false;
  fn(game);
  return true;
}

export function shotNames() {
  return Object.keys(SHOTS);
}
