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

export const XP = {
  // xp needed to go from `level` to `level + 1`
  next: (level: number) => Math.floor(4 + level * 3.5),
};
