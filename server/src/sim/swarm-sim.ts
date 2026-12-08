import { distance, distanceToSegment, segmentsIntersect } from './geometry';
import type { ActionResult, Balance, LevelData, SimNode, Unit, WeatherData } from './types';

export const MAX_HIVE_LEVEL = 3;
const SPAWN_JITTER = 4;

/** Seeded pseudo-random numbers in [0, 1) (mulberry32): a battle can be replayed from its seed. */
function makeRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The rules of one battle, a port of Assets/Scripts/Core/SwarmSim.cs for the server, where it decides online battles.
 * Keep the two in step: test/sim.spec.ts and Assets/Tests/EditMode/SharedScenarioTests.cs run the same scenarios.
 * Differences from the game's version: no AI (both sides are people), and the battle ends when one side is left.
 */
export class SwarmSim {
  readonly nodes: SimNode[] = [];
  units: Unit[] = [];
  readonly honey = [0, 0, 0, 0];
  time = 0;
  isOver = false;
  /** Owner who won, 0 for a draw; set when isOver. */
  winner = 0;

  private readonly random: () => number;

  constructor(
    readonly level: LevelData,
    readonly balance: Balance,
    seed = 1,
  ) {
    this.random = makeRandom(seed);
    for (const data of level.nodes) {
      const kind = data.kind ?? 'hive';
      const gain = data.gain ?? 1;
      const node: SimNode = {
        kind,
        x: data.x,
        y: data.y,
        owner: data.owner ?? 0,
        count: data.count ?? 0,
        level: Math.max(1, data.level ?? 1),
        gain,
        stock: 0,
        shootCooldown: 0,
        links: [],
        recentArrivals: [],
      };
      if (kind === 'flower') {
        node.owner = -1;
        node.stock = level.stock && level.stock > 0 ? level.stock * gain : Infinity;
      }
      this.nodes.push(node);
    }
  }

  capacity(node: SimNode): number {
    return this.balance.capBase + this.balance.capPerLevel * node.level;
  }

  upgradeCost(node: SimNode): number {
    const index = node.level - 1;
    return index < this.balance.upgradeCost.length ? this.balance.upgradeCost[index] : Number.MAX_SAFE_INTEGER;
  }

  currentWeather(): WeatherData | undefined {
    return this.level.weather?.find((w) => this.time >= w.start && this.time < w.start + w.duration);
  }

  private isDepletedFlower(node: SimNode): boolean {
    return node.kind === 'flower' && node.stock <= 0;
  }

  /** Rocks must not cross the route, and no node may stand in the way (a faded flower bed does not block). */
  isReachable(from: SimNode, to: SimNode): boolean {
    for (const rock of this.level.rocks ?? [])
      if (segmentsIntersect(from.x, from.y, to.x, to.y, rock.x1, rock.y1, rock.x2, rock.y2)) return false;
    for (const node of this.nodes) {
      if (node === from || node === to || this.isDepletedFlower(node)) continue;
      if (distanceToSegment(node.x, node.y, from.x, from.y, to.x, to.y) < this.balance.nodeBlockRadius) return false;
    }
    return true;
  }

  /** Creates a route, or cancels it if it already exists. <paramref name="owner"/> must own the source hive. */
  toggleRoute(owner: number, fromIndex: number, toIndex: number): ActionResult {
    if (!this.isIndex(fromIndex) || !this.isIndex(toIndex) || fromIndex === toIndex) return 'invalid';
    const from = this.nodes[fromIndex];
    const to = this.nodes[toIndex];
    if (from.kind !== 'hive' || from.owner !== owner) return 'invalid';

    const existing = from.links.findIndex((link) => link.target === toIndex);
    if (existing >= 0) {
      from.links.splice(existing, 1);
      return 'removed';
    }
    if (!this.isReachable(from, to)) return 'blocked';
    if (this.isDepletedFlower(to)) return 'flowerDepleted';
    if (from.links.length >= from.level) return 'maxRoutesReached';

    from.links.push({ target: toIndex, emitCooldown: 0 });
    return 'ok';
  }

  /** Cancels every route of a hive. */
  clearRoutes(owner: number, nodeIndex: number): ActionResult {
    if (!this.isIndex(nodeIndex)) return 'invalid';
    const node = this.nodes[nodeIndex];
    if (node.kind !== 'hive' || node.owner !== owner) return 'invalid';
    node.links = [];
    return 'removed';
  }

  upgrade(owner: number, nodeIndex: number): ActionResult {
    if (!this.isIndex(nodeIndex)) return 'invalid';
    const node = this.nodes[nodeIndex];
    if (node.kind !== 'hive' || node.owner !== owner) return 'invalid';
    if (node.level >= MAX_HIVE_LEVEL) return 'maxLevel';
    const cost = this.upgradeCost(node);
    if (this.honey[owner] < cost) return 'notEnoughHoney';
    this.honey[owner] -= cost;
    node.level++;
    return 'ok';
  }

  update(deltaTime: number): void {
    if (this.isOver) return;
    this.time += deltaTime;

    const weather = this.currentWeather();
    const isRaining = weather?.type === 'rain';
    this.nodes.forEach((node, index) => {
      if (node.kind === 'hive' && node.owner > 0) this.updateHive(node, index, isRaining, deltaTime);
      else if (node.kind === 'guard') this.updateGuard(node, deltaTime);
    });

    this.moveUnits(weather, deltaTime);
    this.resolveCollisions();
    this.units = this.units.filter((unit) => !unit.dead);
    this.checkGameOver();
  }

  /** Ends the battle now (time limit, surrender, a player who left): the given owner wins, 0 for a draw. */
  finish(winner: number): void {
    this.isOver = true;
    this.winner = winner;
  }

