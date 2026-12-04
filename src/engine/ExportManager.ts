import type { KaleidoscopeRenderer } from './KaleidoscopeRenderer';

/**
 * ExportManager — still-image export at arbitrary resolution (rendered
 * off-screen, not a screenshot of the canvas), plus file/clipboard helpers.
 */

export interface ExportSize {
  id: string;
  label: string;
  /** Returns width/height for the given viewport aspect. */
  resolve: (aspect: number, screen: { w: number; h: number }) => [number, number];
}

export const EXPORT_SIZES: ExportSize[] = [
  { id: 'screen', label: 'Screen (1×)', resolve: (_a, s) => [s.w, s.h] },
  { id: 'retina', label: 'Retina (2×)', resolve: (_a, s) => [s.w * 2, s.h * 2] },
  { id: 'square4k', label: 'Square 4096²', resolve: () => [4096, 4096] },
  { id: 'uhd', label: '4K UHD 3840×2160', resolve: () => [3840, 2160] },
  { id: 'square2k', label: 'Square 2048²', resolve: () => [2048, 2048] },
  { id: 'poster', label: 'Poster 4800×6000', resolve: () => [4800, 6000] },
];

export function timestamp(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function exportPNG(renderer: KaleidoscopeRenderer, width: number, height: number): Promise<{ blob: Blob; width: number; height: number }> {
  const img = renderer.renderStill(Math.round(width), Math.round(height));
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  ctx.putImageData(img, 0, 0);
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/png'));
  canvas.width = canvas.height = 0;
  if (!blob) throw new Error('PNG encoding failed');
  return { blob, width: img.width, height: img.height };
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  }
}
