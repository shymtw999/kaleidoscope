import type { KaleidoParams, MaterialId } from './types';

/**
 * MaterialSystem — data-driven material definitions.
 *
 * The source shader is a single generic surface model (transmission with
 * Beer–Lambert tint, refraction with dispersion, Fresnel environment
 * reflection, GGX-like specular, thin-film iridescence, glitter flakes,
 * sub-surface glow, emission). A material is a set of hidden "traits" that
 * reshape that model (surface profile, micro-pattern, tint, dispersion…) plus
 * defaults for the user-facing parameters and a physical motion response.
 */

export enum Profile {
  Dome = 0,
  Facet = 1,
  Cloth = 2,
  Pillow = 3,
  Bevel = 4,
  Flat = 5,
  Tube = 6,
}

export enum Pattern {
  None = 0,
  Frost = 1,
  Silk = 2,
  Satin = 3,
  Thread = 4,
  Feather = 5,
  Marble = 6,
  Stone = 7,
  LiquidMetal = 8,
  Oil = 9,
  Holo = 10,
  Glitter = 11,
  Pearl = 12,
  Brushed = 13,
  Neon = 14,
  Inclusion = 15,
  Bubbles = 16,
}

export interface MaterialTraits {
  profile: Profile;
  pattern: Pattern;
  /** Bevel/dome width in shape units. */
  bevel: number;
  /** How strongly the base colour tints transmitted light (0 clear .. 1 strong). */
  tint: number;
  /** Chromatic dispersion of refraction. */
  dispersion: number;
  /** Sub-surface scattering / inner glow. */
  subsurface: number;
  /** Cloth-like sheen at grazing angles. */
  sheen: number;
  /** Facet count for Facet profile. */
  facets: number;
  /** Flow multiplier (how liquid the material moves). */
  flow: number;
  /** Mass — heavier materials respond slower to tumbling & gravity. */
  mass: number;
}

export type MaterialParamDefaults = Pick<
  KaleidoParams,
  | 'transparency'
  | 'opacity'
  | 'reflection'
  | 'refraction'
  | 'roughness'
  | 'metallic'
  | 'glossiness'
  | 'emission'
  | 'glitterDensity'
  | 'glitterSize'
  | 'iridescence'
  | 'textureScale'
>;

export interface MaterialDef {
  id: MaterialId;
  name: string;
  zh: string;
  category: 'Transparent' | 'Organic' | 'Special';
  traits: MaterialTraits;
  defaults: MaterialParamDefaults;
  /** Swatch gradient for the UI picker. */
  swatch: [string, string];
}

const T = (t: Partial<MaterialTraits>): MaterialTraits => ({
  profile: Profile.Dome,
  pattern: Pattern.None,
  bevel: 0.35,
  tint: 0.3,
  dispersion: 0,
  subsurface: 0,
  sheen: 0,
  facets: 8,
  flow: 1,
  mass: 1,
  ...t,
});

const D = (d: Partial<MaterialParamDefaults>): MaterialParamDefaults => ({
  transparency: 0.5,
  opacity: 1,
  reflection: 0.5,
  refraction: 0.3,
  roughness: 0.2,
  metallic: 0,
  glossiness: 0.7,
  emission: 0,
  glitterDensity: 0,
  glitterSize: 0.35,
  iridescence: 0,
  textureScale: 1,
  ...d,
});

