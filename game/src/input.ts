/**
 * Floating thumb-stick: touch anywhere on the play field and drag. The stick
 * appears under the thumb, follows it if dragged past its rim, and always
 * lets go cleanly (pointer cancel, lost capture, app backgrounding).
 */
export class Joystick {
  mx = 0;
  my = 0;
  active = false;
  enabled = false;
  private id = -1;
  private ox = 0;
  private oy = 0;
  private readonly max = 54;
  private keys = new Set<string>();

  constructor(
    private surface: HTMLElement,
    private ring: HTMLElement,
    private knob: HTMLElement,
  ) {
    surface.addEventListener('pointerdown', (e) => this.down(e));
    surface.addEventListener('pointermove', (e) => this.move(e));
    const end = (e: PointerEvent) => {
      if (e.pointerId === this.id) this.release();
    };
    surface.addEventListener('pointerup', end);
    surface.addEventListener('pointercancel', end);
    surface.addEventListener('lostpointercapture', end);
    window.addEventListener('blur', () => this.release());
    document.addEventListener('visibilitychange', () => this.release());
    surface.addEventListener('contextmenu', (e) => e.preventDefault());
    // keyboard for desktop browsers and attached keyboards
    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
  }

  private down(e: PointerEvent): void {
    if (!this.enabled || this.active) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    this.active = true;
    this.id = e.pointerId;
    this.ox = e.clientX;
    this.oy = e.clientY;
    try {
      this.surface.setPointerCapture(e.pointerId);
    } catch {
      /* capture is best-effort */
    }
    this.ring.classList.remove('hidden');
    this.place(0, 0);
    e.preventDefault();
  }

  private move(e: PointerEvent): void {
    if (!this.active || e.pointerId !== this.id) return;
    let dx = e.clientX - this.ox;
    let dy = e.clientY - this.oy;
    const len = Math.hypot(dx, dy);
    if (len > this.max) {
      // the stick's base trails the thumb, so reversing direction is instant
      const over = len - this.max;
      this.ox += (dx / len) * over;
      this.oy += (dy / len) * over;
      dx = (dx / len) * this.max;
      dy = (dy / len) * this.max;
    }
    const n = Math.min(1, Math.hypot(dx, dy) / this.max);
    if (n < 0.14) {
      this.mx = 0;
      this.my = 0;
    } else {
      // reach full speed at 70% deflection: small thumbs, big results
      const l = Math.hypot(dx, dy) || 1;
      const mag = Math.min(1, (n - 0.14) / 0.56);
      this.mx = (dx / l) * mag;
      this.my = (dy / l) * mag;
    }
    this.place(dx, dy);
  }

  private place(dx: number, dy: number): void {
    this.ring.style.transform = `translate3d(${this.ox}px, ${this.oy}px, 0)`;
    this.knob.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
  }

  /** Drops any current touch. Safe to call at any time. */
  release(): void {
    if (this.active) {
      try {
        this.surface.releasePointerCapture(this.id);
      } catch {
        /* already gone */
      }
    }
    this.active = false;
    this.id = -1;
    this.mx = 0;
    this.my = 0;
    this.keys.clear();
    this.ring.classList.add('hidden');
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    if (!on) this.release();
  }

  /** Current movement, merging touch with keyboard. */
  read(out: { mx: number; my: number }): void {
    let x = this.mx;
    let y = this.my;
    if (this.enabled && this.keys.size) {
      const k = this.keys;
      const kx = (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0);
      const ky = (k.has('ArrowDown') || k.has('KeyS') ? 1 : 0) - (k.has('ArrowUp') || k.has('KeyW') ? 1 : 0);
      if (kx || ky) {
        const l = Math.hypot(kx, ky);
        x = kx / l;
        y = ky / l;
      }
    }
    out.mx = x;
    out.my = y;
  }
}
