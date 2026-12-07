import * as THREE from 'three';

/**
 * Cheap particle juice: burst sparks, expanding shockwave rings, and camera
 * shake. Everything is pooled so the game never allocates during a fight.
 */

interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  max: number;
  size: number;
  color: THREE.Color;
}

interface Ring {
  mesh: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  life: number;
  max: number;
  from: number;
  to: number;
  active: boolean;
}

const MAX_PARTICLES = 600;
const RING_COUNT = 10;

export class Fx {
  shake = 0;

  private particles: Particle[] = [];
  private mesh: THREE.InstancedMesh;
  private dummy = new THREE.Object3D();
  private rings: Ring[] = [];
  private tmpColor = new THREE.Color();

  constructor(scene: THREE.Scene) {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
        life: 0, max: 1, size: 1, color: new THREE.Color(0xffffff),
      });
    }

    const geo = new THREE.IcosahedronGeometry(0.11, 0);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, MAX_PARTICLES);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    scene.add(this.mesh);

    const ringGeo = new THREE.RingGeometry(0.9, 1, 64);
    for (let i = 0; i < RING_COUNT; i++) {
      const material = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const mesh = new THREE.Mesh(ringGeo, material);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      scene.add(mesh);
      this.rings.push({ mesh, life: 0, max: 1, from: 1, to: 1, active: false });
    }
  }

  burst(x: number, y: number, z: number, color: number, count: number, power = 6): void {
    const c = this.tmpColor.set(color);
    for (let i = 0; i < count; i++) {
      const p = this.particles.find((q) => q.life <= 0);
      if (!p) return;
      const angle = Math.random() * Math.PI * 2;
      const speed = power * (0.35 + Math.random() * 0.65);
      p.x = x;
      p.y = y;
      p.z = z;
      p.vx = Math.cos(angle) * speed;
      p.vz = Math.sin(angle) * speed;
      p.vy = 2 + Math.random() * power * 0.7;
      p.max = 0.3 + Math.random() * 0.35;
      p.life = p.max;
      p.size = 0.7 + Math.random() * 1.4;
      p.color.copy(c);
    }
  }

  ring(x: number, z: number, color: number, from: number, to: number, dur = 0.45): void {
    const ring = this.rings.find((r) => !r.active);
    if (!ring) return;
    ring.active = true;
    ring.life = dur;
    ring.max = dur;
    ring.from = from;
    ring.to = to;
    ring.mesh.visible = true;
    ring.mesh.position.set(x, 0.06, z);
    ring.mesh.material.color.set(color);
    ring.mesh.material.opacity = 0.8;
    ring.mesh.scale.setScalar(from);
  }

  addShake(amount: number): void {
    this.shake = Math.min(1.4, this.shake + amount);
  }

  update(dt: number): void {
    this.shake *= Math.exp(-dt * 7);

    let n = 0;
    for (const p of this.particles) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) continue;
      p.vy -= 22 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < 0.05) {
        p.y = 0.05;
        p.vy *= -0.35;
        p.vx *= 0.7;
        p.vz *= 0.7;
      }
      const t = p.life / p.max;
      this.dummy.position.set(p.x, p.y, p.z);
      this.dummy.scale.setScalar(p.size * (0.35 + t * 0.9));
      this.dummy.rotation.set(p.x, p.y, p.z);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(n, this.dummy.matrix);
      this.mesh.setColorAt(n, p.color);
      n++;
    }
    this.mesh.count = n;
    if (n > 0) {
      this.mesh.instanceMatrix.needsUpdate = true;
      if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    }

    for (const r of this.rings) {
      if (!r.active) continue;
      r.life -= dt;
      if (r.life <= 0) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      const t = 1 - r.life / r.max;
      const eased = 1 - Math.pow(1 - t, 3);
      r.mesh.scale.setScalar(r.from + (r.to - r.from) * eased);
      r.mesh.material.opacity = 0.8 * (1 - t);
    }
  }

  clear(): void {
    for (const p of this.particles) p.life = 0;
    for (const r of this.rings) {
      r.active = false;
      r.mesh.visible = false;
    }
    this.shake = 0;
    this.mesh.count = 0;
  }
}
