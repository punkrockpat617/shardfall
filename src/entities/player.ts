import * as THREE from 'three';
import { ARENA, PLAYER } from '../config';
import type { MoveVector } from '../core/input';

let shadowTexture: THREE.Texture | null = null;

function getShadowTexture(): THREE.Texture {
  if (shadowTexture) return shadowTexture;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d')!;
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.65)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.28)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  shadowTexture = tex;
  return tex;
}

export class Player {
  readonly group = new THREE.Group();
  x = 0;
  z = 0;
  hp = PLAYER.maxHp;
  maxHp = PLAYER.maxHp;
  speed = PLAYER.speed;
  pickupRadius = PLAYER.pickupRadius;
  regen = 0;
  readonly radius = PLAYER.radius;

  private body: THREE.Group;
  private bodyMesh: THREE.Mesh;
  private ring: THREE.Mesh;
  private pickupRing: THREE.Mesh;
  private invuln = 0;
  private time = 0;
  private leanX = 0;
  private leanZ = 0;

  constructor(scene: THREE.Scene) {
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 2.1),
      new THREE.MeshBasicMaterial({
        map: getShadowTexture(),
        transparent: true,
        depthWrite: false,
        opacity: 0.9,
      }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.03;
    this.group.add(shadow);

    this.pickupRing = new THREE.Mesh(
      new THREE.RingGeometry(0.97, 1, 64),
      new THREE.MeshBasicMaterial({
        color: 0x2ee6ff,
        transparent: true,
        opacity: 0.1,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.pickupRing.rotation.x = -Math.PI / 2;
    this.pickupRing.position.y = 0.04;
    this.group.add(this.pickupRing);

    this.body = new THREE.Group();
    this.group.add(this.body);

    this.bodyMesh = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.42, 0.9, 6, 14),
      new THREE.MeshStandardMaterial({
        color: 0x2ee6ff,
        emissive: 0x0a7f9e,
        emissiveIntensity: 1.6,
        roughness: 0.28,
        metalness: 0.25,
      }),
    );
    this.bodyMesh.position.y = 0.92;
    this.body.add(this.bodyMesh);

    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.2, 1),
      new THREE.MeshBasicMaterial({ color: 0xe9feff }),
    );
    core.position.y = 1.05;
    this.body.add(core);

    this.ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.78, 0.045, 6, 40),
      new THREE.MeshBasicMaterial({ color: 0x9df7ff, transparent: true, opacity: 0.85 }),
    );
    this.ring.rotation.x = Math.PI / 2;
    this.ring.position.y = 1.0;
    this.body.add(this.ring);

    const light = new THREE.PointLight(0x35e0ff, 6, 10, 2);
    light.position.y = 1.4;
    this.group.add(light);

    this.group.position.set(0, 0, 0);
    scene.add(this.group);
  }

  reset(): void {
    this.x = 0;
    this.z = 0;
    this.group.position.set(0, 0, 0);
    this.hp = this.maxHp;
    this.invuln = 0;
    this.group.visible = true;
    this.body.visible = true;
  }

  update(dt: number, move: MoveVector): void {
    this.time += dt;
    if (this.invuln > 0) {
      this.invuln -= dt;
      // blink while invulnerable
      this.bodyMesh.visible = Math.floor(this.invuln * 24) % 2 === 0;
      if (this.invuln <= 0) this.bodyMesh.visible = true;
    }

    if (this.regen > 0) this.hp = Math.min(this.maxHp, this.hp + this.regen * dt);

    const moving = move.x !== 0 || move.z !== 0;
    this.x += move.x * this.speed * dt;
    this.z += move.z * this.speed * dt;

    const dist = Math.hypot(this.x, this.z);
    if (dist > ARENA.playRadius) {
      const s = ARENA.playRadius / dist;
      this.x *= s;
      this.z *= s;
    }

    this.group.position.set(this.x, 0, this.z);

    // lean into movement, bob while running
    this.leanX += (move.z * 0.16 - this.leanX) * Math.min(1, dt * 10);
    this.leanZ += (-move.x * 0.16 - this.leanZ) * Math.min(1, dt * 10);
    this.body.rotation.x = this.leanX;
    this.body.rotation.z = this.leanZ;
    this.body.position.y = moving ? Math.sin(this.time * 14) * 0.05 : 0;

    this.ring.rotation.z = this.time * 1.6;
    this.ring.rotation.y = Math.sin(this.time * 0.8) * 0.35;

    this.pickupRing.scale.setScalar(this.pickupRadius);
  }

  takeDamage(amount: number): boolean {
    if (this.invuln > 0 || this.hp <= 0) return false;
    this.hp = Math.max(0, this.hp - amount);
    this.invuln = PLAYER.iFrames;
    return true;
  }

  heal(amount: number): void {
    this.hp = Math.min(this.maxHp, this.hp + amount);
  }

  get invulnerable(): boolean {
    return this.invuln > 0;
  }
}
