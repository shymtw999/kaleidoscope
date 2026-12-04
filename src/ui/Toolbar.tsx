import { useStudio } from '../state/store';
import { RANDOM_STYLES } from '../engine/RandomGenerator';
import type { Quality } from '../engine/KaleidoscopeRenderer';
import { IconButton } from './Controls';
import { Icon } from './Icons';
import { toggleFullscreen } from './fullscreen';

const MOD = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl';

export function Toolbar() {
  const paused = useStudio((s) => s.paused);
  const togglePause = useStudio((s) => s.togglePause);
  const randomize = useStudio((s) => s.randomize);
  const reset = useStudio((s) => s.reset);
  const undo = useStudio((s) => s.undo);
  const canUndo = useStudio((s) => s.history.length > 0);
  const setModal = useStudio((s) => s.setModal);
  const fullscreen = useStudio((s) => s.fullscreen);
  const showUI = useStudio((s) => s.showUI);
  const setShowUI = useStudio((s) => s.setShowUI);
  const style = useStudio((s) => s.randomStyle);
  const quality = useStudio((s) => s.quality);
  const setQuality = useStudio((s) => s.setQuality);

  return (
    <header className="ks-toolbar">
      <div className="ks-brand">
        <span className="ks-brand__mark">
          <Icon.Logo size={20} />
        </span>
        <span className="ks-brand__name">
          KALEIDO<b>STUDIO</b>
        </span>
        <span className="ks-brand__tag">Light · Reflection · Motion</span>
      </div>

      <div className="ks-toolbar__center">
        <button type="button" className="ks-tool ks-tool--primary" onClick={() => randomize()} title="Random (R)">
          <Icon.Dice size={16} />
          <span>Random</span>
          {style !== 'any' && <em>{RANDOM_STYLES.find((s) => s.id === style)?.name}</em>}
        </button>
        <span className="ks-sep" />
        <IconButton label="Undo" onClick={undo} disabled={!canUndo} kbd={`${MOD} Z`}>
          <Icon.Undo size={17} />
        </IconButton>
        <IconButton label="Reset to defaults" onClick={reset}>
          <Icon.Reset size={17} />
        </IconButton>
        <IconButton label={paused ? 'Play' : 'Pause'} onClick={togglePause} kbd="Space" active={paused}>
          {paused ? <Icon.Play size={17} /> : <Icon.Pause size={17} />}
        </IconButton>
        <IconButton label={fullscreen ? 'Exit fullscreen' : 'Fullscreen'} onClick={toggleFullscreen} kbd="F">
          {fullscreen ? <Icon.Shrink size={17} /> : <Icon.Expand size={17} />}
        </IconButton>
        <span className="ks-sep" />
        <button type="button" className="ks-tool" onClick={() => setModal('export')} title="Export image / config">
          <Icon.Download size={16} />
          <span>Export</span>
        </button>
        <button type="button" className="ks-tool" onClick={() => setModal('savePreset')} title={`Save preset (${MOD} S)`}>
          <Icon.Bookmark size={16} />
          <span>Save Preset</span>
        </button>
        <IconButton label="Share link / config" onClick={() => setModal('share')}>
          <Icon.Share size={16} />
        </IconButton>
      </div>

      <div className="ks-toolbar__right">
        <Fps />
        <select
          className="ks-select"
          value={quality}
          onChange={(e) => setQuality(e.target.value as Quality)}
          aria-label="Render quality"
          title="Render quality"
        >
          <option value="auto">Auto quality</option>
          <option value="high">High</option>
          <option value="balanced">Balanced</option>
          <option value="performance">Performance</option>
        </select>
        <IconButton label={showUI ? 'Hide panels' : 'Show panels'} onClick={() => setShowUI(!showUI)} kbd="H">
          {showUI ? <Icon.EyeOff size={17} /> : <Icon.Eye size={17} />}
        </IconButton>
        <a className="ks-btn ks-btn--ghost" href="./repo.html" title="Browse the source repository" aria-label="Repository">
          <Icon.Code size={17} />
        </a>
        <IconButton label="Shortcuts & help" onClick={() => setModal('help')} kbd="?">
          <Icon.Help size={17} />
        </IconButton>
      </div>
    </header>
  );
}

function Fps() {
  const stats = useStudio((s) => s.stats);
  if (!stats) return null;
  const fps = Math.round(stats.fps);
  const tone = fps >= 50 ? 'good' : fps >= 30 ? 'ok' : 'low';
  return (
    <span className={`ks-fps ks-fps--${tone}`} title={`${stats.width}×${stats.height} px · render scale ${(stats.scale * 100).toFixed(0)}% · ${stats.hdr ? 'HDR (half-float)' : 'LDR'} pipeline`}>
      <i />
      {fps} FPS
    </span>
  );
}
