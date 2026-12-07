/**
 * Keyboard + touch input.
 *
 * Mobile uses a floating joystick: touch anywhere on the play field, the
 * stick appears under your thumb. There is no aim stick because the weapon
 * auto-targets. Desktop uses WASD / arrow keys.
 */

export interface MoveVector {
  x: number;
  z: number;
}

const STICK_RADIUS = 54;
const DEADZONE = 0.14;

export class Input {
  enabled = false;
  onPause?: () => void;
  onMute?: () => void;

  private keys = new Set<string>();
  private stick = { active: false, id: -1, ox: 0, oy: 0, dx: 0, dy: 0 };

  private stickEl: HTMLElement;
  private knobEl: HTMLElement;

  constructor(app: HTMLElement) {
    this.stickEl = document.getElementById('stick')!;
    this.knobEl = this.stickEl.querySelector('.stick-knob') as HTMLElement;

    app.addEventListener('pointerdown', this.onDown, { passive: false });
    window.addEventListener('pointermove', this.onMove, { passive: false });
    window.addEventListener('pointerup', this.onUp);
    window.addEventListener('pointercancel', this.onUp);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.clear();
    });
  }

  private onDown = (e: PointerEvent): void => {
    if (!this.enabled) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target && target.closest('button, .panel, #overlay.open')) return;

    e.preventDefault();
    this.stick.active = true;
    this.stick.id = e.pointerId;
    this.stick.ox = e.clientX;
    this.stick.oy = e.clientY;
    this.stick.dx = 0;
    this.stick.dy = 0;

    this.stickEl.classList.remove('hidden');
    this.stickEl.style.left = `${e.clientX}px`;
    this.stickEl.style.top = `${e.clientY}px`;
    this.knobEl.style.transform = 'translate(0px, 0px)';
  };

  private onMove = (e: PointerEvent): void => {
    if (!this.stick.active || e.pointerId !== this.stick.id) return;
    e.preventDefault();
    let dx = e.clientX - this.stick.ox;
    let dy = e.clientY - this.stick.oy;
    const len = Math.hypot(dx, dy);
    if (len > STICK_RADIUS) {
      dx = (dx / len) * STICK_RADIUS;
      dy = (dy / len) * STICK_RADIUS;
    }
    this.stick.dx = dx;
    this.stick.dy = dy;
    this.knobEl.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
  };

  private onUp = (e: PointerEvent): void => {
    if (!this.stick.active || e.pointerId !== this.stick.id) return;
    this.clearStick();
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    const k = e.key.toLowerCase();
    if (k === 'escape' || k === 'p') {
      this.onPause?.();
      return;
    }
    if (k === 'm') {
      this.onMute?.();
      return;
    }
    this.keys.add(k);
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
      e.preventDefault();
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.key.toLowerCase());
  };

  private onBlur = (): void => {
    this.keys.clear();
    this.clearStick();
  };

  private clearStick(): void {
    this.stick.active = false;
    this.stick.id = -1;
    this.stick.dx = 0;
    this.stick.dy = 0;
    this.stickEl.classList.add('hidden');
  }

  clear(): void {
    this.keys.clear();
    this.clearStick();
  }

  /** Current movement as a normalized vector. x = right, z = toward camera. */
  move(): MoveVector {
    let x = 0;
    let z = 0;

    if (this.keys.has('a') || this.keys.has('arrowleft')) x -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) x += 1;
    if (this.keys.has('w') || this.keys.has('arrowup')) z -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) z += 1;

    if (this.stick.active) {
      x += this.stick.dx / STICK_RADIUS;
      z += this.stick.dy / STICK_RADIUS;
    }

    const len = Math.hypot(x, z);
    if (len < DEADZONE) return { x: 0, z: 0 };
    if (len > 1) {
      x /= len;
      z /= len;
    }
    return { x, z };
  }
}
