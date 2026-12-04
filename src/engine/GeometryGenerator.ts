import type { KaleidoParams, ShapeType } from './types';

/**
 * GeometryGenerator — builds the population of loose "objects" that sit in the
 * kaleidoscope's object chamber. The result is packed into vec4 uniform arrays
 * consumed by the source shader (SDF rendering on the GPU).
 */

export const MAX_SHAPES = 64;

export const SHAPE_TYPES: { id: ShapeType; name: string; zh: string }[] = [
  { id: 'circle', name: 'Circle', zh: '圆形' },
  { id: 'triangle', name: 'Triangle', zh: '三角形' },
  { id: 'square', name: 'Square', zh: '正方形' },
  { id: 'rectangle', name: 'Rectangle', zh: '矩形' },
  { id: 'diamond', name: 'Diamond', zh: '菱形' },
  { id: 'hexagon', name: 'Hexagon', zh: '六边形' },
  { id: 'pentagon', name: 'Pentagon', zh: '五边形' },
  { id: 'star', name: 'Star', zh: '星形' },
  { id: 'polygon', name: 'Polygon', zh: '多边形' },
  { id: 'spiral', name: 'Spiral', zh: '螺旋形' },
  { id: 'organic', name: 'Organic', zh: '有机形状' },
  { id: 'fragment', name: 'Fragments', zh: '抽象碎片' },
];

export const SHAPE_INDEX: Record<ShapeType, number> = Object.fromEntries(
  SHAPE_TYPES.map((s, i) => [s.id, i]),
) as Record<ShapeType, number>;

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface ShapeBuffers {
  count: number;
  /** x, y, size, rotation(rad) */
  a: Float32Array;
  /** typeIndex, typeParam, seed(0..1), colorT(0..1) */
  b: Float32Array;
  /** driftPhase, driftSpeed, spinDir*spinRate, depth(0..1) */
  c: Float32Array;
}

export type GeometryKey = Pick<
  KaleidoParams,
  | 'shapeTypes'
  | 'shapeCount'
  | 'shapeSize'
  | 'sizeVariance'
  | 'shapeRotation'
  | 'density'
  | 'spacing'
  | 'seed'
  | 'gradientAngle'
  | 'gradientMix'
  | 'randomness'
>;

export function geometrySignature(p: GeometryKey): string {
  return JSON.stringify([
    p.shapeTypes, p.shapeCount, p.shapeSize, p.sizeVariance, p.shapeRotation,
    p.density, p.spacing, p.seed, p.gradientAngle, p.gradientMix, p.randomness,
  ]);
}

/** Radius of the object chamber, in source units (texture spans ±SOURCE_EXTENT). */
export const CHAMBER_RADIUS = 1.45;

export function generateShapes(p: GeometryKey): ShapeBuffers {
  const rand = mulberry32(Math.floor(p.seed) * 7919 + 17);
  const count = Math.max(1, Math.min(MAX_SHAPES, Math.round(p.shapeCount)));
  const types = p.shapeTypes.length ? p.shapeTypes : (['circle'] as ShapeType[]);
  const a = new Float32Array(MAX_SHAPES * 4);
  const b = new Float32Array(MAX_SHAPES * 4);
  const c = new Float32Array(MAX_SHAPES * 4);

  const gAng = (p.gradientAngle * Math.PI) / 180;
  const gdx = Math.cos(gAng);
  const gdy = Math.sin(gAng);
  const baseRot = (p.shapeRotation * Math.PI) / 180;

  type S = { x: number; y: number; s: number };
  const placed: S[] = [];
  const shapes: { x: number; y: number; s: number; r: number; t: number; tp: number; seed: number; ct: number; ph: number; sp: number; spin: number }[] = [];

  // Concentration exponent: high density pulls objects toward the chamber centre.
  const exp = 0.35 + p.density * 1.6;
  for (let i = 0; i < count; i++) {
    const sizeRand = 1 - p.sizeVariance * Math.pow(rand(), 1.4) * 0.85;
    const s = p.shapeSize * sizeRand * (0.75 + 0.5 * rand());
    let best: S | null = null;
    let bestGap = -Infinity;
    const tries = 6 + Math.round(p.spacing * 40);
    for (let k = 0; k < tries; k++) {
      const r = CHAMBER_RADIUS * Math.pow(rand(), exp) * 0.95;
      const th = rand() * Math.PI * 2;
      const cand = { x: Math.cos(th) * r, y: Math.sin(th) * r, s };
      let gap = Infinity;
      for (const q of placed) {
        const d = Math.hypot(q.x - cand.x, q.y - cand.y) - (q.s + cand.s) * (0.6 + p.spacing * 1.2);
        if (d < gap) gap = d;
      }
      if (gap > bestGap) {
        bestGap = gap;
        best = cand;
      }
      if (gap > 0 && p.spacing < 0.05) break;
    }
    const pos = best!;
    placed.push(pos);
    const type = types[Math.floor(rand() * types.length)];
    let tp = 0;
    switch (type) {
      case 'rectangle': tp = 0.32 + rand() * 0.3; break;
      case 'star': tp = 5 + Math.floor(rand() * 4); break;
      case 'polygon': tp = 7 + Math.floor(rand() * 4); break;
      case 'spiral': tp = 2 + rand() * 2; break;
      case 'triangle': tp = 0.8 + rand() * 0.4; break;
      default: tp = rand();
    }
    const spatial = (pos.x * gdx + pos.y * gdy) / (CHAMBER_RADIUS * 2) + 0.5;
    const ct = Math.min(1, Math.max(0, spatial * p.gradientMix + rand() * (1 - p.gradientMix)));
    shapes.push({
      x: pos.x, y: pos.y, s,
      r: baseRot + (rand() - 0.5) * Math.PI * 2 * (0.15 + p.randomness * 0.85),
      t: SHAPE_INDEX[type] ?? 0,
      tp,
      seed: rand(),
      ct,
      ph: rand() * Math.PI * 2,
      sp: 0.5 + rand() * (0.5 + p.randomness * 1.5),
      spin: (rand() < 0.5 ? -1 : 1) * (0.3 + rand() * 0.7),
    });
  }
  // Paint large shapes first so small jewels sit on top.
  shapes.sort((u, v) => v.s - u.s);
  shapes.forEach((sh, i) => {
    a.set([sh.x, sh.y, sh.s, sh.r], i * 4);
    b.set([sh.t, sh.tp, sh.seed, sh.ct], i * 4);
    c.set([sh.ph, sh.sp, sh.spin, i / Math.max(1, count - 1)], i * 4);
  });
  return { count, a, b, c };
}
