import commonGLSL from './shaders/common.glsl?raw';
import flowFS from './shaders/flow.frag?raw';
import backgroundFS from './shaders/background.frag?raw';
import sourceFS from './shaders/source.frag?raw';
import kaleidoFS from './shaders/kaleido.frag?raw';
import finalFS from './shaders/final.frag?raw';
import { detectFormats, FULLSCREEN_VS, GLError, PingPong, Program, RenderTarget, type TargetFormat } from './gl/GLUtils';
import { DEFAULT_PARAMS, PARAM_META } from './params';
import type { BackgroundType, KaleidoParams, NumericParamKey } from './types';
import { MirrorSystem, bounceLength } from './MirrorSystem';
import { PhysicsEngine } from './PhysicsEngine';
import { LightingSystem } from './LightingSystem';
import { TextureManager } from './TextureManager';
import { getMaterial } from './MaterialSystem';
import { CHAMBER_RADIUS, generateShapes, geometrySignature, type ShapeBuffers } from './GeometryGenerator';
import { hexToRgb } from './ColorSystem';

/**
 * KaleidoscopeRenderer — owns the GL context and runs the frame pipeline:
 *
 *   1. flow       source-space fluid velocity (ping-pong)
 *   2. background backplate + central light + uploaded image  → bgRT (mips)
 *   3. source     loose objects with the material model        → srcRT (mips)
 *   4. kaleido    mirror folding, attenuation, blur, glow, grade → frameRT
 *   5. final      transition cross-fade, vignette, grain          → presentRT → screen
 */

export const SOURCE_EXTENT = 1.5;

export type Quality = 'auto' | 'high' | 'balanced' | 'performance';

export interface RendererStats {
  fps: number;
  width: number;
  height: number;
  scale: number;
  hdr: boolean;
}

export interface RuntimeState {
  paused: boolean;
  quality: Quality;
}

const BG_INDEX: Record<BackgroundType, number> = {
  black: 0, deepBlue: 1, deepPurple: 2, starfield: 3, gradient: 4, abstract: 5, liquid: 6, bokeh: 7,
};

const QUALITY: Record<Exclude<Quality, 'auto'>, { src: number; dpr: number }> = {
  high: { src: 1280, dpr: 2 },
  balanced: { src: 1024, dpr: 1.5 },
  performance: { src: 768, dpr: 1 },
};

const FLOW_RES = 160;
const NUMERIC_KEYS = Object.keys(PARAM_META) as NumericParamKey[];
const SNAP_KEYS = new Set<NumericParamKey>(['mirrorCount', 'reflectionLayers', 'shapeCount', 'seed']);

function header(body: string): string {
  return `#version 300 es\nprecision highp float;\nprecision highp int;\n${commonGLSL}\n${body}`;
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h * 60, s, l];
}
function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  h = ((h % 360) + 360) % 360;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0), f(8), f(4)];
}

export class KaleidoscopeRenderer {
  readonly gl: WebGL2RenderingContext;
  readonly physics = new PhysicsEngine();
  readonly mirrors = new MirrorSystem();
  readonly lighting = new LightingSystem();
  textures!: TextureManager;

  private progs!: { flow: Program; bg: Program; src: Program; kal: Program; fin: Program };
  private fmt!: { hdr: TargetFormat; ldr: TargetFormat; hasFloat: boolean };
  private flow!: PingPong;
  private bgRT!: RenderTarget;
  private srcRT!: RenderTarget;
  private frameRT!: RenderTarget;
  private presentRT!: RenderTarget;
  private snapRT!: RenderTarget;
  private vao!: WebGLVertexArrayObject;

  private cur: Record<NumericParamKey, number>;
  private target: KaleidoParams = { ...DEFAULT_PARAMS };
  private palCur = new Float32Array(15);
  private palOut = new Float32Array(15);
  private palInit = false;

  private shapes: ShapeBuffers;
  private geoSig = '';
  private genSize = DEFAULT_PARAMS.shapeSize;
  private discreteSig = '';

  private animA = new Float32Array(64 * 4);
  private animB = new Float32Array(64 * 4);
  private maxShapes = 64;
  private spinTime = 0;
  private flowTime = 0;
  private realTime = 0;
  private hueCycle = 0;
  private fade = 1;
  private lastT = 0;
  private raf = 0;
  private running = false;
  private dirty = true;
  private lost = false;

