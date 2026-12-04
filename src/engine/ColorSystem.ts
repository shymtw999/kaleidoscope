import type { PaletteId } from './types';

export interface PaletteDef {
  id: PaletteId;
  name: string;
  zh: string;
  colors: string[];
}

export const PALETTES: PaletteDef[] = [
  { id: 'aurora', name: 'Aurora', zh: '极光', colors: ['#0b1d51', '#2de1c2', '#7b5cff', '#ff5fd2', '#ffe29a'] },
  { id: 'ocean', name: 'Ocean', zh: '海洋', colors: ['#031a3a', '#0466c8', '#00b4d8', '#90e0ef', '#e0fbfc'] },
  { id: 'sunset', name: 'Sunset', zh: '日落', colors: ['#2b0f3a', '#b5179e', '#f72585', '#ff8c42', '#ffd166'] },
  { id: 'galaxy', name: 'Galaxy', zh: '银河', colors: ['#0d0221', '#3a0ca3', '#7209b7', '#4cc9f0', '#f8f7ff'] },
  { id: 'candy', name: 'Candy', zh: '糖果', colors: ['#ff99c8', '#fcf6bd', '#d0f4de', '#a9def9', '#e4c1f9'] },
  { id: 'crystal', name: 'Crystal', zh: '水晶', colors: ['#cfe8ff', '#ffffff', '#9ad1ff', '#d7c5ff', '#7aa7ff'] },
  { id: 'rainbow', name: 'Rainbow', zh: '彩虹', colors: ['#ff3b3b', '#ffb02e', '#3dff7a', '#2ea8ff', '#b14bff'] },
  { id: 'cyberpunk', name: 'Cyberpunk', zh: '赛博朋克', colors: ['#0a0015', '#ff00a0', '#00f0ff', '#fffc00', '#7a00ff'] },
  { id: 'pastel', name: 'Pastel Dream', zh: '柔和梦幻', colors: ['#f7d6e0', '#b8c0ff', '#bbf0f3', '#ffd6a5', '#e2c2ff'] },
  { id: 'golden', name: 'Golden', zh: '金色', colors: ['#1a1206', '#7a5418', '#d4a017', '#f6d365', '#fff4d6'] },
  { id: 'monochrome', name: 'Monochrome', zh: '单色', colors: ['#050505', '#3a3a3a', '#8a8a8a', '#cfcfcf', '#ffffff'] },
];

export const PALETTE_MAP = Object.fromEntries(PALETTES.map((p) => [p.id, p])) as Record<
  Exclude<PaletteId, 'custom'>,
  PaletteDef
>;

export function hexToRgb(hex: string): [number, number, number] {
  let h = hex.replace('#', '').trim();
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h.slice(0, 6), 16);
  if (!Number.isFinite(n)) return [1, 1, 1];
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export function rgbToHex(r: number, g: number, b: number): string {
  const c = (x: number) => Math.round(Math.min(1, Math.max(0, x)) * 255).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}

export function hslToHex(h: number, s: number, l: number): string {
  h = ((h % 360) + 360) % 360;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return rgbToHex(f(0), f(8), f(4));
}

/** Harmonious random palette: dark anchor + analogous/triadic accents + light highlight. */
export function randomPalette(rand: () => number = Math.random): string[] {
  const base = rand() * 360;
  const schemes = [
    [0, 30, 60, 200], // analogous + complement-ish
    [0, 120, 240, 60], // triadic
    [0, 150, 210, 30], // split complementary
    [0, 20, 40, 180], // warm/cool
    [0, 90, 180, 270], // tetradic
  ];
  const sch = schemes[Math.floor(rand() * schemes.length)];
  return [
    hslToHex(base + sch[0], 0.6 + rand() * 0.3, 0.06 + rand() * 0.08),
    hslToHex(base + sch[1], 0.75 + rand() * 0.25, 0.45 + rand() * 0.15),
    hslToHex(base + sch[2], 0.7 + rand() * 0.3, 0.55 + rand() * 0.15),
    hslToHex(base + sch[3], 0.7 + rand() * 0.3, 0.6 + rand() * 0.15),
    hslToHex(base + sch[1] + 15, 0.5 + rand() * 0.4, 0.85 + rand() * 0.1),
  ];
}

export const LIGHT_PRESETS: Record<'white' | 'warm' | 'black' | 'gray', string> = {
  white: '#ffffff',
  warm: '#ffc874',
  black: '#000000',
  gray: '#8a8d93',
};
