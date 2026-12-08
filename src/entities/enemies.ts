import * as THREE from 'three';
import { BOSS } from '../config';

/**
 * Enemies are rendered with InstancedMesh: one draw call per enemy type,
 * no matter how many are on screen. That is what keeps this playable on a
 * phone. Each enemy is just a plain data object; visuals are rebuilt from
 * that data every frame.
 */

export type EnemyKind = 'grunt' | 'swarm' | 'brute' | 'spitter' | 'boss';

export interface EnemyDef {
  key: string;
  kind: EnemyKind;
  hp: number;
  speed: number;
  damage: number;
  xp: number;
  radius: number;
  scale: number;
  yBase: number;
  color: number;
  attackCd: number;
  spin: number;
  shape: 'ico' | 'oct' | 'dodeca' | 'cone' | 'boss';
}

export const ENEMY_DEFS: EnemyDef[] = [
  {
    key: 'grunt', kind: 'grunt', hp: 14, speed: 4.0, damage: 9, xp: 1,
    radius: 0.55, scale: 1, yBase: 0.55, color: 0xff5a6e, attackCd: 0.9,
    spin: 1.4, shape: 'ico',
  },
  {
    key: 'swarm', kind: 'swarm', hp: 7, speed: 5.8, damage: 5, xp: 1,
    radius: 0.34, scale: 0.62, yBase: 0.35, color: 0xff9de0, attackCd: 0.7,
    spin: 3.4, shape: 'oct',
  },
  {
    key: 'brute', kind: 'brute', hp: 75, speed: 2.5, damage: 20, xp: 5,
    radius: 1.0, scale: 1.7, yBase: 0.9, color: 0xff8a3d, attackCd: 1.2,
    spin: 0.7, shape: 'dodeca',
  },
  {
    key: 'spitter', kind: 'spitter', hp: 26, speed: 3.0, damage: 11, xp: 3,
    radius: 0.5, scale: 0.95, yBase: 0.52, color: 0xb06bff, attackCd: 2.4,
    spin: 1.0, shape: 'cone',
  },
  {
    key: 'boss', kind: 'boss', hp: BOSS.hp, speed: BOSS.speed, damage: BOSS.damage,
    xp: BOSS.xp, radius: BOSS.radius, scale: 3.2, yBase: 2.05, color: 0xffc94a,
    attackCd: 1.7, spin: 0.35, shape: 'boss',
  },
];

export interface Enemy {
  id: number;
  type: number;
  kind: EnemyKind;
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  xp: number;
  radius: number;
  scale: number;
  color: number;
  alive: boolean;
  flash: number;
  spawnT: number;
  phase: number;
  spin: number;
  attackT: number;
  kx: number;
  kz: number;
  /** boss only: 0 = chase, 1 = winding up a slam, 2 = recovering */
  bossPhase: number;
  bossT: number;
}

const CAPACITY = 200;
const WHITE = new THREE.Color(0xffffff);

function geometryFor(shape: EnemyDef['shape']): THREE.BufferGeometry {
  switch (shape) {
    case 'ico':
      return new THREE.IcosahedronGeometry(0.55, 0);
    case 'oct':
      return new THREE.OctahedronGeometry(0.42, 0);
    case 'dodeca':
      return new THREE.DodecahedronGeometry(0.62, 0);
    case 'cone':
      return new THREE.ConeGeometry(0.45, 1.1, 6);
    case 'boss':
      return new THREE.IcosahedronGeometry(0.62, 1);
  }
}

export class Enemies {
  list: Enemy[] = [];
  onDeath?: (e: Enemy) => void;
  onContact?: (damage: number) => void;
  onSpit?: (x: number, z: number, dx: number, dz: number, damage: number) => void;
  /** boss ground slam just landed */
  onSlam?: (x: number, z: number, radius: number, damage: number) => void;
  /** boss is winding up; draw a warning ring for `dur` seconds */
  onTelegraph?: (x: number, z: number, radius: number, dur: number) => void;

  private meshes: THREE.InstancedMesh[] = [];
  private dummy = new THREE.Object3D();
  private tmpColor = new THREE.Color();
  private idSeq = 1;
  private time = 0;

