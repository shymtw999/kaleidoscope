import type { KaleidoscopeRenderer } from './KaleidoscopeRenderer';

/**
 * InteractionController — pointer, wheel and multi-touch gestures.
 *
 *  • drag (1 finger / left button)   → twist the mirror tube around its axis
 *  • release                          → inertia (handled by PhysicsEngine)
 *  • hover / drag                     → stirs the liquid + steers the key light
 *  • wheel / pinch                    → zoom (spring-smoothed)
 *  • two-finger twist                 → rotate
 *  • shift-drag / right-drag          → pan the object chamber
 *  • double-click                     → recentre
 */

export interface InteractionCallbacks {
  getZoom: () => number;
  setZoom: (z: number) => void;
  onInteract?: () => void;
}

interface Pt {
  x: number;
  y: number;
  t: number;
}

export class InteractionController {
  private pointers = new Map<number, Pt>();
  private mode: 'none' | 'rotate' | 'pan' | 'pinch' = 'none';
  private pinchDist = 0;
  private pinchAngle = 0;
  private pinchZoom = 1;
  private lastMove = performance.now();

  constructor(
    private el: HTMLElement,
    private r: KaleidoscopeRenderer,
    private cb: InteractionCallbacks,
  ) {
    el.addEventListener('pointerdown', this.down);
    el.addEventListener('pointermove', this.move);
    el.addEventListener('pointerup', this.up);
    el.addEventListener('pointercancel', this.up);
    el.addEventListener('pointerleave', this.leave);
    el.addEventListener('wheel', this.wheel, { passive: false });
    el.addEventListener('dblclick', this.dbl);
    el.addEventListener('contextmenu', this.ctx);
  }

  dispose(): void {
    const el = this.el;
    el.removeEventListener('pointerdown', this.down);
    el.removeEventListener('pointermove', this.move);
    el.removeEventListener('pointerup', this.up);
    el.removeEventListener('pointercancel', this.up);
    el.removeEventListener('pointerleave', this.leave);
    el.removeEventListener('wheel', this.wheel);
    el.removeEventListener('dblclick', this.dbl);
    el.removeEventListener('contextmenu', this.ctx);
  }

  private local(e: PointerEvent | WheelEvent | MouseEvent): [number, number] {
    const b = this.el.getBoundingClientRect();
    return [e.clientX - b.left, e.clientY - b.top];
  }

  private ctx = (e: Event) => e.preventDefault();

  private down = (e: PointerEvent): void => {
    if (e.button > 2) return;
    const [x, y] = this.local(e);
    this.el.setPointerCapture(e.pointerId);
    this.pointers.set(e.pointerId, { x, y, t: performance.now() });
    this.cb.onInteract?.();
    if (this.pointers.size === 2) {
      this.r.physics.endDrag(0);
      this.startPinch();
    } else if (this.pointers.size === 1) {
      if (e.shiftKey || e.button === 2 || e.button === 1) {
        this.mode = 'pan';
      } else {
        this.mode = 'rotate';
        this.r.physics.beginDrag();
      }
      this.el.classList.add('is-dragging');
    }
  };

  private startPinch(): void {
    const [a, b] = [...this.pointers.values()];
    this.mode = 'pinch';
    this.pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
    this.pinchAngle = Math.atan2(-(b.y - a.y), b.x - a.x);
    this.pinchZoom = this.cb.getZoom();
  }

  private move = (e: PointerEvent): void => {
    const [x, y] = this.local(e);
    const now = performance.now();
    const prev = this.pointers.get(e.pointerId);
    const dt = Math.max(1 / 240, (now - (prev?.t ?? this.lastMove)) / 1000);
    this.lastMove = now;

    // Every movement stirs the liquid & steers the light.
    this.r.pointerMove(x, y, dt, prev ? 1.6 : 1);

    if (!prev) return;
    if (this.mode === 'rotate') {
      const [px, py] = this.r.screenUnits(prev.x, prev.y);
      const [cx, cy] = this.r.screenUnits(x, y);
      const r0 = Math.hypot(px, py);
      const r1 = Math.hypot(cx, cy);
      let delta: number;
      if (Math.min(r0, r1) > 0.12) {
        delta = Math.atan2(cy, cx) - Math.atan2(py, px);
        if (delta > Math.PI) delta -= Math.PI * 2;
        if (delta < -Math.PI) delta += Math.PI * 2;
      } else {
        // near the axis the angle is unstable: use horizontal motion instead
        delta = -(cx - px) * 1.5;
      }
      this.r.physics.drag(delta, dt);
      this.r.invalidate();
    } else if (this.mode === 'pan') {
      const [px, py] = this.r.screenUnits(prev.x, prev.y);
      const [cx, cy] = this.r.screenUnits(x, y);
      this.r.panBy(cx - px, cy - py);
    } else if (this.mode === 'pinch' && this.pointers.size >= 2) {
      this.pointers.set(e.pointerId, { x, y, t: now });
      const [a, b] = [...this.pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const ang = Math.atan2(-(b.y - a.y), b.x - a.x);
      if (this.pinchDist > 10) this.cb.setZoom(this.pinchZoom * (d / this.pinchDist));
      let da = ang - this.pinchAngle;
      if (da > Math.PI) da -= Math.PI * 2;
      if (da < -Math.PI) da += Math.PI * 2;
      this.r.physics.tube += da;
      this.pinchAngle = ang;
      this.r.invalidate();
      return;
    }
    this.pointers.set(e.pointerId, { x, y, t: now });
  };

  private up = (e: PointerEvent): void => {
    if (!this.pointers.has(e.pointerId)) return;
    this.pointers.delete(e.pointerId);
    if (this.el.hasPointerCapture(e.pointerId)) this.el.releasePointerCapture(e.pointerId);
    if (this.mode === 'rotate') {
      // If the pointer rested before release, don't fling.
      const idle = performance.now() - this.lastMove > 90;
      this.r.physics.endDrag(this.r.inertia);
      if (idle) this.r.physics.tubeVel *= 0.1;
    }
    if (this.pointers.size === 1 && this.mode === 'pinch') {
      this.mode = 'rotate';
      this.r.physics.beginDrag();
      return;
    }
    if (this.pointers.size === 0) {
      this.mode = 'none';
      this.el.classList.remove('is-dragging');
    }
  };

  private leave = (): void => {
    if (this.pointers.size === 0) this.r.pointerLeave();
  };

  private wheel = (e: WheelEvent): void => {
    e.preventDefault();
    const scale = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? 400 : 1;
    const dy = Math.max(-200, Math.min(200, e.deltaY * scale));
    this.cb.setZoom(this.cb.getZoom() * Math.exp(-dy * 0.0016));
    this.cb.onInteract?.();
  };

  private dbl = (): void => {
    this.cb.setZoom(1);
    this.r.resetView();
  };
}
