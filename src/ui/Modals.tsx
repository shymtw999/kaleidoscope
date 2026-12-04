import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useStudio } from '../state/store';
import { rendererRef } from '../engine/rendererRef';
import { EXPORT_SIZES, copyText, downloadBlob, exportPNG, timestamp } from '../engine/ExportManager';
import { configToJSON, encodeShareHash, parseConfigJSON } from '../engine/PresetManager';
import { Icon } from './Icons';

function Modal({ title, sub, children, onClose }: { title: string; sub?: string; children: ReactNode; onClose: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="ks-modal" role="dialog" aria-modal="true" aria-label={title} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="ks-modal__card">
        <header>
          <div>
            <h2>{title}</h2>
            {sub && <p>{sub}</p>}
          </div>
          <button type="button" className="ks-btn ks-btn--ghost" onClick={onClose} aria-label="Close">
            <Icon.Close size={16} />
          </button>
        </header>
        {children}
      </div>
    </div>
  );
}

export function Modals() {
  const modal = useStudio((s) => s.modal);
  const setModal = useStudio((s) => s.setModal);
  const close = () => setModal(null);
  if (!modal) return null;
  if (modal === 'savePreset') return <SavePresetModal onClose={close} />;
  if (modal === 'export') return <ExportModal onClose={close} />;
  if (modal === 'share') return <ShareModal onClose={close} />;
  return <HelpModal onClose={close} />;
}

