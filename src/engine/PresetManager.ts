import { DEFAULT_PARAMS, sanitizeParams } from './params';
import { PALETTE_MAP } from './ColorSystem';
import { getMaterial } from './MaterialSystem';
import type { KaleidoParams, MaterialId, PaletteId, Preset } from './types';

/**
 * PresetManager — built-in library, user presets (localStorage), and
 * shareable configuration links / JSON.
 */

const pal = (id: Exclude<PaletteId, 'custom'>) => ({ palette: id, colors: [...PALETTE_MAP[id].colors] });
const mat = (id: MaterialId) => ({ material: id, ...getMaterial(id).defaults });

export const BUILT_IN_PRESETS: Preset[] = [
  {
    id: 'aurora-crystal',
    name: 'Aurora Crystal',
    description: 'Faceted crystal shards under a polar glow',
    params: {
      ...pal('aurora'), ...mat('crystal'),
      mirrorStructure: 'radial', mirrorCount: 8, reflectionLayers: 2, layerSpread: 0.3,
      shapeTypes: ['diamond', 'fragment', 'triangle', 'hexagon'], shapeCount: 62, shapeSize: 0.24, sizeVariance: 0.65,
      density: 0.72, spacing: 0.08, seed: 2024, gradientMix: 0.55,
      background: 'liquid', backgroundIntensity: 0.4,
      lightMode: 'white', lightIntensity: 0.55, lightSpread: 0.8, centerBrightness: 0.2,
      rotationSpeed: 4, flowSpeed: 0.35, fluidity: 0.35, viscosity: 0.5, gravity: 0.35,
      chromaticAberration: 0.35, glow: 0.4, falloffStrength: 0.65,
    },
  },
  {
    id: 'liquid-rainbow',
    name: 'Liquid Rainbow',
    description: 'Jelly blobs swimming in a rainbow current',
    params: {
      ...pal('rainbow'), ...mat('jelly'),
      mirrorStructure: 'radial', mirrorCount: 8, reflectionLayers: 1,
      shapeTypes: ['organic', 'circle'], shapeCount: 44, shapeSize: 0.22, sizeVariance: 0.5,
      density: 0.45, spacing: 0.05, seed: 77, edgeSoftness: 0.1, gradientMix: 0.6,
      background: 'liquid', backgroundIntensity: 0.65,
      lightMode: 'white', lightIntensity: 0.7, lightSpread: 0.9,
      rotationSpeed: 2, flowSpeed: 0.9, fluidity: 0.9, viscosity: 0.25, gravity: 0.5, waveAmplitude: 0.55, distortion: 0.35,
      saturation: 1.2, glow: 0.3,
    },
  },
  {
    id: 'golden-silk',
    name: 'Golden Silk',
    description: 'Draped silk ribbons in warm candlelight',
    params: {
      ...pal('golden'), ...mat('silk'),
      mirrorStructure: 'radial', mirrorCount: 12, reflectionLayers: 2, layerSpread: 0.5,
      shapeTypes: ['rectangle', 'spiral', 'organic'], shapeCount: 36, shapeSize: 0.28, sizeVariance: 0.4,
      density: 0.4, spacing: 0.05, seed: 909, edgeSoftness: 0.2,
      background: 'gradient', backgroundIntensity: 0.25,
      lightMode: 'warm', lightIntensity: 0.9, lightSpread: 0.6, lightSoftness: 0.9, centerBrightness: 0.25,
      rotationSpeed: 3, flowSpeed: 0.55, fluidity: 0.7, viscosity: 0.55, gravity: 0.2, waveAmplitude: 0.3,
      falloffStrength: 0.75, glow: 0.45, contrast: 1.1,
    },
  },
  {
    id: 'ocean-glass',
    name: 'Ocean Glass',
    description: 'Sea-worn glass in deep water light',
    params: {
      ...pal('ocean'), ...mat('coloredGlass'),
      mirrorStructure: 'triangle', prismScale: 0.55, reflectionLayers: 1, reflectionDecay: 0.3,
      shapeTypes: ['circle', 'pentagon', 'organic', 'fragment'], shapeCount: 60, shapeSize: 0.24, sizeVariance: 0.6,
      density: 0.45, spacing: 0.05, seed: 4242, edgeSoftness: 0.08,
      background: 'deepBlue', backgroundIntensity: 0.9,
      lightMode: 'white', lightIntensity: 0.8, lightSpread: 0.85,
      rotationSpeed: -3, flowSpeed: 0.5, fluidity: 0.55, viscosity: 0.35, gravity: 0.55, waveAmplitude: 0.4,
      glow: 0.3,
    },
  },
  {
    id: 'purple-galaxy',
    name: 'Purple Galaxy',
    description: 'Holographic stars drifting through nebulae',
    params: {
      ...pal('galaxy'), ...mat('holographic'),
      mirrorStructure: 'radial', mirrorCount: 6, reflectionLayers: 3, layerSpread: 0.45,
      shapeTypes: ['star', 'circle', 'diamond'], shapeCount: 46, shapeSize: 0.17, sizeVariance: 0.75,
      density: 0.5, spacing: 0.2, seed: 31337,
      background: 'starfield', backgroundIntensity: 1,
      lightMode: 'black', lightIntensity: 0.2, centerBrightness: 0.1,
      rotationSpeed: 6, flowSpeed: 0.3, fluidity: 0.3, gravity: 0.15,
      glow: 0.6, chromaticAberration: 0.4, falloffStrength: 0.55,
    },
  },
  {
    id: 'frozen-geometry',
    name: 'Frozen Geometry',
    description: 'Frosted polygons in a square ice tunnel',
    params: {
      ...pal('crystal'), ...mat('frostedGlass'),
      mirrorStructure: 'square', prismScale: 0.6, reflectionLayers: 1, reflectionBlur: 0.3, reflectionDecay: 0.25,
      shapeTypes: ['square', 'triangle', 'hexagon', 'rectangle'], shapeCount: 44, shapeSize: 0.24, sizeVariance: 0.5,
      density: 0.45, spacing: 0.16, seed: 1111, shapeRotation: 45,
      background: 'deepBlue', backgroundIntensity: 0.6,
      lightMode: 'white', lightIntensity: 0.6, lightSpread: 0.9, lightSoftness: 0.9, contrast: 1.12,
      rotationSpeed: 1.5, flowSpeed: 0.2, fluidity: 0.15, viscosity: 0.8, gravity: 0.25,
      saturation: 0.8, glow: 0.25,
    },
  },
  {
    id: 'holographic-dream',
    name: 'Holographic Dream',
    description: 'Rainbow-foil fragments in pastel haze',
    params: {
      ...pal('pastel'), ...mat('holographic'),
      mirrorStructure: 'radial', mirrorCount: 8, reflectionLayers: 2, layerSpread: 0.3,
      shapeTypes: ['fragment', 'hexagon', 'diamond'], shapeCount: 50, shapeSize: 0.2,
      density: 0.55, spacing: 0.1, seed: 555,
      background: 'bokeh', backgroundIntensity: 0.6,
      lightMode: 'white', lightIntensity: 0.6, lightSpread: 0.8,
      rotationSpeed: 5, flowSpeed: 0.45, fluidity: 0.5, gravity: 0.35,
      glow: 0.35, chromaticAberration: 0.5,
    },
  },
  {
    id: 'pink-jelly',
    name: 'Pink Jelly',
    description: 'Wobbling candy jelly, softly backlit',
    params: {
      ...pal('candy'), ...mat('jelly'),
      colors: ['#ff4fa3', '#ff9ccf', '#ffd1e8', '#ff7ab8', '#ffe3a3'], palette: 'custom',
      mirrorStructure: 'radial', mirrorCount: 6, reflectionLayers: 1,
      shapeTypes: ['circle', 'star', 'organic'], shapeCount: 40, shapeSize: 0.22, sizeVariance: 0.55,
      density: 0.5, spacing: 0.08, seed: 808, edgeSoftness: 0.1,
      background: 'gradient', backgroundIntensity: 0.35,
      lightMode: 'warm', lightIntensity: 0.9, lightSpread: 0.85, centerBrightness: 0.3,
      rotationSpeed: 3, flowSpeed: 0.7, fluidity: 0.85, viscosity: 0.6, gravity: 0.6, waveAmplitude: 0.35,
      saturation: 1.15, glow: 0.35,
    },
  },
  {
    id: 'iridescent-oil',
    name: 'Iridescent Oil',
    description: 'Oil film on dark water, swirling',
    params: {
      ...pal('cyberpunk'), ...mat('oilSlick'),
      mirrorStructure: 'radial', mirrorCount: 4, reflectionLayers: 2, layerSpread: 0.25,
      shapeTypes: ['organic', 'spiral', 'circle'], shapeCount: 34, shapeSize: 0.3, sizeVariance: 0.5,
      density: 0.4, spacing: 0, seed: 6060, edgeSoftness: 0.25,
      background: 'black', backgroundIntensity: 1,
      lightMode: 'black', lightIntensity: 0.4,
      rotationSpeed: 1, flowSpeed: 0.8, fluidity: 1, viscosity: 0.3, gravity: 0.2, waveAmplitude: 0.5, distortion: 0.45,
      glow: 0.2, falloffStrength: 0.6, contrast: 1.15,
    },
  },
  {
    id: 'crystal-flower',
    name: 'Crystal Flower',
    description: 'Gemstone petals blooming in a 30° prism',
    params: {
      ...pal('sunset'), ...mat('gemstone'),
      mirrorStructure: 'hemi', prismScale: 0.5, reflectionLayers: 1, reflectionDecay: 0.2,
      shapeTypes: ['diamond', 'star', 'pentagon'], shapeCount: 60, shapeSize: 0.24, sizeVariance: 0.6,
      density: 0.5, spacing: 0.05, seed: 1234,
      background: 'deepPurple', backgroundIntensity: 0.7,
      lightMode: 'white', lightIntensity: 0.65, lightSpread: 0.7,
      rotationSpeed: 4, flowSpeed: 0.3, fluidity: 0.25, gravity: 0.45,
      glow: 0.5, chromaticAberration: 0.3,
    },
  },
  {
    id: 'cosmic-dust',
    name: 'Cosmic Dust',
    description: 'Glitter dust in a stellar vortex',
    params: {
      ...pal('galaxy'), ...mat('glitter'),
      mirrorStructure: 'radial', mirrorCount: 12, reflectionLayers: 3, layerSpread: 0.6,
      shapeTypes: ['circle', 'star', 'spiral'], shapeCount: 60, shapeSize: 0.14, sizeVariance: 0.8,
      density: 0.75, spacing: 0.06, seed: 9001,
      background: 'starfield', backgroundIntensity: 0.9,
      lightMode: 'black', lightIntensity: 0.3,
      rotationSpeed: 8, flowSpeed: 0.6, fluidity: 0.6, gravity: 0.25, distortion: 0.3,
      glow: 0.65, glitterDensity: 0.95, glitterSize: 0.25,
    },
  },
  {
    id: 'abstract-marble',
    name: 'Abstract Marble',
    description: 'Polished marble tiles, gallery light',
    params: {
      ...pal('monochrome'), ...mat('marble'),
      colors: ['#0b0b0d', '#3b3f46', '#8c7a5b', '#d8cfc0', '#f5f1ea'], palette: 'custom',
      mirrorStructure: 'right', prismScale: 0.6, reflectionLayers: 1, reflectionDecay: 0.2,
      shapeTypes: ['square', 'rectangle', 'triangle', 'fragment'], shapeCount: 24, shapeSize: 0.22, sizeVariance: 0.45,
      density: 0.5, spacing: 0.42, seed: 3030,
      background: 'black', backgroundIntensity: 1,
      lightMode: 'warm', lightIntensity: 0.55, contrast: 1.15,
      rotationSpeed: 2, flowSpeed: 0.15, fluidity: 0.1, viscosity: 0.85, gravity: 0.3,
      glow: 0.15, saturation: 0.9, chromaticAberration: 0.1,
    },
  },
  {
    id: 'neon-mandala',
    name: 'Neon Mandala',
    description: 'Electric tubes in a cyber temple',
    params: {
      ...pal('cyberpunk'), ...mat('neon'),
      mirrorStructure: 'radial', mirrorCount: 8, reflectionLayers: 2, layerSpread: 0.4,
      shapeTypes: ['hexagon', 'triangle', 'circle', 'star'], shapeCount: 36, shapeSize: 0.22, sizeVariance: 0.55,
      density: 0.55, spacing: 0.15, seed: 2077,
      background: 'deepPurple', backgroundIntensity: 0.35,
      lightMode: 'black', lightIntensity: 0.2,
      rotationSpeed: 5, flowSpeed: 0.4, fluidity: 0.35, gravity: 0.3,
      glow: 0.8, chromaticAberration: 0.45,
    },
  },
  {
    id: 'liquid-chrome',
    name: 'Liquid Chrome',
    description: 'Mercury drops under studio light',
    params: {
      ...pal('ocean'), ...mat('liquidMetal'),
      mirrorStructure: 'triangle', prismScale: 0.7, reflectionLayers: 1,
      shapeTypes: ['organic', 'circle'], shapeCount: 44, shapeSize: 0.26, sizeVariance: 0.5,
      density: 0.5, spacing: 0.05, seed: 4444,
      background: 'deepBlue', backgroundIntensity: 0.5,
      lightMode: 'white', lightIntensity: 0.6,
      rotationSpeed: 2, flowSpeed: 0.6, fluidity: 0.8, viscosity: 0.2, gravity: 0.6, waveAmplitude: 0.3,
      glow: 0.3,
    },
  },
];

