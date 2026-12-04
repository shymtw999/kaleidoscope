import { useRef, useState, type DragEvent } from 'react';
import { useStudio, useParam } from '../state/store';
import { BUILT_IN_PRESETS } from '../engine/PresetManager';
import { SHAPE_TYPES } from '../engine/GeometryGenerator';
import { PALETTES } from '../engine/ColorSystem';
import { RANDOM_STYLES, type RandomStyle } from '../engine/RandomGenerator';
import { ACCEPTED_IMAGE_TYPES, decodeImageFile } from '../engine/TextureManager';
import { rendererRef } from '../engine/rendererRef';
import type { BackgroundType, Preset, ShapeType } from '../engine/types';
import { ColorDot, IconButton, ParamSlider, Section, Tabs } from './Controls';
import { Icon, ShapeGlyph } from './Icons';

type LeftTab = 'library' | 'shapes' | 'color' | 'backdrop';

export function LeftPanel() {
  const [tab, setTab] = useState<LeftTab>('library');
  return (
    <aside className="ks-panel ks-panel--left" aria-label="Source material">
      <header className="ks-panel__head">
        <div className="ks-panel__title">
          <span className="ks-eyebrow">Source</span>
          <span className="ks-panel__sub">素材与图案</span>
        </div>
      </header>
      <Tabs<LeftTab>
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'library', label: 'Library', icon: <Icon.Grid size={15} /> },
          { id: 'shapes', label: 'Shapes', icon: <Icon.Shapes size={15} /> },
          { id: 'color', label: 'Color', icon: <Icon.Palette size={15} /> },
          { id: 'backdrop', label: 'Backdrop', icon: <Icon.Image size={15} /> },
        ]}
      />
      <div className="ks-panel__body" key={tab}>
        {tab === 'library' && <LibraryTab />}
        {tab === 'shapes' && <ShapesTab />}
        {tab === 'color' && <ColorTab />}
        {tab === 'backdrop' && <BackdropTab />}
      </div>
    </aside>
  );
}

/* ───────────────────────────── Library ─────────────────────────────────── */

function presetGradient(p: Preset): string {
  const c = (p.params.colors ?? p.swatch ?? ['#333', '#666', '#999', '#ccc']) as string[];
  return `conic-gradient(from 30deg, ${c[1] ?? c[0]}, ${c[2] ?? c[0]}, ${c[3] ?? c[0]}, ${c[4] ?? c[1] ?? c[0]}, ${c[1] ?? c[0]})`;
}

function PresetCard({ p, active, onDelete }: { p: Preset; active: boolean; onDelete?: () => void }) {
  const apply = useStudio((s) => s.applyPreset);
  return (
    <div className={`ks-preset${active ? ' is-active' : ''}`}>
      <button type="button" className="ks-preset__btn" onClick={() => apply(p)} title={p.description ?? p.name}>
        <span className="ks-preset__swatch" style={{ background: presetGradient(p) }}>
          <span className="ks-preset__mirror" style={{ ['--n' as string]: String(p.params.mirrorCount ?? 6) }} />
        </span>
        <span className="ks-preset__name">{p.name}</span>
        {p.description && <span className="ks-preset__desc">{p.description}</span>}
      </button>
      {onDelete && (
        <button type="button" className="ks-preset__del" onClick={onDelete} aria-label={`Delete ${p.name}`} title="Delete preset">
          <Icon.Trash size={13} />
        </button>
      )}
    </div>
  );
}

