import * as THREE from 'three';
import { ARENA, BOSS, CAMERA, DIFFICULTY, PLAYER, PULSE, RUN_SECONDS, SPAWN, WEAPON, XP } from './config';
import { sfx } from './core/audio';
import { Fx } from './core/fx';
import { Input } from './core/input';
import { loadSave, META_UPGRADES, type MetaKey, type SaveData, writeSave } from './core/save';
import { Enemies, ENEMY_DEFS, type Enemy } from './entities/enemies';
import { Gems } from './entities/gems';
import { Player } from './entities/player';
import { Projectiles } from './entities/projectiles';
import { Hud } from './ui/hud';
import { Screens } from './ui/screens';
import { baseStats, rollChoices, type RunStats, type UpgradeDef } from './upgrades';
import { World } from './world';
import { setRunActive } from './pwa';

type State = 'title' | 'playing' | 'levelup' | 'paused' | 'over';

const BOSS_TYPE = ENEMY_DEFS.findIndex((d) => d.kind === 'boss');

/**
 * The conductor. Holds the render loop, the run state machine, and wires
 * entities together. Game rules that involve more than one entity live here.
 */
export class Game {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private lastTime = 0;

  private world: World;
  private fx: Fx;
  private player: Player;
  private enemies: Enemies;
  private pProj: Projectiles;
  private eProj: Projectiles;
  private gems: Gems;
  private hud = new Hud();
  private screens = new Screens();
  private input: Input;

  private app = document.getElementById('app')!;
  private save: SaveData = loadSave();
  private state: State = 'title';

  // --- crash / soft-lock guards ---
  private crashed = false;
  private fatalShown = false;
  private levelUpWatch = 0;

  // --- run state ---
  private stats: RunStats = baseStats();
  private upgLevels: Record<string, number> = {};
  private currentChoices: { def: UpgradeDef; level: number }[] = [];
  private time = 0;
  private kills = 0;
  private level = 1;
  private xp = 0;
  private xpNext = XP.next(1);
  private pendingLevels = 0;
  private fireT = 0;
  private pulseT = 0;
  private spawnT = 0;
  private packT = SPAWN.packEvery;
  private midShown = false;
  private finalShown = false;

  // --- boss ---
  private boss: Enemy | null = null;
  private bossSpawned = false;
  private bossWarned = false;
  private bossSlain = false;

  // --- camera ---
  private camDist = 25;
  private camTarget = new THREE.Vector3(0, 1.2, 0);
  private tmpVec = new THREE.Vector3();
  private orbit = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    this.camera = new THREE.PerspectiveCamera(CAMERA.fov, 1, 0.5, 240);
    this.world = new World(this.scene);
    this.fx = new Fx(this.scene);
    this.player = new Player(this.scene);
    this.enemies = new Enemies(this.scene);
    this.pProj = new Projectiles(this.scene, 0x9df7ff, 0.16);
    this.eProj = new Projectiles(this.scene, 0xff4fd8, 0.26, 200);
    this.gems = new Gems(this.scene);

    this.enemies.onDeath = (e) => this.onEnemyDeath(e);
    this.enemies.onContact = (dmg) => this.onPlayerHit(dmg);
    this.enemies.onSpit = (x, z, dx, dz, dmg) => this.onSpit(x, z, dx, dz, dmg);
    this.enemies.onSlam = (x, z, radius, dmg) => this.onBossSlam(x, z, radius, dmg);
    this.enemies.onTelegraph = (x, z, radius, dur) => this.onBossTelegraph(x, z, radius, dur);

    this.input = new Input(this.app);
    this.input.onPause = () => this.onPausePressed();
    this.input.onMute = () => this.toggleSound();

    // The HUD button was markup only for a long time: desktop players had Esc
    // and phone players had nothing. Bind it once, here, where the state lives.
    document.getElementById('btn-pause')?.addEventListener('click', () => {
      this.onPausePressed();
    });

