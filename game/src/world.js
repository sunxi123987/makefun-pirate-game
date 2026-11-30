// The charted sea: islands, ports, rocks, the buried treasure and drifting chests.
// Generated once from the seed, so every session charts the same islands.
import { CONFIG, portPrices } from './config.js';
import { dist } from './rng.js';

const PORT_NAMES = ['Port Gull', 'Tortuga Cay', 'Rum Barrel Bay'];
const ISLAND_NAMES = ['Dead Man Isle', 'Gull Rock', 'Widow Peak', 'Crab Key', 'Smuggler Atoll'];

export function buildWorld(rng) {
  const size = CONFIG.worldSize;
  const margin = 420;

  // Islands: fixed hand-placed anchors, jittered by the seed, never too close.
  const anchors = [
    { x: 0.2, y: 0.22, r: 190 },
    { x: 0.78, y: 0.18, r: 230 },
    { x: 0.5, y: 0.5, r: 260 },
    { x: 0.16, y: 0.78, r: 210 },
    { x: 0.82, y: 0.8, r: 200 },
  ];
  const islands = anchors.map((a, i) => {
    const x = a.x * size + rng.range(-70, 70);
    const y = a.y * size + rng.range(-70, 70);
    // A lumpy coastline: 8 radii around the island, seeded.
    const bumps = [];
    for (let k = 0; k < 8; k++) bumps.push(rng.range(0.78, 1.22));
    return { id: i, name: ISLAND_NAMES[i], x, y, r: a.r, bumps, palms: Math.floor(rng.range(4, 9)) };
  });

  // Ports sit on the shore of the first three islands.
  const ports = [0, 1, 3].map((islandIdx, i) => {
    const isle = islands[islandIdx];
    const ang = rng.range(0, Math.PI * 2);
    const x = isle.x + Math.cos(ang) * (isle.r + 26);
    const y = isle.y + Math.sin(ang) * (isle.r + 26);
    return {
      id: i,
      name: PORT_NAMES[i],
      island: islandIdx,
      x,
      y,
      dockRadius: 150,
      prices: portPrices(rng, i),
    };
  });

  // The buried treasure sleeps on the middle island, Dead Man's X: near the
  // shore, so a ship can anchor close enough to dig it up.
  const treasureIsle = islands[2];
  const treasureAngle = 0.6;
  const treasure = {
    x: treasureIsle.x + Math.cos(treasureAngle) * treasureIsle.r * 0.7,
    y: treasureIsle.y + Math.sin(treasureAngle) * treasureIsle.r * 0.7,
    island: 2,
    dug: false,
    digProgress: 0,
  };

  // Rocks: hazards between the islands, never on a port approach.
  const rocks = [];
  for (let i = 0; i < 26; i++) {
    const x = rng.range(margin, size - margin);
    const y = rng.range(margin, size - margin);
    if (islands.some((isle) => dist(x, y, isle.x, isle.y) < isle.r + 130)) continue;
    if (ports.some((p) => dist(x, y, p.x, p.y) < 220)) continue;
    if (dist(x, y, treasure.x, treasure.y) < 180) continue;
    rocks.push({ x, y, r: rng.range(14, 30) });
  }

  // Drifting treasure chests, bobbing on the open sea.
  const chests = [];
  for (let i = 0; i < 7; i++) {
    const x = rng.range(margin, size - margin);
    const y = rng.range(margin, size - margin);
    if (islands.some((isle) => dist(x, y, isle.x, isle.y) < isle.r + 120)) continue;
    chests.push({ x, y, gold: rng.int(CONFIG.treasure.chestGoldMin, CONFIG.treasure.chestGoldMax), taken: false, bob: rng.range(0, 6) });
  }

  // Merchant lanes run between the ports.
  const lanes = [
    [ports[0], ports[1]],
    [ports[1], ports[2]],
    [ports[2], ports[0]],
  ];

  return { size, islands, ports, rocks, treasure, chests, lanes };
}

// Is a point on dry land (inside an island's lumpy shore)?
export function onLand(world, x, y) {
  for (const isle of world.islands) {
    const d = dist(x, y, isle.x, isle.y);
    if (d >= isle.r * 1.25) continue;
    const ang = Math.atan2(y - isle.y, x - isle.x);
    const seg = Math.floor(((ang + Math.PI) / (Math.PI * 2)) * 8) % 8;
    const edge = isle.r * isle.bumps[seg];
    if (d < edge) return isle;
  }
  return null;
}

// The nearest port within docking range, or null.
export function nearPort(world, x, y) {
  for (const p of world.ports) {
    if (dist(x, y, p.x, p.y) < p.dockRadius) return p;
  }
  return null;
}
