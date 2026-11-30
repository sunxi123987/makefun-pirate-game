// The game itself: one state object, one fixed step, no clocks.
// createGame builds a fresh sea from a seed; stepGame advances it one tick
// from a small command object (helm, sails, fire, dock), so the live loop and
// the screenshot scenes drive the same code.
import { CONFIG } from './config.js';
import { makeRng, clamp, dist } from './rng.js';
import { windAt } from './wind.js';
import { buildWorld, nearPort } from './world.js';
import { makePlayerShip, stepShip, cargoUsed, gunsReady } from './ship.js';
import { makeCannonState, fireVolley, stepCannonballs } from './cannon.js';
import { spawnEnemies, spawnMerchants, stepEnemy, stepMerchant, damageShip } from './enemy.js';
import { makeTrade, openTrade, closeTrade } from './trade.js';
import { playCannon, playCoin, playDock, playExplosion, playHit, playSplash } from './audio.js';

export function createGame(seed, audio) {
  const rng = makeRng(seed);
  const world = buildWorld(rng);
  const game = {
    seed,
    rng,
    audio: audio ?? null,
    world,
    player: makePlayerShip(world),
    enemies: spawnEnemies(rng, world),
    merchants: spawnMerchants(world),
    cannon: makeCannonState(),
    trade: makeTrade(),
    particles: [],
    popups: [],
    wind: windAt(0),
    camera: { x: 0, y: 0 },
    tick: 0,
    state: 'title', // title | play | win | over
    message: '',
    messageTimer: 0,
    nearPort: null,
    digging: false,
    digProgress: 0,
    aimWorld: { x: 0, y: -100 },
    spawnTimer: 0,
    respawns: 0,
  };
  centerCamera(game);
  return game;
}

export function centerCamera(game) {
  game.camera.x = clamp(game.player.x - CONFIG.viewWidth / 2, 0, game.world.size - CONFIG.viewWidth);
  game.camera.y = clamp(game.player.y - CONFIG.viewHeight / 2, 0, game.world.size - CONFIG.viewHeight);
}

export function addPopup(game, x, y, text) {
  game.popups.push({ x, y, text, life: 2.2 });
}

export function burst(game, x, y, color, n, speed = 120) {
  for (let i = 0; i < n; i++) {
    const a = game.rng.next() * Math.PI * 2;
    const v = speed * (0.4 + game.rng.next() * 0.8);
    game.particles.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life: 0.6 + game.rng.next() * 0.7,
      maxLife: 1.3,
      size: 2 + game.rng.next() * 4,
      color,
    });
  }
}

function say(game, text, seconds = 3) {
  game.message = text;
  game.messageTimer = seconds;
}

