import { useEffect, useRef, useState } from 'react';
import { KaleidoscopeRenderer } from '../engine/KaleidoscopeRenderer';
import { InteractionController } from '../engine/InteractionController';
import { PARAM_META } from '../engine/params';
import { rendererRef } from '../engine/rendererRef';
import { useStudio } from '../state/store';

/**
 * The central canvas. Owns the renderer lifecycle and bridges the zustand
 * store to the engine via subscriptions (no React re-render per frame).
 */
export function Stage() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [lost, setLost] = useState(false);
  const [hint, setHint] = useState(true);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const wrap = wrapRef.current!;
    let renderer: KaleidoscopeRenderer;
    try {
      renderer = new KaleidoscopeRenderer(canvas);
    } catch (e) {
      console.error(e);
      setError(e instanceof Error ? e.message : String(e));
      return;
    }
    rendererRef.current = renderer;
    // Automation/debug handle — dev server or ?debug only.
    if (import.meta.env.DEV || new URLSearchParams(location.search).has('debug')) {
      (window as unknown as { __ks?: unknown }).__ks = { renderer, store: useStudio };
    }
    const st = useStudio.getState();
    renderer.setParams(st.params);
    renderer.setRuntime({ paused: st.paused, quality: st.quality });
    renderer.onStats = (s) => useStudio.getState().setStats(s);
    renderer.onContextLost = (l) => setLost(l);

    const unsub = useStudio.subscribe((s, prev) => {
      if (s.params !== prev.params) renderer.setParams(s.params);
      if (s.paused !== prev.paused || s.quality !== prev.quality) renderer.setRuntime({ paused: s.paused, quality: s.quality });
    });

    const ro = new ResizeObserver(() => {
      const b = wrap.getBoundingClientRect();
      renderer.resize(b.width, b.height);
    });
    ro.observe(wrap);
    const b = wrap.getBoundingClientRect();
    renderer.resize(b.width, b.height);

    const zm = PARAM_META.zoom;
    const ic = new InteractionController(canvas, renderer, {
      getZoom: () => useStudio.getState().params.zoom,
      setZoom: (z) => useStudio.getState().set('zoom', Math.min(zm.max, Math.max(zm.min, z))),
      onInteract: () => setHint(false),
    });

    // Pause the GPU entirely when the tab is hidden.
    const vis = () => {
      if (document.hidden) renderer.stop();
      else renderer.start();
    };
    document.addEventListener('visibilitychange', vis);
    renderer.start();

    const dpr = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
    const onDpr = () => {
      const bb = wrap.getBoundingClientRect();
      renderer.resize(bb.width, bb.height);
    };
    dpr.addEventListener?.('change', onDpr);

    const hintTimer = setTimeout(() => setHint(false), 9000);

    return () => {
      clearTimeout(hintTimer);
      dpr.removeEventListener?.('change', onDpr);
      document.removeEventListener('visibilitychange', vis);
      ic.dispose();
      ro.disconnect();
      unsub();
      renderer.dispose();
      rendererRef.current = null;
    };
  }, []);

  return (
    <div className="ks-stage" ref={wrapRef}>
      <canvas ref={canvasRef} className="ks-canvas" />
      {hint && !error && (
        <div className="ks-stage__hint" aria-hidden="true">
          <span>Drag to turn the tube</span>
          <i />
          <span>Scroll to zoom</span>
          <i />
          <span>Move to stir the liquid</span>
        </div>
      )}
      {lost && (
        <div className="ks-fallback">
          <div className="ks-fallback__card">
            <h2>Graphics context interrupted</h2>
            <p>The GPU reset the WebGL context. Restoring automatically…</p>
          </div>
        </div>
      )}
      {error && (
        <div className="ks-fallback">
          <div className="ks-fallback__card">
            <h2>WebGL2 is unavailable</h2>
            <p>
              KALEIDO STUDIO renders its optics on the GPU and needs WebGL2. Please use a recent Chrome, Edge,
              Safari (15+) or Firefox with hardware acceleration enabled.
            </p>
            <pre>{error}</pre>
          </div>
        </div>
      )}
    </div>
  );
}
