import * as THREE from 'three';

/**
 * Instanced projectile pool, used for both player shards and enemy orbs.
 * Collision is handed back to the game via a callback so each faction can
 * test against different targets.
 */

export interface Projectile {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  damage: number;
  pierce: number;
  hits: number[];
  active: boolean;
  size: number;
}

const CAPACITY = 400;

export class Projectiles {
  list: Projectile[] = [];

  private mesh: THREE.InstancedMesh;
  private dummy = new THREE.Object3D();
  private color: THREE.Color;

  constructor(scene: THREE.Scene, color: number, radius: number, capacity = CAPACITY) {
    this.color = new THREE.Color(color);
    const material = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(radius, 0), material, capacity);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    scene.add(this.mesh);
    this.capacity = capacity;
    this.radius = radius;
  }

  private capacity: number;
  private radius: number;

  spawn(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    damage: number,
    pierce: number,
    life: number,
  ): void {
    if (this.list.length >= this.capacity) return;
    this.list.push({
      x, y, z, vx, vy, vz,
      life,
      maxLife: life,
      damage,
      pierce,
      hits: [],
      active: true,
      size: 1,
    });
  }

  /**
   * `test` runs against each sub-step; return true when the projectile is
   * consumed. Sub-stepping keeps fast shards from tunneling through enemies.
   */
  update(dt: number, test: (p: Projectile) => boolean): void {
    for (const p of this.list) {
      if (!p.active) continue;
      const travel = Math.hypot(p.vx, p.vy, p.vz) * dt;
      const steps = Math.min(4, Math.max(1, Math.ceil(travel / 0.35)));
      const h = dt / steps;
      for (let s = 0; s < steps; s++) {
        p.x += p.vx * h;
        p.y += p.vy * h;
        p.z += p.vz * h;
        p.life -= h;
        if (p.life <= 0) {
          p.active = false;
          break;
        }
        if (test(p)) {
          p.active = false;
          break;
        }
      }
    }

    let write = 0;
    for (const p of this.list) if (p.active) this.list[write++] = p;
    this.list.length = write;
  }

  sync(time: number): void {
    for (let i = 0; i < this.list.length; i++) {
      const p = this.list[i];
      const fade = Math.min(1, p.life / (p.maxLife * 0.25));
      const pulse = 1 + Math.sin(time * 30 + i) * 0.12;
      this.dummy.position.set(p.x, p.y, p.z);
      this.dummy.scale.setScalar(p.size * fade * pulse);
      this.dummy.rotation.set(p.x * 3, p.y * 3, p.z * 3);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      this.mesh.setColorAt(i, this.color);
    }
    this.mesh.count = this.list.length;
    if (this.list.length > 0) {
      this.mesh.instanceMatrix.needsUpdate = true;
      if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    }
  }

  clear(): void {
    this.list.length = 0;
    this.mesh.count = 0;
  }
}