function LibraryTab() {
  const active = useStudio((s) => s.activePresetId);
  const user = useStudio((s) => s.userPresets);
  const del = useStudio((s) => s.deletePreset);
  const style = useStudio((s) => s.randomStyle);
  const setStyle = useStudio((s) => s.setRandomStyle);
  const randomize = useStudio((s) => s.randomize);
  const lastStyle = useStudio((s) => s.lastStyle);
  const setModal = useStudio((s) => s.setModal);

  return (
    <>
      <Section title="Generator" icon={<Icon.Sparkle size={14} />}>
        <div className="ks-chips">
          <button type="button" className={`ks-chip${style === 'any' ? ' is-active' : ''}`} onClick={() => setStyle('any')}>
            Any
          </button>
          {RANDOM_STYLES.map((s) => (
            <button
              key={s.id}
              type="button"
              className={`ks-chip${style === s.id ? ' is-active' : ''}`}
              onClick={() => setStyle(s.id as RandomStyle)}
              title={s.zh}
            >
              {s.name}
            </button>
          ))}
        </div>
        <button type="button" className="ks-cta" onClick={() => randomize()}>
          <Icon.Dice size={16} />
          <span>Generate {style === 'any' ? '' : RANDOM_STYLES.find((s) => s.id === style)?.name}</span>
          <kbd>R</kbd>
        </button>
        {lastStyle && <p className="ks-note">Last roll · {RANDOM_STYLES.find((s) => s.id === lastStyle)?.name} — every parameter stays editable.</p>}
      </Section>

      <Section title={`Presets · ${BUILT_IN_PRESETS.length}`} icon={<Icon.Grid size={14} />}>
        <div className="ks-presets">
          {BUILT_IN_PRESETS.map((p) => (
            <PresetCard key={p.id} p={p} active={active === p.id} />
          ))}
        </div>
      </Section>

      <Section
        title="My Presets"
        icon={<Icon.Bookmark size={14} />}
        aside={
          <button type="button" className="ks-link" onClick={() => setModal('savePreset')}>
            + Save current
          </button>
        }
      >
        {user.length === 0 ? (
          <p className="ks-empty">Nothing saved yet. Press <kbd>⌘/Ctrl S</kbd> to keep the current look.</p>
        ) : (
          <div className="ks-presets">
            {user.map((p) => (
              <PresetCard key={p.id} p={p} active={active === p.id} onDelete={() => del(p.id)} />
            ))}
          </div>
        )}
      </Section>
    </>
  );
}

/* ───────────────────────────── Shapes ──────────────────────────────────── */

function ShapesTab() {
  const types = useParam('shapeTypes');
  const patch = useStudio((s) => s.patch);
  const seed = useParam('seed');

  const toggle = (id: ShapeType, solo: boolean) => {
    if (solo) return patch({ shapeTypes: [id] });
    const has = types.includes(id);
    const next = has ? types.filter((t) => t !== id) : [...types, id];
    patch({ shapeTypes: next.length ? next : [id] });
  };

  return (
    <>
      <Section
        title="Shape Set"
        icon={<Icon.Shapes size={14} />}
        aside={
          <div className="ks-mini-actions">
            <button type="button" className="ks-link" onClick={() => patch({ shapeTypes: SHAPE_TYPES.map((s) => s.id) })}>
              All
            </button>
            <button
              type="button"
              className="ks-link"
              onClick={() => {
                const pool = [...SHAPE_TYPES.map((s) => s.id)];
                const n = 2 + Math.floor(Math.random() * 3);
                const pick: ShapeType[] = [];
                for (let i = 0; i < n; i++) pick.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
                patch({ shapeTypes: pick, seed: Math.floor(Math.random() * 99999) });
              }}
            >
              Mix
            </button>
          </div>
        }
      >
        <div className="ks-shape-grid">
          {SHAPE_TYPES.map((s) => (
            <button
              key={s.id}
              type="button"
              className={`ks-shape${types.includes(s.id) ? ' is-active' : ''}`}
              onClick={(e) => toggle(s.id, e.altKey || e.metaKey)}
              title={`${s.name} · ${s.zh}  (⌥-click to solo)`}
              aria-pressed={types.includes(s.id)}
            >
              <ShapeGlyph type={s.id} />
              <span>{s.name}</span>
            </button>
          ))}
        </div>
        <p className="ks-note">Click to combine · ⌥/⌘-click to use a single shape.</p>
      </Section>

      <Section title="Population" icon={<Icon.Layers size={14} />}>
        <ParamSlider k="shapeCount" />
        <ParamSlider k="shapeSize" />
        <ParamSlider k="sizeVariance" />
        <ParamSlider k="density" hint="Concentrates pieces toward the chamber centre" />
        <ParamSlider k="spacing" hint="Minimum gap between pieces" />
      </Section>

      <Section title="Form" icon={<Icon.Gem size={14} />}>
        <ParamSlider k="shapeRotation" />
        <ParamSlider k="spin" hint="How fast individual pieces turn" />
        <ParamSlider k="edgeSoftness" />
        <div className="ks-row">
          <span className="ks-row__label">Seed</span>
          <span className="ks-row__value">{seed}</span>
          <IconButton label="New seed" onClick={() => patch({ seed: Math.floor(Math.random() * 99999) })}>
            <Icon.Dice size={15} />
          </IconButton>
        </div>
      </Section>
    </>
  );
}

