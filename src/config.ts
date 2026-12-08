/**
 * Every gameplay number lives here.
 * Tuning the game should mostly mean editing this file.
 */

export const RUN_SECONDS = 600; // 10 minutes = victory

export const ARENA = {
  floorRadius: 34,
  playRadius: 21, // how far the player may walk from the center
  spawnMin: 15, // enemies appear at least this far from the player
  spawnMax: 24,
  spawnClamp: 30, // never spawn past this distance from the center
};

export const CAMERA = {
  fov: 50,
  halfHeight: 11.5, // world units visible above/below the player
  halfWidth: 13, // world units visible left/right (used on wide screens)
  maxDistance: 38,
  elevationDeg: 62,
  followSpeed: 9,
};

export const PLAYER = {
  speed: 7.4,
  maxHp: 100,
  pickupRadius: 3.0,
  radius: 0.55,
  iFrames: 0.5,
};

export const WEAPON = {
  interval: 0.7, // seconds between volleys
  damage: 15,
  speed: 34,
  life: 1.05,
  pierce: 0,
  count: 1,
  range: 21, // auto-target range
  spread: 0.16, // radians between shards in a volley
};

export const PULSE = {
  interval: 2.4,
  damage: 10,
  radius: 3.8,
};

export const SPAWN = {
  maxAlive: 170,
  packEvery: 75, // seconds between swarm packs
  packSize: 6,
};

/**
 * The Warden: one boss per run, at 9:00. It chases slowly and every few
 * seconds plants a ring on the floor that detonates. Step out of the ring.
 */
export const BOSS = {
  at: 540, // seconds into the run (9:00)
  warn: 30, // "incoming" banner this many seconds before it spawns
  hp: 1700, // before the clock multiplier; ~20-35 s against a mid-run build
  speed: 2.5,
  damage: 20,
  radius: 2.0,
  xp: 6, // per gem it drops (16 gems)
  gems: 16,
  slamRadius: 6.8,
  telegraph: 1.25, // seconds of warning before a slam lands
  cooldown: 4.4, // seconds between slams
  recovery: 0.55, // frozen after a slam before it moves again
  enrageAt: 0.45, // fraction of HP where it speeds up
};

export const XP = {
  // xp needed to go from `level` to `level + 1`
  next: (level: number) => Math.floor(4 + level * 3.5),
};

/**
 * Enemy growth over a run.
 *
 * The time term alone used to be enough, but a player who collects every
 * upgrade outgrows it: by 7:00 a full build could stand in the middle and kill
 * everything before it arrived. The level term fixes that by scaling the crowd
 * with the player's build, so a finished build still has to move.
 *
 * Keep `hpGraceLevel` high enough that the first few minutes stay gentle.
 */
export const DIFFICULTY = {
  hpFromTime: 1.0, // +100% HP across the run from time alone
  hpPerLevel: 0.03, // +3% HP per player level past the grace level
  hpGraceLevel: 22,
  dmgFromTime: 0.5, // +50% damage across the run
  dmgPerLevel: 0.02, // +2% damage per player level past the grace level
  speedFromTime: 0.3, // +30% enemy speed by 10:00
};
