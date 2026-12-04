import { DEFAULT_PARAMS } from './params';
import { PALETTE_MAP, randomPalette } from './ColorSystem';
import { getMaterial } from './MaterialSystem';
import type { BackgroundType, KaleidoParams, LightMode, MaterialId, MirrorStructure, PaletteId, ShapeType } from './types';

/**
 * RandomGenerator — art-directed randomness. Each style is a small "recipe"
 * describing which materials, palettes, structures and motion ranges belong
 * together, so a roll never produces visual mush: it samples coherent looks.
 */

export type RandomStyle = 'dreamy' | 'psychedelic' | 'crystal' | 'liquid' | 'organic' | 'futuristic' | 'minimal' | 'cosmic';

export const RANDOM_STYLES: { id: RandomStyle; name: string; zh: string }[] = [
  { id: 'dreamy', name: 'Dreamy', zh: '梦幻' },
  { id: 'psychedelic', name: 'Psychedelic', zh: '迷幻' },
  { id: 'crystal', name: 'Crystal', zh: '晶体' },
  { id: 'liquid', name: 'Liquid', zh: '液态' },
  { id: 'organic', name: 'Organic', zh: '有机' },
  { id: 'futuristic', name: 'Futuristic', zh: '未来' },
  { id: 'minimal', name: 'Minimal', zh: '极简' },
  { id: 'cosmic', name: 'Cosmic', zh: '宇宙' },
];

type Range = [number, number];
interface Recipe {
  materials: MaterialId[];
  palettes: (PaletteId | 'random')[];
  structures: MirrorStructure[];
  mirrors: number[];
  shapes: ShapeType[];
  shapeKinds: Range; // how many shape kinds to combine
  count: Range;
  size: Range;
  density: Range;
  spacing: Range;
  softness: Range;
  backgrounds: BackgroundType[];
  lights: LightMode[];
  lightIntensity: Range;
  flowSpeed: Range;
  fluidity: Range;
  viscosity: Range;
  gravity: Range;
  wave: Range;
  distortion: Range;
  rotation: Range;
  layers: Range;
  glow: Range;
  ca: Range;
  saturation: Range;
  colorCycle?: Range;
}

