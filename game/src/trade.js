// Trade, crew and upgrades at a port. Prices are the port's own; buying low
// at one port and selling high at another is the honest pirate's living.
import { CONFIG } from './config.js';
import { cargoUsed } from './ship.js';

export function makeTrade() {
  return { open: false, port: null, message: '', messageTimer: 0 };
}

export function openTrade(trade, port) {
  trade.open = true;
  trade.port = port;
  trade.message = `Welcome to ${port.name}, captain.`;
  trade.messageTimer = 3;
}

export function closeTrade(trade) {
  trade.open = false;
  trade.port = null;
}

export function buyGood(ship, port, good, n = 1) {
  const price = port.prices[good];
  if (cargoUsed(ship) + n > ship.hold) return 'Hold is full.';
  if (ship.gold < price * n) return 'Not enough gold.';
  ship.gold -= price * n;
  ship.cargo[good] += n;
  return `Bought ${n} ${CONFIG.goods[good].name} for ${price * n} gold.`;
}

export function sellGood(ship, port, good, n = 1) {
  if (ship.cargo[good] < n) return `No ${CONFIG.goods[good].name} in the hold.`;
  const price = port.prices[good];
  ship.cargo[good] -= n;
  ship.gold += price * n;
  return `Sold ${n} ${CONFIG.goods[good].name} for ${price * n} gold.`;
}

export function hireCrew(ship, n = 1) {
  const cost = CONFIG.trade.crewCost * n;
  if (ship.crew + n > CONFIG.player.crewMax) return 'No bunks left for more crew.';
  if (ship.gold < cost) return 'Not enough gold to hire.';
  ship.gold -= cost;
  ship.crew += n;
  return `Hired ${n} sailor${n > 1 ? 's' : ''}. The crew cheers.`;
}

export function repairHull(ship) {
  const missing = ship.hullMax - ship.hull;
  if (missing <= 0) return 'Hull is already sound.';
  const points = Math.min(missing, Math.floor(ship.gold / CONFIG.trade.repairCostPerHull));
  if (points <= 0) return 'Not enough gold to repair.';
  ship.gold -= points * CONFIG.trade.repairCostPerHull;
  ship.hull += points;
  return `Patched ${points} hull. She sails true again.`;
}

export function buyCannons(ship) {
  if (ship.cannons >= CONFIG.player.cannonMax) return 'No room for more guns.';
  if (ship.gold < CONFIG.trade.cannonCost) return 'Not enough gold for guns.';
  ship.gold -= CONFIG.trade.cannonCost;
  ship.cannons += 2;
  return `Two more guns run out. Broadside grows heavier.`;
}

export function buySails(ship) {
  if (ship.sailTier >= 3) return 'The finest canvas already flies.';
  if (ship.gold < CONFIG.trade.sailCost) return 'Not enough gold for sails.';
  ship.gold -= CONFIG.trade.sailCost;
  ship.sailTier += 1;
  return 'New canvas! She answers the wind quicker.';
}

export function buyHold(ship) {
  if (ship.hold >= CONFIG.player.holdMax) return 'The hold cannot grow larger.';
  if (ship.gold < CONFIG.trade.holdCost) return 'Not enough gold for a bigger hold.';
  ship.gold -= CONFIG.trade.holdCost;
  ship.hold += 10;
  return 'Hold enlarged. More room for plunder.';
}