    // Phones can lose the WebGL context under memory pressure. Without this
    // the canvas silently stops updating and looks exactly like a freeze.
    canvas.addEventListener('webglcontextlost', (event) => {
      event.preventDefault();
      this.crashed = true;
      this.showFatal(new Error('The graphics context was lost (usually low memory).'), false);
    });

    sfx.setMuted(this.save.muted);
    this.player.group.visible = false;

    window.addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.state === 'playing') this.pause();
    });

    this.resize();
    this.openTitle();
  }

  start(): void {
    this.lastTime = performance.now();
    const loop = (): void => {
      if (this.crashed) return;
      requestAnimationFrame(loop);
      const now = performance.now();
      const dt = Math.min((now - this.lastTime) / 1000, 1 / 30);
      this.lastTime = now;
      try {
        this.update(dt);
        this.renderer.render(this.scene, this.camera);
      } catch (err) {
        // One bad frame must not silently kill the run. Surface it instead of
        // leaving the player staring at a frozen screen.
        this.onFrameError(err);
      }
    };
    loop();
  }

  private onFrameError(err: unknown): void {
    console.error('Shardfall frame error:', err);
    this.crashed = true;
    this.showFatal(err, false);
  }

  /** Called from main.ts for errors thrown outside the render loop. */
  handleGlobalError(err: unknown): void {
    console.error('Shardfall error:', err);
    if (this.fatalShown) return;

    // A click handler can throw after the level-up cards were already hidden.
    // Recover the run rather than leaving it waiting for another tap forever.
    if (this.state === 'levelup' && !this.levelUpUiAlive()) {
      this.currentChoices = [];
      this.pendingLevels = 0;
      this.resumeAfterLevelUp();
    }
    this.showFatal(err, true);
  }

  private showFatal(err: unknown, canContinue: boolean): void {
    if (this.fatalShown) return;
    this.fatalShown = true;

    const wasState = this.state;
    if (wasState === 'playing') {
      this.state = 'paused';
      this.input.enabled = false;
      this.input.clear();
    }

    const message = err instanceof Error ? err.message : String(err);
    const detail = err instanceof Error && err.stack ? err.stack : String(err);

    this.screens.showFatal({
      message,
      detail,
      version: `${__APP_VERSION__} · ${__BUILD_TIME__}`,
      canContinue,
      onContinue: () => {
        this.fatalShown = false;
        if (wasState === 'title') {
          this.openTitle();
          return;
        }
        this.screens.hide();
        if (wasState !== 'over') this.resumeAfterLevelUp();
      },
      onReload: () => window.location.reload(),
    });
  }

  private levelUpUiAlive(): boolean {
    const overlay = document.getElementById('overlay');
    if (!overlay || !overlay.classList.contains('open')) return false;
    return !!overlay.querySelector('.card, #s-continue');
  }

  /**
   * The run is paused in `levelup` until a card is tapped. If the overlay is
   * missing, empty or was closed by a failed handler, nothing can ever be
   * tapped — so hand the run back after a short grace period.
   */
  private guardLevelUp(dt: number): void {
    if (this.state !== 'levelup' || this.fatalShown) {
      this.levelUpWatch = 0;
      return;
    }
    if (document.hidden) return;

    this.levelUpWatch += dt;
    if (this.levelUpWatch < 2) return;
    if (this.levelUpUiAlive()) return;

    this.levelUpWatch = 0;
    this.currentChoices = [];
    this.pendingLevels = 0;
    this.resumeAfterLevelUp();
    this.screens.banner('BACK IN THE FIGHT', 1400);
  }

  // ------------------------------------------------------------- loop

  private update(dt: number): void {
    this.guardLevelUp(dt);
    this.world.update(dt);

    if (this.state === 'playing') {
      this.simulate(dt);
    } else if (this.state === 'title') {
      this.fx.update(dt);
    }

    this.updateCamera(dt);
  }

  private simulate(dt: number): void {
    this.time += dt;

    this.player.update(dt, this.input.move());
    this.updateWeapons(dt);
    this.updateSpawn(dt);
    this.enemies.update(
      dt,
      this.player.x,
      this.player.z,
      this.player.radius,
      this.enemySpeedScale(),
    );
    this.updateProjectiles(dt);

    this.gems.update(dt, this.player.x, this.player.z, this.player.pickupRadius, (v) =>
      this.collectXp(v),
    );
    this.fx.update(dt);

    this.enemies.sync();
    this.pProj.sync(this.time);
    this.eProj.sync(this.time);
    this.gems.sync();

    this.hud.setHp(this.player.hp, this.player.maxHp);
    this.hud.setTimer(this.time);
    this.hud.setXp(this.level, this.xp / this.xpNext);
    this.hud.setKills(this.kills);

    this.updateBoss();

    if (!this.midShown && this.time >= RUN_SECONDS / 2) {
      this.midShown = true;
      this.screens.banner('HALFWAY');
    }
    if (!this.finalShown && this.time >= RUN_SECONDS - 30) {
      this.finalShown = true;
      this.screens.banner('FINAL SECONDS');
    }

    if (this.player.hp <= 0) {
      this.endRun(false);
    } else if (this.time >= RUN_SECONDS) {
      this.endRun(true);
    }
  }

  // ------------------------------------------------------------ setup

  private resize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h, false);

    const aspect = w / Math.max(1, h);
    this.camera.aspect = aspect;

    const tan = Math.tan(THREE.MathUtils.degToRad(CAMERA.fov / 2));
    const distV = CAMERA.halfHeight / tan;
    const distH = CAMERA.halfWidth / (tan * aspect);
    let dist = Math.max(distV, distH);
    if (aspect < 1.2) {
      // portrait phones: pull back a little so enemies don't appear on top of you
      dist = distV * (1 + (1.2 - aspect) * 0.9);
    }
    this.camDist = Math.min(CAMERA.maxDistance, dist);
    this.camera.updateProjectionMatrix();

    // keep the arena readable when the camera pulls back on tall screens
    const fog = this.scene.fog;
    if (fog instanceof THREE.Fog) {
      fog.near = this.camDist + 8;
      fog.far = this.camDist + 52;
    }
  }

  private updateCamera(dt: number): void {
    if (this.state === 'title') {
      this.orbit += dt * 0.09;
      this.camera.position.set(Math.sin(this.orbit) * 27, 17, Math.cos(this.orbit) * 27);
      this.camera.lookAt(0, 0.5, 0);
      return;
    }

    this.tmpVec.set(this.player.x, 1.1, this.player.z);
    this.camTarget.lerp(this.tmpVec, 1 - Math.exp(-dt * CAMERA.followSpeed));

    const el = THREE.MathUtils.degToRad(CAMERA.elevationDeg);
    const oy = Math.sin(el) * this.camDist;
    const oz = Math.cos(el) * this.camDist;
    this.camera.position.set(this.camTarget.x, oy, this.camTarget.z + oz);
    this.camera.lookAt(this.camTarget.x, 0.7, this.camTarget.z);

    if (this.state === 'playing' && this.fx.shake > 0.001) {
      const s = this.fx.shake * 0.5;
      this.camera.position.x += (Math.random() - 0.5) * s;
      this.camera.position.y += (Math.random() - 0.5) * s;
      this.camera.position.z += (Math.random() - 0.5) * s;
    }
  }

  // ------------------------------------------------------------- run

  private startRun(): void {
    sfx.unlock();
    setRunActive(true);

    this.stats = baseStats();
    this.applyMeta();
    this.upgLevels = {};
    this.currentChoices = [];
    this.time = 0;
    this.kills = 0;
    this.level = 1;
    this.xp = 0;
    this.xpNext = XP.next(1);
    this.pendingLevels = 0;
    this.fireT = 0;
    this.pulseT = PULSE.interval * 0.6;
    this.spawnT = 0.7;
    this.packT = SPAWN.packEvery;
    this.midShown = false;
    this.finalShown = false;
    this.boss = null;
    this.bossSpawned = false;
    this.bossWarned = false;
    this.bossSlain = false;

    this.enemies.clear();
    this.pProj.clear();
    this.eProj.clear();
    this.gems.clear();
    this.fx.clear();

    this.player.maxHp = this.stats.maxHp;
    this.player.reset();
    this.syncPlayerStats();
    this.player.group.visible = true;

    this.camTarget.set(0, 1.1, 0);
    this.hud.reset();
    this.hud.show();
    this.screens.hide();
    this.input.enabled = true;
    this.input.clear();
    this.state = 'playing';
    this.screens.banner('SURVIVE', 1500);
  }

  private applyMeta(): void {
    const m = this.save.meta;
    this.stats.damageMult += 0.06 * m.might;
    this.stats.maxHp += 12 * m.vigor;
    this.stats.speedMult += 0.03 * m.stride;
    this.stats.xpMult += 0.1 * m.fortune;
  }

  private syncPlayerStats(): void {
    this.player.speed = PLAYER.speed * this.stats.speedMult;
    this.player.pickupRadius = PLAYER.pickupRadius * this.stats.pickupMult;
    this.player.regen = this.stats.regen;
  }

  private endRun(won: boolean): void {
    if (this.state === 'over') return;
    this.state = 'over';
    this.input.enabled = false;
    this.input.clear();

    const cores =
      Math.floor(this.kills / 4) + Math.floor(this.time / 6) + (won ? 60 : 0) + (this.bossSlain ? 40 : 0);
    const prevTime = this.save.best.time;
    const prevKills = this.save.best.kills;
    const newBestTime = this.time > prevTime;
    const newBestKills = this.kills > prevKills;

    this.save.cores += cores;
    this.save.best.time = Math.max(prevTime, this.time);
    this.save.best.kills = Math.max(prevKills, this.kills);
    this.save.best.level = Math.max(this.save.best.level, this.level);
    this.save.best.runs += 1;
    if (won) this.save.best.wins += 1;
    writeSave(this.save);

    this.hud.hide();
    this.fx.addShake(0.9);
    if (won) sfx.victory();
    else sfx.dead();

    this.screens.showResult(
      {
        won,
        time: this.time,
        kills: this.kills,
        level: this.level,
        cores,
        newBestTime,
        newBestKills,
        bossSlain: this.bossSlain,
      },
      () => this.startRun(),
      () => this.openTitle(),
    );
  }

  // -------------------------------------------------------- weapons

  private updateWeapons(dt: number): void {
    this.fireT -= dt;
    if (this.fireT <= 0) {
      const target = this.nearestEnemy(WEAPON.range);
      if (target) {
        this.fireVolley(target);
        this.fireT = Math.max(0.1, WEAPON.interval * this.stats.fireIntervalMult);
      } else {
        this.fireT = 0.08;
      }
    }

    this.pulseT -= dt;
    if (this.pulseT <= 0) {
      this.doPulse();
      this.pulseT = PULSE.interval;
    }
  }

  private nearestEnemy(range: number): Enemy | null {
    let best: Enemy | null = null;
    let bestD = range * range;
    for (const e of this.enemies.list) {
      if (!e.alive) continue;
      const dx = e.x - this.player.x;
      const dz = e.z - this.player.z;
      const d = dx * dx + dz * dz;
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  private fireVolley(target: Enemy): void {
    const baseAngle = Math.atan2(target.z - this.player.z, target.x - this.player.x);
    const count = this.stats.projectiles;
    const damage = WEAPON.damage * this.stats.damageMult;

    for (let i = 0; i < count; i++) {
      const offset = count === 1 ? 0 : (i - (count - 1) / 2) * WEAPON.spread;
      const angle = baseAngle + offset;
      this.pProj.spawn(
        this.player.x,
        1.0,
        this.player.z,
        Math.cos(angle) * WEAPON.speed,
        0,
        Math.sin(angle) * WEAPON.speed,
        damage,
        this.stats.pierce,
        WEAPON.life,
      );
    }

    sfx.shoot();
    this.fx.burst(this.player.x, 1.1, this.player.z, 0x9df7ff, 2, 3);
  }

  private doPulse(): void {
    const radius = PULSE.radius * this.stats.pulseRadiusMult;
    const damage = PULSE.damage * this.stats.pulseDamageMult;
    const rr = radius * radius;

    for (const e of this.enemies.list) {
      if (!e.alive) continue;
      const dx = e.x - this.player.x;
      const dz = e.z - this.player.z;
      if (dx * dx + dz * dz <= rr + e.radius * e.radius) {
        this.enemies.hit(e, damage, dx * 0.8, dz * 0.8);
      }
    }

    this.fx.ring(this.player.x, this.player.z, 0x2ee6ff, 0.5, radius, 0.42);
    sfx.pulse();
  }

  private updateProjectiles(dt: number): void {
    this.pProj.update(dt, (p) => {
      for (const e of this.enemies.list) {
        if (!e.alive) continue;
        const dx = e.x - p.x;
        const dz = e.z - p.z;
        const rr = e.radius + 0.34;
        if (dx * dx + dz * dz > rr * rr) continue;
        if (p.hits.includes(e.id)) continue;

        p.hits.push(e.id);
        const died = this.enemies.hit(e, p.damage, p.vx * 0.03, p.vz * 0.03);
        this.fx.burst(p.x, p.y, p.z, died ? 0xffd27a : 0xbdf6ff, died ? 7 : 3, 5);
        sfx.hit();

        if (p.pierce > 0) {
          p.pierce -= 1;
          return false;
        }
        return true;
      }
      return false;
    });

    this.eProj.update(dt, (p) => {
      const dx = this.player.x - p.x;
      const dz = this.player.z - p.z;
      const rr = this.player.radius + 0.3;
      if (dx * dx + dz * dz <= rr * rr) {
        this.onPlayerHit(p.damage);
        this.fx.burst(p.x, p.y, p.z, 0xff4fd8, 5, 4);
        return true;
      }
      return false;
    });
  }

  // ---------------------------------------------------------- enemies

  private enemySpeedScale(): number {
    return 1 + DIFFICULTY.speedFromTime * this.progress();
  }

  private progress(): number {
    return Math.min(1, this.time / RUN_SECONDS);
  }

  /** Levels earned past the grace level make the crowd beefier. */
  private levelPressure(): number {
    return Math.max(0, this.level - DIFFICULTY.hpGraceLevel);
  }

  private hpScale(): number {
    return this.timeHpScale() * (1 + DIFFICULTY.hpPerLevel * this.levelPressure());
  }

  /** The clock term on its own. The boss uses this so the fight stays the
   *  length it was tuned for, even when the player is overlevelled. */
  private timeHpScale(): number {
    const t = this.progress();
    return 1 + DIFFICULTY.hpFromTime * t * t;
  }

  private dmgScale(): number {
    return (
      (1 + DIFFICULTY.dmgFromTime * this.progress()) *
      (1 + DIFFICULTY.dmgPerLevel * this.levelPressure())
    );
  }

  private updateSpawn(dt: number): void {
    this.packT -= dt;
    if (this.packT <= 0) {
      this.packT = SPAWN.packEvery;
      for (let i = 0; i < SPAWN.packSize; i++) this.spawnEnemy(1);
      this.screens.banner('SWARM', 900);
    }

    this.spawnT -= dt;
    if (this.spawnT > 0) return;
    if (this.enemies.list.length >= SPAWN.maxAlive) {
      this.spawnT = 0.35;
      return;
    }

    const progress = Math.min(1, this.time / RUN_SECONDS);
    // while the boss is up, thin the chaff so the fight stays readable
    const crowd = this.boss?.alive ? 1.9 : 1;
    this.spawnT = (0.5 - 0.32 * progress) * crowd;

    const batch = 1 + Math.floor(progress * 2.99);
    for (let i = 0; i < batch; i++) {
      this.spawnEnemy(this.pickEnemyType(this.time));
    }
  }

  private pickEnemyType(t: number): number {
    let table: [number, number][];
    if (t < 45) table = [[0, 1]];
    else if (t < 150) table = [[0, 3], [1, 2]];
    else if (t < 300) table = [[0, 4], [1, 3], [2, 1]];
    else if (t < 450) table = [[0, 4], [1, 3], [2, 2], [3, 1]];
    else table = [[0, 3], [1, 4], [2, 3], [3, 2]];

    let total = 0;
    for (const [, w] of table) total += w;
    let roll = Math.random() * total;
    for (const [type, w] of table) {
      roll -= w;
      if (roll <= 0) return type;
    }
    return 0;
  }

  private spawnEnemy(type: number): void {
    const angle = Math.random() * Math.PI * 2;
    const dist = ARENA.spawnMin + Math.random() * (ARENA.spawnMax - ARENA.spawnMin);
    let x = this.player.x + Math.cos(angle) * dist;
    let z = this.player.z + Math.sin(angle) * dist;

    const d = Math.hypot(x, z);
    if (d > ARENA.spawnClamp) {
      x = (x / d) * ARENA.spawnClamp;
      z = (z / d) * ARENA.spawnClamp;
    }

    this.enemies.spawn(type, x, z, this.hpScale(), this.dmgScale());
  }

  private onEnemyDeath(e: Enemy): void {
    this.kills += 1;
    if (this.stats.healOnKill > 0) this.player.heal(this.stats.healOnKill);

    if (e.kind === 'boss') {
      this.onBossDeath(e);
      return;
    }

    this.gems.spawn(e.x, e.z, e.xp);
    this.fx.burst(e.x, 0.8, e.z, e.color, e.kind === 'brute' ? 14 : 7, e.kind === 'brute' ? 8 : 5);
    if (e.kind === 'brute') this.fx.addShake(0.35);
    sfx.kill();

    const def = ENEMY_DEFS[e.type];
    if (def.kind === 'brute') this.fx.ring(e.x, e.z, 0xff8a3d, 0.4, 2.2, 0.4);
  }

  // ------------------------------------------------------------ boss

  private updateBoss(): void {
    if (!this.bossWarned && this.time >= BOSS.at - BOSS.warn) {
      this.bossWarned = true;
      this.screens.banner('WARDEN INCOMING', 2200);
    }

    if (!this.bossSpawned && this.time >= BOSS.at) this.spawnBoss();

    if (this.boss?.alive) this.hud.setBoss(this.boss.hp, this.boss.maxHp);
  }

  private spawnBoss(): void {
    this.bossSpawned = true;

    // drop it in front of the player, but keep it inside the arena
    const angle = Math.random() * Math.PI * 2;
    let x = this.player.x + Math.cos(angle) * 12;
    let z = this.player.z + Math.sin(angle) * 12;
    const d = Math.hypot(x, z);
    const lim = ARENA.playRadius - 2;
    if (d > lim) {
      x = (x / d) * lim;
      z = (z / d) * lim;
    }

    this.enemies.spawn(BOSS_TYPE, x, z, this.timeHpScale(), this.dmgScale());
    this.boss = this.enemies.list[this.enemies.list.length - 1] ?? null;

    this.hud.showBoss('THE WARDEN');
    this.screens.banner('THE WARDEN', 2400);
    this.fx.ring(x, z, 0xffc94a, 1, 14, 0.9);
    this.fx.burst(x, 2, z, 0xffc94a, 34, 10);
    this.fx.addShake(0.8);
    sfx.boss();
  }

  /** warning ring under the boss during the wind-up */
  private onBossTelegraph(x: number, z: number, radius: number, dur: number): void {
    this.fx.ring(x, z, 0xff4d3d, radius * 0.15, radius, dur);
  }

  private onBossSlam(x: number, z: number, radius: number, damage: number): void {
    this.fx.ring(x, z, 0xffc94a, radius * 0.4, radius * 1.05, 0.4);
    this.fx.addShake(0.75);
    sfx.slam();

    const dx = this.player.x - x;
    const dz = this.player.z - z;
    if (dx * dx + dz * dz <= radius * radius) {
      this.onPlayerHit(damage);
      this.fx.burst(this.player.x, 0.9, this.player.z, 0xffc94a, 14, 8);
    } else {
      this.fx.burst(x, 0.3, z, 0xffc94a, 10, 7);
    }
  }

  private onBossDeath(e: Enemy): void {
    this.boss = null;
    this.bossSlain = true;
    this.hud.hideBoss();

    this.fx.ring(e.x, e.z, 0xffc94a, 1, 17, 0.95);
    this.fx.ring(e.x, e.z, 0xffffff, 0.5, 9, 0.5);
    this.fx.burst(e.x, 1.6, e.z, 0xffc94a, 52, 13);
    this.fx.addShake(1.3);
    sfx.bossDown();

    this.player.heal(30);
    this.screens.banner('WARDEN DOWN', 2400);

    // ring of XP gems so the reward is visible on the floor
    for (let i = 0; i < BOSS.gems; i++) {
      const a = (i / BOSS.gems) * Math.PI * 2;
      const r = 1.2 + Math.random() * 1.8;
      this.gems.spawn(e.x + Math.cos(a) * r, e.z + Math.sin(a) * r, e.xp);
    }
  }

  // ----------------------------------------------------------- damage

  private onPlayerHit(damage: number): void {
    if (this.state !== 'playing') return;
    if (!this.player.takeDamage(damage)) return;
    sfx.hurt();
    this.hud.hurtFlash();
    this.fx.addShake(0.45);
    this.fx.burst(this.player.x, 1, this.player.z, 0xff5a6e, 8, 5);
  }

  private onSpit(x: number, z: number, dx: number, dz: number, damage: number): void {
    this.eProj.spawn(x, 0.9, z, dx * 11, 0, dz * 11, damage, 0, 3);
    this.fx.burst(x, 1, z, 0xb06bff, 3, 2);
  }

  // ------------------------------------------------------------ xp

  private collectXp(value: number): void {
    this.xp += value * this.stats.xpMult;
    sfx.pickup();

    let leveled = false;
    while (this.xp >= this.xpNext) {
      this.xp -= this.xpNext;
      this.level += 1;
      this.xpNext = XP.next(this.level);
      this.pendingLevels += 1;
      leveled = true;
    }

    if (leveled && this.state === 'playing') this.openLevelUp();
  }

  private openLevelUp(): void {
    this.state = 'levelup';
    this.input.enabled = false;
    this.input.clear();

    this.currentChoices = rollChoices(this.upgLevels, Math.random);

    // Draw the card screen FIRST. Sound and particles are decoration: if a
    // phone's audio context misbehaves, a thrown exception here used to abort
    // this method and leave the run stuck on an empty level-up forever.
    this.screens.showLevelUp(this.currentChoices, (index) => {
      try {
        this.pickUpgrade(index);
      } catch (err) {
        this.handleLevelUpError(err);
      }
    });

    if (this.currentChoices.length === 0) return;
    sfx.levelUp();
    this.fx.ring(this.player.x, this.player.z, 0xff4fd8, 0.6, 4.5, 0.6);
    this.fx.burst(this.player.x, 1.2, this.player.z, 0xffc94a, 14, 6);
  }

  private handleLevelUpError(err: unknown): void {
    console.error('Shardfall upgrade error:', err);
    if (this.state === 'levelup' && !this.levelUpUiAlive()) {
      this.currentChoices = [];
      this.pendingLevels = 0;
      this.resumeAfterLevelUp();
    }
    this.showFatal(err, true);
  }

  private pickUpgrade(index: number): void {
    const choice = this.currentChoices[index];
    if (!choice) {
      // No card (or the safety CONTINUE button was tapped): never leave the
      // run waiting for a choice that no longer exists.
      this.currentChoices = [];
      this.pendingLevels = 0;
      this.resumeAfterLevelUp();
      return;
    }

    const beforeMax = this.stats.maxHp;
    this.upgLevels[choice.def.id] = (this.upgLevels[choice.def.id] ?? 0) + 1;
    choice.def.apply(this.stats);

    const gainedHp = this.stats.maxHp - beforeMax;
    this.player.maxHp = this.stats.maxHp;
    if (gainedHp > 0) this.player.heal(gainedHp);
    this.syncPlayerStats();

    this.pendingLevels = Math.max(0, this.pendingLevels - 1);
    sfx.ui();

    if (this.pendingLevels > 0) {
      this.openLevelUp();
    } else {
      this.resumeAfterLevelUp();
    }
  }

  private resumeAfterLevelUp(): void {
    this.state = 'playing';
    this.input.enabled = true;
    this.input.clear();
  }

  // ---------------------------------------------------------- menus

  private metaView() {
    return {
      cores: this.save.cores,
      meta: this.save.meta,
      best: this.save.best,
      muted: this.save.muted,
    };
  }

  private openTitle(): void {
    this.state = 'title';
    setRunActive(false);
    this.input.enabled = false;
    this.input.clear();
    this.hud.hide();
    this.player.group.visible = false;
    this.enemies.clear();
    this.pProj.clear();
    this.eProj.clear();
    this.gems.clear();
    this.fx.clear();

    this.screens.showTitle(this.metaView(), {
      onPlay: () => this.startRun(),
      onBuy: (key: MetaKey) => this.buyMeta(key),
      onToggleSound: () => this.toggleSound(),
    });
  }

  private buyMeta(key: MetaKey): void {
    const up = META_UPGRADES.find((u) => u.key === key);
    if (!up) return;
    const level = this.save.meta[key];
    if (level >= up.max) return;
    const cost = up.cost(level);
    if (this.save.cores < cost) return;

    this.save.cores -= cost;
    this.save.meta[key] = level + 1;
    writeSave(this.save);
    sfx.unlock();
    sfx.ui();
    this.openTitle();
  }

  private toggleSound(): void {
    this.save.muted = !this.save.muted;
    sfx.setMuted(this.save.muted);
    writeSave(this.save);
    if (this.state === 'title') this.openTitle();
  }

  private pause(): void {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.input.enabled = false;
    this.input.clear();
    this.screens.showPause(
      this.time,
      this.kills,
      () => this.resume(),
      () => this.openTitle(),
    );
    sfx.ui();
  }

  private resume(): void {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.input.enabled = true;
    this.input.clear();
    this.screens.hide();
  }

  private onPausePressed(): void {
    if (this.state === 'playing') this.pause();
    else if (this.state === 'paused') this.resume();
  }

  /** Android hardware back button. Returns false when the app should exit. */
  handleBack(): boolean {
    if (this.state === 'playing') {
      this.pause();
      return true;
    }
    if (this.state === 'paused') {
      this.resume();
      return true;
    }
    // A run that is mid-level-up or finished owns the screen; swallowing the
    // press is friendlier than dropping the player back to the title.
    if (this.state === 'levelup' || this.state === 'over') return true;
    return false;
  }

  /** Called when the app is backgrounded: never lose a run to a phone call. */
  pauseIfPlaying(): void {
    if (this.state === 'playing') this.pause();
  }
}