const RECIPES: Record<RandomStyle, Recipe> = {
  dreamy: {
    materials: ['frostedGlass', 'translucentAcrylic', 'pearl', 'silk', 'iridescent', 'jelly'],
    palettes: ['pastel', 'candy', 'aurora', 'crystal', 'random'],
    structures: ['radial', 'radial', 'triangle'], mirrors: [6, 8, 12],
    shapes: ['circle', 'organic', 'star', 'diamond', 'hexagon'], shapeKinds: [2, 3],
    count: [27, 47], size: [0.18, 0.31], density: [0.35, 0.6], spacing: [0, 0.25], softness: [0.15, 0.45],
    backgrounds: ['bokeh', 'gradient', 'liquid'], lights: ['white', 'warm'], lightIntensity: [0.6, 1.0],
    flowSpeed: [0.25, 0.6], fluidity: [0.5, 0.85], viscosity: [0.4, 0.7], gravity: [0.2, 0.5], wave: [0.1, 0.35],
    distortion: [0.1, 0.3], rotation: [1, 5], layers: [2, 3], glow: [0.35, 0.6], ca: [0.15, 0.4], saturation: [0.85, 1.05],
  },
  psychedelic: {
    materials: ['oilSlick', 'holographic', 'iridescent', 'neon', 'coloredGlass', 'jelly'],
    palettes: ['rainbow', 'cyberpunk', 'sunset', 'random'],
    structures: ['radial', 'radial', 'hemi', 'triangle'], mirrors: [8, 12, 16],
    shapes: ['spiral', 'star', 'organic', 'triangle', 'polygon', 'fragment'], shapeKinds: [2, 4],
    count: [42, 64], size: [0.12, 0.26], density: [0.4, 0.8], spacing: [0, 0.2], softness: [0.02, 0.2],
    backgrounds: ['liquid', 'abstract', 'gradient'], lights: ['white', 'black', 'custom'], lightIntensity: [0.4, 1.0],
    flowSpeed: [0.6, 1.3], fluidity: [0.6, 1], viscosity: [0.1, 0.35], gravity: [0.3, 0.7], wave: [0.3, 0.7],
    distortion: [0.3, 0.7], rotation: [6, 18], layers: [2, 4], glow: [0.4, 0.75], ca: [0.4, 0.8], saturation: [1.15, 1.45],
    colorCycle: [10, 40],
  },
  crystal: {
    materials: ['crystal', 'gemstone', 'clearGlass', 'acrylic'],
    palettes: ['crystal', 'aurora', 'ocean', 'galaxy', 'random'],
    structures: ['radial', 'triangle', 'hemi', 'square'], mirrors: [6, 8, 12],
    shapes: ['diamond', 'triangle', 'hexagon', 'fragment', 'pentagon', 'star'], shapeKinds: [2, 3],
    count: [36, 61], size: [0.12, 0.24], density: [0.45, 0.75], spacing: [0.1, 0.35], softness: [0, 0.08],
    backgrounds: ['deepBlue', 'deepPurple', 'liquid', 'starfield'], lights: ['white', 'white', 'warm'], lightIntensity: [0.5, 0.9],
    flowSpeed: [0.15, 0.45], fluidity: [0.1, 0.35], viscosity: [0.4, 0.8], gravity: [0.3, 0.6], wave: [0, 0.15],
    distortion: [0, 0.15], rotation: [2, 8], layers: [1, 2], glow: [0.35, 0.6], ca: [0.25, 0.5], saturation: [0.95, 1.15],
  },
  liquid: {
    materials: ['liquidMetal', 'oilSlick', 'jelly', 'resin', 'iridescent'],
    palettes: ['ocean', 'cyberpunk', 'aurora', 'sunset', 'random'],
    structures: ['radial', 'radial', 'triangle'], mirrors: [4, 6, 8],
    shapes: ['organic', 'circle', 'spiral'], shapeKinds: [1, 2],
    count: [21, 39], size: [0.22, 0.38], density: [0.35, 0.6], spacing: [0, 0.1], softness: [0.1, 0.35],
    backgrounds: ['liquid', 'black', 'deepBlue'], lights: ['white', 'black', 'gray'], lightIntensity: [0.4, 0.8],
    flowSpeed: [0.6, 1.2], fluidity: [0.75, 1], viscosity: [0.1, 0.45], gravity: [0.4, 0.8], wave: [0.3, 0.65],
    distortion: [0.25, 0.55], rotation: [-3, 3], layers: [1, 2], glow: [0.2, 0.45], ca: [0.1, 0.35], saturation: [0.95, 1.2],
  },
  organic: {
    materials: ['silk', 'satin', 'thread', 'feather', 'marble', 'stone', 'pearl'],
    palettes: ['golden', 'sunset', 'pastel', 'monochrome', 'random'],
    structures: ['radial', 'radial', 'right'], mirrors: [6, 8, 12],
    shapes: ['organic', 'rectangle', 'spiral', 'circle', 'fragment'], shapeKinds: [2, 3],
    count: [24, 42], size: [0.2, 0.36], density: [0.35, 0.6], spacing: [0, 0.2], softness: [0.05, 0.3],
    backgrounds: ['gradient', 'abstract', 'deepPurple', 'black'], lights: ['warm', 'white', 'gray'], lightIntensity: [0.6, 1.0],
    flowSpeed: [0.25, 0.6], fluidity: [0.4, 0.75], viscosity: [0.4, 0.75], gravity: [0.2, 0.5], wave: [0.1, 0.35],
    distortion: [0.05, 0.25], rotation: [1, 4], layers: [1, 2], glow: [0.2, 0.45], ca: [0.05, 0.2], saturation: [0.85, 1.05],
  },
  futuristic: {
    materials: ['neon', 'holographic', 'metallic', 'acrylic', 'glitter'],
    palettes: ['cyberpunk', 'galaxy', 'ocean', 'random'],
    structures: ['square', 'radial', 'right', 'triangle'], mirrors: [4, 6, 8],
    shapes: ['hexagon', 'square', 'triangle', 'rectangle', 'polygon', 'diamond'], shapeKinds: [2, 3],
    count: [27, 50], size: [0.15, 0.26], density: [0.4, 0.65], spacing: [0.2, 0.45], softness: [0, 0.06],
    backgrounds: ['black', 'deepBlue', 'abstract'], lights: ['black', 'gray', 'custom'], lightIntensity: [0.2, 0.6],
    flowSpeed: [0.2, 0.5], fluidity: [0.15, 0.4], viscosity: [0.4, 0.8], gravity: [0.15, 0.4], wave: [0, 0.2],
    distortion: [0, 0.2], rotation: [3, 10], layers: [2, 3], glow: [0.5, 0.85], ca: [0.3, 0.6], saturation: [1.0, 1.25],
  },
  minimal: {
    materials: ['clearGlass', 'acrylic', 'frostedGlass', 'marble', 'metallic'],
    palettes: ['monochrome', 'crystal', 'golden', 'random'],
    structures: ['radial', 'square', 'triangle'], mirrors: [3, 4, 6],
    shapes: ['circle', 'square', 'triangle', 'rectangle', 'hexagon'], shapeKinds: [1, 2],
    count: [9, 19], size: [0.25, 0.41], density: [0.4, 0.6], spacing: [0.3, 0.6], softness: [0, 0.05],
    backgrounds: ['black', 'gradient', 'deepBlue'], lights: ['white', 'gray', 'black'], lightIntensity: [0.4, 0.8],
    flowSpeed: [0.1, 0.3], fluidity: [0.05, 0.25], viscosity: [0.6, 0.9], gravity: [0.2, 0.4], wave: [0, 0.1],
    distortion: [0, 0.08], rotation: [1, 3], layers: [1, 1], glow: [0.1, 0.3], ca: [0, 0.15], saturation: [0.6, 1],
  },
  cosmic: {
    materials: ['glitter', 'holographic', 'crystal', 'neon', 'iridescent'],
    palettes: ['galaxy', 'aurora', 'cyberpunk', 'random'],
    structures: ['radial', 'radial', 'hemi'], mirrors: [6, 8, 12, 16],
    shapes: ['star', 'circle', 'spiral', 'diamond'], shapeKinds: [2, 3],
    count: [45, 64], size: [0.1, 0.2], density: [0.3, 0.6], spacing: [0.15, 0.35], softness: [0, 0.15],
    backgrounds: ['starfield', 'starfield', 'deepPurple', 'bokeh'], lights: ['black', 'black', 'white'], lightIntensity: [0.15, 0.5],
    flowSpeed: [0.3, 0.7], fluidity: [0.3, 0.6], viscosity: [0.2, 0.5], gravity: [0.1, 0.35], wave: [0.05, 0.3],
    distortion: [0.15, 0.4], rotation: [4, 12], layers: [2, 4], glow: [0.5, 0.85], ca: [0.3, 0.6], saturation: [1.05, 1.3],
  },
};

