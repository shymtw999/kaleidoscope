import { useEffect } from 'react';
import { Stage } from './ui/Stage';
import { Toolbar } from './ui/Toolbar';
import { LeftPanel } from './ui/LeftPanel';
import { RightPanel } from './ui/RightPanel';
import { Modals, Toasts } from './ui/Modals';
import { StatusBar } from './ui/StatusBar';
import { useStudio } from './state/store';
import { decodeShareHash } from './engine/PresetManager';
import { isFullscreen, toggleFullscreen } from './ui/fullscreen';

function useShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing = !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
      const st = useStudio.getState();
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        st.setModal('savePreset');
        return;
      }
      if (typing && (t as HTMLInputElement).type !== 'range') return;
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        st.undo();
        return;
      }
      if (mod || e.altKey) return;
      if (st.modal) return;
      switch (e.key) {
        case ' ':
          e.preventDefault();
          st.togglePause();
          break;
        case 'r':
        case 'R':
          st.randomize();
          break;
        case 'f':
        case 'F':
          toggleFullscreen();
          break;
        case 'h':
        case 'H':
          st.setShowUI(!st.showUI);
          break;
        case '?':
          st.setModal('help');
          break;
        case 'Escape':
          if (!st.showUI) st.setShowUI(true);
          break;
      }
    };
    window.addEventListener('keydown', onKey);
    const onFs = () => useStudio.getState().setFullscreen(isFullscreen());
    document.addEventListener('fullscreenchange', onFs);
    document.addEventListener('webkitfullscreenchange', onFs);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('fullscreenchange', onFs);
      document.removeEventListener('webkitfullscreenchange', onFs);
    };
  }, []);
}

export function App() {
  const showUI = useStudio((s) => s.showUI);
  useShortcuts();

  useEffect(() => {
    const shared = decodeShareHash(location.hash);
    if (shared && Object.keys(shared).length) {
      const st = useStudio.getState();
      st.patch(shared);
      st.toast('Loaded shared configuration', 'success');
    }
  }, []);

  return (
    <div className={`ks-app${showUI ? '' : ' is-zen'}`}>
      <Stage />
      <div className="ks-chrome">
        <Toolbar />
        <LeftPanel />
        <RightPanel />
        <StatusBar />
      </div>
      <Modals />
      <Toasts />
    </div>
  );
}
