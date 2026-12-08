import { RUN_SECONDS } from '../config';
import { META_UPGRADES, type MetaKey } from '../core/save';
import type { UpgradeDef } from '../upgrades';

export interface MetaView {
  cores: number;
  meta: Record<MetaKey, number>;
  best: { time: number; kills: number; level: number; wins: number; runs: number };
  muted: boolean;
}

export interface TitleActions {
  onPlay: () => void;
  onBuy: (key: MetaKey) => void;
  onToggleSound: () => void;
}

export interface ResultData {
  won: boolean;
  time: number;
  kills: number;
  level: number;
  cores: number;
  newBestTime: boolean;
  newBestKills: boolean;
  bossSlain: boolean;
}

export interface FatalData {
  message: string;
  detail: string;
  version: string;
  canContinue: boolean;
  onContinue: () => void;
  onReload: () => void;
}

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

const escapeHtml = (text: string): string => text.replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch]);

export const fmtTime = (seconds: number): string => {
  const t = Math.max(0, Math.floor(seconds));
  return `${Math.floor(t / 60)}:${(t % 60).toString().padStart(2, '0')}`;
};

/** Builds and tears down every full-screen menu. */
export class Screens {
  private el = document.getElementById('overlay')!;
  private bannerEl = document.getElementById('banner')!;
  private bannerTimer: number | undefined;

  hide(): void {
    this.el.classList.remove('open', 'dim');
    this.el.innerHTML = '';
  }

  banner(text: string, ms = 1400): void {
    const el = this.bannerEl;
    el.textContent = text;
    el.classList.remove('hidden');
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';
    if (this.bannerTimer !== undefined) window.clearTimeout(this.bannerTimer);
    this.bannerTimer = window.setTimeout(() => el.classList.add('hidden'), ms);
  }

