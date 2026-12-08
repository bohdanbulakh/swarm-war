import type { SwarmSim } from './swarm-sim';

/**
 * What players receive several times a second: the state of every node and every bee in flight.
 * The game copies it into its own SwarmSim (Assets/Scripts/Game/Online/OnlineMatch.cs), which keeps the bees
 * moving smoothly until the next snapshot. Coordinates are the server's; the second player's game mirrors them.
 */
export interface Snapshot {
  time: number;
  honey: number[]; // by owner: [0, player 1, player 2]
  nodes: { o: number; c: number; l: number; r: number[]; s: number }[]; // owner, count, level, route targets, stock (-1 = endless)
  units: number[]; // flat: x, y, owner, source, target, carry for each bee
}

const round = (value: number) => Math.round(value * 10) / 10;

export function takeSnapshot(sim: SwarmSim): Snapshot {
  const units: number[] = [];
  for (const unit of sim.units) units.push(round(unit.x), round(unit.y), unit.owner, unit.source, unit.target, unit.carry);
  return {
    time: round(sim.time),
    honey: sim.honey.slice(0, 3).map(round),
    nodes: sim.nodes.map((node) => ({
      o: node.owner,
      c: round(node.count),
      l: node.level,
      r: node.links.map((link) => link.target),
      s: Number.isFinite(node.stock) ? node.stock : -1,
    })),
    units,
  };
}
