import type { KaleidoParams, NumericParamKey } from './types';

export const DEFAULT_PARAMS: KaleidoParams = {
  mirrorStructure: 'radial',
  mirrorCount: 6,
  reflectionStrength: 0.92,
  reflectionBlur: 0.18,
  reflectionDecay: 0.35,
  reflectionLayers: 2,
  layerSpread: 0.35,
  prismScale: 0.55,
  falloffRadius: 1.55,
  falloffCurve: 1.4,
  falloffStrength: 0.7,
  edgeAbsorption: 0.45,
  zoom: 1,

  shapeTypes: ['diamond', 'circle', 'hexagon', 'fragment', 'star'],
  shapeCount: 48,
  shapeSize: 0.22,
  sizeVariance: 0.6,
  shapeRotation: 0,
  spin: 0.25,
  density: 0.55,
  spacing: 0.15,
  edgeSoftness: 0.12,
  seed: 1337,

  palette: 'aurora',
  colors: ['#0b1d51', '#2de1c2', '#7b5cff', '#ff5fd2', '#ffe29a'],
  gradientAngle: 35,
  gradientMix: 0.35,
  saturation: 1.05,
  brightness: 1,
  contrast: 1.05,
  hueShift: 0,
  colorCycle: 0,

  background: 'liquid',
  backgroundIntensity: 0.45,
  imageScale: 1,
  imageRotation: 0,
  imageOffsetX: 0,
  imageOffsetY: 0,
  imageOpacity: 1,
  imageBlur: 0,

  material: 'clearGlass',
  transparency: 0.72,
  opacity: 1,
  reflection: 0.6,
  refraction: 0.55,
  roughness: 0.08,
  metallic: 0,
  glossiness: 0.85,
  emission: 0.05,
  glitterDensity: 0,
  glitterSize: 0.35,
  iridescence: 0.25,
  textureScale: 1,

  lightMode: 'white',
  lightColor: '#ffffff',
  lightIntensity: 0.75,
  lightSpread: 0.75,
  lightSoftness: 0.7,
  centerBrightness: 0.3,
  vignette: 0.45,
  absorption: 0.3,

  rotationSpeed: 4,
  flowSpeed: 0.45,
  fluidity: 0.5,
  viscosity: 0.45,
  gravity: 0.4,
  inertia: 0.7,
  damping: 0.35,
  waveAmplitude: 0.25,
  distortion: 0.2,
  randomness: 0.4,

  chromaticAberration: 0.25,
  glow: 0.3,
  grain: 0.2,
};

export interface ParamMeta {
  min: number;
  max: number;
  step: number;
  label: string;
  /** Formats the value for display. */
  unit?: '%' | '°' | 'x' | '';
  /** Integer params are never smoothed fractional-ly. */
  integer?: boolean;
}

const pct = (label: string): ParamMeta => ({ min: 0, max: 1, step: 0.01, label, unit: '%' });

export const PARAM_META: Record<NumericParamKey, ParamMeta> = {
  mirrorCount: { min: 2, max: 24, step: 1, label: 'Mirror Axes', integer: true },
  reflectionStrength: pct('Reflection Strength'),
  reflectionBlur: pct('Reflection Blur'),
  reflectionDecay: pct('Reflection Decay'),
  reflectionLayers: { min: 1, max: 4, step: 1, label: 'Reflection Layers', integer: true },
  layerSpread: pct('Layer Spread'),
  prismScale: { min: 0.2, max: 1.0, step: 0.01, label: 'Prism Scale', unit: 'x' },
  falloffRadius: { min: 0.4, max: 3, step: 0.01, label: 'Falloff Radius', unit: 'x' },
  falloffCurve: { min: 0.2, max: 4, step: 0.01, label: 'Falloff Curve', unit: '' },
  falloffStrength: pct('Falloff Strength'),
  edgeAbsorption: pct('Edge Absorption'),
  zoom: { min: 0.35, max: 4, step: 0.01, label: 'Zoom', unit: 'x' },

  shapeCount: { min: 1, max: 64, step: 1, label: 'Count', integer: true },
  shapeSize: { min: 0.03, max: 0.5, step: 0.005, label: 'Size', unit: '' },
  sizeVariance: pct('Size Variance'),
  shapeRotation: { min: -180, max: 180, step: 1, label: 'Rotation', unit: '°' },
  spin: { min: 0, max: 2, step: 0.01, label: 'Spin', unit: 'x' },
  density: pct('Density'),
  spacing: pct('Spacing'),
  edgeSoftness: pct('Edge Softness'),
  seed: { min: 0, max: 99999, step: 1, label: 'Seed', integer: true },

  gradientAngle: { min: -180, max: 180, step: 1, label: 'Gradient Direction', unit: '°' },
  gradientMix: pct('Gradient Mix'),
  saturation: { min: 0, max: 2, step: 0.01, label: 'Saturation', unit: '%' },
  brightness: { min: 0.2, max: 2, step: 0.01, label: 'Brightness', unit: '%' },
  contrast: { min: 0.4, max: 2, step: 0.01, label: 'Contrast', unit: '%' },
  hueShift: { min: -180, max: 180, step: 1, label: 'Hue Shift', unit: '°' },
  colorCycle: { min: 0, max: 90, step: 1, label: 'Color Cycle', unit: '' },

  backgroundIntensity: pct('Background Intensity'),
  imageScale: { min: 0.2, max: 4, step: 0.01, label: 'Image Scale', unit: 'x' },
  imageRotation: { min: -180, max: 180, step: 1, label: 'Image Rotation', unit: '°' },
  imageOffsetX: { min: -1, max: 1, step: 0.005, label: 'Pan X', unit: '' },
  imageOffsetY: { min: -1, max: 1, step: 0.005, label: 'Pan Y', unit: '' },
  imageOpacity: pct('Image Opacity'),
  imageBlur: pct('Image Blur'),

  transparency: pct('Transparency'),
  opacity: pct('Opacity'),
  reflection: pct('Reflection'),
  refraction: pct('Refraction'),
  roughness: pct('Roughness'),
  metallic: pct('Metallic'),
  glossiness: pct('Glossiness'),
  emission: pct('Emission'),
  glitterDensity: pct('Glitter Density'),
  glitterSize: pct('Glitter Size'),
  iridescence: pct('Iridescence'),
  textureScale: { min: 0.2, max: 4, step: 0.01, label: 'Texture Scale', unit: 'x' },

  lightIntensity: { min: 0, max: 2, step: 0.01, label: 'Intensity', unit: '%' },
  lightSpread: pct('Spread'),
  lightSoftness: pct('Softness'),
  centerBrightness: pct('Center Brightness'),
  vignette: pct('Edge Vignette'),
  absorption: pct('Light Absorption'),

  rotationSpeed: { min: -60, max: 60, step: 0.5, label: 'Rotation Speed', unit: '' },
  flowSpeed: { min: 0, max: 2, step: 0.01, label: 'Flow Speed', unit: 'x' },
  fluidity: pct('Fluidity'),
  viscosity: pct('Viscosity'),
  gravity: pct('Gravity'),
  inertia: pct('Inertia'),
  damping: pct('Damping'),
  waveAmplitude: pct('Wave Amplitude'),
  distortion: pct('Distortion'),
  randomness: pct('Randomness'),

  chromaticAberration: pct('Chromatic Aberration'),
  glow: pct('Glow'),
  grain: pct('Film Grain'),
};