// One fixed step. `cmd` carries the player's orders for this tick.
export function stepGame(game, cmd, dt) {
  game.tick++;
  game.wind = windAt(game.tick);
  const p = game.player;

  // Particles and popups always age, even on the title screen.
  for (const pt of game.particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= 0.98;
    pt.vy *= 0.98;
    pt.life -= dt;
  }
  game.particles = game.particles.filter((pt) => pt.life > 0);
  for (const pop of game.popups) {
    pop.y -= 22 * dt;
    pop.life -= dt;
  }
  game.popups = game.popups.filter((pop) => pop.life > 0);
  if (game.messageTimer > 0) {
    game.messageTimer -= dt;
    if (game.messageTimer <= 0) game.message = '';
  }

  if (game.state === 'title') {
    // The sea breathes behind the title; the Salt Wasp waits at anchor.
    centerCamera(game);
    return;
  }
  if (game.state === 'win' || game.state === 'over') return;
  if (game.trade.open) return; // docked: the sea waits for the captain

  // --- sailing ---
  game.aimWorld = { x: game.camera.x + cmd.aimX, y: game.camera.y + cmd.aimY };
  stepShip(p, cmd.helm, cmd.sailDelta, game.wind, game.world, dt);

  // --- guns ---
  if (cmd.fire && gunsReady(p)) {
    const n = fireVolley(game.cannon, p, game.aimWorld.x, game.aimWorld.y);
    if (n > 0) {
      if (game.audio) playCannon(game.audio);
      burst(game, p.x + Math.cos(p.angle) * 20, p.y + Math.sin(p.angle) * 20, '#e8b64c', 6, 60);
    }
  }

  // --- the other ships ---
  for (const e of game.enemies) stepEnemy(e, p, game.cannon, game.world, dt, game.tick);
  for (const m of game.merchants) stepMerchant(m, p, dt, game.tick);

  // Hunters never overlap the player's hull: push them apart.
  for (const e of game.enemies) {
    if (e.sunk || e.dead) continue;
    const d = dist(e.x, e.y, p.x, p.y);
    if (d < 48 && d > 0.01) {
      const push = (48 - d) / 2;
      const nx = (e.x - p.x) / d;
      const ny = (e.y - p.y) / d;
      e.x += nx * push;
      e.y += ny * push;
      p.x -= nx * push;
      p.y -= ny * push;
    }
  }

  // --- cannonballs ---
  const playerTarget = { x: p.x, y: p.y, hitRadius: 26, side: 'player', isPlayer: true };
  const hits = stepCannonballs(game.cannon, dt, [...game.enemies, ...game.merchants, playerTarget]);
  for (const { target } of hits) {
    if (target.isPlayer) {
      p.hull = Math.max(0, p.hull - 1);
      p.flash = 0.3;
      if (game.audio) playHit(game.audio);
      burst(game, p.x, p.y, '#e5534b', 8, 90);
      if (p.hull <= 0) {
        game.state = 'over';
        burst(game, p.x, p.y, '#e5534b', 40, 180);
        burst(game, p.x, p.y, '#e8b64c', 24, 140);
        if (game.audio) playExplosion(game.audio);
      }
      continue;
    }
    damageShip(target, 1, game.tick);
    if (game.audio) playHit(game.audio);
    burst(game, target.x, target.y, '#f5e9c8', 6, 80);
    if (target.sunk && !target.looted) {
      target.looted = true;
      if (target.kind === 'merchant') {
        p.merchantsSunk++;
        const room = p.hold - cargoUsed(p);
        const take = Math.min(room, CONFIG.merchant.cargoDrop);
        p.cargo.rum += Math.floor(take / 2);
        p.cargo.sugar += take - Math.floor(take / 2);
        addPopup(game, target.x, target.y, `+${take} cargo`);
        say(game, `The ${target.name} strikes her colours — cargo taken!`);
      } else {
        p.sunk++;
        const gold = target.kind === 'frigate' ? CONFIG.enemy.frigateGold : CONFIG.enemy.raiderGold;
        p.gold += gold;
        addPopup(game, target.x, target.y, `+${gold} gold`);
        say(game, `The ${target.name} goes down! +${gold} gold in plunder.`);
      }
      burst(game, target.x, target.y, '#e5534b', 30, 170);
      burst(game, target.x, target.y, '#e8b64c', 18, 130);
      if (game.audio) playExplosion(game.audio);
    }
  }
  // Splashes the balls left behind get a sound when they are near.
  for (const s of game.cannon.splashes) {
    if (s.life > 0.95 && dist(s.x, s.y, p.x, p.y) < 500 && game.audio) playSplash(game.audio);
  }

  // --- drifting chests ---
  for (const chest of game.world.chests) {
    if (chest.taken) continue;
    if (dist(chest.x, chest.y, p.x, p.y) < 34) {
      chest.taken = true;
      p.gold += chest.gold;
      addPopup(game, chest.x, chest.y, `+${chest.gold} gold`);
      if (game.audio) playCoin(game.audio);
    }
  }

  // --- the buried treasure ---
  const t = game.world.treasure;
  if (!t.dug && dist(t.x, t.y, p.x, p.y) < 150) {
    game.digging = true;
    game.digProgress += dt / CONFIG.treasure.digSeconds;
    if (game.digProgress >= 1) {
      t.dug = true;
      game.digging = false;
      p.gold += CONFIG.treasure.buriedGold;
      addPopup(game, t.x, t.y, `+${CONFIG.treasure.buriedGold} gold!`);
      say(game, `Buried treasure! ${CONFIG.treasure.buriedGold} gold, dug from Dead Man Isle.`);
      burst(game, t.x, t.y, '#e8b64c', 26, 150);
      if (game.audio) playCoin(game.audio);
    }
  } else {
    game.digging = false;
    game.digProgress = 0;
  }

  // --- ports and docking ---
  game.nearPort = nearPort(game.world, p.x, p.y);
  if (cmd.dock && game.nearPort) {
    openTrade(game.trade, game.nearPort);
    if (game.audio) playDock(game.audio);
  }

  // --- the sea stays full: a sunk raider is replaced from over the horizon ---
  if (game.enemies.some((e) => e.dead)) {
    game.enemies = game.enemies.filter((e) => !e.dead);
    game.spawnTimer = 14;
  }
  if (game.spawnTimer > 0) {
    game.spawnTimer -= dt;
    if (game.spawnTimer <= 0 && game.enemies.length < 4) {
      const ang = game.rng.next() * Math.PI * 2;
      const d = 1500;
      const x = clamp(p.x + Math.cos(ang) * d, 200, game.world.size - 200);
      const y = clamp(p.y + Math.sin(ang) * d, 200, game.world.size - 200);
      // A fresh raider sails in from the edge.
      const fresh = {
        kind: 'raider',
        name: ['Sea Hag', 'Storm Crow', 'Salt Jack', 'Widow Maker'][game.respawns % 4],
        x,
        y,
        angle: Math.atan2(p.y - y, p.x - x),
        speed: 0,
        hull: CONFIG.enemy.raiderHull,
        hullMax: CONFIG.enemy.raiderHull,
        hitRadius: 26,
        side: 'enemy',
        fireTimer: 2,
        weave: game.rng.next() * Math.PI * 2,
        sunk: false,
        sinkTimer: 0,
        flash: 0,
        dead: false,
        looted: false,
      };
      game.enemies.push(fresh);
      game.respawns++;
      say(game, 'A sail on the horizon — another raider closes in!');
    }
  }

  // --- winning and losing ---
  if (p.gold >= CONFIG.winGold) {
    game.state = 'win';
    if (game.audio) playCoin(game.audio);
  }

  centerCamera(game);
}

export function restartGame(game) {
  const fresh = createGame(game.seed, game.audio);
  fresh.state = 'play';
  return fresh;
}

// Close the trade table and return to the sea.
export function leavePort(game) {
  closeTrade(game.trade);
}
