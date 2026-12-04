type FSDoc = Document & { webkitFullscreenElement?: Element; webkitExitFullscreen?: () => Promise<void> };
type FSEl = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> };

export function isFullscreen(): boolean {
  const d = document as FSDoc;
  return !!(d.fullscreenElement || d.webkitFullscreenElement);
}

export function toggleFullscreen(): void {
  const d = document as FSDoc;
  const el = document.documentElement as FSEl;
  if (isFullscreen()) {
    (d.exitFullscreen?.bind(d) ?? d.webkitExitFullscreen?.bind(d))?.();
  } else {
    const req = el.requestFullscreen?.bind(el) ?? el.webkitRequestFullscreen?.bind(el);
    req?.().catch?.(() => undefined);
  }
}
