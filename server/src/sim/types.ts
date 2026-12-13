// Level and balance format, the same JSON the game reads (Assets/Scripts/Core/Data.cs).
// Coordinates are in 960x600 layout pixels, Y axis down.

export enum NodeKind {
  HIVE = 'hive',
  GUARD = 'guard', // shoots the nearest enemy bee in range
  FLOWER = 'flower', // a flower bed: bees bring honey from it
}

export enum WeatherType {
  RAIN = 'rain',
  WIND = 'wind',
}

export interface NodeData {
  kind?: NodeKind;
  x: number;
  y: number;
  owner?: number; // 0 neutral, 1 and 2 the players
  count?: number;
  level?: number;
  gain?: number; // for a flower bed: honey per trip
}

export interface RockData {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface WebData {
  x: number;
  y: number;
  radius: number;
}

export interface WeatherData {
  start: number;
  duration: number;
  type: WeatherType;
  windX?: number;
  windY?: number;
}

export interface LevelData {
  name?: string;
  nameEn?: string;
  season?: string;
  stock?: number; // nectar stock of a flower bed (0 = infinite)
  nodes: NodeData[];
  rocks?: RockData[];
  webs?: WebData[];
  weather?: WeatherData[];
}

export interface Balance {
  growthPerLevel: number;
  capBase: number;
  capPerLevel: number;
  upgradeCost: number[];
  hiveEmitInterval: number;
  flowerEmitInterval: number;
  unitSpeed: number;
  guardRange: number;
  guardInterval: number;
  nodeBlockRadius: number;
  webSlow: number;
  windFactor: number;
  clumpArrivals: number;
  clumpWindow: number;
  clumpDamage: number;
  arriveRadius: number;
  collideRadius: number;
}

/** Defaults of Data.cs, for fields balance.json leaves out. */
export const defaultBalance: Balance = {
  growthPerLevel: 0.8,
  capBase: 20,
  capPerLevel: 20,
  upgradeCost: [30, 60],
  hiveEmitInterval: 0.33,
  flowerEmitInterval: 1,
  unitSpeed: 95,
  guardRange: 95,
  guardInterval: 0.45,
  nodeBlockRadius: 12,
  webSlow: 0.35,
  windFactor: 0.4,
  clumpArrivals: 6,
  clumpWindow: 1,
  clumpDamage: 1.5,
  arriveRadius: 18,
  collideRadius: 7,
};

export interface Link {
  target: number;
  emitCooldown: number;
}

export interface SimNode {
  kind: NodeKind;
  x: number;
  y: number;
  count: number;
  stock: number;
  shootCooldown: number;
  owner: number; // -1 for flower beds
  level: number;
  gain: number;
  links: Link[];
  recentArrivals: number[];
}

export interface Unit {
  x: number;
  y: number;
  owner: number;
  source: number;
  target: number;
  carry: number;
  dead: boolean;
}

/** What came of a player's action (the same names as the game's ActionResult). */
export enum ActionResult {
  OK = 'ok',
  REMOVED = 'removed',
  BLOCKED = 'blocked',
  FLOWER_DEPLETED = 'flowerDepleted',
  MAX_LEVEL = 'maxLevel',
  NOT_ENOUGH_HONEY = 'notEnoughHoney',
  INVALID = 'invalid',
  MAX_ROUTES_REACHED = 'maxRoutesReached',
}
