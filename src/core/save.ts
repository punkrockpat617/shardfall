/**
 * Persistent progress. Everything is stored in localStorage under one key,
 * so it survives reloads and works offline. No accounts, no backend.
 */

export type MetaKey = 'might' | 'vigor' | 'stride' | 'fortune';

export interface MetaUpgrade {
  key: MetaKey;
  name: string;
  desc: string;
  max: number;
  cost: (level: number) => number;
}

export const META_UPGRADES: MetaUpgrade[] = [
  { key: 'might', name: 'Might', desc: '+6% shard damage', max: 5, cost: (l) => 40 + l * 35 },
  { key: 'vigor', name: 'Vigor', desc: '+12 max HP', max: 5, cost: (l) => 40 + l * 35 },
  { key: 'stride', name: 'Stride', desc: '+3% move speed', max: 5, cost: (l) => 55 + l * 45 },
  { key: 'fortune', name: 'Fortune', desc: '+10% XP gained', max: 5, cost: (l) => 60 + l * 50 },
];

export interface SaveData {
  version: number;
  cores: number;
  meta: Record<MetaKey, number>;
  best: { time: number; kills: number; level: number; wins: number; runs: number };
  muted: boolean;
}

const KEY = 'shardfall.save.v1';

function defaults(): SaveData {
  return {
    version: 1,
    cores: 0,
    meta: { might: 0, vigor: 0, stride: 0, fortune: 0 },
    best: { time: 0, kills: 0, level: 1, wins: 0, runs: 0 },
    muted: false,
  };
}

function sanitize(raw: unknown): SaveData {
  const base = defaults();
  if (!raw || typeof raw !== 'object') return base;
  const data = raw as Partial<SaveData>;
  const num = (v: unknown, fallback: number) =>
    typeof v === 'number' && Number.isFinite(v) ? v : fallback;

  base.cores = Math.max(0, Math.floor(num(data.cores, 0)));
  if (data.meta && typeof data.meta === 'object') {
    for (const up of META_UPGRADES) {
      base.meta[up.key] = Math.min(up.max, Math.max(0, Math.floor(num(data.meta[up.key], 0))));
    }
  }
  if (data.best && typeof data.best === 'object') {
    base.best.time = Math.max(0, num(data.best.time, 0));
    base.best.kills = Math.max(0, Math.floor(num(data.best.kills, 0)));
    base.best.level = Math.max(1, Math.floor(num(data.best.level, 1)));
    base.best.wins = Math.max(0, Math.floor(num(data.best.wins, 0)));
    base.best.runs = Math.max(0, Math.floor(num(data.best.runs, 0)));
  }
  base.muted = data.muted === true;
  return base;
}

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaults();
    return sanitize(JSON.parse(raw));
  } catch {
    return defaults();
  }
}

export function writeSave(data: SaveData): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* private mode / storage full: progress just won't persist */
  }
}

export function wipeSave(): SaveData {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
  return defaults();
}
