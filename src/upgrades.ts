import { PLAYER } from './config';

/** All the numbers that upgrades modify during a run. */
export interface RunStats {
  maxHp: number;
  speedMult: number;
  damageMult: number;
  fireIntervalMult: number;
  projectiles: number;
  pierce: number;
  pickupMult: number;
  pulseDamageMult: number;
  pulseRadiusMult: number;
  regen: number;
  xpMult: number;
  healOnKill: number;
}

export function baseStats(): RunStats {
  return {
    maxHp: PLAYER.maxHp,
    speedMult: 1,
    damageMult: 1,
    fireIntervalMult: 1,
    projectiles: 1,
    pierce: 0,
    pickupMult: 1,
    pulseDamageMult: 1,
    pulseRadiusMult: 1,
    regen: 0,
    xpMult: 1,
    healOnKill: 0,
  };
}

export interface UpgradeDef {
  id: string;
  name: string;
  desc: string;
  max: number;
  apply: (s: RunStats) => void;
}

/**
 * The level-up pool. Keep this list short and make every entry feel
 * different — ten solid choices beat forty filler ones.
 */
export const UPGRADES: UpgradeDef[] = [
  {
    id: 'force',
    name: 'Shard Force',
    desc: '+5 shard damage',
    max: 6,
    apply: (s) => { s.damageMult += 0.32; },
  },
  {
    id: 'overclock',
    name: 'Overclock',
    desc: '+12% fire rate',
    max: 5,
    apply: (s) => { s.fireIntervalMult *= 0.88; },
  },
  {
    id: 'split',
    name: 'Split Shot',
    desc: '+1 shard per volley',
    max: 3,
    apply: (s) => { s.projectiles += 1; },
  },
  {
    id: 'pierce',
    name: 'Piercing',
    desc: 'Shards pass through +1 enemy',
    max: 3,
    apply: (s) => { s.pierce += 1; },
  },
  {
    id: 'fleet',
    name: 'Fleet Foot',
    desc: '+8% move speed',
    max: 4,
    apply: (s) => { s.speedMult += 0.08; },
  },
  {
    id: 'vitality',
    name: 'Vitality',
    desc: '+25 max HP and heal 25',
    max: 4,
    apply: (s) => { s.maxHp += 25; },
  },
  {
    id: 'magnet',
    name: 'Magnetism',
    desc: '+45% pickup radius',
    max: 3,
    apply: (s) => { s.pickupMult += 0.45; },
  },
  {
    id: 'pulse',
    name: 'Pulse Core',
    desc: '+35% pulse damage and size',
    max: 4,
    apply: (s) => {
      s.pulseDamageMult += 0.35;
      s.pulseRadiusMult += 0.2;
    },
  },
  {
    id: 'regen',
    name: 'Regeneration',
    desc: '+0.6 HP per second',
    max: 3,
    apply: (s) => { s.regen += 0.6; },
  },
  {
    id: 'bloodletter',
    name: 'Bloodletter',
    desc: 'Heal 1 HP per kill',
    max: 3,
    apply: (s) => { s.healOnKill += 1; },
  },
];

export function rollChoices(
  levels: Record<string, number>,
  rng: () => number,
): { def: UpgradeDef; level: number }[] {
  const available = UPGRADES.filter((u) => (levels[u.id] ?? 0) < u.max);
  // shuffle
  for (let i = available.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = available[i];
    available[i] = available[j];
    available[j] = tmp;
  }
  return available.slice(0, 3).map((def) => ({ def, level: (levels[def.id] ?? 0) + 1 }));
}