/* ───────────────────────────── Color ───────────────────────────────────── */

function ColorTab() {
  const palette = useParam('palette');
  const colors = useParam('colors');
  const setPalette = useStudio((s) => s.setPalette);
  const setColor = useStudio((s) => s.setColor);
  const shuffle = useStudio((s) => s.shuffleColors);
  const gradientAngle = useParam('gradientAngle');

  return (
    <>
      <Section title="Theme" icon={<Icon.Palette size={14} />}>
        <div className="ks-palettes">
          {PALETTES.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`ks-palette${palette === p.id ? ' is-active' : ''}`}
              onClick={() => setPalette(p.id)}
              title={p.zh}
            >
              <span className="ks-palette__bar" style={{ background: `linear-gradient(90deg, ${p.colors.join(',')})` }} />
              <span className="ks-palette__name">{p.name}</span>
            </button>
          ))}
        </div>
      </Section>

      <Section
        title={palette === 'custom' ? 'Custom Colors' : 'Colors'}
        icon={<Icon.Sparkle size={14} />}
        aside={
          <IconButton label="Randomize colors" onClick={shuffle}>
            <Icon.Shuffle size={15} />
          </IconButton>
        }
      >
        <div className="ks-color-row">
          {colors.slice(0, 5).map((c, i) => (
            <ColorDot key={i} value={c} onChange={(v) => setColor(i, v)} title={`Stop ${i + 1}`} />
          ))}
        </div>
        <div className="ks-gradient-preview" style={{ background: `linear-gradient(${90 - gradientAngle}deg, ${colors.join(',')})` }} />
        <ParamSlider k="gradientAngle" />
        <ParamSlider k="gradientMix" hint="0 = colours scattered randomly · 1 = laid out along the gradient direction" />
      </Section>

      <Section title="Grade" icon={<Icon.Sun size={14} />}>
        <ParamSlider k="saturation" />
        <ParamSlider k="brightness" />
        <ParamSlider k="contrast" />
        <ParamSlider k="hueShift" />
        <ParamSlider k="colorCycle" label="Color Cycle (°/s)" hint="Continuously rotates the hue of the palette" />
      </Section>
    </>
  );
}

/* ───────────────────────────── Backdrop ────────────────────────────────── */

const BACKGROUNDS: { id: BackgroundType; name: string; zh: string; css: string }[] = [
  { id: 'black', name: 'Pure Black', zh: '纯黑', css: '#020203' },
  { id: 'deepBlue', name: 'Deep Blue', zh: '深蓝', css: 'radial-gradient(circle at 50% 45%, #0b2a5c, #020611 70%)' },
  { id: 'deepPurple', name: 'Deep Purple', zh: '深紫', css: 'radial-gradient(circle at 50% 45%, #3a1260, #07020e 70%)' },
  { id: 'starfield', name: 'Starfield', zh: '星空', css: 'radial-gradient(1px 1px at 20% 30%, #fff, transparent), radial-gradient(1px 1px at 70% 60%, #fff, transparent), radial-gradient(1.5px 1.5px at 40% 80%, #cfe, transparent), radial-gradient(1px 1px at 85% 20%, #fff, transparent), #03040c' },
  { id: 'gradient', name: 'Gradient', zh: '渐变', css: 'linear-gradient(135deg, var(--p1), var(--p3), var(--p4))' },
  { id: 'abstract', name: 'Abstract', zh: '抽象纹理', css: 'repeating-radial-gradient(circle at 30% 40%, var(--p1) 0 6px, var(--p2) 7px 9px, var(--p0) 10px 14px)' },
  { id: 'liquid', name: 'Liquid', zh: '液态色彩', css: 'radial-gradient(circle at 30% 30%, var(--p2), transparent 50%), radial-gradient(circle at 70% 70%, var(--p3), transparent 55%), var(--p0)' },
  { id: 'bokeh', name: 'Light Spots', zh: '光斑', css: 'radial-gradient(circle at 25% 35%, var(--p3) 0 10%, transparent 11%), radial-gradient(circle at 65% 60%, var(--p2) 0 14%, transparent 15%), radial-gradient(circle at 75% 25%, var(--p4) 0 7%, transparent 8%), var(--p0)' },
];

