import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { defaultBalance, type Balance, type LevelData } from './types';

export interface PvpMap {
  id: string; // file name without .json
  level: LevelData;
}

/**
 * The game's own data, read from the Unity project so the two never differ:
 * maps from Assets/Resources/PvP (two players: owner 1 on the left, owner 2 on the right) and balance.json.
 */
export function loadGameData(resourcesDir: string): { maps: PvpMap[]; balance: Balance } {
  const balance: Balance = { ...defaultBalance, ...JSON.parse(readFileSync(join(resourcesDir, 'balance.json'), 'utf8')) };
  const mapsDir = join(resourcesDir, 'PvP');
  const maps = readdirSync(mapsDir)
    .filter((file) => file.endsWith('.json'))
    .sort()
    .map((file) => ({ id: file.replace(/\.json$/, ''), level: JSON.parse(readFileSync(join(mapsDir, file), 'utf8')) as LevelData }));
  if (maps.length === 0) throw new Error(`No PvP maps in ${mapsDir}`);
  return { maps, balance };
}
