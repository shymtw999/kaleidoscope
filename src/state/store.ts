import { create } from 'zustand';
import { sanitizeParams } from '../engine/params';
import { rendererRef } from '../engine/rendererRef';
import type { KaleidoParams, MaterialId, PaletteId, Preset } from '../engine/types';
import { getMaterial } from '../engine/MaterialSystem';
import { PALETTE_MAP, randomPalette } from '../engine/ColorSystem';
import { BUILT_IN_PRESETS, loadUserPresets, presetToParams, storeUserPresets } from '../engine/PresetManager';
import { randomize, RANDOM_STYLES, type RandomStyle } from '../engine/RandomGenerator';
import type { Quality, RendererStats } from '../engine/KaleidoscopeRenderer';

export interface Toast {
  id: number;
  text: string;
  kind: 'info' | 'success' | 'error';
}

export interface ImageInfo {
  name: string;
  width: number;
  height: number;
}

export type ModalKind = null | 'savePreset' | 'export' | 'share' | 'help';

interface StudioState {
  params: KaleidoParams;
  paused: boolean;
  quality: Quality;
  showUI: boolean;
  fullscreen: boolean;
  image: ImageInfo | null;
  userPresets: Preset[];
  activePresetId: string | null;
  randomStyle: RandomStyle | 'any';
  lastStyle: RandomStyle | null;
  stats: RendererStats | null;
  toasts: Toast[];
  modal: ModalKind;
  history: KaleidoParams[];

  set: <K extends keyof KaleidoParams>(key: K, value: KaleidoParams[K]) => void;
  patch: (p: Partial<KaleidoParams>) => void;
  setMaterial: (id: MaterialId) => void;
  setPalette: (id: PaletteId) => void;
  shuffleColors: () => void;
  setColor: (index: number, hex: string) => void;
  applyPreset: (preset: Preset) => void;
  randomize: (style?: RandomStyle | 'any') => void;
  undo: () => void;
  reset: () => void;
  togglePause: () => void;
  setQuality: (q: Quality) => void;
  setRandomStyle: (s: RandomStyle | 'any') => void;
  setImage: (info: ImageInfo | null) => void;
  savePreset: (name: string) => Preset | null;
  deletePreset: (id: string) => void;
  setStats: (s: RendererStats) => void;
  toast: (text: string, kind?: Toast['kind']) => void;
  dismissToast: (id: number) => void;
  setModal: (m: ModalKind) => void;
  setShowUI: (v: boolean) => void;
  setFullscreen: (v: boolean) => void;
}

let toastId = 1;
const HISTORY_MAX = 20;

export const useStudio = create<StudioState>((set, get) => {
  const pushHistory = () => {
    const h = get().history;
    const next = [...h, get().params];
    if (next.length > HISTORY_MAX) next.shift();
    return next;
  };

  return {
    params: presetToParams(BUILT_IN_PRESETS[0]),
    paused: false,
    quality: 'auto',
    showUI: true,
    fullscreen: false,
    image: null,
    userPresets: loadUserPresets(),
    activePresetId: BUILT_IN_PRESETS[0].id,
    randomStyle: 'any',
    lastStyle: null,
    stats: null,
    toasts: [],
    modal: null,
    history: [],

    set: (key, value) => set((s) => ({ params: { ...s.params, [key]: value }, activePresetId: null })),
    patch: (p) => set((s) => ({ params: { ...s.params, ...p }, activePresetId: null })),

    setMaterial: (id) =>
      set((s) => ({ params: { ...s.params, material: id, ...getMaterial(id).defaults }, activePresetId: null })),

    setPalette: (id) =>
      set((s) => {
        if (id === 'custom') return { params: { ...s.params, palette: 'custom' } };
        return { params: { ...s.params, palette: id, colors: [...PALETTE_MAP[id].colors] }, activePresetId: null };
      }),

    shuffleColors: () => set((s) => ({ params: { ...s.params, palette: 'custom', colors: randomPalette() }, activePresetId: null })),

    setColor: (index, hex) =>
      set((s) => {
        const colors = [...s.params.colors];
        colors[index] = hex;
        return { params: { ...s.params, colors, palette: 'custom' }, activePresetId: null };
      }),

    applyPreset: (preset) =>
      set((s) => ({
        history: pushHistory(),
        params: { ...presetToParams(preset), zoom: s.params.zoom },
        activePresetId: preset.id,
      })),

    randomize: (style) => {
      const chosen = style ?? get().randomStyle;
      const st: RandomStyle = chosen === 'any' ? RANDOM_STYLES[Math.floor(Math.random() * RANDOM_STYLES.length)].id : chosen;
      set((s) => ({ history: pushHistory(), params: randomize(st, s.params), activePresetId: null, lastStyle: st }));
    },

    undo: () =>
      set((s) => {
        if (!s.history.length) return {};
        const h = [...s.history];
        const prev = h.pop()!;
        return { history: h, params: prev, activePresetId: null };
      }),

    // "Default" = the signature look the studio opens with.
    reset: () => {
      rendererRef.current?.resetView();
      set({ history: pushHistory(), params: { ...presetToParams(BUILT_IN_PRESETS[0]), zoom: 1 }, activePresetId: BUILT_IN_PRESETS[0].id });
    },

    togglePause: () => set((s) => ({ paused: !s.paused })),
    setQuality: (quality) => set({ quality }),
    setRandomStyle: (randomStyle) => set({ randomStyle }),
    setImage: (image) => set({ image }),

    savePreset: (name) => {
      const s = get();
      const preset: Preset = {
        id: `user-${Date.now().toString(36)}`,
        name: name.trim().slice(0, 48) || 'Untitled',
        params: sanitizeParams(s.params),
        createdAt: Date.now(),
        swatch: s.params.colors.slice(0, 4),
      };
      const list = [preset, ...s.userPresets].slice(0, 60);
      if (!storeUserPresets(list)) return null;
      set({ userPresets: list, activePresetId: preset.id });
      return preset;
    },

    deletePreset: (id) =>
      set((s) => {
        const list = s.userPresets.filter((p) => p.id !== id);
        storeUserPresets(list);
        return { userPresets: list };
      }),

    setStats: (stats) => set({ stats }),

    toast: (text, kind = 'info') => {
      const id = toastId++;
      set((s) => ({ toasts: [...s.toasts.slice(-3), { id, text, kind }] }));
      setTimeout(() => get().dismissToast(id), kind === 'error' ? 5200 : 2800);
    },
    dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
    setModal: (modal) => set({ modal }),
    setShowUI: (showUI) => set({ showUI }),
    setFullscreen: (fullscreen) => set({ fullscreen }),
  };
});

/** Selector helper for a single parameter (keeps React re-renders minimal). */
export function useParam<K extends keyof KaleidoParams>(key: K): KaleidoParams[K] {
  return useStudio((s) => s.params[key]);
}
