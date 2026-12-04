import type { MirrorStructure } from './types';

/**
 * MirrorSystem — geometry of the mirror assembly.
 *
 *  • radial   : two mirrors meeting at angle π/N  → dihedral group D_N (2N images)
 *  • triangle : three mirrors, equilateral prism   → wallpaper group p3m1
 *  • square   : four mirrors, square tube          → p4m
 *  • right    : three mirrors 45-45-90             → p4m (diagonal)
 *  • hemi     : three mirrors 30-60-90             → p6m
 *
 * The GPU performs the reflection folding per pixel; this module provides the
 * mirror planes as uniforms and an identical CPU fold so pointer positions can
 * be mapped into the object chamber (for the fluid simulation).
 */

export interface StructureDef {
  id: MirrorStructure;
  name: string;
  zh: string;
  description: string;
  mirrors: number | 'n';
}

export const STRUCTURES: StructureDef[] = [
  { id: 'radial', name: 'Radial', zh: '径向双镜', description: 'Two mirrors at π/N — classic mandala', mirrors: 'n' },
  { id: 'triangle', name: 'Tri-Prism', zh: '三棱镜', description: '3 mirrors · 60° equilateral tunnel', mirrors: 3 },
  { id: 'square', name: 'Square Tube', zh: '方形镜筒', description: '4 mirrors · square tunnel', mirrors: 4 },
  { id: 'right', name: '45° Prism', zh: '45°棱镜', description: '3 mirrors · 45-45-90', mirrors: 3 },
  { id: 'hemi', name: '30° Prism', zh: '30°棱镜', description: '3 mirrors · 30-60-90', mirrors: 3 },
];

export interface MirrorPlane {
  nx: number;
  ny: number;
  d: number;
}

let lastRadius = 0;

function planesFromPolygon(verts: [number, number][]): MirrorPlane[] {
  // centre on centroid
  const cx = verts.reduce((s, v) => s + v[0], 0) / verts.length;
  const cy = verts.reduce((s, v) => s + v[1], 0) / verts.length;
  const vs = verts.map(([x, y]) => [x - cx, y - cy] as [number, number]);
  lastRadius = Math.max(...vs.map(([x, y]) => Math.hypot(x, y)));
  const planes: MirrorPlane[] = [];
  for (let i = 0; i < vs.length; i++) {
    const a = vs[i];
    const b = vs[(i + 1) % vs.length];
    const ex = b[0] - a[0];
    const ey = b[1] - a[1];
    const len = Math.hypot(ex, ey);
    // CCW polygon → outward normal is (ey, -ex)
    const nx = ey / len;
    const ny = -ex / len;
    planes.push({ nx, ny, d: nx * a[0] + ny * a[1] });
  }
  return planes;
}

export function prismPlanes(structure: MirrorStructure, scale: number): MirrorPlane[] {
  const s = scale;
  switch (structure) {
    case 'triangle': {
      const r = s * 1.15; // circumradius
      const v: [number, number][] = [0, 1, 2].map((i) => {
        const a = Math.PI / 2 + (i * 2 * Math.PI) / 3;
        return [Math.cos(a) * r, Math.sin(a) * r];
      });
      return planesFromPolygon(v);
    }
    case 'square': {
      const h = s * 0.8;
      return planesFromPolygon([[-h, -h], [h, -h], [h, h], [-h, h]]);
    }
    case 'right': {
      const L = s * 1.7;
      return planesFromPolygon([[0, 0], [L, 0], [0, L]]);
    }
    case 'hemi': {
      const L = s * 1.2;
      return planesFromPolygon([[0, 0], [L, 0], [0, L * Math.sqrt(3)]]);
    }
    default:
      return [];
  }
}

/** Typical distance between successive reflections — drives attenuation. */
export function bounceLength(structure: MirrorStructure, scale: number): number {
  if (structure === 'radial') return 0.62;
  const planes = prismPlanes(structure, scale);
  const inr = Math.min(...planes.map((p) => p.d));
  return Math.max(0.12, inr * 2.2);
}

export function foldRadial(x: number, y: number, mirrors: number): [number, number] {
  const seg = Math.PI / mirrors;
  let a = Math.atan2(y, x) - Math.PI / 2 + seg / 2;
  a = ((a % (2 * seg)) + 2 * seg) % (2 * seg);
  if (a > seg) a = 2 * seg - a;
  a += Math.PI / 2 - seg / 2;
  const r = Math.hypot(x, y);
  return [Math.cos(a) * r, Math.sin(a) * r];
}

export function foldPrism(x: number, y: number, planes: MirrorPlane[]): [number, number] {
  for (let it = 0; it < 72; it++) {
    let moved = false;
    for (const e of planes) {
      const s = x * e.nx + y * e.ny - e.d;
      if (s > 0) {
        x -= 2 * s * e.nx;
        y -= 2 * s * e.ny;
        moved = true;
      }
    }
    if (!moved) break;
  }
  return [x, y];
}

export class MirrorSystem {
  structure: MirrorStructure = 'radial';
  mirrors = 6;
  scale = 0.55;
  planes: MirrorPlane[] = [];
  /** Circumradius of the prism cell (0 for radial). */
  cellRadius = 0;
  readonly edgeUniform = new Float32Array(16);

  update(structure: MirrorStructure, mirrors: number, scale: number): void {
    this.structure = structure;
    this.mirrors = Math.max(2, Math.round(mirrors));
    this.scale = scale;
    this.planes = prismPlanes(structure, scale);
    this.cellRadius = this.planes.length ? lastRadius : 0;
    this.edgeUniform.fill(0);
    this.planes.forEach((p, i) => this.edgeUniform.set([p.nx, p.ny, p.d, 0], i * 4));
  }

  get isRadial(): boolean {
    return this.structure === 'radial';
  }

  fold(x: number, y: number): [number, number] {
    return this.isRadial ? foldRadial(x, y, this.mirrors) : foldPrism(x, y, this.planes);
  }

  /** Discrete identity used to trigger visual transitions. */
  signature(): string {
    return this.isRadial ? `radial:${this.mirrors}` : this.structure;
  }
}
