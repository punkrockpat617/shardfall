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
  /** never runs out: only offered once the main pool is nearly empty */
  repeatable?: boolean;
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

/**
 * Emergency picks. They only appear once the main list is used up (or nearly),
 * so a long run can never reach a level-up with no cards to tap. Repeatable
 * forever, which makes them the late-game "keep pushing" picks.
 */
export const FALLBACK_UPGRADES: UpgradeDef[] = [
  {
    id: 'edge',
    name: 'Honed Edge',
    desc: '+20% shard damage',
    max: 0,
    repeatable: true,
    apply: (s) => { s.damageMult += 0.2; },
  },
  {
    id: 'flow',
    name: 'Flow State',
    desc: '+8% fire rate',
    max: 0,
    repeatable: true,
    apply: (s) => { s.fireIntervalMult *= 0.92; },
  },
  {
    id: 'mend',
    name: 'Mend',
    desc: '+20 max HP, heal 20',
    max: 0,
    repeatable: true,
    apply: (s) => { s.maxHp += 20; },
  },
];

function shuffle<T>(items: T[], rng: () => number): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = items[i];
    items[i] = items[j];
    items[j] = tmp;
  }
  return items;
}

export function rollChoices(
  levels: Record<string, number>,
  rng: () => number,
): { def: UpgradeDef; level: number }[] {
  const picks = shuffle(
    UPGRADES.filter((u) => (levels[u.id] ?? 0) < u.max),
    rng,
  ).slice(0, 3);

  // Top up from the repeatable pool. This is what guarantees a tappable card
  // at every level-up, no matter how long the run goes.
  if (picks.length < 3) {
    for (const def of shuffle(FALLBACK_UPGRADES.slice(), rng)) {
      if (picks.length >= 3) break;
      if (!picks.includes(def)) picks.push(def);
    }
  }

  return picks.map((def) => ({ def, level: (levels[def.id] ?? 0) + 1 }));
}