  // pointer → fluid
  private pointerUV: [number, number] | null = null;
  private pointerForce: [number, number] = [0, 0];
  private pan: [number, number] = [0, 0];
  private panTarget: [number, number] = [0, 0];

  // adaptive resolution
  private scale = 1;
  private frameTimes: number[] = [];
  private statTimer = 0;
  private goodTime = 0;
  private cssW = 1;
  private cssH = 1;
  private bitmap: ImageBitmap | null = null;

  runtime: RuntimeState = { paused: false, quality: 'auto' };
  onStats?: (s: RendererStats) => void;
  onContextLost?: (lost: boolean) => void;

  constructor(readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', {
      antialias: false,
      alpha: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: false,
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance',
    });
    if (!gl) throw new GLError('WebGL2 is not available in this browser.');
    this.gl = gl;
    this.cur = Object.fromEntries(NUMERIC_KEYS.map((k) => [k, DEFAULT_PARAMS[k] as number])) as Record<NumericParamKey, number>;
    this.shapes = generateShapes(DEFAULT_PARAMS);
    this.initGPU();
    canvas.addEventListener('webglcontextlost', this.handleLost, false);
    canvas.addEventListener('webglcontextrestored', this.handleRestored, false);
  }

  // ───────────────────────────────── GPU setup ──────────────────────────────
  private initGPU(): void {
    const gl = this.gl;
    this.fmt = detectFormats(gl);
    // Shape capacity adapts to the device's uniform budget (2 vec4 per piece).
    const maxVec = gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS) as number;
    this.maxShapes = maxVec >= 200 ? 64 : 32;
    const srcBody = sourceFS.replace('#define MAX_SHAPES 64', `#define MAX_SHAPES ${this.maxShapes}`);
    this.progs = {
      flow: new Program(gl, FULLSCREEN_VS, header(flowFS), 'flow'),
      bg: new Program(gl, FULLSCREEN_VS, header(backgroundFS), 'background'),
      src: new Program(gl, FULLSCREEN_VS, header(srcBody), 'source'),
      kal: new Program(gl, FULLSCREEN_VS, header(kaleidoFS), 'kaleido'),
      fin: new Program(gl, FULLSCREEN_VS, header(finalFS), 'final'),
    };
    this.vao = gl.createVertexArray()!;
    const srcRes = this.sourceRes();
    this.flow = new PingPong(gl, FLOW_RES, FLOW_RES, this.fmt.hasFloat ? this.fmt.hdr : this.fmt.ldr);
    for (const rt of [this.flow.read, this.flow.write]) this.clearTarget(rt, this.fmt.hasFloat ? [0, 0, 0, 1] : [0.5, 0.5, 0, 1]);
    this.bgRT = new RenderTarget(gl, srcRes, srcRes, this.fmt.hdr, { mipmaps: true, wrap: gl.MIRRORED_REPEAT });
    this.srcRT = new RenderTarget(gl, srcRes, srcRes, this.fmt.hdr, { mipmaps: true, wrap: gl.MIRRORED_REPEAT });
    this.frameRT = new RenderTarget(gl, 4, 4, this.fmt.ldr);
    this.presentRT = new RenderTarget(gl, 4, 4, this.fmt.ldr);
    this.snapRT = new RenderTarget(gl, 4, 4, this.fmt.ldr);
    this.textures = new TextureManager(gl);
    if (this.bitmap) this.textures.setImage(this.bitmap);
    this.dirty = true;
  }

  private disposeGPU(): void {
    if (!this.progs) return;
    Object.values(this.progs).forEach((p) => p.dispose());
    this.flow.dispose();
    [this.bgRT, this.srcRT, this.frameRT, this.presentRT, this.snapRT].forEach((t) => t.dispose());
    this.textures.dispose();
    this.gl.deleteVertexArray(this.vao);
  }

  private clearTarget(rt: RenderTarget, c: number[]): void {
    const gl = this.gl;
    rt.bind();
    gl.clearColor(c[0], c[1], c[2], c[3]);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  private handleLost = (e: Event): void => {
    e.preventDefault();
    this.lost = true;
    cancelAnimationFrame(this.raf);
    this.onContextLost?.(true);
  };

  private handleRestored = (): void => {
    this.lost = false;
    this.initGPU();
    this.resize(this.cssW, this.cssH);
    this.onContextLost?.(false);
    if (this.running) this.loop(performance.now());
  };

  private sourceRes(): number {
    const q = this.runtime.quality === 'auto' ? 'balanced' : this.runtime.quality;
    return QUALITY[q].src;
  }

  private maxDpr(): number {
    const q = this.runtime.quality === 'auto' ? 'high' : this.runtime.quality;
    return Math.min(window.devicePixelRatio || 1, QUALITY[q].dpr);
  }

  // ───────────────────────────────── public API ─────────────────────────────
  setParams(p: KaleidoParams): void {
    this.target = p;
    this.dirty = true;
  }

  setRuntime(r: Partial<RuntimeState>): void {
    const prevQ = this.runtime.quality;
    this.runtime = { ...this.runtime, ...r };
    if (r.quality && r.quality !== prevQ && !this.lost) {
      const s = this.sourceRes();
      this.bgRT.resize(s, s);
      this.srcRT.resize(s, s);
      this.scale = 1;
      this.resize(this.cssW, this.cssH);
    }
    this.dirty = true;
  }

  setImage(bitmap: ImageBitmap | null): void {
    if (this.bitmap && this.bitmap !== bitmap) this.bitmap.close();
    this.bitmap = bitmap;
    this.textures.setImage(bitmap);
    this.requestTransition();
  }

  get hasImage(): boolean {
    return this.textures.hasImage;
  }

  /** Stage size in CSS pixels. */
  get viewportSize(): { w: number; h: number } {
    return { w: Math.round(this.cssW), h: Math.round(this.cssH) };
  }

  /** Current (smoothed) inertia, used for drag release. */
  get inertia(): number {
    return this.cur.inertia;
  }

  resize(cssW: number, cssH: number): void {
    this.cssW = Math.max(1, cssW);
    this.cssH = Math.max(1, cssH);
    const dpr = this.maxDpr() * this.scale;
    const w = Math.max(2, Math.round(this.cssW * dpr));
    const h = Math.max(2, Math.round(this.cssH * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    if (this.lost) return;
    this.frameRT.resize(w, h);
    this.presentRT.resize(w, h);
    this.snapRT.resize(w, h);
    this.fade = 1;
    this.dirty = true;
  }

  /** Converts a canvas-relative CSS pixel to screen units used by the shaders. */
  screenUnits(px: number, py: number): [number, number] {
    const m = Math.min(this.cssW, this.cssH) * 0.5;
    return [(px - this.cssW / 2) / m, (this.cssH / 2 - py) / m];
  }

  /** Map screen units into object-chamber UV through the mirror fold. */
  private toSourceUV(sx: number, sy: number): [number, number] {
    const z = this.physics.zoom;
    let x = sx / z;
    let y = sy / z;
    const t = -this.physics.tube;
    [x, y] = [x * Math.cos(t) - y * Math.sin(t), x * Math.sin(t) + y * Math.cos(t)];
    [x, y] = this.mirrors.fold(x, y);
    const c = -this.physics.content;
    [x, y] = [x * Math.cos(c) - y * Math.sin(c), x * Math.sin(c) + y * Math.cos(c)];
    x += this.pan[0];
    y += this.pan[1];
    return [x / (2 * SOURCE_EXTENT) + 0.5, y / (2 * SOURCE_EXTENT) + 0.5];
  }

  /** Pointer moved over the canvas (CSS px). Stirs the liquid & moves the key light. */
  pointerMove(px: number, py: number, dt: number, strength = 1): void {
    const [sx, sy] = this.screenUnits(px, py);
    this.lighting.setPointer(Math.max(-1.2, Math.min(1.2, sx)), Math.max(-1.2, Math.min(1.2, sy)));
    const uv = this.toSourceUV(sx, sy);
    if (this.pointerUV) {
      const dx = uv[0] - this.pointerUV[0];
      const dy = uv[1] - this.pointerUV[1];
      // Fold discontinuity (crossing a mirror) → no impulse.
      if (Math.hypot(dx, dy) < 0.08) {
        const g = (1.4 * strength) / Math.max(dt, 1 / 120);
        this.pointerForce[0] = Math.max(-1.5, Math.min(1.5, this.pointerForce[0] + dx * g * 0.05));
        this.pointerForce[1] = Math.max(-1.5, Math.min(1.5, this.pointerForce[1] + dy * g * 0.05));
      }
    }
    this.pointerUV = uv;
    this.dirty = true;
  }

  pointerLeave(): void {
    this.pointerUV = null;
  }

  panBy(dxUnits: number, dyUnits: number): void {
    const z = this.physics.zoom;
    this.panTarget[0] = Math.max(-0.5, Math.min(0.5, this.panTarget[0] - dxUnits / z));
    this.panTarget[1] = Math.max(-0.5, Math.min(0.5, this.panTarget[1] - dyUnits / z));
    this.dirty = true;
  }

  resetView(): void {
    this.panTarget = [0, 0];
    this.physics.reset();
    this.dirty = true;
  }

  requestTransition(): void {
    if (this.fade >= 1 && !this.lost) {
      const gl = this.gl;
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.presentRT.fbo);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.snapRT.fbo);
      gl.blitFramebuffer(0, 0, this.presentRT.width, this.presentRT.height, 0, 0, this.snapRT.width, this.snapRT.height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
      this.fade = 0;
    }
    this.dirty = true;
  }

  invalidate(): void {
    this.dirty = true;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastT = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  dispose(): void {
    this.stop();
    this.canvas.removeEventListener('webglcontextlost', this.handleLost);
    this.canvas.removeEventListener('webglcontextrestored', this.handleRestored);
    if (!this.lost) this.disposeGPU();
    this.bitmap?.close();
    this.bitmap = null;
  }

  // ───────────────────────────────── frame loop ─────────────────────────────
  private loop = (now: number): void => {
    if (!this.running || this.lost) return;
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.1, Math.max(0, (now - this.lastT) / 1000));
    this.lastT = now;
    this.tick(dt);
    this.trackPerformance(dt);
  };

  private tick(dt: number): void {
    const p = this.target;
    const animate = !this.runtime.paused;
    const mat = getMaterial(p.material);

    // Discrete changes → cross-fade transition.
    this.mirrors.update(p.mirrorStructure, p.mirrorCount, this.cur.prismScale);
    const disc = [this.mirrors.signature(), p.material, p.background].join('|');
    if (disc !== this.discreteSig) {
      if (this.discreteSig) this.requestTransition();
      this.discreteSig = disc;
    }
    const gs = geometrySignature(p);
    if (gs !== this.geoSig) {
      if (this.geoSig) this.requestTransition();
      this.geoSig = gs;
      this.shapes = generateShapes(p);
      this.genSize = p.shapeSize;
    }

    // Ease every continuous parameter (smooth, non-jumping response).
    const k = 1 - Math.exp(-dt * 9);
    let moving = false;
    for (const key of NUMERIC_KEYS) {
      const tv = p[key] as number;
      if (SNAP_KEYS.has(key)) {
        this.cur[key] = tv;
        continue;
      }
      const d = tv - this.cur[key];
      if (Math.abs(d) > 1e-5) {
        this.cur[key] += d * k;
        moving = true;
      } else this.cur[key] = tv;
    }
    const c = this.cur;

    // Palette easing.
    const tgt = p.colors.slice(0, 5);
    while (tgt.length < 5) tgt.push(tgt[tgt.length - 1] ?? '#ffffff');
    for (let i = 0; i < 5; i++) {
      const rgb = hexToRgb(tgt[i]);
      for (let j = 0; j < 3; j++) {
        const idx = i * 3 + j;
        if (!this.palInit) this.palCur[idx] = rgb[j];
        const d = rgb[j] - this.palCur[idx];
        if (Math.abs(d) > 1e-4) moving = true;
        this.palCur[idx] += d * k;
      }
    }
    this.palInit = true;
    if (animate) this.hueCycle = (this.hueCycle + dt * c.colorCycle) % 360;
    const hue = c.hueShift + this.hueCycle;
    for (let i = 0; i < 5; i++) {
      const [h, s, l] = rgbToHsl(this.palCur[i * 3], this.palCur[i * 3 + 1], this.palCur[i * 3 + 2]);
      const rgb = hslToRgb(h + hue, s, l);
      this.palOut.set(rgb, i * 3);
    }

    // Physics (fixed sub-steps keep the integration stable at any frame rate).
    const physIn = {
      rotationSpeed: c.rotationSpeed,
      inertia: c.inertia,
      damping: c.damping,
      gravity: c.gravity,
      viscosity: c.viscosity,
      randomness: c.randomness,
      mass: mat.traits.mass,
      zoomTarget: p.zoom,
    };
    for (let rem = dt; rem > 1e-6; rem -= 1 / 120) this.physics.step(Math.min(rem, 1 / 120), physIn, animate);
    const kp = 1 - Math.exp(-dt * 6);
    this.pan[0] += (this.panTarget[0] - this.pan[0]) * kp;
    this.pan[1] += (this.panTarget[1] - this.pan[1]) * kp;
    this.lighting.update(dt, this.lighting.resolveBackColor(p), c.lightIntensity);

    if (animate) {
      const viscSlow = 1 - c.viscosity * 0.55;
      this.flowTime += dt * c.flowSpeed * (0.35 + 0.65 * mat.traits.flow) * viscSlow;
      this.spinTime += dt * c.spin * (0.4 + c.flowSpeed * 0.6);
      this.realTime += dt;
    }

    if (this.fade < 1) this.fade = Math.min(1, this.fade + dt / 0.45);

    const needs =
      animate || this.dirty || moving || this.fade < 1 || this.physics.settling ||
      Math.abs(this.pointerForce[0]) + Math.abs(this.pointerForce[1]) > 0;
    if (!needs) return;
    this.dirty = false;
    this.render(dt, animate);
  }

  private trackPerformance(dt: number): void {
    this.frameTimes.push(dt);
    if (this.frameTimes.length > 90) this.frameTimes.shift();
    this.statTimer += dt;
    if (this.statTimer < 0.5) return;
    this.statTimer = 0;
    const avg = this.frameTimes.reduce((a, b) => a + b, 0) / this.frameTimes.length;
    const fps = avg > 0 ? 1 / avg : 0;
    if (this.runtime.quality === 'auto' && !this.runtime.paused && !document.hidden) {
      if (fps < 46 && this.scale > 0.55) {
        this.scale = Math.max(0.55, this.scale - 0.1);
        this.goodTime = 0;
        this.frameTimes = [];
        this.resize(this.cssW, this.cssH);
      } else if (fps > 57) {
        this.goodTime += 0.5;
        if (this.goodTime > 4 && this.scale < 1) {
          this.scale = Math.min(1, this.scale + 0.05);
          this.goodTime = 0;
          this.resize(this.cssW, this.cssH);
        }
      } else this.goodTime = 0;
    }
    this.onStats?.({
      fps,
      width: this.canvas.width,
      height: this.canvas.height,
      scale: this.scale,
      hdr: this.fmt.hasFloat,
    });
  }

  // ───────────────────────────────── passes ─────────────────────────────────
  private draw(): void {
    this.gl.bindVertexArray(this.vao);
    this.gl.drawArrays(this.gl.TRIANGLES, 0, 3);
  }

  private renderFlow(dt: number, animate: boolean): void {
    const gl = this.gl;
    const c = this.cur;
    const pr = this.progs.flow.use();
    this.flow.write.bind();
    pr.tex('u_prev', 0, this.flow.read.tex)
      .v2('u_texel', 1 / FLOW_RES, 1 / FLOW_RES)
      .f('u_dt', animate ? dt : dt * 0.5)
      .f('u_time', this.flowTime)
      .f('u_viscosity', c.viscosity)
      .f('u_ambient', animate ? c.fluidity * (0.3 + c.flowSpeed) * (0.5 + c.randomness) : 0)
      .f('u_encoded', this.fmt.hasFloat ? 0 : 1)
      .v2('u_mouse', this.pointerUV?.[0] ?? -10, this.pointerUV?.[1] ?? -10)
      .v2('u_force', this.pointerForce[0] * (1 - c.viscosity * 0.6), this.pointerForce[1] * (1 - c.viscosity * 0.6))
      .f('u_radius', 0.05 + c.fluidity * 0.04);
    this.draw();
    this.flow.swap();
    this.pointerForce = [0, 0];
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  private setPalette(pr: Program): void {
    this.gl.uniform3fv(pr.loc('u_pal[0]'), this.palOut);
  }

  /** Integrates per-piece motion on the CPU (drift, gravity sag, jiggle, spin, breathing). */
  private animateShapes(): void {
    const c = this.cur;
    const sh = this.shapes;
    const mf = getMaterial(this.target.material).traits.flow;
    const T = this.flowTime;
    // In prism tubes only the fundamental cell is visible: fit the piece
    // population to the cell (plus tumbling margin) so every cell is full.
    const fit = this.mirrors.isRadial ? 1 : Math.min(1, (this.mirrors.cellRadius * 1.02) / CHAMBER_RADIUS);
    const fitSize = Math.sqrt(fit) * 0.55 + fit * 0.45;
    const scale = (c.shapeSize / Math.max(1e-3, this.genSize)) * fitSize;
    const [gx, gy] = this.physics.gravDir;
    const jig = this.physics.jiggle;
    const driftAmp = (0.02 + 0.09 * c.fluidity) * mf * (0.35 + c.randomness);
    for (let i = 0; i < sh.count; i++) {
      const o = i * 4;
      const x = sh.a[o], y = sh.a[o + 1], s = sh.a[o + 2], r0 = sh.a[o + 3];
      const ph = sh.c[o], sp = sh.c[o + 1], spin = sh.c[o + 2], depth = sh.c[o + 3];
      const dx = Math.sin(T * 0.33 * sp + ph) * driftAmp;
      const dy = Math.cos(T * 0.27 * sp + ph * 1.7) * driftAmp;
      const rr = Math.hypot(x, y);
      const tt = Math.min(1, Math.max(0, (1.3 - rr * 0.5) / 1.3));
      const sag = c.gravity * 0.16 * (0.25 + 0.75 * depth) * tt * tt * (3 - 2 * tt);
      const j = jig * (depth - 0.5) * 0.05;
      this.animA[o] = (x + dx + gx * (sag + j)) * fit;
      this.animA[o + 1] = (y + dy + gy * (sag + j)) * fit;
      this.animA[o + 2] = s * scale;
      this.animA[o + 3] = r0 + this.spinTime * spin * 0.6;
      this.animB[o] = sh.b[o] * 16 + Math.min(15.99, Math.max(0, sh.b[o + 1]));
      this.animB[o + 1] = 1 + 0.05 * mf * c.fluidity * Math.sin(T * 1.7 * sp + ph * 3);
      this.animB[o + 2] = sh.b[o + 2];
      this.animB[o + 3] = sh.b[o + 3];
    }
  }

  private renderSource(): void {
    const p = this.target;
    const c = this.cur;
    const mat = getMaterial(p.material);
    const tr = mat.traits;
    const encoded = this.fmt.hasFloat ? 0 : 1;
    const backColor = this.lighting.backColor;
    const ga = (c.gradientAngle * Math.PI) / 180;

    // background pass
    const bg = this.progs.bg.use();
    this.bgRT.bind();
    this.setPalette(bg);
    bg.f('u_extent', SOURCE_EXTENT)
      .f('u_time', this.flowTime)
      .f('u_rtime', this.realTime)
      .i('u_bgType', BG_INDEX[p.background] ?? 6)
      .f('u_bgIntensity', c.backgroundIntensity)
      .v2('u_gradDir', Math.cos(ga), Math.sin(ga))
      .tex('u_flow', 0, this.flow.read.tex)
      .f('u_encoded', encoded)
      .f('u_fluidity', c.fluidity)
      .f('u_wave', c.waveAmplitude)
      .f('u_matFlow', tr.flow)
      .tex('u_image', 1, this.textures.imageTexture)
      .f('u_hasImage', this.textures.hasImage ? 1 : 0)
      .f('u_imgAspect', this.textures.aspect)
      .f('u_imgOpacity', c.imageOpacity)
      .f('u_imgBlur', c.imageBlur);
    this.gl.uniform4f(bg.loc('u_imgXf'), c.imageScale, (c.imageRotation * Math.PI) / 180, c.imageOffsetX, c.imageOffsetY);
    bg.v3('u_lightColor', backColor)
      .f('u_lightIntensity', c.lightIntensity)
      .f('u_lightSpread', c.lightSpread)
      .f('u_lightSoftness', c.lightSoftness)
      .f('u_centerBrightness', c.centerBrightness)
      .f('u_absorption', c.absorption);
    this.draw();
    this.bgRT.generateMipmaps();

    // source (objects) pass
    const s = this.progs.src.use();
    this.srcRT.bind();
    this.setPalette(s);
    const n = Math.min(this.shapes.count, this.maxShapes);
    this.animateShapes();
    const radial = this.mirrors.isRadial;
    s.i('u_cullMode', radial ? 1 : 2)
      .f('u_cullSeg', Math.PI / this.mirrors.mirrors)
      .f('u_cullRot', this.physics.content)
      .v2('u_cullPan', this.pan[0], this.pan[1])
      .v4a('u_cullEdges[0]', this.mirrors.edgeUniform)
      .i('u_cullEdgeCount', this.mirrors.planes.length)
      .f('u_cullMargin', 0.1 + c.chromaticAberration * 0.05 + c.layerSpread * 0.02);
    s.tex('u_bg', 0, this.bgRT.tex)
      .tex('u_flow', 1, this.flow.read.tex)
      .f('u_encoded', encoded)
      .f('u_extent', SOURCE_EXTENT)
      .f('u_srcRes', this.srcRT.width)
      .f('u_time', this.flowTime)
      .f('u_rtime', this.realTime)
      .v4a('u_sA[0]', this.animA, n)
      .v4a('u_sB[0]', this.animB, n)
      .i('u_count', n)
      .f('u_softness', c.edgeSoftness)
      .f('u_fluidity', c.fluidity)
      .f('u_wave', c.waveAmplitude)
      .f('u_transparency', c.transparency)
      .f('u_opacity', c.opacity)
      .f('u_reflection', c.reflection)
      .f('u_refraction', c.refraction)
      .f('u_roughness', c.roughness)
      .f('u_metallic', c.metallic)
      .f('u_gloss', c.glossiness)
      .f('u_emission', c.emission)
      .f('u_glitterDensity', c.glitterDensity)
      .f('u_glitterSize', c.glitterSize)
      .f('u_irid', c.iridescence)
      .f('u_texScale', c.textureScale)
      .i('u_profile', tr.profile)
      .i('u_pattern', tr.pattern)
      .f('u_bevel', tr.bevel)
      .f('u_tint', tr.tint)
      .f('u_dispersion', tr.dispersion)
      .f('u_subsurface', tr.subsurface)
      .f('u_sheen', tr.sheen)
      .f('u_facets', tr.facets)
      .f('u_matFlow', tr.flow)
      .v3('u_lightDir', this.lighting.keyDir)
      .v3('u_keyColor', this.lighting.keyColor)
      .v3('u_lightColor', backColor)
      .f('u_lightIntensity', c.lightIntensity)
      .f('u_absorption', c.absorption);
    this.draw();
    this.srcRT.generateMipmaps();
  }

  private renderKaleido(target: RenderTarget, width: number, height: number): void {
    const p = this.target;
    const c = this.cur;
    const k = this.progs.kal.use();
    target.bind();
    const radial = this.mirrors.isRadial;
    k.tex('u_src', 0, this.srcRT.tex)
      .v2('u_res', width, height)
      .f('u_extent', SOURCE_EXTENT)
      .f('u_zoom', this.physics.zoom)
      .f('u_tube', this.physics.tube)
      .f('u_content', this.physics.content)
      .v2('u_contentOffset', this.pan[0], this.pan[1])
      .i('u_structure', radial ? 0 : 1)
      .f('u_mirrors', this.mirrors.mirrors)
      .v4a('u_edges[0]', this.mirrors.edgeUniform)
      .i('u_edgeCount', this.mirrors.planes.length)
      .f('u_bounceLen', bounceLength(p.mirrorStructure, c.prismScale))
      .f('u_reflStrength', c.reflectionStrength)
      .f('u_reflBlur', c.reflectionBlur)
      .f('u_reflDecay', c.reflectionDecay)
      .i('u_layers', Math.round(c.reflectionLayers))
      .f('u_layerSpread', c.layerSpread)
      .f('u_falloffRadius', c.falloffRadius)
      .f('u_falloffCurve', c.falloffCurve)
      .f('u_falloffStrength', c.falloffStrength)
      .f('u_edgeAbs', c.edgeAbsorption)
      .f('u_ca', c.chromaticAberration)
      .f('u_glow', c.glow)
      .f('u_distortion', c.distortion)
      .f('u_time', this.flowTime)
      .f('u_baseLod', Math.max(0, Math.log2(this.srcRT.width / (SOURCE_EXTENT * Math.max(1, Math.min(width, height)) * this.physics.zoom))))
      .f('u_exposure', 1.35)
      .f('u_sat', c.saturation)
      .f('u_bright', c.brightness)
      .f('u_contrast', c.contrast);
    this.draw();
  }

  private renderFinal(target: RenderTarget | null, width: number, height: number, fade: number, grain: number): void {
    const gl = this.gl;
    const f = this.progs.fin.use();
    if (target) target.bind();
    else {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, width, height);
    }
    f.tex('u_frame', 0, this.frameRT.tex)
      .tex('u_snap', 1, this.snapRT.tex)
      .f('u_fade', fade)
      .v2('u_res', width, height)
      .f('u_vignette', this.cur.vignette)
      .f('u_grain', grain)
      .f('u_rtime', this.realTime);
    this.draw();
  }

  private render(dt: number, animate: boolean): void {
    const gl = this.gl;
    if (gl.isContextLost()) return;
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    this.renderFlow(dt, animate);
    this.renderSource();
    this.renderKaleido(this.frameRT, this.frameRT.width, this.frameRT.height);
    this.renderFinal(this.presentRT, this.presentRT.width, this.presentRT.height, this.fade, this.cur.grain);
    // present
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.presentRT.fbo);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
    gl.blitFramebuffer(0, 0, this.presentRT.width, this.presentRT.height, 0, 0, this.canvas.width, this.canvas.height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
  }

  /** Diagnostics: average milliseconds per pass (forces GPU sync — dev only). */
  benchmark(frames = 30): Record<string, number> {
    const gl = this.gl;
    const px = new Uint8Array(4);
    const sync = () => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.presentRT.fbo);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    };
    const t: Record<string, number> = { flow: 0, source: 0, kaleido: 0, final: 0 };
    const time = (k: string, f: () => void) => {
      const a = performance.now();
      f();
      sync();
      t[k] += performance.now() - a;
    };
    sync();
    for (let i = 0; i < frames; i++) {
      time('flow', () => this.renderFlow(1 / 60, true));
      time('source', () => this.renderSource());
      time('kaleido', () => this.renderKaleido(this.frameRT, this.frameRT.width, this.frameRT.height));
      time('final', () => this.renderFinal(this.presentRT, this.presentRT.width, this.presentRT.height, 1, this.cur.grain));
    }
    for (const k of Object.keys(t)) t[k] = Math.round((t[k] / frames) * 100) / 100;
    t.res = this.frameRT.width;
    t.src = this.srcRT.width;
    return t;
  }

  // ───────────────────────────────── export ─────────────────────────────────
  get maxExportSide(): number {
    const gl = this.gl;
    const maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
    const vp = gl.getParameter(gl.MAX_VIEWPORT_DIMS) as Int32Array;
    return Math.min(maxTex, vp[0], vp[1], 8192);
  }

  /** Renders the current instant at an arbitrary resolution and returns RGBA rows (top-down). */
  renderStill(width: number, height: number): ImageData {
    const gl = this.gl;
    if (gl.isContextLost()) throw new GLError('The WebGL context is lost.');
    const max = this.maxExportSide;
    const s = Math.min(1, max / Math.max(width, height));
    width = Math.floor(width * s);
    height = Math.floor(height * s);
    const prevSrc = this.srcRT.width;
    const hiSrc = Math.min(max, Math.max(prevSrc, Math.min(2048, Math.max(width, height) * 0.6)));
    const frame = new RenderTarget(gl, width, height, this.fmt.ldr);
    const out = new RenderTarget(gl, width, height, this.fmt.ldr);
    try {
      if (hiSrc !== prevSrc) {
        this.bgRT.resize(hiSrc, hiSrc);
        this.srcRT.resize(hiSrc, hiSrc);
      }
      this.renderSource();
      const saved = this.frameRT;
      this.frameRT = frame;
      this.renderKaleido(frame, width, height);
      this.renderFinal(out, width, height, 1, Math.min(this.cur.grain, 0.15));
      this.frameRT = saved;
      out.bind();
      const px = new Uint8Array(width * height * 4);
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const img = new ImageData(width, height);
      const row = width * 4;
      for (let y = 0; y < height; y++) {
        img.data.set(px.subarray((height - 1 - y) * row, (height - y) * row), y * row);
      }
      return img;
    } finally {
      frame.dispose();
      out.dispose();
      if (this.srcRT.width !== prevSrc) {
        this.bgRT.resize(prevSrc, prevSrc);
        this.srcRT.resize(prevSrc, prevSrc);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      this.dirty = true;
    }
  }
}