export const MATERIALS: MaterialDef[] = [
  // ── Transparent ─────────────────────────────────────────────
  {
    id: 'clearGlass', name: 'Clear Glass', zh: '透明玻璃', category: 'Transparent',
    traits: T({ profile: Profile.Dome, bevel: 0.45, tint: 0.18, dispersion: 0.35, flow: 0.8, mass: 1.1 }),
    defaults: D({ transparency: 0.82, reflection: 0.65, refraction: 0.6, roughness: 0.04, glossiness: 0.92, iridescence: 0.1 }),
    swatch: ['#d9f6ff', '#5b8cff'],
  },
  {
    id: 'frostedGlass', name: 'Frosted Glass', zh: '磨砂玻璃', category: 'Transparent',
    traits: T({ profile: Profile.Dome, pattern: Pattern.Frost, bevel: 0.5, tint: 0.25, dispersion: 0.05, subsurface: 0.35, flow: 0.7, mass: 1.1 }),
    defaults: D({ transparency: 0.7, reflection: 0.3, refraction: 0.35, roughness: 0.7, glossiness: 0.35 }),
    swatch: ['#eef3f8', '#8aa0b8'],
  },
  {
    id: 'acrylic', name: 'Acrylic', zh: '亚克力', category: 'Transparent',
    traits: T({ profile: Profile.Bevel, bevel: 0.14, tint: 0.55, dispersion: 0.12, flow: 0.9 }),
    defaults: D({ transparency: 0.6, reflection: 0.55, refraction: 0.35, roughness: 0.06, glossiness: 0.9 }),
    swatch: ['#ff9ce8', '#7ad7ff'],
  },
  {
    id: 'translucentAcrylic', name: 'Translucent Acrylic', zh: '半透明亚克力', category: 'Transparent',
    traits: T({ profile: Profile.Bevel, pattern: Pattern.Frost, bevel: 0.16, tint: 0.75, dispersion: 0.04, subsurface: 0.6, flow: 0.9 }),
    defaults: D({ transparency: 0.42, reflection: 0.35, refraction: 0.2, roughness: 0.42, glossiness: 0.55, emission: 0.08 }),
    swatch: ['#ffd1f0', '#b48cff'],
  },
  {
    id: 'coloredGlass', name: 'Colored Glass', zh: '彩色透明玻璃', category: 'Transparent',
    traits: T({ profile: Profile.Dome, bevel: 0.5, tint: 1.0, dispersion: 0.25, flow: 0.8, mass: 1.1 }),
    defaults: D({ transparency: 0.78, reflection: 0.55, refraction: 0.5, roughness: 0.05, glossiness: 0.9, emission: 0.06 }),
    swatch: ['#ff3d7f', '#2f7bff'],
  },
  {
    id: 'resin', name: 'Resin', zh: '透明树脂', category: 'Transparent',
    traits: T({ profile: Profile.Pillow, pattern: Pattern.Bubbles, bevel: 0.6, tint: 0.85, dispersion: 0.08, subsurface: 0.45, flow: 0.55, mass: 1.2 }),
    defaults: D({ transparency: 0.66, reflection: 0.5, refraction: 0.45, roughness: 0.1, glossiness: 0.85, emission: 0.05 }),
    swatch: ['#ffb347', '#ff5e62'],
  },
  {
    id: 'jelly', name: 'Jelly', zh: '果冻', category: 'Transparent',
    traits: T({ profile: Profile.Pillow, bevel: 0.75, tint: 0.95, dispersion: 0.05, subsurface: 0.9, flow: 1.6, mass: 0.7 }),
    defaults: D({ transparency: 0.55, reflection: 0.55, refraction: 0.65, roughness: 0.12, glossiness: 0.95, emission: 0.12 }),
    swatch: ['#ff7ac6', '#ffd36b'],
  },

  // ── Organic ─────────────────────────────────────────────────
  {
    id: 'silk', name: 'Silk', zh: '丝绸', category: 'Organic',
    traits: T({ profile: Profile.Cloth, pattern: Pattern.Silk, bevel: 0.6, tint: 0.5, sheen: 1.0, flow: 1.4, mass: 0.5 }),
    defaults: D({ transparency: 0.12, reflection: 0.35, refraction: 0.05, roughness: 0.35, glossiness: 0.75, iridescence: 0.15 }),
    swatch: ['#f6d6ff', '#b07cff'],
  },
  {
    id: 'satin', name: 'Satin', zh: '缎面', category: 'Organic',
    traits: T({ profile: Profile.Cloth, pattern: Pattern.Satin, bevel: 0.7, tint: 0.4, sheen: 0.8, flow: 1.2, mass: 0.6 }),
    defaults: D({ transparency: 0.04, reflection: 0.45, refraction: 0, roughness: 0.25, glossiness: 0.85 }),
    swatch: ['#ffe9c9', '#c9824d'],
  },
  {
    id: 'thread', name: 'Thread', zh: '丝线', category: 'Organic',
    traits: T({ profile: Profile.Flat, pattern: Pattern.Thread, bevel: 0.3, tint: 0.3, sheen: 0.7, flow: 1.3, mass: 0.4 }),
    defaults: D({ transparency: 0.25, reflection: 0.25, refraction: 0, roughness: 0.5, glossiness: 0.5, textureScale: 1.2 }),
    swatch: ['#ffd27a', '#ff5f6d'],
  },
  {
    id: 'feather', name: 'Feather', zh: '羽毛', category: 'Organic',
    traits: T({ profile: Profile.Cloth, pattern: Pattern.Feather, bevel: 0.5, tint: 0.3, sheen: 0.5, subsurface: 0.3, flow: 1.7, mass: 0.25 }),
    defaults: D({ transparency: 0.3, reflection: 0.25, refraction: 0, roughness: 0.55, glossiness: 0.4, iridescence: 0.35 }),
    swatch: ['#c2fff2', '#3a7bd5'],
  },
  {
    id: 'crystal', name: 'Crystal', zh: '水晶', category: 'Organic',
    traits: T({ profile: Profile.Facet, pattern: Pattern.Inclusion, bevel: 0.55, tint: 0.5, dispersion: 1.0, facets: 8, flow: 0.5, mass: 1.4 }),
    defaults: D({ transparency: 0.85, reflection: 0.8, refraction: 0.85, roughness: 0.02, glossiness: 1, iridescence: 0.2 }),
    swatch: ['#ffffff', '#9fd8ff'],
  },
  {
    id: 'gemstone', name: 'Gemstone', zh: '宝石', category: 'Organic',
    traits: T({ profile: Profile.Facet, bevel: 0.6, tint: 1.0, dispersion: 0.7, facets: 10, subsurface: 0.25, flow: 0.45, mass: 1.5 }),
    defaults: D({ transparency: 0.7, reflection: 0.85, refraction: 0.75, roughness: 0.02, glossiness: 1, emission: 0.1 }),
    swatch: ['#e0115f', '#0f52ba'],
  },
  {
    id: 'marble', name: 'Marble', zh: '大理石', category: 'Organic',
    traits: T({ profile: Profile.Bevel, pattern: Pattern.Marble, bevel: 0.12, tint: 0.2, subsurface: 0.25, flow: 0.3, mass: 1.8 }),
    defaults: D({ transparency: 0.02, reflection: 0.45, refraction: 0, roughness: 0.18, glossiness: 0.8, textureScale: 1 }),
    swatch: ['#f4f1ea', '#8a8f98'],
  },
  {
    id: 'stone', name: 'Stone', zh: '石材', category: 'Organic',
    traits: T({ profile: Profile.Dome, pattern: Pattern.Stone, bevel: 0.3, tint: 0.2, flow: 0.2, mass: 2 }),
    defaults: D({ transparency: 0, reflection: 0.1, refraction: 0, roughness: 0.85, glossiness: 0.15 }),
    swatch: ['#8b8680', '#3b3936'],
  },

  // ── Special ─────────────────────────────────────────────────
  {
    id: 'liquidMetal', name: 'Liquid Metal', zh: '液态金属', category: 'Special',
    traits: T({ profile: Profile.Pillow, pattern: Pattern.LiquidMetal, bevel: 0.8, tint: 0.2, flow: 1.8, mass: 1.6 }),
    defaults: D({ transparency: 0, reflection: 1, refraction: 0, roughness: 0.08, metallic: 1, glossiness: 1, iridescence: 0.1 }),
    swatch: ['#f0f4ff', '#6b7280'],
  },
  {
    id: 'oilSlick', name: 'Oil Slick', zh: '油膜', category: 'Special',
    traits: T({ profile: Profile.Flat, pattern: Pattern.Oil, bevel: 0.6, tint: 0.1, flow: 1.9, mass: 0.6 }),
    defaults: D({ transparency: 0.35, reflection: 0.6, refraction: 0.25, roughness: 0.1, metallic: 0.3, glossiness: 0.9, iridescence: 1 }),
    swatch: ['#1b1b2f', '#e94560'],
  },
  {
    id: 'holographic', name: 'Holographic Film', zh: '全息膜', category: 'Special',
    traits: T({ profile: Profile.Flat, pattern: Pattern.Holo, bevel: 0.2, tint: 0.2, dispersion: 0.4, flow: 1.0, mass: 0.4 }),
    defaults: D({ transparency: 0.3, reflection: 0.7, refraction: 0.15, roughness: 0.12, metallic: 0.6, glossiness: 0.9, iridescence: 0.9, emission: 0.1 }),
    swatch: ['#a1ffce', '#faffd1'],
  },
  {
    id: 'glitter', name: 'Glitter', zh: '闪粉', category: 'Special',
    traits: T({ profile: Profile.Bevel, pattern: Pattern.Glitter, bevel: 0.2, tint: 0.4, flow: 1.0, mass: 0.6 }),
    defaults: D({ transparency: 0.15, reflection: 0.6, refraction: 0.1, roughness: 0.3, metallic: 0.7, glossiness: 0.9, glitterDensity: 0.85, glitterSize: 0.4, iridescence: 0.3 }),
    swatch: ['#ffd700', '#ff4fd8'],
  },
  {
    id: 'iridescent', name: 'Iridescent', zh: '虹彩', category: 'Special',
    traits: T({ profile: Profile.Dome, bevel: 0.6, tint: 0.3, dispersion: 0.3, flow: 1.1, mass: 0.9 }),
    defaults: D({ transparency: 0.45, reflection: 0.75, refraction: 0.35, roughness: 0.08, metallic: 0.3, glossiness: 0.95, iridescence: 1 }),
    swatch: ['#7f7fd5', '#91eae4'],
  },
  {
    id: 'pearl', name: 'Pearl', zh: '珍珠', category: 'Special',
    traits: T({ profile: Profile.Pillow, pattern: Pattern.Pearl, bevel: 0.9, tint: 0.3, subsurface: 0.8, sheen: 0.3, flow: 0.6, mass: 1.2 }),
    defaults: D({ transparency: 0.05, reflection: 0.55, refraction: 0, roughness: 0.22, metallic: 0.1, glossiness: 0.8, iridescence: 0.55 }),
    swatch: ['#fdfbfb', '#ebedee'],
  },
  {
    id: 'metallic', name: 'Metallic', zh: '金属', category: 'Special',
    traits: T({ profile: Profile.Bevel, pattern: Pattern.Brushed, bevel: 0.18, tint: 0.2, flow: 0.5, mass: 1.8 }),
    defaults: D({ transparency: 0, reflection: 0.95, refraction: 0, roughness: 0.3, metallic: 1, glossiness: 0.8 }),
    swatch: ['#d4af37', '#5c4a1c'],
  },
  {
    id: 'neon', name: 'Neon', zh: '霓虹光效', category: 'Special',
    traits: T({ profile: Profile.Tube, pattern: Pattern.Neon, bevel: 0.25, tint: 0.4, flow: 1.0, mass: 0.8 }),
    defaults: D({ transparency: 0.5, reflection: 0.2, refraction: 0.1, roughness: 0.2, glossiness: 0.6, emission: 0.9 }),
    swatch: ['#ff00e6', '#00f0ff'],
  },
];

export const MATERIAL_MAP: Record<MaterialId, MaterialDef> = Object.fromEntries(
  MATERIALS.map((m) => [m.id, m]),
) as Record<MaterialId, MaterialDef>;

export const MATERIAL_INDEX: Record<MaterialId, number> = Object.fromEntries(
  MATERIALS.map((m, i) => [m.id, i]),
) as Record<MaterialId, number>;

export function getMaterial(id: MaterialId): MaterialDef {
  return MATERIAL_MAP[id] ?? MATERIALS[0];
}
