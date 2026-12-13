import { SwarmSim } from '../src/sim/swarm-sim';
import { defaultBalance, type LevelData } from '../src/sim/types';
import { ActionKind } from '../src/game/enums';

/** A scenario shared with the game's tests (Assets/Tests/EditMode/SharedScenarioTests.cs). */
export interface Scenario {
  name: string;
  level: LevelData;
  duration: number;
  steps: { at: number; do: ActionKind; owner: number; from?: number; to?: number; node?: number }[];
  expect: { results: string[]; nodes: { owner: number; count: number; level: number }[]; honey1: number };
}

export const STEP = 0.05;

/** Plays a scenario with fixed steps; actions are applied before the first step at or after their time. */
export function runScenario(scenario: Scenario) {
  const sim = new SwarmSim(scenario.level, defaultBalance, 7);
  const results: string[] = [];
  const steps = [...scenario.steps];
  const total = Math.round(scenario.duration / STEP);
  for (let i = 0; i <= total; i++) {
    while (steps.length > 0 && steps[0].at <= i * STEP + 1e-6) {
      const step = steps.shift()!;
      results.push(step.do === ActionKind.ROUTE ? sim.toggleRoute(step.owner, step.from!, step.to!) : sim.upgrade(step.owner, step.node!));
    }
    if (i < total) sim.update(STEP);
  }
  return {
    results,
    nodes: sim.nodes.map((node) => ({ owner: node.owner, count: Math.round(node.count * 10) / 10, level: node.level })),
    honey1: sim.honey[1],
  };
}
