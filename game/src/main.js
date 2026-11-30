// Bootstrap and the fixed-step loop for Blackpowder Tide.
// Normal play: ?seed=1 (or any number) starts a fresh sea.
// Screenshots: ?shot=cover|battle|port|treasure&seed=1 poses the game, runs
// a fixed number of ticks, renders one frame and stops, so the capture is a
// real render of the game's own code.
import { CONFIG } from './config.js';
import { createGame, stepGame, restartGame, leavePort } from './game.js';
import { render } from './render.js';
import { makeInput, helmOf, pressed } from './input.js';
import { makeAudio, toggleMute } from './audio.js';
import { setupShot } from './shots.js';
import { buyGood, sellGood, hireCrew, repairHull, buyCannons, buySails, buyHold } from './trade.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CONFIG.viewWidth;
canvas.height = CONFIG.viewHeight;

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') ?? '1') || 1;
const shotName = params.get('shot');

const audio = makeAudio();
const input = makeInput(canvas);
let game = createGame(seed, audio);
let lastTime = 0;
let accumulator = 0;

function tradeClick(game, x, y) {
  const trade = game.trade;
  if (!trade.open) return false;
  for (const b of trade.buttons) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      const ship = game.player;
      const port = trade.port;
      let msg = '';
      if (b.id === 'leave') {
        leavePort(game);
        return true;
      } else if (b.id.startsWith('buy-')) msg = buyGood(ship, port, b.id.slice(4), 1);
      else if (b.id.startsWith('sell-')) msg = sellGood(ship, port, b.id.slice(5), 1);
      else if (b.id === 'hire') msg = hireCrew(ship, 1);
      else if (b.id === 'repair') msg = repairHull(ship);
      else if (b.id === 'cannons') msg = buyCannons(ship);
      else if (b.id === 'sails') msg = buySails(ship);
      else if (b.id === 'hold') msg = buyHold(ship);
      trade.message = msg;
      trade.messageTimer = 3;
      return true;
    }
  }
  return false;
}

function readCommand() {
  const fire = input.mouseDown || input.keys.has('Space');
  const cmd = {
    helm: helmOf(input),
    sailDelta: 0,
    fire,
    aimX: input.mouseX,
    aimY: input.mouseY,
    dock: false,
  };
  if (pressed(input, 'ArrowUp', 'KeyW')) cmd.sailDelta = 1;
  if (pressed(input, 'ArrowDown', 'KeyS')) cmd.sailDelta = -1;
  if (pressed(input, 'KeyE')) cmd.dock = true;
  return cmd;
}

function frame(time) {
  const dtMs = Math.min(100, time - lastTime || 16);
  lastTime = time;
  accumulator += dtMs / 1000;

  if (game.state === 'title' && (input.clicked || input.keys.has('Space'))) {
    input.clicked = false;
    input.keys.delete('Space');
    game.state = 'play';
  }
  if (pressed(input, 'KeyR') && (game.state === 'win' || game.state === 'over')) {
    game = restartGame(game);
  }
  if (pressed(input, 'KeyM')) {
    toggleMute(audio);
  }

  // Trade panel clicks are UI, handled once per frame after the render that
  // laid the buttons out; the buttons list is rebuilt every render.
  const clicked = input.clicked;
  input.clicked = false;

  let steps = 0;
  while (accumulator >= CONFIG.tickSeconds && steps < 5) {
    accumulator -= CONFIG.tickSeconds;
    steps++;
    const cmd = readCommand();
    if (game.trade.open) {
      // Docked: the sea is still, only the wind moves.
      stepGame(game, { helm: 0, sailDelta: 0, fire: false, aimX: input.mouseX, aimY: input.mouseY, dock: false }, CONFIG.tickSeconds);
    } else {
      stepGame(game, cmd, CONFIG.tickSeconds);
    }
  }
  if (steps === 5) accumulator = 0;

  game.trade.buttons = [];
  render(ctx, game);
  if (clicked) tradeClick(game, input.mouseX, input.mouseY);

  requestAnimationFrame(frame);
}

if (shotName) {
  // Screenshot mode: pose the scene, run its fixed ticks, render once.
  const ok = setupShot(game, shotName);
  if (ok) {
    game.trade.buttons = [];
    render(ctx, game);
    window.__shotDone = true;
    document.title = `Blackpowder Tide — ${shotName}`;
  } else {
    document.title = 'Blackpowder Tide — unknown shot';
  }
} else {
  window.__gameReady = true;
  requestAnimationFrame(frame);
}
