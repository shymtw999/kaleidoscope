import { hexToRgb, LIGHT_PRESETS } from './ColorSystem';
import type { KaleidoParams } from './types';

/**
 * LightingSystem — two lights:
 *  • Central (back) light: diffuse illumination behind the object chamber.
 *    It transmits through transparent materials and drives sub-surface glow.
 *  • Key light: a soft front light whose direction follows the pointer, which
 *    moves highlights, Fresnel rims, glitter sparkle and holographic shifts.
 */
export class LightingSystem {
  readonly backColor = new Float32Array(3);
  readonly keyColor = new Float32Array(3);
  readonly keyDir = new Float32Array([0.35, 0.45, 0.82]);
  private target = [0.35, 0.45];

  resolveBackColor(p: Pick<KaleidoParams, 'lightMode' | 'lightColor'>): [number, number, number] {
    if (p.lightMode === 'custom') return hexToRgb(p.lightColor);
    return hexToRgb(LIGHT_PRESETS[p.lightMode] ?? '#ffffff');
  }

  /** Pointer in normalised screen coords (-1..1, y up). */
  setPointer(x: number, y: number): void {
    this.target[0] = x * 0.9;
    this.target[1] = y * 0.9;
  }

  update(dt: number, back: ArrayLike<number>, intensity: number): void {
    const k = 1 - Math.exp(-5 * dt);
    // eased back-light colour (mode switches fade instead of popping)
    for (let i = 0; i < 3; i++) this.backColor[i] += (back[i] - this.backColor[i]) * k;
    // key light = neutral white mixed with the central light tint
    const lum = 0.45 + Math.min(intensity, 2) * 0.35;
    for (let i = 0; i < 3; i++) {
      const target = (1 * 0.6 + this.backColor[i] * 0.4) * lum + 0.12;
      this.keyColor[i] += (target - this.keyColor[i]) * k;
    }
    this.keyDir[0] += (this.target[0] - this.keyDir[0]) * k;
    this.keyDir[1] += (this.target[1] - this.keyDir[1]) * k;
    this.keyDir[2] = 0.85;
  }
}