function SavePresetModal({ onClose }: { onClose: () => void }) {
  const save = useStudio((s) => s.savePreset);
  const toast = useStudio((s) => s.toast);
  const material = useStudio((s) => s.params.material);
  const [name, setName] = useState(() => `My ${material.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase())} ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => ref.current?.select(), []);
  const submit = () => {
    const p = save(name);
    if (p) {
      toast(`Saved preset “${p.name}”`, 'success');
      onClose();
    } else toast('Could not save — browser storage is full or disabled', 'error');
  };
  return (
    <Modal title="Save Preset" sub="Stores every parameter locally in this browser. Find it under Library → My Presets." onClose={onClose}>
      <form
        className="ks-form"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <label>
          <span>Name</span>
          <input ref={ref} value={name} maxLength={48} onChange={(e) => setName(e.target.value)} autoFocus />
        </label>
        <div className="ks-form__actions">
          <button type="button" className="ks-ghost-btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="ks-cta ks-cta--sm">
            <Icon.Bookmark size={15} /> Save
          </button>
        </div>
      </form>
    </Modal>
  );
}

function ExportModal({ onClose }: { onClose: () => void }) {
  const toast = useStudio((s) => s.toast);
  const stats = useStudio((s) => s.stats);
  const [size, setSize] = useState('retina');
  const [busy, setBusy] = useState(false);
  const r = rendererRef.current;
  const max = r?.maxExportSide ?? 4096;
  void stats;
  const screen = r ? r.viewportSize : { w: window.innerWidth, h: window.innerHeight };
  const aspect = screen.w / screen.h;

  const doExport = async () => {
    if (!r) return;
    const s = EXPORT_SIZES.find((x) => x.id === size)!;
    const [w, h] = s.resolve(aspect, screen);
    setBusy(true);
    await new Promise((res) => setTimeout(res, 30));
    try {
      const { blob, width, height } = await exportPNG(r, w, h);
      downloadBlob(blob, `kaleido-${timestamp()}-${width}x${height}.png`);
      toast(`Exported PNG · ${width}×${height}`, 'success');
      onClose();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Export failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  const downloadJSON = () => {
    const json = configToJSON(useStudio.getState().params, 'KALEIDO STUDIO config');
    downloadBlob(new Blob([json], { type: 'application/json' }), `kaleido-${timestamp()}.json`);
    toast('Configuration downloaded', 'success');
  };

  return (
    <Modal title="Export" sub="Renders the current instant off-screen at the chosen resolution — not a screenshot." onClose={onClose}>
      <div className="ks-export">
        <div className="ks-export__sizes" role="radiogroup">
          {EXPORT_SIZES.map((s) => {
            const [w, h] = s.resolve(aspect, screen);
            const scale = Math.min(1, max / Math.max(w, h));
            return (
              <button key={s.id} type="button" role="radio" aria-checked={size === s.id} className={size === s.id ? 'is-active' : ''} onClick={() => setSize(s.id)}>
                <strong>{s.label}</strong>
                <span>
                  {Math.round(w * scale)}×{Math.round(h * scale)}
                  {scale < 1 ? ' (GPU limit)' : ''}
                </span>
              </button>
            );
          })}
        </div>
        <button type="button" className="ks-cta" disabled={busy} onClick={doExport}>
          <Icon.Download size={16} />
          <span>{busy ? 'Rendering…' : 'Export PNG'}</span>
        </button>
        <div className="ks-divider" />
        <div className="ks-btn-row">
          <button type="button" className="ks-ghost-btn" onClick={downloadJSON}>
            <Icon.Code size={14} /> Download JSON config
          </button>
        </div>
        <p className="ks-note">GIF / MP4 capture is planned — the renderer already supports deterministic off-screen frames.</p>
      </div>
    </Modal>
  );
}

function ShareModal({ onClose }: { onClose: () => void }) {
  const toast = useStudio((s) => s.toast);
  const patch = useStudio((s) => s.patch);
  const image = useStudio((s) => s.image);
  const [text, setText] = useState('');
  const params = useStudio.getState().params;
  const link = `${location.origin}${location.pathname}${encodeShareHash(params)}`;

  const copyLink = async () => {
    history.replaceState(null, '', encodeShareHash(params));
    toast((await copyText(link)) ? 'Share link copied' : 'Copy failed', 'success');
  };
  const copyJSON = async () => toast((await copyText(configToJSON(params))) ? 'Configuration JSON copied' : 'Copy failed', 'success');
  const importJSON = () => {
    const p = parseConfigJSON(text);
    if (!p) return toast('That does not look like a KALEIDO config', 'error');
    patch(p);
    toast(`Imported ${Object.keys(p).length} parameters`, 'success');
    onClose();
  };

  return (
    <Modal title="Share & Config" sub="Links encode every parameter in the URL — no server involved." onClose={onClose}>
      <div className="ks-form">
        <label>
          <span>Share link</span>
          <div className="ks-inline">
            <input readOnly value={link} onFocus={(e) => e.target.select()} />
            <button type="button" className="ks-cta ks-cta--sm" onClick={copyLink}>
              <Icon.Link size={15} /> Copy
            </button>
          </div>
        </label>
        {image && <p className="ks-note">Uploaded images stay on this device and are not part of shared links.</p>}
        <div className="ks-btn-row">
          <button type="button" className="ks-ghost-btn" onClick={copyJSON}>
            <Icon.Copy size={14} /> Copy JSON config
          </button>
        </div>
        <label>
          <span>Import JSON</span>
          <textarea rows={5} placeholder='Paste a config ({"params": {…}}) here' value={text} onChange={(e) => setText(e.target.value)} />
        </label>
        <div className="ks-form__actions">
          <button type="button" className="ks-cta ks-cta--sm" disabled={!text.trim()} onClick={importJSON}>
            <Icon.Upload size={15} /> Apply config
          </button>
        </div>
      </div>
    </Modal>
  );
}

function HelpModal({ onClose }: { onClose: () => void }) {
  const rows: [string, string][] = [
    ['Drag', 'Twist the mirror tube (release to fling)'],
    ['Move', 'Stir the liquid · steer the key light'],
    ['Wheel / Pinch', 'Zoom'],
    ['Shift + Drag / Right-drag', 'Pan the object chamber'],
    ['Double-click', 'Recentre view'],
    ['Space', 'Pause / Play'],
    ['R', 'Random (current style)'],
    ['F', 'Fullscreen'],
    ['Esc', 'Exit fullscreen / close dialogs'],
    ['H', 'Hide / show panels'],
    ['⌘/Ctrl + S', 'Save preset'],
    ['⌘/Ctrl + Z', 'Undo preset / random change'],
    ['Double-click a slider label', 'Reset that parameter'],
  ];
  return (
    <Modal title="Shortcuts" sub="Everything updates live on the GPU — no presets are pre-rendered." onClose={onClose}>
      <dl className="ks-keys">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
    </Modal>
  );
}

export function Toasts() {
  const toasts = useStudio((s) => s.toasts);
  const dismiss = useStudio((s) => s.dismissToast);
  return (
    <div className="ks-toasts" aria-live="polite">
      {toasts.map((t) => (
        <button key={t.id} type="button" className={`ks-toast ks-toast--${t.kind}`} onClick={() => dismiss(t.id)}>
          <i />
          {t.text}
        </button>
      ))}
    </div>
  );
}