function BackdropTab() {
  const bg = useParam('background');
  const colors = useParam('colors');
  const set = useStudio((s) => s.set);
  const image = useStudio((s) => s.image);
  const setImage = useStudio((s) => s.setImage);
  const toast = useStudio((s) => s.toast);
  const patch = useStudio((s) => s.patch);
  const inputRef = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);

  const vars = Object.fromEntries(colors.map((c, i) => [`--p${i}`, c]));

  const load = async (file: File | undefined) => {
    if (!file) return;
    const r = rendererRef.current;
    if (!r) return;
    setBusy(true);
    try {
      const bmp = await decodeImageFile(file);
      const info = { name: file.name, width: bmp.width, height: bmp.height };
      r.setImage(bmp);
      setImage(info);
      toast(`Image loaded into the object chamber · ${info.width}×${info.height}`, 'success');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not read the image', 'error');
    } finally {
      setBusy(false);
    }
  };

  const remove = () => {
    rendererRef.current?.setImage(null);
    setImage(null);
    toast('Image removed — GPU texture released');
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    void load(e.dataTransfer.files?.[0]);
  };

  return (
    <>
      <Section title="Image Source" icon={<Icon.Upload size={14} />}>
        <div
          className={`ks-drop${over ? ' is-over' : ''}${image ? ' has-image' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={onDrop}
          onClick={() => inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && inputRef.current?.click()}
        >
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPTED_IMAGE_TYPES.join(',')}
            hidden
            onChange={(e) => {
              void load(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <Icon.Upload size={20} />
          {busy ? (
            <span>Decoding…</span>
          ) : image ? (
            <>
              <strong className="ks-drop__name">{image.name}</strong>
              <span>
                {image.width}×{image.height} · click or drop to replace
              </span>
            </>
          ) : (
            <>
              <strong>Drop an image</strong>
              <span>JPG · PNG · WebP — it becomes raw material inside the mirrors</span>
            </>
          )}
        </div>
        {image && (
          <>
            <div className="ks-btn-row">
              <button type="button" className="ks-ghost-btn" onClick={() => inputRef.current?.click()}>
                <Icon.Image size={14} /> Replace
              </button>
              <button type="button" className="ks-ghost-btn" onClick={() => patch({ imageScale: 1, imageRotation: 0, imageOffsetX: 0, imageOffsetY: 0, imageOpacity: 1, imageBlur: 0 })}>
                <Icon.Reset size={14} /> Fit
              </button>
              <button type="button" className="ks-ghost-btn is-danger" onClick={remove}>
                <Icon.Trash size={14} /> Remove
              </button>
            </div>
            <ParamSlider k="imageOpacity" />
            <ParamSlider k="imageScale" />
            <ParamSlider k="imageRotation" />
            <ParamSlider k="imageOffsetX" />
            <ParamSlider k="imageOffsetY" />
            <ParamSlider k="imageBlur" />
          </>
        )}
      </Section>

      <Section title="Built-in Backplate" icon={<Icon.Layers size={14} />}>
        <div className="ks-bg-grid" style={vars}>
          {BACKGROUNDS.map((b) => (
            <button
              key={b.id}
              type="button"
              className={`ks-bg${bg === b.id ? ' is-active' : ''}`}
              onClick={() => set('background', b.id)}
              title={b.zh}
            >
              <span className="ks-bg__swatch" style={{ background: b.css }} />
              <span className="ks-bg__name">{b.name}</span>
            </button>
          ))}
        </div>
        <ParamSlider k="backgroundIntensity" />
      </Section>
    </>
  );
}
