// Tunable numbers for Blackpowder Tide. One place, so balancing is a small edit.
export const CONFIG = {
  worldSize: 4800, // the charted sea is a square, worldSize px on a side
  viewWidth: 1280,
  viewHeight: 720,
  tickSeconds: 1 / 60, // fixed simulation step

  // The player's ship, the brig "Salt Wasp".
  player: {
    hullMax: 100,
    crewStart: 12,
    crewMax: 30,
    goldStart: 40,
    cannonStart: 4,
    cannonMax: 12,
    holdStart: 20,
    holdMax: 60,
    sailLevels: 4, // 0 furled .. 3 full sail
    baseSpeed: 150, // px/s at full sail with a fair wind
    turnRate: 1.5, // rad/s at full speed
    reloadSeconds: 1.4,
    cannonRange: 340,
    cannonSpread: 0.24, // radians of cone half-angle
    ballSpeed: 520,
    ballDamage: 1,
  },

  // Wind: direction drifts slowly, strength breathes; sailing with it is fast.
  wind: {
    baseDirection: Math.PI * 0.25, // blowing toward the south-east
    driftAmplitude: 0.9, // radians the direction wanders
    driftPeriodSeconds: 150,
    strengthMin: 0.55,
    strengthMax: 1.35,
    strengthPeriodSeconds: 90,
  },

  // Enemies: red-sailed raiders and one navy frigate.
  enemy: {
    raiderHull: 3,
    frigateHull: 6,
    raiderSpeed: 118,
    frigateSpeed: 96,
    chaseRange: 950,
    fireRange: 330,
    fireCooldownSeconds: 2.6,
    raiderGold: 45,
    frigateGold: 120,
  },

  merchant: {
    hull: 2,
    speed: 85,
    cargoDrop: 6, // barrels of rum/sugar dropped when sunk
  },

  // Cargo prices move per port; the player buys low and sells high.
  goods: {
    rum: { name: 'Rum', base: 6 },
    sugar: { name: 'Sugar', base: 9 },
    spice: { name: 'Spice', base: 16 },
  },
  trade: {
    crewCost: 12, // gold per sailor
    repairCostPerHull: 2, // gold per hull point
    cannonCost: 60,
    sailCost: 80, // faster top speed
    holdCost: 50,
  },

  treasure: {
    buriedGold: 180,
    chestGoldMin: 20,
    chestGoldMax: 45,
    digSeconds: 2,
  },

  winGold: 1000, // reach this much gold and the legend is yours
  rockDamage: 12,
  rockBounce: 120,
};

// Prices at a port: each port likes one good and hates another.
export function portPrices(rng, portIndex) {
  const prices = {};
  for (const [key, good] of Object.entries(CONFIG.goods)) {
    const favour = ((portIndex * 7 + key.length * 3) % 5) - 2; // -2..2, deterministic
    const jitter = 0.85 + rng.next() * 0.3;
    prices[key] = Math.max(2, Math.round(good.base * (1 + favour * 0.18) * jitter));
  }
  return prices;
}