  constructor(scene: THREE.Scene) {
    for (const def of ENEMY_DEFS) {
      const material = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: def.color,
        emissiveIntensity: 0.22,
        roughness: 0.45,
        metalness: 0.15,
        flatShading: true,
      });
      const mesh = new THREE.InstancedMesh(geometryFor(def.shape), material, CAPACITY);
      mesh.frustumCulled = false;
      mesh.count = 0;
      this.meshes.push(mesh);
      scene.add(mesh);
    }
  }

  get aliveCount(): number {
    return this.list.length;
  }

  countOfType(type: number): number {
    let n = 0;
    for (const e of this.list) if (e.type === type) n++;
    return n;
  }

  spawn(type: number, x: number, z: number, hpScale: number, dmgScale: number): void {
    const def = ENEMY_DEFS[type];
    if (this.countOfType(type) >= CAPACITY) return;

    const hp = def.hp * hpScale;
    this.list.push({
      id: this.idSeq++,
      type,
      kind: def.kind,
      x,
      z,
      hp,
      maxHp: hp,
      speed: def.speed,
      damage: def.damage * dmgScale,
      xp: def.xp,
      radius: def.radius,
      scale: def.scale,
      color: def.color,
      alive: true,
      flash: 0,
      spawnT: 0,
      phase: Math.random() * Math.PI * 2,
      spin: def.spin * (0.7 + Math.random() * 0.6),
      attackT: Math.random() * 0.4,
      kx: 0,
      kz: 0,
      bossPhase: 0,
      bossT: def.kind === 'boss' ? 2.5 : 0,
    });
  }

  update(dt: number, px: number, pz: number, playerRadius: number, speedScale: number): void {
    this.time += dt;
    const count = this.list.length;

    for (let i = 0; i < count; i++) {
      const e = this.list[i];
      if (!e.alive) continue;

      if (e.spawnT < 0.3) e.spawnT += dt;
      if (e.flash > 0) e.flash -= dt;
      if (e.attackT > 0) e.attackT -= dt;

      const dx = px - e.x;
      const dz = pz - e.z;
      const dist = Math.hypot(dx, dz) || 0.0001;
      let mx = dx / dist;
      let mz = dz / dist;

      if (e.kind === 'spitter') {
        // Standoff artillery. It hovers just outside the shard's auto-target
        // range and lobs orbs, so a player who stops moving keeps eating them.
        if (e.attackT <= 0 && dist < 27) {
          this.onSpit?.(e.x, e.z, dx / dist, dz / dist, e.damage);
          e.attackT = ENEMY_DEFS[e.type].attackCd;
        }
        if (dist < 20) {
          // too close for comfort: back away while still facing the player
          mx = -mx;
          mz = -mz;
        } else if (dist < 26) {
          // hold the ring and circle-strafe the player
          const nx = -dz / dist;
          const nz = dx / dist;
          mx = nx;
          mz = nz;
        }
      } else if (e.kind === 'swarm') {
        // weave side to side so swarms feel erratic
        const wobble = Math.sin(this.time * 4 + e.phase) * 0.55;
        const nx = -mz;
        const nz = mx;
        mx += nx * wobble;
        mz += nz * wobble;
        const l = Math.hypot(mx, mz) || 1;
        mx /= l;
        mz /= l;
      } else if (e.kind === 'boss') {
        // The Warden: slow chase, then a telegraphed ground slam.
        const enraged = e.hp < e.maxHp * BOSS.enrageAt;

        if (e.bossPhase === 1) {
          // winding up: frozen in place, ring already drawn
          mx = 0;
          mz = 0;
          e.bossT -= dt;
          if (e.bossT <= 0) {
            e.bossPhase = 2;
            e.bossT = BOSS.recovery;
            this.onSlam?.(e.x, e.z, BOSS.slamRadius, e.damage);
          }
        } else if (e.bossPhase === 2) {
          e.bossT -= dt;
          if (e.bossT <= 0) {
            e.bossPhase = 0;
            e.bossT = BOSS.cooldown * (enraged ? 0.6 : 1);
          }
        } else {
          e.bossT -= dt;
          if (e.bossT <= 0 && dist < 16) {
            e.bossPhase = 1;
            const wind = BOSS.telegraph * (enraged ? 0.78 : 1);
            e.bossT = wind;
            this.onTelegraph?.(e.x, e.z, BOSS.slamRadius, wind);
          }
          if (dist < 5.2) {
            mx *= 0.12;
            mz *= 0.12;
          }
        }
      }

      const enragedSpeed = e.kind === 'boss' && e.hp < e.maxHp * BOSS.enrageAt ? 1.35 : 1;
      const speed = e.speed * speedScale * enragedSpeed;
      e.x += (mx * speed + e.kx) * dt;
      e.z += (mz * speed + e.kz) * dt;
      e.kx *= Math.exp(-9 * dt);
      e.kz *= Math.exp(-9 * dt);

      if (dist < e.radius + playerRadius + 0.05 && e.attackT <= 0) {
        this.onContact?.(e.damage);
        e.attackT = ENEMY_DEFS[e.type].attackCd;
        e.x -= mx * 0.4;
        e.z -= mz * 0.4;
      }
    }

    // simple crowd separation so enemies don't stack into one blob
    for (let i = 0; i < count; i++) {
      const a = this.list[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < count; j++) {
        const b = this.list[j];
        if (!b.alive) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const rr = a.radius + b.radius;
        const d2 = dx * dx + dz * dz;
        if (d2 >= rr * rr || d2 < 0.0001) continue;
        const d = Math.sqrt(d2);
        const push = (rr - d) * 0.45;
        const nx = dx / d;
        const nz = dz / d;
        a.x -= nx * push;
        a.z -= nz * push;
        b.x += nx * push;
        b.z += nz * push;
      }
    }
  }

  hit(e: Enemy, damage: number, kx: number, kz: number): boolean {
    if (!e.alive) return false;
    e.hp -= damage;
    e.flash = 0.1;
    // the boss ignores knockback: it should feel like a wall
    if (e.kind !== 'boss') {
      e.kx += kx;
      e.kz += kz;
    }
    if (e.hp <= 0) {
      e.alive = false;
      this.onDeath?.(e);
      return true;
    }
    return false;
  }

  /** Writes enemy positions into the instanced meshes and drops dead ones. */
  sync(): void {
    const counts = new Array<number>(this.meshes.length).fill(0);
    let write = 0;

    for (let i = 0; i < this.list.length; i++) {
      const e = this.list[i];
      if (!e.alive) continue;
      this.list[write++] = e;

      const index = counts[e.type];
      if (index >= CAPACITY) continue;
      counts[e.type] = index + 1;

      const def = ENEMY_DEFS[e.type];
      const grow = Math.min(1, e.spawnT / 0.28);
      const ease = 1 - Math.pow(1 - grow, 3);
      const bob = e.kind === 'swarm' ? Math.sin(this.time * 4 + e.phase) * 0.06 : 0;
      const squash = 1 + Math.max(0, e.flash) * 2.2;

      this.dummy.position.set(e.x, def.yBase + bob + (1 - ease) * 0.6, e.z);
      this.dummy.rotation.set(0, e.phase + this.time * e.spin, 0);
      this.dummy.scale.set(e.scale * ease * squash, (e.scale * ease) / squash, e.scale * ease * squash);
      this.dummy.updateMatrix();

      const mesh = this.meshes[e.type];
      mesh.setMatrixAt(index, this.dummy.matrix);

      if (e.flash > 0) {
        this.tmpColor.copy(WHITE);
      } else {
        this.tmpColor.setHex(e.color);
      }
      mesh.setColorAt(index, this.tmpColor);
    }

    this.list.length = write;

    for (let t = 0; t < this.meshes.length; t++) {
      const mesh = this.meshes[t];
      mesh.count = counts[t];
      if (counts[t] > 0) {
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    }
  }

  clear(): void {
    this.list.length = 0;
    for (const mesh of this.meshes) mesh.count = 0;
  }
}
