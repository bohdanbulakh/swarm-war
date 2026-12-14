import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { ActionKind } from '../src/game/enums';
import { elo } from '../src/game/elo';
import { actionMessage, authMessage, joinMessage, readyMessage } from '../src/game/protocol';
import { distance, distanceToSegment, segmentsIntersect } from '../src/sim/geometry';
import { loadGameData } from '../src/sim/maps';
import { takeSnapshot } from '../src/sim/snapshot';
import { SwarmSim } from '../src/sim/swarm-sim';
import { defaultBalance, NodeKind } from '../src/sim/types';

describe('geometry', () => {
  it('measures distance', () => {
    expect(distance(0, 0, 3, 4)).toBe(5);
    expect(distance(1, 1, 1, 1)).toBe(0);
  });

  it('measures distance to a segment, clamped to its ends', () => {
    expect(distanceToSegment(5, 3, 0, 0, 10, 0)).toBe(3); // above the middle
    expect(distanceToSegment(-3, 4, 0, 0, 10, 0)).toBe(5); // past the start
    expect(distanceToSegment(13, 4, 0, 0, 10, 0)).toBe(5); // past the end
    expect(distanceToSegment(3, 4, 0, 0, 0, 0)).toBe(5); // a segment of zero length
  });

  it('tells crossing segments from ones that miss', () => {
    expect(segmentsIntersect(0, 0, 10, 10, 0, 10, 10, 0)).toBe(true);
    expect(segmentsIntersect(0, 0, 10, 0, 0, 5, 10, 5)).toBe(false); // parallel
    expect(segmentsIntersect(0, 0, 4, 4, 6, 0, 10, -4)).toBe(false); // would cross if longer
  });
});

describe('snapshot', () => {
  it('rounds to tenths and marks an endless flower bed as -1', () => {
    const sim = new SwarmSim(
      {
        nodes: [
          { kind: NodeKind.HIVE, x: 100, y: 300, owner: 1, count: 10 },
          { kind: NodeKind.FLOWER, x: 480, y: 300, owner: 0, count: 0, gain: 2 },
        ],
      },
      defaultBalance,
    );
    sim.nodes[0].count = 12.3456;
    sim.update(0.123);
    const snapshot = takeSnapshot(sim);
    expect(snapshot.time).toBe(0.1);
    expect(snapshot.honey).toHaveLength(3);
    expect(snapshot.nodes[0].c).toBe(Math.round(sim.nodes[0].count * 10) / 10);
    expect(snapshot.nodes[0].s).toBe(0); // a hive has no nectar
    expect(snapshot.nodes[1].s).toBe(-1); // a flower bed without a stock never runs dry
    for (const node of snapshot.nodes) expect(Number.isInteger(node.c * 10)).toBe(true);
    expect(JSON.parse(JSON.stringify(snapshot))).toEqual(snapshot); // nothing is lost on the way to the browser
  });

  it('packs six numbers per bee', () => {
    const sim = new SwarmSim(
      { nodes: [{ kind: NodeKind.HIVE, x: 100, y: 300, owner: 1, count: 10 }, { kind: NodeKind.HIVE, x: 860, y: 300, owner: 2, count: 10 }] },
      defaultBalance,
    );
    sim.toggleRoute(1, 0, 1);
    for (let i = 0; i < 20; i++) sim.update(0.05);
    const snapshot = takeSnapshot(sim);
    expect(snapshot.units.length).toBe(sim.units.length * 6);
    expect(snapshot.units.slice(2, 5)).toEqual([1, 0, 1]); // owner, source, target of the first bee
  });
});

describe('loadGameData', () => {
  let dir: string;
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  function resources(balance: object, maps: Record<string, object>) {
    dir = mkdtempSync(join(tmpdir(), 'swarm-resources-'));
    writeFileSync(join(dir, 'balance.json'), JSON.stringify(balance));
    mkdirSync(join(dir, 'PvP'));
    for (const [file, level] of Object.entries(maps)) writeFileSync(join(dir, 'PvP', file), JSON.stringify(level));
    return dir;
  }

  it('reads the maps in file order and fills missing balance numbers with defaults', () => {
    const data = loadGameData(resources({ unitSpeed: 99 }, { 'b.json': { nodes: [] }, 'a.json': { nodes: [] }, 'a.json.meta': {} }));
    expect(data.maps.map((map) => map.id)).toEqual(['a', 'b']);
    expect(data.balance).toEqual({ ...defaultBalance, unitSpeed: 99 });
  });

  it('refuses to start without PvP maps', () => {
    expect(() => loadGameData(resources({}, {}))).toThrow(/No PvP maps/);
  });

  it('reads the Unity project’s real data', () => {
    dir = '';
    const data = loadGameData(join(__dirname, '../../Assets/Resources'));
    expect(data.maps.length).toBeGreaterThanOrEqual(1);
    for (const key of Object.keys(defaultBalance)) expect(typeof (data.balance as any)[key]).toBe(typeof (defaultBalance as any)[key]);
  });
});

describe('protocol', () => {
  it('normalizes a room code typed by hand', () => {
    expect(joinMessage.parse({ code: ' abc234 ' }).code).toBe('ABC234');
    expect(joinMessage.safeParse({ code: 'ABC23' }).success).toBe(false);
    expect(joinMessage.safeParse({ code: 'ABC2345' }).success).toBe(false);
  });

  it('accepts only the two kinds of actions with node numbers in range', () => {
    expect(actionMessage.parse({ kind: ActionKind.ROUTE, from: 0, to: 3 })).toEqual({ kind: 'route', from: 0, to: 3 });
    expect(actionMessage.parse({ kind: ActionKind.UPGRADE, node: 200 })).toEqual({ kind: 'upgrade', node: 200 });
    for (const bad of [
      { kind: 'route', from: 0 },
      { kind: 'route', from: 0, to: 1.5 },
      { kind: 'route', from: -1, to: 1 },
      { kind: 'upgrade', node: 201 },
      { kind: 'upgrade', node: '1' },
      { kind: 'nuke', node: 1 },
      null,
    ]) {
      expect(actionMessage.safeParse(bad).success, JSON.stringify(bad)).toBe(false);
    }
  });

  it('checks auth and ready messages', () => {
    expect(authMessage.safeParse({ token: 'x'.repeat(1001) }).success).toBe(false);
    expect(authMessage.safeParse({}).success).toBe(false);
    expect(readyMessage.safeParse({ ready: 'yes' }).success).toBe(false);
    expect(readyMessage.parse({ ready: false })).toEqual({ ready: false });
  });
});

describe('elo', () => {
  it('never creates or destroys points', () => {
    for (const [a, b] of [
      [1000, 1000],
      [1500, 900],
      [700, 2100],
    ]) {
      for (const score of [0, 0.5, 1]) {
        const [x, y] = elo(a, b, score);
        expect(x + y).toBe(a + b);
      }
    }
  });

  it('moves at most 32 points', () => {
    expect(elo(100, 3000, 1)[0] - 100).toBeLessThanOrEqual(32);
    expect(elo(3000, 100, 1)[0] - 3000).toBeGreaterThanOrEqual(0);
  });
});
