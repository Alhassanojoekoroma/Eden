// The TUTOR cursor. A separate fixed-position element. It never touches the student's real cursor.
// It glides along a curved path to a target, keeps following the target if the layout moves,
// and scrolls the target into view first (important on phones).
import * as registry from './registry';
import type { Anchor } from './types';

const clamp = (min: number, v: number, max: number) => Math.max(min, Math.min(max, v));
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export class CursorController {
  private el: HTMLElement | null = null;
  x = 0; y = 0; shown = false;
  private token = 0;
  private raf = 0;
  private pending?: (arrived: boolean) => void;
  private follow: { id: string; anchor?: Anchor } | null = null;
  /** Where the cursor starts from the first time (usually Buddy's position). */
  home: () => { x: number; y: number } = () => ({ x: 48, y: (typeof window !== 'undefined' ? window.innerHeight : 600) - 80 });
  /** Called on every frame with the cursor position (Buddy uses it to look at the cursor). */
  onMove?: (x: number, y: number) => void;
  reducedMotion: () => boolean = () =>
    typeof window !== 'undefined' && (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ||
      !!document.querySelector('[data-eden-reduced="true"]'));

  attach(el: HTMLElement | null) { this.el = el; this.apply(); }

  private apply() {
    if (!this.el) return;
    this.el.style.transform = `translate3d(${this.x}px, ${this.y}px, 0)`;
    this.el.style.opacity = this.shown ? '1' : '0';
    this.onMove?.(this.x, this.y);
  }

  /** Glide to target. Resolves true on arrival, false if the target is missing or the move was cancelled. */
  moveTo(id: string, anchor?: Anchor): Promise<boolean> {
    this.pending?.(false);
    this.pending = undefined;
    const my = ++this.token;
    cancelAnimationFrame(this.raf);
    this.follow = null;
    const el = registry.element(id);
    if (!el) return Promise.resolve(false);

    try {
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      if (r.top < 60 || r.bottom > vh - 60) {
        el.scrollIntoView({ block: 'center', behavior: this.reducedMotion() ? 'auto' : 'smooth' });
      }
    } catch { /* ignore */ }

    if (!this.shown) { const h = this.home(); this.x = h.x; this.y = h.y; this.shown = true; }
    const start = { x: this.x, y: this.y };
    let end = registry.point(id, anchor) ?? start;
    const dist = Math.hypot(end.x - start.x, end.y - start.y);
    const dur = this.reducedMotion() ? 0 : clamp(380, dist * 0.9, 950);
    // control point: bend the path sideways a little so it looks human, not robotic
    const nx = -(end.y - start.y) / (dist || 1), ny = (end.x - start.x) / (dist || 1);
    const bend = Math.min(80, dist * 0.18);
    const ctrl = { x: (start.x + end.x) / 2 + nx * bend, y: (start.y + end.y) / 2 + ny * bend };

    return new Promise<boolean>((resolve) => {
      this.pending = resolve;
      const t0 = performance.now();
      const step = (now: number) => {
        if (my !== this.token) { resolve(false); return; }
        end = registry.point(id, anchor) ?? end;       // layout may move while we glide
        const p = dur === 0 ? 1 : Math.min(1, (now - t0) / dur);
        const k = ease(p), q = 1 - k;
        this.x = q * q * start.x + 2 * q * k * ctrl.x + k * k * end.x;
        this.y = q * q * start.y + 2 * q * k * ctrl.y + k * k * end.y;
        this.apply();
        if (p < 1) { this.raf = requestAnimationFrame(step); return; }
        this.follow = { id, anchor };
        this.pending = undefined;
        this.startFollow(my);
        resolve(true);
      };
      if (dur === 0) step(t0); else this.raf = requestAnimationFrame(step);
    });
  }

  private startFollow(my: number) {
    const loop = () => {
      if (my !== this.token || !this.follow) return;
      const p = registry.point(this.follow.id, this.follow.anchor);
      if (p && (Math.abs(p.x - this.x) > 0.5 || Math.abs(p.y - this.y) > 0.5)) { this.x = p.x; this.y = p.y; this.apply(); }
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  /** Play a click pulse at the current position. Purely visual. */
  click() {
    if (!this.el) return;
    this.el.classList.remove('eden-click'); void this.el.offsetWidth; this.el.classList.add('eden-click');
    setTimeout(() => this.el?.classList.remove('eden-click'), 600);
  }

  hide() {
    this.pending?.(false);
    this.pending = undefined;
    this.token++; cancelAnimationFrame(this.raf); this.follow = null; this.shown = false; this.apply();
  }
}