  showTitle(view: MetaView, actions: TitleActions): void {
    const best =
      view.best.time > 0 ? `${fmtTime(view.best.time)} · ${view.best.kills} kills` : '—';

    const rows = META_UPGRADES.map((up) => {
      const level = view.meta[up.key];
      const maxed = level >= up.max;
      const cost = up.cost(level);
      const canBuy = !maxed && view.cores >= cost;
      const pips = Array.from(
        { length: up.max },
        (_, i) => `<i class="pip${i < level ? ' on' : ''}"></i>`,
      ).join('');
      return `
        <div class="upgrade-row">
          <div class="up-name">${up.name}<small>${up.desc}</small></div>
          <div class="pips">${pips}</div>
          <button class="buy" data-key="${up.key}" ${canBuy ? '' : 'disabled'}>
            ${maxed ? 'MAX' : `◆ ${cost}`}
          </button>
        </div>`;
    }).join('');

    this.el.innerHTML = `
      <div class="panel">
        <div class="eyebrow">3D survivor arena</div>
        <h1 class="title">SHARDFALL</h1>
        <p class="lead">Move. Your shards fire on their own. Survive ${RUN_SECONDS / 60} minutes,
          bank your cores, and spend them to hit harder next run.</p>

        <button class="btn primary" id="s-play">START RUN</button>

        <div class="shop">
          <div class="shop-head">
            <span class="eyebrow">Permanent upgrades</span>
            <span class="cores" id="s-cores">◆ ${view.cores}</span>
          </div>
          ${rows}
        </div>

        <div class="stat-line"><span>Best run</span><b>${best}</b></div>
        <div class="stat-line"><span>Runs · wins</span><b>${view.best.runs} · ${view.best.wins}</b></div>
        <div class="stat-line"><span>Controls</span><b>Drag or WASD · Esc pauses</b></div>
        <div class="stat-line"><span>Install</span><b>Browser menu → Add to Home Screen</b></div>

        <button class="btn ghost" id="s-sound">SOUND: ${view.muted ? 'OFF' : 'ON'}</button>
        <a class="mini-link" href="./privacy.html">v${__APP_VERSION__} · PRIVACY</a>
      </div>`;

    this.open(true);
    this.el.querySelector('#s-play')!.addEventListener('click', () => actions.onPlay());
    this.el.querySelector('#s-sound')!.addEventListener('click', () => actions.onToggleSound());
    this.el.querySelectorAll<HTMLButtonElement>('.buy').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.key as MetaKey | undefined;
        if (key) actions.onBuy(key);
      });
    });
  }

  showLevelUp(
    choices: { def: UpgradeDef; level: number }[],
    onPick: (index: number) => void,
  ): void {
    // Absolute last resort: never render a level-up screen with nothing
    // tappable. `rollChoices` tops up with repeatables, so this should be
    // unreachable, but a dead screen used to freeze the whole run.
    if (choices.length === 0) {
      this.el.innerHTML = `
        <div class="panel">
          <div class="eyebrow">Level up</div>
          <h2>Nothing left to learn</h2>
          <p class="lead">You have taken every upgrade. Back to the fight.</p>
          <button class="btn primary" id="s-continue">CONTINUE</button>
        </div>`;
      this.open(true);
      this.el.querySelector('#s-continue')!.addEventListener('click', () => {
        this.hide();
        onPick(-1);
      });
      return;
    }

    const cards = choices
      .map((c, i) => {
        const pips = c.def.repeatable
          ? '<span class="rep">∞ repeatable</span>'
          : Array.from(
              { length: c.def.max },
              (_, p) => `<i class="pip${p < c.level ? ' on' : ''}"></i>`,
            ).join('');
        return `
          <button class="card" data-index="${i}">
            <span class="kbd">${i + 1}</span>
            <div class="cname">${c.def.name}</div>
            <div class="cdesc">${c.def.desc}</div>
            <div class="cpips">${pips}</div>
          </button>`;
      })
      .join('');

    this.el.innerHTML = `
      <div class="panel">
        <div class="eyebrow">Level up</div>
        <h2>Choose an upgrade</h2>
        <div class="cards">${cards}</div>
      </div>`;

    this.open(true);

    let done = false;
    const pick = (index: number): void => {
      if (done) return;
      done = true;
      window.removeEventListener('keydown', onKey);
      this.hide();
      onPick(index);
    };
    const onKey = (e: KeyboardEvent): void => {
      const n = Number.parseInt(e.key, 10);
      if (n >= 1 && n <= choices.length) {
        e.preventDefault();
        pick(n - 1);
      }
    };

    window.addEventListener('keydown', onKey);
    this.el.querySelectorAll<HTMLButtonElement>('.card').forEach((card) => {
      card.addEventListener('click', () => pick(Number(card.dataset.index)));
    });
  }

  showPause(time: number, kills: number, onResume: () => void, onQuit: () => void): void {
    this.el.innerHTML = `
      <div class="panel">
        <div class="eyebrow">Paused</div>
        <h2>Take a breath</h2>
        <div class="stat-line"><span>Time</span><b>${fmtTime(time)} / ${fmtTime(RUN_SECONDS)}</b></div>
        <div class="stat-line"><span>Kills</span><b>${kills}</b></div>
        <button class="btn primary" id="s-resume">RESUME</button>
        <button class="btn ghost" id="s-quit">QUIT TO MENU</button>
      </div>`;

    this.open(true);
    this.el.querySelector('#s-resume')!.addEventListener('click', onResume);
    this.el.querySelector('#s-quit')!.addEventListener('click', onQuit);
  }

  showResult(data: ResultData, onRetry: () => void, onMenu: () => void): void {
    const bestTag = data.newBestTime || data.newBestKills ? ' · NEW BEST' : '';
    this.el.innerHTML = `
      <div class="panel">
        <div class="eyebrow">${data.won ? 'Run complete' : 'Run over'}</div>
        <h2 style="color:${data.won ? 'var(--cyan)' : 'var(--danger)'}">
          ${data.won ? 'SURVIVED' : 'YOU DIED'}
        </h2>
        <div class="stat-line"><span>Time survived</span><b>${fmtTime(data.time)}</b></div>
        <div class="stat-line"><span>Kills</span><b>${data.kills}</b></div>
        <div class="stat-line"><span>Level reached</span><b>${data.level}</b></div>
        ${data.bossSlain ? '<div class="stat-line"><span>The Warden</span><b class="cores">SLAIN · ◆ 40</b></div>' : ''}
        <div class="stat-line"><span>Cores earned</span><b class="cores">◆ ${data.cores}${bestTag}</b></div>
        <button class="btn primary" id="s-retry">RUN AGAIN</button>
        <button class="btn ghost" id="s-menu">MENU</button>
      </div>`;

    this.open(true);
    this.el.querySelector('#s-retry')!.addEventListener('click', onRetry);
    this.el.querySelector('#s-menu')!.addEventListener('click', onMenu);
  }

  /**
   * Shown if an unexpected error escapes the render loop or a tap handler.
   * Without this the tab just sits there looking frozen, which is exactly how
   * the old level-up soft-lock felt.
   */
  showFatal(data: FatalData): void {
    const detail = data.detail.trim().slice(0, 1600);
    this.el.innerHTML = `
      <div class="panel">
        <div class="eyebrow">Something broke</div>
        <h2>That was not supposed to happen</h2>
        <p class="lead">The game caught an error instead of freezing. Your cores and
          permanent upgrades are safe.</p>
        <div class="fatal-msg">${escapeHtml(data.message || 'Unknown error')}</div>
        ${detail ? `<pre class="fatal-detail">${escapeHtml(detail)}</pre>` : ''}
        <div class="stat-line"><span>Build</span><b>${escapeHtml(data.version)}</b></div>
        ${data.canContinue ? '<button class="btn primary" id="s-continue">CONTINUE RUN</button>' : ''}
        <button class="btn ${data.canContinue ? 'ghost' : 'primary'}" id="s-reload">RELOAD</button>
        <p class="fatal-hint">If this keeps happening, screenshot this panel and send it along.</p>
      </div>`;

    this.open(true);
    if (data.canContinue) {
      this.el.querySelector('#s-continue')!.addEventListener('click', data.onContinue);
    }
    this.el.querySelector('#s-reload')!.addEventListener('click', data.onReload);
  }

  private open(dim: boolean): void {
    this.el.classList.add('open');
    this.el.classList.toggle('dim', dim);
    this.el.scrollTop = 0;
  }
}
