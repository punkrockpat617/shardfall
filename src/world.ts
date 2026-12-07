import * as THREE from 'three';
import { ARENA } from './config';

/**
 * Static scenery: lights, floor, arena boundary, and some floating crystals
 * outside the play area for depth. Built once at startup.
 */

function makeFloorTexture(): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext('2d')!;

  g.fillStyle = '#0a1220';
  g.fillRect(0, 0, size, size);

  // soft glow in the middle of the arena
  const glow = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size * 0.56);
  glow.addColorStop(0, 'rgba(34, 74, 112, 0.9)');
  glow.addColorStop(0.6, 'rgba(14, 30, 52, 0.5)');
  glow.addColorStop(1, 'rgba(5, 8, 16, 0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, size, size);

  const cells = 16;
  const step = size / cells;
  for (let i = 0; i <= cells; i++) {
    const p = i * step;
    const major = i % 4 === 0;
    g.strokeStyle = major ? 'rgba(88, 200, 255, 0.16)' : 'rgba(70, 150, 200, 0.08)';
    g.lineWidth = major ? 2.5 : 1.5;
    g.beginPath();
    g.moveTo(p, 0);
    g.lineTo(p, size);
    g.moveTo(0, p);
    g.lineTo(size, p);
    g.stroke();
  }

  // concentric rings to sell the circular arena
  for (let r = 0.12; r < 0.5; r += 0.12) {
    g.beginPath();
    g.arc(size / 2, size / 2, size * r, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(88, 200, 255, 0.09)';
    g.lineWidth = 2;
    g.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export class World {
  private shards: THREE.InstancedMesh;
  private shardData: { x: number; z: number; y: number; bob: number; spin: number; scale: number }[] = [];
  private dummy = new THREE.Object3D();
  private time = 0;

  constructor(scene: THREE.Scene) {
    scene.background = new THREE.Color(0x05070f);
    scene.fog = new THREE.Fog(0x05070f, 32, 78);

    scene.add(new THREE.HemisphereLight(0x8ad8ff, 0x0a0f1f, 1.25));

    const key = new THREE.DirectionalLight(0xdcf6ff, 2.3);
    key.position.set(14, 26, 10);
    scene.add(key);

    const rim = new THREE.DirectionalLight(0xff3fd0, 1.2);
    rim.position.set(-16, 12, -18);
    scene.add(rim);

    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(ARENA.floorRadius, 96),
      new THREE.MeshStandardMaterial({
        map: makeFloorTexture(),
        roughness: 0.92,
        metalness: 0.08,
      }),
    );
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

    // dark plane under everything so the horizon never shows a hard edge
    const voidPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(400, 400),
      new THREE.MeshBasicMaterial({ color: 0x03050b }),
    );
    voidPlane.rotation.x = -Math.PI / 2;
    voidPlane.position.y = -0.02;
    scene.add(voidPlane);

    const boundary = new THREE.Mesh(
      new THREE.RingGeometry(ARENA.playRadius - 0.1, ARENA.playRadius + 0.1, 160),
      new THREE.MeshBasicMaterial({
        color: 0x2ee6ff,
        transparent: true,
        opacity: 0.35,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    boundary.rotation.x = -Math.PI / 2;
    boundary.position.y = 0.02;
    scene.add(boundary);

    // floating crystals outside the arena
    const count = 46;
    const geo = new THREE.OctahedronGeometry(1, 0);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x1a4b6e,
      emissiveIntensity: 0.55,
      roughness: 0.25,
      metalness: 0.35,
      flatShading: true,
    });
    this.shards = new THREE.InstancedMesh(geo, mat, count);
    this.shards.frustumCulled = false;
    const color = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.25;
      const radius = 24 + Math.random() * 9;
      const scale = 0.5 + Math.random() * 1.9;
      const data = {
        x: Math.cos(angle) * radius,
        z: Math.sin(angle) * radius,
        y: scale * 0.9 + Math.random() * 2.5,
        bob: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.5,
        scale,
      };
      this.shardData.push(data);
      this.dummy.position.set(data.x, data.y, data.z);
      this.dummy.rotation.set(Math.random(), Math.random() * Math.PI, Math.random());
      this.dummy.scale.setScalar(scale);
      this.dummy.updateMatrix();
      this.shards.setMatrixAt(i, this.dummy.matrix);
      color.setHSL(0.52 + Math.random() * 0.16, 0.7, 0.35 + Math.random() * 0.2);
      this.shards.setColorAt(i, color);
    }
    if (this.shards.instanceColor) this.shards.instanceColor.needsUpdate = true;
    scene.add(this.shards);
  }

  update(dt: number): void {
    this.time += dt;
    for (let i = 0; i < this.shardData.length; i++) {
      const d = this.shardData[i];
      this.dummy.position.set(d.x, d.y + Math.sin(this.time * 0.6 + d.bob) * 0.25, d.z);
      this.dummy.rotation.y = this.time * d.spin;
      this.dummy.rotation.x = d.bob;
      this.dummy.scale.setScalar(d.scale);
      this.dummy.updateMatrix();
      this.shards.setMatrixAt(i, this.dummy.matrix);
    }
    this.shards.instanceMatrix.needsUpdate = true;
  }
}