export function randomize(style: RandomStyle, current: KaleidoParams, rand: () => number = Math.random): KaleidoParams {
  const r = RECIPES[style];
  const pick = <T,>(a: T[]): T => a[Math.floor(rand() * a.length)];
  const rng = ([a, b]: Range) => a + (b - a) * rand();
  const ri = (rg: Range) => Math.round(rng(rg));

  const material = pick(r.materials);
  const md = getMaterial(material).defaults;
  const palId = pick(r.palettes);
  const colors = palId === 'random' ? randomPalette(rand) : [...PALETTE_MAP[palId as Exclude<PaletteId, 'custom'>].colors];
  const structure = pick(r.structures);
  const kinds = ri(r.shapeKinds);
  const pool = [...r.shapes];
  const shapeTypes: ShapeType[] = [];
  for (let i = 0; i < kinds && pool.length; i++) shapeTypes.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
  const light = pick(r.lights);
  const jitter = (v: number, amt: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v + (rand() - 0.5) * amt));
  const rotSign = rand() < 0.5 ? -1 : 1;

  return {
    ...DEFAULT_PARAMS,
    zoom: current.zoom,
    mirrorStructure: structure,
    mirrorCount: pick(r.mirrors),
    prismScale: 0.4 + rand() * 0.35,
    reflectionStrength: 0.86 + rand() * 0.12,
    reflectionBlur: 0.08 + rand() * 0.25,
    reflectionDecay: 0.15 + rand() * 0.35,
    reflectionLayers: ri(r.layers),
    layerSpread: 0.2 + rand() * 0.5,
    falloffRadius: 1.3 + rand() * 0.6,
    falloffCurve: 1 + rand() * 1.2,
    falloffStrength: 0.5 + rand() * 0.3,
    edgeAbsorption: 0.3 + rand() * 0.35,

    shapeTypes,
    shapeCount: ri(r.count),
    shapeSize: rng(r.size),
    sizeVariance: 0.3 + rand() * 0.5,
    shapeRotation: Math.round((rand() - 0.5) * 90),
    spin: rand() * 0.6,
    density: rng(r.density),
    spacing: rng(r.spacing),
    edgeSoftness: rng(r.softness),
    seed: Math.floor(rand() * 99999),

    palette: palId === 'random' ? 'custom' : (palId as PaletteId),
    colors,
    gradientAngle: Math.round((rand() - 0.5) * 360),
    gradientMix: rand() * 0.7,
    saturation: rng(r.saturation),
    brightness: 0.95 + rand() * 0.1,
    contrast: 1 + rand() * 0.15,
    hueShift: 0,
    colorCycle: r.colorCycle ? rng(r.colorCycle) : 0,

    background: pick(r.backgrounds),
    backgroundIntensity: 0.4 + rand() * 0.5,
    imageScale: current.imageScale,
    imageRotation: current.imageRotation,
    imageOffsetX: current.imageOffsetX,
    imageOffsetY: current.imageOffsetY,
    imageOpacity: current.imageOpacity,
    imageBlur: current.imageBlur,

    material,
    transparency: jitter(md.transparency, 0.2),
    opacity: 1,
    reflection: jitter(md.reflection, 0.2),
    refraction: jitter(md.refraction, 0.2),
    roughness: jitter(md.roughness, 0.1),
    metallic: md.metallic,
    glossiness: jitter(md.glossiness, 0.15),
    emission: jitter(md.emission, 0.1),
    glitterDensity: md.glitterDensity,
    glitterSize: md.glitterSize,
    iridescence: jitter(md.iridescence, 0.2),
    textureScale: md.textureScale,

    lightMode: light,
    lightColor: light === 'custom' ? colors[Math.floor(1 + rand() * 4)] : current.lightColor,
    lightIntensity: rng(r.lightIntensity),
    lightSpread: 0.6 + rand() * 0.35,
    lightSoftness: 0.5 + rand() * 0.45,
    centerBrightness: 0.1 + rand() * 0.25,
    vignette: 0.3 + rand() * 0.3,
    absorption: 0.15 + rand() * 0.35,

    rotationSpeed: rng(r.rotation) * rotSign,
    flowSpeed: rng(r.flowSpeed),
    fluidity: rng(r.fluidity),
    viscosity: rng(r.viscosity),
    gravity: rng(r.gravity),
    inertia: 0.5 + rand() * 0.4,
    damping: 0.2 + rand() * 0.35,
    waveAmplitude: rng(r.wave),
    distortion: rng(r.distortion),
    randomness: 0.2 + rand() * 0.6,

    chromaticAberration: rng(r.ca),
    glow: rng(r.glow),
    grain: 0.15 + rand() * 0.2,
  };
}
