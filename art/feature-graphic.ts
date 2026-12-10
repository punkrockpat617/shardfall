import * as THREE from 'three';

/**
 * Static key art for the Play Store listing (1024x500).
 * Built from the same primitives, palette and lighting as the game so the
 * banner and the screenshots look like the same product.
 */

const W = 1024;
const H = 500;

const canvas = document.getElementById('c') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
renderer.setPixelRatio(2);
renderer.setSize(W, H, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.32;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x05070f);
scene.fog = new THREE.Fog(0x05070f, 30, 74);

const camera = new THREE.PerspectiveCamera(38, W / H, 0.1, 300);
camera.position.set(2.0, 12.5, 18.0);
camera.lookAt(-5.5, 0.8, 0);

/* ---------------------------------------------------------------- lighting */

scene.add(new THREE.HemisphereLight(0x8ad8ff, 0x0a0f1f, 1.05));

const key = new THREE.DirectionalLight(0xdcf6ff, 2.4);
key.position.set(14, 26, 10);
scene.add(key);

const rim = new THREE.DirectionalLight(0xff3fd0, 1.5);
rim.position.set(-16, 12, -18);
scene.add(rim);

const playerLight = new THREE.PointLight(0x35e0ff, 22, 22, 2);
playerLight.position.set(0, 1.6, 0);
scene.add(playerLight);

/* ------------------------------------------------------------------- floor */