  /** Bees a side has: in its hives and in flight. Decides a battle that ran out of time. */
  strength(owner: number): number {
    let total = 0;
    for (const node of this.nodes) if (node.owner === owner && node.kind === 'hive') total += node.count;
    for (const unit of this.units) if (unit.owner === owner) total++;
    return total;
  }

  private isIndex(index: number): boolean {
    return Number.isInteger(index) && index >= 0 && index < this.nodes.length;
  }

  private updateHive(hive: SimNode, hiveIndex: number, isRaining: boolean, deltaTime: number): void {
    const capacity = this.capacity(hive);
    if (hive.count < capacity) hive.count = Math.min(capacity, hive.count + this.balance.growthPerLevel * hive.level * deltaTime);

    if (!isRaining) {
      for (const link of hive.links) link.emitCooldown -= deltaTime;
      // When bees are scarce, they go to the route that has waited the longest.
      while (hive.count >= 2) {
        let next = null;
        for (const link of hive.links) {
          if (link.emitCooldown > 0 || this.isDepletedFlower(this.nodes[link.target])) continue;
          if (next === null || link.emitCooldown < next.emitCooldown) next = link;
        }
        if (next === null) break;

        hive.count--;
        next.emitCooldown = this.nodes[next.target].kind === 'flower' ? this.balance.flowerEmitInterval : this.balance.hiveEmitInterval;
        this.units.push({
          x: hive.x + this.jitter(),
          y: hive.y + this.jitter(),
          owner: hive.owner,
          source: hiveIndex,
          target: next.target,
          carry: 0,
          dead: false,
        });
      }
    }
    hive.links = hive.links.filter((link) => !this.isDepletedFlower(this.nodes[link.target]));
  }

  private jitter(): number {
    return this.random() * SPAWN_JITTER * 2 - SPAWN_JITTER;
  }

  private updateGuard(guard: SimNode, deltaTime: number): void {
    guard.shootCooldown -= deltaTime;
    if (guard.shootCooldown > 0) return;

    let closest: Unit | null = null;
    let closestDistance = this.balance.guardRange;
    for (const unit of this.units) {
      if (unit.dead || unit.owner === guard.owner) continue;
      const d = distance(unit.x, unit.y, guard.x, guard.y);
      if (d < closestDistance) {
        closestDistance = d;
        closest = unit;
      }
    }
    if (closest === null) return;
    closest.dead = true;
    guard.shootCooldown = this.balance.guardInterval;
  }

  private moveUnits(weather: WeatherData | undefined, deltaTime: number): void {
    const isWindy = weather?.type === 'wind';
    // Bees returning from a flower bed are appended to the end and start moving only on the next step.
    const unitCount = this.units.length;
    for (let i = 0; i < unitCount; i++) {
      const unit = this.units[i];
      if (unit.dead) continue;

      const target = this.nodes[unit.target];
      const d = distance(unit.x, unit.y, target.x, target.y);
      let speed = this.balance.unitSpeed;
      if (isWindy && d > 1) {
        const directionX = (target.x - unit.x) / d;
        const directionY = (target.y - unit.y) / d;
        speed *= 1 + this.balance.windFactor * (directionX * (weather!.windX ?? 0) + directionY * (weather!.windY ?? 0));
      }
      for (const web of this.level.webs ?? []) {
        if (distance(unit.x, unit.y, web.x, web.y) < web.radius) {
          speed *= this.balance.webSlow;
          break;
        }
      }

      const step = Math.min(d, speed * deltaTime);
      if (d > 0) {
        unit.x += ((target.x - unit.x) / d) * step;
        unit.y += ((target.y - unit.y) / d) * step;
      }
      if (d - step < this.balance.arriveRadius) this.arrive(unit, target);
    }
  }

  /** Enemy bees that meet in flight both die. */
  private resolveCollisions(): void {
    const radius = this.balance.collideRadius;
    for (let i = 0; i < this.units.length; i++) {
      const unit = this.units[i];
      if (unit.dead) continue;
      for (let j = i + 1; j < this.units.length; j++) {
        const other = this.units[j];
        if (other.dead || other.owner === unit.owner) continue;
        if (Math.abs(unit.x - other.x) < radius && Math.abs(unit.y - other.y) < radius) {
          unit.dead = other.dead = true;
          break;
        }
      }
    }
  }

  /** A side is alive while it holds a hive or has bees in flight; the battle ends when at most one is. */
  private checkGameOver(): void {
    const alive = new Set<number>();
    for (const node of this.nodes) if (node.kind === 'hive' && node.owner > 0) alive.add(node.owner);
    for (const unit of this.units) alive.add(unit.owner);
    if (alive.size <= 1) this.finish(alive.size === 1 ? [...alive][0] : 0);
  }

  private arrive(unit: Unit, node: SimNode): void {
    unit.dead = true;

    if (node.kind === 'flower') {
      const nectar = Math.trunc(Math.min(node.gain, node.stock));
      node.stock -= nectar;
      // The bee turns around and carries the honey back to its hive.
      this.units.push({ x: node.x, y: node.y, owner: unit.owner, source: unit.source, target: unit.source, carry: nectar, dead: false });
      return;
    }

    if (node.owner === unit.owner) {
      node.count++;
      this.honey[unit.owner] += unit.carry;
      return;
    }

    const window = this.balance.clumpWindow;
    node.recentArrivals = node.recentArrivals.filter((t) => t > this.time - window);
    node.recentArrivals.push(this.time);
    node.count -= node.recentArrivals.length >= this.balance.clumpArrivals ? this.balance.clumpDamage : 1;
    if (node.count >= 0) return;

    node.owner = unit.owner;
    node.count = 1;
    node.links = [];
    node.recentArrivals = [];
  }
}
