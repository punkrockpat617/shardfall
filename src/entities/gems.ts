import * as THREE from 'three';

/**
 * XP gems. They pop out of dead enemies, then get vacuumed toward the
 * player once they're inside the pickup radius.
 */

export interface Gem {
  x: number;
  z: number;
  y: number;
  value: number;
  vx: number;
  vz: number;
  phase: number;
  active: boolean;
}

const CAPACITY = 500;

export class Gems {
  list: Gem[] = [];

  private mesh: THREE.InstancedMesh;
  private dummy = new THREE.Object3D();
  private tmpColor = new THREE.Color();
  private colors = new Map<number, THREE.Color>();
  private time = 0;

  constructor(scene: THREE.Scene) {
    const material = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffb52e,
      emissiveIntensity: 1.6,
      roughness: 0.3,
      metalness: 0.2,
      flatShading: true,
    });
    this.mesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.24, 0), material, CAPACITY);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    scene.add(this.mesh);
    this.colors.set(1, new THREE.Color(0xffc94a));
    this.colors.set(3, new THREE.Color(0xff9d3d));
    this.colors.set(5, new THREE.Color(0xff4fd8));
  }

  spawn(x: number, z: number, value: number): void {
    if (this.list.length >= CAPACITY) return;
    this.list.push({
      x,
      z,
      y: 0.5,
      value,
      vx: (Math.random() - 0.5) * 2.2,
      vz: (Math.random() - 0.5) * 2.2,
      phase: Math.random() * Math.PI * 2,
      active: true,
    });
  }

  update(
    dt: number,
    px: number,
    pz: number,
    pickupRadius: number,
    onCollect: (value: number) => void,
  ): void {
    this.time += dt;
    const magnet = pickupRadius * 1.9;

    let write = 0;
    for (const g of this.list) {
      if (!g.active) continue;

      // small outward pop, then settle
      g.x += g.vx * dt;
      g.z += g.vz * dt;
      g.vx *= Math.exp(-4 * dt);
      g.vz *= Math.exp(-4 * dt);

      const dx = px - g.x;
      const dz = pz - g.z;
      const dist = Math.hypot(dx, dz) || 0.0001;

      if (dist < magnet) {
        const pull = 1 - dist / magnet;
        const speed = 6 + 26 * pull;
        g.x += (dx / dist) * speed * dt;
        g.z += (dz / dist) * speed * dt;
      } else {
        // weak drift so gems you skip still trickle back eventually
        g.x += (dx / dist) * 2.2 * dt;
        g.z += (dz / dist) * 2.2 * dt;
      }

      if (dist < 0.75) {
        onCollect(g.value);
        g.active = false;
        continue;
      }

      this.list[write++] = g;
    }
    this.list.length = write;
  }

  sync(): void {
    for (let i = 0; i < this.list.length; i++) {
      const g = this.list[i];
      const bob = Math.sin(this.time * 3 + g.phase) * 0.09;
      this.dummy.position.set(g.x, g.y + bob, g.z);
      this.dummy.rotation.set(0.4, this.time * 2 + g.phase, 0.4);
      this.dummy.scale.setScalar(1 + Math.sin(this.time * 4 + g.phase) * 0.08);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      this.tmpColor.copy(this.colors.get(g.value) ?? this.colors.get(1)!);
      this.mesh.setColorAt(i, this.tmpColor);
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
