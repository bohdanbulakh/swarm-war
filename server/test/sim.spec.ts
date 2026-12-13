import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../src/sim/maps';
import { takeSnapshot } from '../src/sim/snapshot';
import { SwarmSim } from '../src/sim/swarm-sim';
import { defaultBalance } from '../src/sim/types';
import { runScenario, type Scenario } from './scenario-runner';
import { NodeKind } from '../src/sim/types';

// The same file is played by the game's C# rules in Assets/Tests/EditMode/SharedScenarioTests.cs.
const scenarios: Scenario[] = JSON.parse(readFileSync(join(__dirname, 'fixtures/shared-scenarios.json'), 'utf8'));

describe('shared scenarios', () => {
  for (const scenario of scenarios) {
    it(scenario.name, () => {
      const actual = runScenario(scenario);
      expect(actual.results).toEqual(scenario.expect.results);
      expect(actual.honey1).toBeCloseTo(scenario.expect.honey1, 0);
      actual.nodes.forEach((node, i) => {
        const expected = scenario.expect.nodes[i];
        expect(node.owner).toBe(expected.owner);
        expect(node.level).toBe(expected.level);
        expect(Math.abs(node.count - expected.count)).toBeLessThanOrEqual(1);
      });
    });
  }
});

describe('SwarmSim', () => {
  const duel = () =>
    new SwarmSim(
      { nodes: [{ kind: NodeKind.Hive, x: 100, y: 300, owner: 1, count: 10 }, { kind: NodeKind.Hive, x: 860, y: 300, owner: 2, count: 10 }] },
      defaultBalance,
    );

  it('lets a side act only on its own hives', () => {
    const sim = duel();
    expect(sim.toggleRoute(2, 0, 1)).toBe('invalid');
    expect(sim.upgrade(2, 0)).toBe('invalid');
    expect(sim.toggleRoute(1, 0, 1)).toBe('ok');
  });

  it('ends when one side has neither hives nor bees', () => {
    const sim = duel();
    sim.nodes[1].owner = 1;
    sim.update(0.05);
    expect(sim.isOver).toBe(true);
    expect(sim.winner).toBe(1);
  });

  it('counts strength from hives and bees in flight', () => {
    const sim = duel();
    sim.toggleRoute(1, 0, 1);
    sim.update(0.05);
    expect(sim.units.length).toBe(1);
    expect(sim.strength(1)).toBeCloseTo(10.04, 1);
  });

  it('puts every bee into the snapshot', () => {
    const sim = duel();
    sim.toggleRoute(1, 0, 1);
    sim.update(0.05);
    const snapshot = takeSnapshot(sim);
    expect(snapshot.units.length).toBe(6);
    expect(snapshot.nodes[0].r).toEqual([1]);
  });
});

describe('PvP maps', () => {
  const { maps } = loadGameData(join(__dirname, '../../Assets/Resources'));

  for (const map of maps) {
    it(`${map.id} is the same for both players`, () => {
      const nodes = map.level.nodes;
      for (const node of nodes) {
        const twin = nodes.find((other) => other.x === 960 - node.x && other.y === node.y && (other.kind ?? NodeKind.Hive) === (node.kind ?? NodeKind.Hive));
        expect(twin, `${map.id}: no mirror of node at ${node.x},${node.y}`).toBeDefined();
        const owner = node.owner ?? 0;
        expect(twin!.owner ?? 0).toBe(owner === 1 ? 2 : owner === 2 ? 1 : owner);
        expect(twin!.count ?? 0).toBe(node.count ?? 0);
      }
      expect(nodes.filter((n) => n.owner === 1).length).toBeGreaterThan(0);
    });
  }
});