export function formatParam(key: NumericParamKey, v: number): string {
  const m = PARAM_META[key];
  if (m.integer) return String(Math.round(v));
  switch (m.unit) {
    case '%':
      return `${Math.round(v * 100)}%`;
    case '°':
      return `${Math.round(v)}°`;
    case 'x':
      return `${v.toFixed(2)}×`;
    default:
      return Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2);
  }
}

const HEX = /^#[0-9a-fA-F]{6}$/;
const SHAPES = ['circle', 'triangle', 'square', 'rectangle', 'diamond', 'hexagon', 'pentagon', 'star', 'polygon', 'spiral', 'organic', 'fragment'];
const ENUMS: Partial<Record<keyof KaleidoParams, string[]>> = {
  mirrorStructure: ['radial', 'triangle', 'square', 'right', 'hemi'],
  material: [
    'clearGlass', 'frostedGlass', 'acrylic', 'translucentAcrylic', 'coloredGlass', 'resin', 'jelly',
    'silk', 'satin', 'thread', 'feather', 'crystal', 'gemstone', 'marble', 'stone',
    'liquidMetal', 'oilSlick', 'holographic', 'glitter', 'iridescent', 'pearl', 'metallic', 'neon',
  ],
  background: ['black', 'deepBlue', 'deepPurple', 'starfield', 'gradient', 'abstract', 'liquid', 'bokeh'],
  lightMode: ['white', 'warm', 'black', 'gray', 'custom'],
  palette: ['aurora', 'ocean', 'sunset', 'galaxy', 'candy', 'crystal', 'rainbow', 'cyberpunk', 'pastel', 'golden', 'monochrome', 'custom'],
};

/** Sanitises an untrusted partial param object (presets, URL, JSON import). */
export function sanitizeParams(input: unknown): Partial<KaleidoParams> {
  if (!input || typeof input !== 'object') return {};
  const src = input as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(DEFAULT_PARAMS) as (keyof KaleidoParams)[]) {
    if (!(key in src)) continue;
    const v = src[key];
    const def = DEFAULT_PARAMS[key];
    if (typeof def === 'number') {
      if (typeof v !== 'number' || !Number.isFinite(v)) continue;
      const meta = PARAM_META[key as NumericParamKey];
      let n = meta ? Math.min(meta.max, Math.max(meta.min, v)) : v;
      if (meta?.integer) n = Math.round(n);
      out[key] = n;
    } else if (typeof def === 'string') {
      if (typeof v !== 'string') continue;
      const allowed = ENUMS[key];
      if (allowed ? allowed.includes(v) : HEX.test(v)) out[key] = v;
    } else if (key === 'shapeTypes') {
      if (Array.isArray(v)) {
        const list = v.filter((x) => typeof x === 'string' && SHAPES.includes(x));
        if (list.length) out[key] = Array.from(new Set(list));
      }
    } else if (key === 'colors') {
      if (Array.isArray(v)) {
        const list = v.filter((x) => typeof x === 'string' && HEX.test(x)).slice(0, 5);
        if (list.length === 5) out[key] = list;
      }
    }
  }
  return out as Partial<KaleidoParams>;
}
