/**
 * The full, serialisable parameter model of KALEIDO STUDIO.
 * Everything that changes the picture lives here, so a preset is simply a
 * (partial) KaleidoParams object and sharing is JSON.
 */

export type MirrorStructure = 'radial' | 'triangle' | 'square' | 'right' | 'hemi';

export type ShapeType =
  | 'circle'
  | 'triangle'
  | 'square'
  | 'rectangle'
  | 'diamond'
  | 'hexagon'
  | 'pentagon'
  | 'star'
  | 'polygon'
  | 'spiral'
  | 'organic'
  | 'fragment';

export type MaterialId =
  | 'clearGlass'
  | 'frostedGlass'
  | 'acrylic'
  | 'translucentAcrylic'
  | 'coloredGlass'
  | 'resin'
  | 'jelly'
  | 'silk'
  | 'satin'
  | 'thread'
  | 'feather'
  | 'crystal'
  | 'gemstone'
  | 'marble'
  | 'stone'
  | 'liquidMetal'
  | 'oilSlick'
  | 'holographic'
  | 'glitter'
  | 'iridescent'
  | 'pearl'
  | 'metallic'
  | 'neon';

export type BackgroundType =
  | 'black'
  | 'deepBlue'
  | 'deepPurple'
  | 'starfield'
  | 'gradient'
  | 'abstract'
  | 'liquid'
  | 'bokeh';

export type LightMode = 'white' | 'warm' | 'black' | 'gray' | 'custom';

export type PaletteId =
  | 'aurora'
  | 'ocean'
  | 'sunset'
  | 'galaxy'
  | 'candy'
  | 'crystal'
  | 'rainbow'
  | 'cyberpunk'
  | 'pastel'
  | 'golden'
  | 'monochrome'
  | 'custom';

export interface KaleidoParams {
  // ── Mirror system ──────────────────────────────────────────────
  mirrorStructure: MirrorStructure;
  /** Number of mirror axes for the radial (two-mirror) structure. 2N wedges. */
  mirrorCount: number;
  /** Mirror reflectivity 0..1: how much light survives one bounce. */
  reflectionStrength: number;
  /** Extra blur added per reflection bounce 0..1. */
  reflectionBlur: number;
  /** How strongly the bounce count attenuates (0 = ideal mirrors). */
  reflectionDecay: number;
  /** Secondary ghost reflection layers (glass mirror back-surface), 1..4. */
  reflectionLayers: number;
  /** Scale/angle spread of the ghost layers 0..1. */
  layerSpread: number;
  /** Size of a prism cell (prism structures). */
  prismScale: number;
  /** Radius at which radial falloff reaches its end (in view units). */
  falloffRadius: number;
  /** Exponent of falloff curve 0.2..4. */
  falloffCurve: number;
  /** Mix of the falloff 0..1. */
  falloffStrength: number;
  /** Edge light absorption 0..1. */
  edgeAbsorption: number;
  /** View zoom (wheel). */
  zoom: number;

  // ── Geometry ───────────────────────────────────────────────────
  shapeTypes: ShapeType[];
  shapeCount: number;
  shapeSize: number;
  sizeVariance: number;
  shapeRotation: number; // degrees
  spin: number; // per-shape spin speed
  density: number; // 0..1 how concentrated toward chamber centre
  spacing: number; // 0..1 minimum gap
  edgeSoftness: number; // 0..1
  seed: number;

  // ── Color ──────────────────────────────────────────────────────
  palette: PaletteId;
  colors: string[]; // 5 hex stops
  gradientAngle: number; // degrees
  gradientMix: number; // 0..1 spatial gradient vs random assignment
  saturation: number; // 0..2
  brightness: number; // 0..2
  contrast: number; // 0..2
  hueShift: number; // degrees
  colorCycle: number; // deg/s

  // ── Background / source image ─────────────────────────────────
  background: BackgroundType;
  backgroundIntensity: number;
  imageScale: number;
  imageRotation: number;
  imageOffsetX: number;
  imageOffsetY: number;
  imageOpacity: number;
  imageBlur: number;

  // ── Material ───────────────────────────────────────────────────
  material: MaterialId;
  transparency: number; // 0..1 body transparency (see-through)
  opacity: number; // 0..1 layer coverage
  reflection: number; // env/specular reflection
  refraction: number;
  roughness: number;
  metallic: number;
  glossiness: number;
  emission: number;
  glitterDensity: number;
  glitterSize: number;
  iridescence: number;
  textureScale: number;

  // ── Central light ──────────────────────────────────────────────
  lightMode: LightMode;
  lightColor: string;
  lightIntensity: number;
  lightSpread: number;
  lightSoftness: number;
  centerBrightness: number;
  vignette: number;
  absorption: number;

  // ── Motion & physics ───────────────────────────────────────────
  rotationSpeed: number; // deg/s auto rotation of the tube
  flowSpeed: number;
  fluidity: number;
  viscosity: number;
  gravity: number;
  inertia: number;
  damping: number;
  waveAmplitude: number;
  distortion: number;
  randomness: number;

  // ── Post ───────────────────────────────────────────────────────
  chromaticAberration: number;
  glow: number;
  grain: number;
}

export type NumericParamKey = {
  [K in keyof KaleidoParams]: KaleidoParams[K] extends number ? K : never;
}[keyof KaleidoParams];

export interface Preset {
  id: string;
  name: string;
  description?: string;
  /** Accent colors for the preset swatch. */
  swatch?: string[];
  params: Partial<KaleidoParams>;
  builtIn?: boolean;
  createdAt?: number;
}
