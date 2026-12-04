import type { KaleidoscopeRenderer } from './KaleidoscopeRenderer';

/** The single live renderer instance (set by <Stage/>), used by toolbar actions. */
export const rendererRef: { current: KaleidoscopeRenderer | null } = { current: null };