export function presetToParams(preset: Preset): KaleidoParams {
  return { ...DEFAULT_PARAMS, ...sanitizeParams(preset.params) };
}

// ── persistence ────────────────────────────────────────────────────────────
const STORAGE_KEY = 'kaleido-studio:presets:v1';

export function loadUserPresets(): Preset[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw);
    if (!Array.isArray(list)) return [];
    return list
      .filter((p) => p && typeof p.name === 'string' && typeof p.id === 'string')
      .map((p) => ({ id: p.id, name: String(p.name).slice(0, 48), params: sanitizeParams(p.params), createdAt: p.createdAt, swatch: p.swatch }));
  } catch {
    return [];
  }
}

export function storeUserPresets(list: Preset[]): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

// ── sharing ────────────────────────────────────────────────────────────────
/** Only store values that differ from defaults so links stay short. */
export function diffFromDefaults(p: KaleidoParams): Partial<KaleidoParams> {
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(DEFAULT_PARAMS) as (keyof KaleidoParams)[]) {
    const a = p[key];
    const b = DEFAULT_PARAMS[key];
    if (JSON.stringify(a) !== JSON.stringify(b)) {
      out[key] = typeof a === 'number' ? Math.round(a * 1000) / 1000 : a;
    }
  }
  return out as Partial<KaleidoParams>;
}

function b64urlEncode(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function b64urlDecode(s: string): string {
  const b = s.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b + '==='.slice((b.length + 3) % 4));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function encodeShareHash(p: KaleidoParams): string {
  return `#k=${b64urlEncode(JSON.stringify(diffFromDefaults(p)))}`;
}

export function decodeShareHash(hash: string): Partial<KaleidoParams> | null {
  const m = /[#&]k=([A-Za-z0-9_-]+)/.exec(hash);
  if (!m) return null;
  try {
    return sanitizeParams(JSON.parse(b64urlDecode(m[1])));
  } catch {
    return null;
  }
}

export function configToJSON(p: KaleidoParams, name = 'Untitled'): string {
  return JSON.stringify({ app: 'kaleido-studio', version: 1, name, params: p }, null, 2);
}

export function parseConfigJSON(text: string): Partial<KaleidoParams> | null {
  try {
    const obj = JSON.parse(text);
    const params = obj && typeof obj === 'object' && 'params' in obj ? obj.params : obj;
    const clean = sanitizeParams(params);
    return Object.keys(clean).length ? clean : null;
  } catch {
    return null;
  }
}