function floorTexture(): THREE.CanvasTexture {
  const size = 1024;
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const g = cv.getContext('2d')!;

  g.fillStyle = '#0a1220';
  g.fillRect(0, 0, size, size);

  const glow = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size * 0.56);
  glow.addColorStop(0, 'rgba(34, 74, 112, 0.95)');
  glow.addColorStop(0.55, 'rgba(14, 30, 52, 0.55)');
  glow.addColorStop(1, 'rgba(5, 8, 16, 0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, size, size);

  const cells = 16;
  const step = size / cells;
  for (let i = 0; i <= cells; i++) {
    const p = i * step;
    const major = i % 4 === 0;
    g.strokeStyle = major ? 'rgba(88, 200, 255, 0.18)' : 'rgba(70, 150, 200, 0.09)';
    g.lineWidth = major ? 2.5 : 1.5;
    g.beginPath();
    g.moveTo(p, 0);
    g.lineTo(p, size);
    g.moveTo(0, p);
    g.lineTo(size, p);
    g.stroke();
  }

  for (let r = 0.12; r < 0.5; r += 0.12) {
    g.beginPath();
    g.arc(size / 2, size / 2, size * r, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(88, 200, 255, 0.10)';
    g.lineWidth = 2;
    g.stroke();
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

const floor = new THREE.Mesh(
  new THREE.CircleGeometry(34, 96),
  new THREE.MeshStandardMaterial({
    map: floorTexture(),
    roughness: 0.92,
    metalness: 0.05,
  }),
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

/* ------------------------------------------------------------- glow sprites */

function glowTexture(): THREE.CanvasTexture {
  const size = 128;
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const g = cv.getContext('2d')!;
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.25, 'rgba(255,255,255,0.55)');
  grad.addColorStop(0.6, 'rgba(255,255,255,0.14)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const GLOW = glowTexture();

function glow(x: number, y: number, z: number, color: number, size: number, opacity: number): void {
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: GLOW,
      color,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  sprite.position.set(x, y, z);
  sprite.scale.set(size, size, 1);
  scene.add(sprite);
}

/* --------------------------------------------------------------- shard maker */

const MATERIALS = new Map<number, THREE.MeshStandardMaterial>();

function shardMaterial(color: number, emissive: number): THREE.MeshStandardMaterial {
  const hit = MATERIALS.get(color);
  if (hit) return hit;
  const mat = new THREE.MeshStandardMaterial({
    color,
    emissive,
    emissiveIntensity: 1.0,
    roughness: 0.34,
    metalness: 0.22,
    flatShading: true,
  });
  MATERIALS.set(color, mat);
  return mat;
}

function shard(
  geo: THREE.BufferGeometry,
  color: number,
  x: number,
  y: number,
  z: number,
  scale: number,
  spin: number,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, shardMaterial(color, color));
  mesh.position.set(x, y, z);
  mesh.scale.setScalar(scale);
  mesh.rotation.y = spin;
  scene.add(mesh);
  return mesh;
}

/* ------------------------------------------------------------------- player */

const player = new THREE.Group();
player.position.set(0, 0, 0);
scene.add(player);

const hull = new THREE.Mesh(
  new THREE.CapsuleGeometry(0.42, 0.9, 6, 16),
  new THREE.MeshStandardMaterial({
    color: 0x2ee6ff,
    emissive: 0x0a7f9e,
    emissiveIntensity: 2.0,
    roughness: 0.26,
    metalness: 0.3,
  }),
);
hull.position.y = 0.92;
player.add(hull);

const core = new THREE.Mesh(
  new THREE.IcosahedronGeometry(0.21, 1),
  new THREE.MeshBasicMaterial({ color: 0xe9feff }),
);
core.position.y = 1.06;
player.add(core);

const ring = new THREE.Mesh(
  new THREE.TorusGeometry(0.8, 0.05, 8, 48),
  new THREE.MeshBasicMaterial({ color: 0x9df7ff, transparent: true, opacity: 0.9 }),
);
ring.rotation.x = Math.PI / 2;
ring.position.y = 1.0;
player.add(ring);

const pickup = new THREE.Mesh(
  new THREE.RingGeometry(0.985, 1, 96),
  new THREE.MeshBasicMaterial({
    color: 0x2ee6ff,
    transparent: true,
    opacity: 0.4,
    side: THREE.DoubleSide,
    depthWrite: false,
  }),
);
pickup.rotation.x = -Math.PI / 2;
pickup.position.y = 0.03;
pickup.scale.setScalar(3.0);
player.add(pickup);

glow(0, 1.0, 0, 0x2ee6ff, 7.5, 0.6);
glow(0, 1.05, 0, 0x9df7ff, 3.0, 0.7);

/* ------------------------------------------------------------------ enemies */

const ICO = new THREE.IcosahedronGeometry(0.55, 0);
const OCT = new THREE.OctahedronGeometry(0.42, 0);
const DODECA = new THREE.DodecahedronGeometry(0.62, 0);
const CONE = new THREE.ConeGeometry(0.45, 1.1, 6);
const BOSS = new THREE.IcosahedronGeometry(0.62, 1);

const crowd: { geo: THREE.BufferGeometry; color: number; x: number; z: number; scale: number; y: number }[] = [
  { geo: ICO, color: 0xff5a6e, x: 4.1, z: -3.0, scale: 1.15, y: 0.62 },
  { geo: ICO, color: 0xff5a6e, x: -1.6, z: -4.4, scale: 0.95, y: 0.55 },
  { geo: ICO, color: 0xff5a6e, x: 6.2, z: 4.6, scale: 0.9, y: 0.55 },
  { geo: OCT, color: 0xff9de0, x: 5.1, z: 2.4, scale: 0.72, y: 0.38 },
  { geo: OCT, color: 0xff9de0, x: 0.1, z: 4.4, scale: 0.62, y: 0.34 },
  { geo: OCT, color: 0xff9de0, x: 7.4, z: 0.4, scale: 0.66, y: 0.36 },
  { geo: DODECA, color: 0xff8a3d, x: 7.2, z: -5.0, scale: 1.85, y: 0.95 },
  { geo: DODECA, color: 0xff8a3d, x: 10.2, z: 2.2, scale: 1.35, y: 0.8 },
  { geo: CONE, color: 0xb06bff, x: -3.6, z: 1.8, scale: 1.05, y: 0.55 },
  { geo: CONE, color: 0xb06bff, x: 1.9, z: -6.2, scale: 0.95, y: 0.5 },
];

for (let i = 0; i < crowd.length; i++) {
  const e = crowd[i];
  shard(e.geo, e.color, e.x, e.y, e.z, e.scale, i * 0.7);
  glow(e.x, e.y, e.z, e.color, 2.2 * e.scale, 0.3);
}

/* ------------------------------------------------------------------- warden */

const warden = shard(BOSS, 0xffc94a, 7.0, 2.15, -11.2, 3.3, 0.4);
glow(7.0, 2.15, -11.2, 0xffc94a, 9.5, 0.32);

const wardenRing = new THREE.Mesh(
  new THREE.RingGeometry(6.55, 6.8, 96),
  new THREE.MeshBasicMaterial({
    color: 0xffc94a,
    transparent: true,
    opacity: 0.38,
    side: THREE.DoubleSide,
    depthWrite: false,
  }),
);
wardenRing.rotation.x = -Math.PI / 2;
wardenRing.position.set(7.0, 0.04, -11.2);
scene.add(wardenRing);
void warden;

/* --------------------------------------------------------------- projectiles */

const streakGeo = new THREE.BoxGeometry(0.075, 0.075, 1);
const streakMat = new THREE.MeshBasicMaterial({ color: 0xbff4ff });

function streak(fromX: number, fromZ: number, toX: number, toZ: number, width = 1): void {
  const dx = toX - fromX;
  const dz = toZ - fromZ;
  const len = Math.hypot(dx, dz);
  const mesh = new THREE.Mesh(streakGeo, streakMat);
  mesh.position.set(fromX + dx / 2, 1.0, fromZ + dz / 2);
  mesh.rotation.y = Math.atan2(dx, dz);
  mesh.scale.set(width, width, len);
  scene.add(mesh);
  glow(fromX + dx * 0.55, 1.0, fromZ + dz * 0.55, 0x9df7ff, 1.1, 0.45);
}

streak(0.4, -0.5, 4.1, -3.0);
streak(0.0, 0.9, -3.6, 1.8);
streak(0.6, 0.2, 7.2, -5.0, 0.9);
streak(0.2, -0.2, 6.2, 4.6, 0.8);
streak(-0.4, 0.4, 10.2, 2.2, 0.8);

/* ------------------------------------------------------------------- pickups */

for (let i = 0; i < 7; i++) {
  const a = (i / 7) * Math.PI * 2 + 0.4;
  const r = 2.6 + (i % 3) * 0.9;
  const x = Math.cos(a) * r;
  const z = Math.sin(a) * r;
  shard(new THREE.OctahedronGeometry(0.13, 0), 0x7dffcb, x, 0.22, z, 1, a);
  glow(x, 0.22, z, 0x7dffcb, 0.9, 0.5);
}

/* ---------------------------------------------------------- background depth */

for (let i = 0; i < 16; i++) {
  const a = (i / 16) * Math.PI * 2 + 0.9;
  const r = 30 + (i % 4) * 4.5;
  const x = Math.cos(a) * r;
  const z = Math.sin(a) * r;
  shard(
    new THREE.IcosahedronGeometry(0.7 + (i % 3) * 0.35, 0),
    0x1d5f7a,
    x,
    2.5 + (i % 5) * 1.6,
    z,
    1.6 + (i % 3) * 0.7,
    a,
  );
}

// faint scatter of light for depth
const starGeo = new THREE.BufferGeometry();
const starPos = new Float32Array(120 * 3);
for (let i = 0; i < 120; i++) {
  starPos[i * 3] = (Math.random() - 0.5) * 90;
  starPos[i * 3 + 1] = 2 + Math.random() * 20;
  starPos[i * 3 + 2] = -10 - Math.random() * 50;
}
starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
scene.add(
  new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({
      color: 0x7fdcff,
      size: 0.28,
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    }),
  ),
);

/* -------------------------------------------------------------------- render */

renderer.render(scene, camera);
(window as unknown as { __artReady: boolean }).__artReady = true;
