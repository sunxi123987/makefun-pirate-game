// The wind: a slow, deterministic weather system. It never reads the clock;
// it is a pure function of the simulation tick, so a replay is identical.
import { CONFIG } from './config.js';
import { clamp } from './rng.js';

const TWO_PI = Math.PI * 2;

// Wind direction (radians, the direction the wind blows TOWARD) and strength
// (0..1.5, 1 is a fair breeze) at a given tick.
export function windAt(tick) {
  const t = tick * CONFIG.tickSeconds;
  const dir =
    CONFIG.wind.baseDirection +
    CONFIG.wind.driftAmplitude * Math.sin((t / CONFIG.wind.driftPeriodSeconds) * TWO_PI);
  const strength =
    0.95 +
    (CONFIG.wind.strengthMax - CONFIG.wind.strengthMin) * 0.5 * Math.sin((t / CONFIG.wind.strengthPeriodSeconds) * TWO_PI + 1.3);
  return { direction: dir, strength: clamp(strength, CONFIG.wind.strengthMin, CONFIG.wind.strengthMax) };
}

// How much of the wind a ship catches on its heading: 1 running before it,
// ~0.85 on a beam reach, ~0.35 close-hauled, ~0.15 dead into the wind.
export function windFactor(heading, wind) {
  const off = Math.abs(Math.atan2(Math.sin(wind.direction - heading), Math.cos(wind.direction - heading)));
  if (off < 0.35) return 1.0; // running
  if (off < 1.2) return 0.88; // broad / beam reach
  if (off < 2.1) return 0.55; // close reach
  if (off < 2.7) return 0.32; // close-hauled
  return 0.15; // in irons
}

// A compass point name for a direction, for the HUD.
const POINTS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
export function compassPoint(direction) {
  // direction is where the wind blows toward; screen y is down, so north is -y.
  const angle = Math.atan2(Math.sin(direction + Math.PI / 2), Math.cos(direction + Math.PI / 2));
  const idx = Math.round(((angle + Math.PI) / TWO_PI) * 16) % 16;
  return POINTS[idx];
}
