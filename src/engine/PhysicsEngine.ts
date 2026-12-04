/**
 * PhysicsEngine — the rigid-body + soft dynamics of the kaleidoscope.
 *
 *  Tube (mirror assembly)
 *    θ, ω — driven by the user's drag. On release it coasts with the release
 *    angular velocity and relaxes towards the auto-rotation speed through
 *    friction (damping) scaled by inertia.
 *
 *  Object chamber (loose pieces)
 *    ψ — orientation of the pile relative to the tube. Gravity pulls the pile
 *    to the world "down" while wall friction (viscosity) drags it with the
 *    tube: a damped pendulum ψ'' = (−G·sin(ψ+θ) − c·ψ' + noise) / m. When
 *    gravity is zero the contents rotate rigidly with the tube; with strong
 *    gravity the pieces tumble and the mirrored pattern genuinely changes.
 *
 *  Zoom — critically-damped spring towards the wheel/pinch target.
 */

export interface PhysicsInputs {
  rotationSpeed: number; // deg/s
  inertia: number; // 0..1
  damping: number; // 0..1
  gravity: number; // 0..1
  viscosity: number; // 0..1
  randomness: number; // 0..1
  mass: number; // material mass
  zoomTarget: number;
}

export class PhysicsEngine {
  tube = 0;
  tubeVel = 0;
  content = 0;
  contentVel = 0;
  zoom = 1;
  zoomVel = 0;
  /** Smoothed world-space gravity direction expressed in content frame. */
  gravDir: [number, number] = [0, -1];
  jiggle = 0;

  private dragging = false;
  private dragVel = 0;
  private noisePhase = Math.random() * 100;

  beginDrag(): void {
    this.dragging = true;
    this.dragVel = 0;
  }

  /** Apply a drag rotation delta (radians) that happened over dt seconds. */
  drag(delta: number, dt: number): void {
    this.tube += delta;
    const v = delta / Math.max(dt, 1 / 240);
    // low-pass the measured angular velocity
    this.dragVel = this.dragVel * 0.6 + v * 0.4;
  }

  endDrag(inertia: number): void {
    if (!this.dragging) return;
    this.dragging = false;
    // Release velocity: heavier inertia keeps more of the throw.
    const keep = 0.35 + inertia * 0.65;
    this.tubeVel = Math.max(-12, Math.min(12, this.dragVel * keep));
  }

  get isDragging(): boolean {
    return this.dragging;
  }

  step(dt: number, inp: PhysicsInputs, animate: boolean): void {
    dt = Math.min(dt, 1 / 20);
    const auto = animate ? (inp.rotationSpeed * Math.PI) / 180 : 0;

    if (!this.dragging) {
      // Friction pulls ω toward the auto-rotation speed.
      const friction = 0.25 + inp.damping * 3.2 + (1 - inp.inertia) * 2.4;
      this.tubeVel += (auto - this.tubeVel) * (1 - Math.exp(-friction * dt));
      if (animate || Math.abs(this.tubeVel - auto) > 1e-4) this.tube += this.tubeVel * dt;
      if (!animate) this.tubeVel *= Math.exp(-6 * dt); // paused: settle quickly
    } else {
      this.tubeVel = this.dragVel;
    }

    // Tumbling pile (damped pendulum in the tube frame).
    if (animate || this.dragging) {
      const G = inp.gravity * 9;
      const c = 0.6 + inp.viscosity * 4 + inp.damping * 1.5;
      const m = Math.max(0.2, inp.mass) * (0.6 + inp.inertia * 0.8);
      this.noisePhase += dt;
      const noise =
        inp.randomness * 0.8 * (Math.sin(this.noisePhase * 0.7) * 0.6 + Math.sin(this.noisePhase * 1.9 + 1.3) * 0.4);
      // relative angular velocity: friction couples pile to the tube
      const acc = (-G * Math.sin(this.content + this.tube) - c * (this.contentVel) + noise) / m;
      this.contentVel += acc * dt;
      this.content += this.contentVel * dt;
      // Pieces jiggle a little when the tube moves suddenly.
      this.jiggle += (Math.min(2, Math.abs(this.tubeVel) * 0.3) - this.jiggle) * (1 - Math.exp(-3 * dt));
    }

    // Gravity direction in content frame (world down rotated by −(ψ+θ)).
    // rotate (0,-1) by w
    const w = -(this.content + this.tube);
    const tx = Math.sin(w);
    const ty = -Math.cos(w);
    const k = 1 - Math.exp(-4 * dt);
    this.gravDir[0] += (tx - this.gravDir[0]) * k;
    this.gravDir[1] += (ty - this.gravDir[1]) * k;

    // Zoom spring.
    const kz = 90;
    const cz = 2 * Math.sqrt(kz);
    const az = kz * (inp.zoomTarget - this.zoom) - cz * this.zoomVel;
    this.zoomVel += az * dt;
    this.zoom += this.zoomVel * dt;
    if (!Number.isFinite(this.zoom) || this.zoom <= 0.05) this.zoom = inp.zoomTarget;

    // keep angles bounded without visible jumps (2π periodic)
    const TAU = Math.PI * 2;
    if (Math.abs(this.tube) > 1000) {
      const k2 = Math.round(this.tube / TAU) * TAU;
      this.tube -= k2;
      this.content += k2;
    }
    if (Math.abs(this.content) > 1000) this.content -= Math.round(this.content / TAU) * TAU;
  }

  /** True while something is still moving visibly (used for paused rendering). */
  get settling(): boolean {
    return this.dragging || Math.abs(this.tubeVel) > 1e-3 || Math.abs(this.zoomVel) > 1e-3;
  }

  reset(): void {
    this.tubeVel = 0;
    this.contentVel = 0;
  }
}
