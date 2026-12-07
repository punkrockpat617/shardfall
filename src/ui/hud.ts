/** Thin wrapper over the HUD markup in index.html. */

export class Hud {
  private root = document.getElementById('hud')!;
  private app = document.getElementById('app')!;
  private hpFill = document.getElementById('hp-fill')!;
  private hpText = document.getElementById('hp-text')!;
  private timer = document.getElementById('timer')!;
  private xpFill = document.getElementById('xp-fill')!;
  private lvl = document.getElementById('lvl')!;
  private kills = document.getElementById('kills')!;
  private bossBar = document.getElementById('boss-bar')!;
  private bossFill = document.getElementById('boss-fill')!;
  private bossName = document.getElementById('boss-name')!;

  private lastHp = -1;
  private lastKills = -1;
  private lastMinute = -1;
  private lastBoss = -1;

  show(): void {
    this.root.classList.remove('hidden');
  }

  hide(): void {
    this.root.classList.add('hidden');
  }

  setHp(hp: number, maxHp: number): void {
    const clamped = Math.max(0, Math.round(hp));
    if (clamped === this.lastHp) return;
    this.lastHp = clamped;
    const pct = Math.max(0, Math.min(1, hp / maxHp));
    this.hpFill.style.width = `${(pct * 100).toFixed(1)}%`;
    this.hpFill.classList.toggle('low', pct < 0.3);
    this.hpText.textContent = `${clamped} / ${Math.round(maxHp)}`;
  }

  setTimer(seconds: number): void {
    const total = Math.floor(seconds);
    const m = Math.floor(total / 60);
    const s = total % 60;
    this.timer.textContent = `${m}:${s.toString().padStart(2, '0')}`;
  }

  setXp(level: number, fraction: number): void {
    this.xpFill.style.width = `${(Math.max(0, Math.min(1, fraction)) * 100).toFixed(1)}%`;
    this.lvl.textContent = `${level}`;
  }

  setKills(k: number): void {
    if (k === this.lastKills) return;
    this.lastKills = k;
    this.kills.textContent = `${k}`;
  }

  showBoss(name: string): void {
    this.bossName.textContent = name;
    this.bossBar.classList.remove('hidden');
    this.lastBoss = -1;
    this.setBoss(1, 1);
  }

  setBoss(hp: number, maxHp: number): void {
    const pct = Math.max(0, Math.min(1, hp / maxHp));
    const rounded = Math.round(pct * 200);
    if (rounded === this.lastBoss) return;
    this.lastBoss = rounded;
    this.bossFill.style.width = `${(pct * 100).toFixed(1)}%`;
  }

  hideBoss(): void {
    this.bossBar.classList.add('hidden');
    this.lastBoss = -1;
  }

  hurtFlash(): void {
    this.app.classList.remove('hurt');
    // force a reflow so the CSS animation can restart
    void this.app.offsetWidth;
    this.app.classList.add('hurt');
  }

  reset(): void {
    this.lastHp = -1;
    this.lastKills = -1;
    this.lastMinute = -1;
    this.hideBoss();
  }
}
