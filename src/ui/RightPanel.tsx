import { useEffect, useRef, useState } from 'react';
import { useStudio, useParam } from '../state/store';
import { STRUCTURES } from '../engine/MirrorSystem';
import { MATERIALS, getMaterial } from '../engine/MaterialSystem';
import { LIGHT_PRESETS } from '../engine/ColorSystem';
import { rendererRef } from '../engine/rendererRef';
import type { LightMode, MirrorStructure } from '../engine/types';
import { ColorDot, ParamSlider, Section, Tabs } from './Controls';
import { Icon } from './Icons';

type RightTab = 'mirror' | 'material' | 'light' | 'motion';

export function RightPanel() {
  const [tab, setTab] = useState<RightTab>('mirror');
  return (
    <aside className="ks-panel ks-panel--right" aria-label="Optics and physics">
      <header className="ks-panel__head">
        <div className="ks-panel__title">
          <span className="ks-eyebrow">Optics</span>
          <span className="ks-panel__sub">光学与物理</span>
        </div>
      </header>
      <Tabs<RightTab>
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'mirror', label: 'Mirror', icon: <Icon.Mirror size={15} /> },
          { id: 'material', label: 'Material', icon: <Icon.Gem size={15} /> },
          { id: 'light', label: 'Light', icon: <Icon.Sun size={15} /> },
          { id: 'motion', label: 'Motion', icon: <Icon.Wave size={15} /> },
        ]}
      />
      <div className="ks-panel__body" key={tab}>
        {tab === 'mirror' && <MirrorTab />}
        {tab === 'material' && <MaterialTab />}
        {tab === 'light' && <LightTab />}
        {tab === 'motion' && <MotionTab />}
      </div>
    </aside>
  );
}

/* ───────────────────────────── Mirror ──────────────────────────────────── */

function StructureGlyph({ id, n }: { id: MirrorStructure; n: number }) {
  const s = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.2 } as const;
  if (id === 'radial') {
    const lines = Array.from({ length: n }, (_, i) => {
      const a = (i * Math.PI) / n + Math.PI / 2;
      return <line key={i} x1={20 - Math.cos(a) * 15} y1={20 - Math.sin(a) * 15} x2={20 + Math.cos(a) * 15} y2={20 + Math.sin(a) * 15} {...s} />;
    });
    return (
      <svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true">
        <circle cx="20" cy="20" r="15" {...s} opacity=".35" />
        {lines}
      </svg>
    );
  }
  const shapes: Record<string, string> = {
    triangle: '20,6 33,29 7,29',
    square: '8,8 32,8 32,32 8,32',
    right: '8,32 32,32 8,8',
    hemi: '10,33 24,33 10,7',
  };
  return (
    <svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true">
      <polygon points={shapes[id]} {...s} strokeWidth={1.6} />
      <polygon points={shapes[id]} {...s} opacity=".25" transform="translate(40 0) scale(-1 1)" />
    </svg>
  );
}

const MIRROR_CHIPS = [3, 4, 6, 8, 12];

function FalloffCurve() {
  const radius = useParam('falloffRadius');
  const curve = useParam('falloffCurve');
  const strength = useParam('falloffStrength');
  const edge = useParam('edgeAbsorption');
  const pts: string[] = [];
  for (let i = 0; i <= 40; i++) {
    const r = (i / 40) * 1.9;
    const fr = Math.min(1, r / radius);
    let f = 1 - strength * Math.pow(fr, curve);
    const t = Math.min(1, Math.max(0, (r - 0.55) / 0.9));
    f *= 1 - edge * t * t * (3 - 2 * t) * 0.85;
    pts.push(`${(i / 40) * 200},${58 - f * 50}`);
  }
  return (
    <svg className="ks-curve" viewBox="0 0 200 62" preserveAspectRatio="none" aria-label="Radial falloff curve">
      <defs>
        <linearGradient id="kfall" x1="0" x2="1">
          <stop offset="0" stopColor="#8ff5ff" />
          <stop offset=".6" stopColor="#b989ff" />
          <stop offset="1" stopColor="#ff6ad5" />
        </linearGradient>
      </defs>
      <line x1="0" y1="8" x2="200" y2="8" stroke="rgba(255,255,255,.06)" />
      <line x1="0" y1="58" x2="200" y2="58" stroke="rgba(255,255,255,.08)" />
      <polyline points={`0,58 ${pts.join(' ')} 200,58`} fill="url(#kfall)" opacity=".12" />
      <polyline points={pts.join(' ')} fill="none" stroke="url(#kfall)" strokeWidth="1.6" />
      <text x="2" y="60" fontSize="7" fill="rgba(255,255,255,.35)">centre</text>
      <text x="176" y="60" fontSize="7" fill="rgba(255,255,255,.35)">edge</text>
    </svg>
  );
}

function MirrorTab() {
  const structure = useParam('mirrorStructure');
  const count = useParam('mirrorCount');
  const set = useStudio((s) => s.set);
  const radial = structure === 'radial';
  const custom = !MIRROR_CHIPS.includes(count);

  return (
    <>
      <Section title="Mirror Structure" icon={<Icon.Mirror size={14} />}>
        <div className="ks-structs">
          {STRUCTURES.map((s) => (
            <button
              key={s.id}
              type="button"
              className={`ks-struct${structure === s.id ? ' is-active' : ''}`}
              onClick={() => set('mirrorStructure', s.id)}
              title={`${s.description} · ${s.zh}`}
            >
              <StructureGlyph id={s.id} n={s.id === 'radial' ? Math.min(count, 8) : 3} />
              <span>{s.name}</span>
            </button>
          ))}
        </div>
        {radial ? (
          <>
            <div className="ks-chips ks-chips--tight" role="radiogroup" aria-label="Mirror count">
              {MIRROR_CHIPS.map((n) => (
                <button key={n} type="button" className={`ks-chip${count === n ? ' is-active' : ''}`} onClick={() => set('mirrorCount', n)}>
                  {n} Mirrors
                </button>
              ))}
              <span className={`ks-chip ks-chip--static${custom ? ' is-active' : ''}`}>Custom</span>
            </div>
            <ParamSlider k="mirrorCount" label="Mirror Axes (Custom)" hint="N mirror planes → 2N reflected sectors" />
            <p className="ks-note">
              {count} mirror planes · {count * 2} reflected sectors · dihedral symmetry D<sub>{count}</sub>
            </p>
          </>
        ) : (
          <>
            <ParamSlider k="prismScale" hint="Size of the fundamental prism cell" />
            <p className="ks-note">{STRUCTURES.find((s) => s.id === structure)?.description} · infinite tessellation by repeated reflection</p>
          </>
        )}
      </Section>

      <Section title="Reflection" icon={<Icon.Layers size={14} />}>
        <ParamSlider k="reflectionStrength" hint="Mirror reflectivity: brightness of reflected images" />
        <ParamSlider k="reflectionDecay" hint="Extra light loss for each deeper bounce" />
        <ParamSlider k="reflectionBlur" hint="Blur accumulated per reflection" />
        <ParamSlider k="reflectionLayers" hint="Ghost images from the back surface of glass mirrors" />
        <ParamSlider k="layerSpread" />
      </Section>

      <Section title="Radial Falloff" icon={<Icon.Sun size={14} />}>
        <FalloffCurve />
        <ParamSlider k="falloffRadius" />
        <ParamSlider k="falloffCurve" hint="< 1 fades early · > 1 keeps a wide bright field" />
        <ParamSlider k="falloffStrength" />
        <ParamSlider k="edgeAbsorption" hint="Light absorbed by the tube wall at the rim" />
      </Section>

      <Section title="Lens & Post" icon={<Icon.Eye size={14} />} defaultOpen={false}>
        <ParamSlider k="zoom" />
        <ParamSlider k="chromaticAberration" />
        <ParamSlider k="glow" />
        <ParamSlider k="grain" />
      </Section>
    </>
  );
}

/* ───────────────────────────── Material ────────────────────────────────── */

function MaterialTab() {
  const material = useParam('material');
  const setMaterial = useStudio((s) => s.setMaterial);
  const def = getMaterial(material);
  const groups: ('Transparent' | 'Organic' | 'Special')[] = ['Transparent', 'Organic', 'Special'];
  return (
    <>
      <Section
        title="Material"
        icon={<Icon.Gem size={14} />}
        aside={
          <button type="button" className="ks-link" onClick={() => setMaterial(material)} title="Restore this material's default parameters">
            Defaults
          </button>
        }
      >
        <div className="ks-mat-current">
          <span className="ks-mat-current__swatch" style={{ background: `linear-gradient(135deg, ${def.swatch[0]}, ${def.swatch[1]})` }} />
          <div>
            <strong>{def.name}</strong>
            <span>{def.zh} · {def.category}</span>
          </div>
        </div>
        {groups.map((g) => (
          <div key={g} className="ks-mat-group">
            <span className="ks-mat-group__label">{g}</span>
            <div className="ks-mats">
              {MATERIALS.filter((m) => m.category === g).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`ks-mat${material === m.id ? ' is-active' : ''}`}
                  onClick={() => setMaterial(m.id)}
                  title={`${m.name} · ${m.zh}`}
                >
                  <span className="ks-mat__swatch" style={{ background: `radial-gradient(circle at 32% 28%, #fff8 0 8%, transparent 26%), linear-gradient(135deg, ${m.swatch[0]}, ${m.swatch[1]})` }} />
                  <span className="ks-mat__name">{m.name}</span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </Section>

      <Section title="Surface" icon={<Icon.Sparkle size={14} />}>
        <ParamSlider k="transparency" hint="How see-through the body is (independent from reflection/refraction)" />
        <ParamSlider k="opacity" hint="Overall coverage of the pieces layer" />
        <ParamSlider k="reflection" />
        <ParamSlider k="refraction" />
        <ParamSlider k="roughness" />
        <ParamSlider k="metallic" />
        <ParamSlider k="glossiness" />
        <ParamSlider k="emission" />
      </Section>
      <Section title="Effects" icon={<Icon.Sparkle size={14} />}>
        <ParamSlider k="iridescence" />
        <ParamSlider k="glitterDensity" />
        <ParamSlider k="glitterSize" />
        <ParamSlider k="textureScale" />
      </Section>
    </>
  );
}

/* ───────────────────────────── Light ───────────────────────────────────── */

const LIGHT_MODES: { id: LightMode; name: string; zh: string }[] = [
  { id: 'white', name: 'Pure White', zh: '纯白光' },
  { id: 'warm', name: 'Warm', zh: '暖光' },
  { id: 'black', name: 'Black', zh: '黑色无光' },
  { id: 'gray', name: 'Neutral Gray', zh: '中性灰' },
  { id: 'custom', name: 'Custom', zh: '自定义' },
];

function LightTab() {
  const mode = useParam('lightMode');
  const color = useParam('lightColor');
  const set = useStudio((s) => s.set);
  return (
    <>
      <Section title="Central Light" icon={<Icon.Sun size={14} />}>
        <div className="ks-lights">
          {LIGHT_MODES.map((m) => {
            const c = m.id === 'custom' ? color : LIGHT_PRESETS[m.id as keyof typeof LIGHT_PRESETS];
            return (
              <button
                key={m.id}
                type="button"
                className={`ks-light${mode === m.id ? ' is-active' : ''}`}
                onClick={() => set('lightMode', m.id)}
                title={m.zh}
              >
                <span className="ks-light__dot" style={{ background: m.id === 'custom' ? `conic-gradient(#ff6ad5, #ffd36b, #7cf3ff, #b678ff, #ff6ad5)` : c }} />
                <span>{m.name}</span>
              </button>
            );
          })}
        </div>
        {mode === 'custom' && (
          <div className="ks-row">
            <span className="ks-row__label">Light Color</span>
            <span className="ks-row__value">{color}</span>
            <ColorDot value={color} onChange={(v) => set('lightColor', v)} />
          </div>
        )}
        <p className="ks-note">A diffuse back-light behind the object chamber: it transmits through transparent pieces and tints the backplate — no hard centre spot.</p>
        <ParamSlider k="lightIntensity" />
        <ParamSlider k="lightSpread" />
        <ParamSlider k="lightSoftness" />
        <ParamSlider k="centerBrightness" />
      </Section>
      <Section title="Absorption" icon={<Icon.Eye size={14} />}>
        <ParamSlider k="vignette" />
        <ParamSlider k="absorption" hint="How much light the chamber & coloured bodies absorb (Beer–Lambert)" />
      </Section>
      <p className="ks-note ks-note--pad">Tip — move the pointer over the canvas to steer the key light: highlights, glitter and holographic shifts follow it.</p>
    </>
  );
}

/* ───────────────────────────── Motion ──────────────────────────────────── */

function Telemetry() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    let last = 0;
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick);
      if (t - last < 100) return;
      last = t;
      const r = rendererRef.current;
      const el = ref.current;
      if (!r || !el) return;
      const ph = r.physics;
      const w = (ph.tubeVel * 180) / Math.PI;
      const tumble = (((ph.content + ph.tube) * 180) / Math.PI) % 360;
      el.querySelector<HTMLElement>('[data-k=w]')!.textContent = `${w >= 0 ? '+' : ''}${w.toFixed(1)}°/s`;
      el.querySelector<HTMLElement>('[data-k=t]')!.textContent = `${tumble.toFixed(0)}°`;
      el.querySelector<HTMLElement>('[data-k=z]')!.textContent = `${ph.zoom.toFixed(2)}×`;
      const bar = el.querySelector<HTMLElement>('[data-k=bar]')!;
      bar.style.transform = `scaleX(${Math.min(1, Math.abs(w) / 120)})`;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <div className="ks-telemetry" ref={ref}>
      <div>
        <span>Angular velocity</span>
        <b data-k="w">0°/s</b>
      </div>
      <div>
        <span>Pile tilt</span>
        <b data-k="t">0°</b>
      </div>
      <div>
        <span>Zoom</span>
        <b data-k="z">1.00×</b>
      </div>
      <i className="ks-telemetry__bar">
        <i data-k="bar" />
      </i>
    </div>
  );
}

function MotionTab() {
  return (
    <>
      <Section title="Live Physics" icon={<Icon.Wave size={14} />}>
        <Telemetry />
      </Section>
      <Section title="Rotation" icon={<Icon.Reset size={14} />}>
        <ParamSlider k="rotationSpeed" label="Rotation Speed (°/s)" hint="Auto-rotation of the mirror tube" />
        <ParamSlider k="inertia" hint="How long the tube keeps spinning after you let go" />
        <ParamSlider k="damping" hint="Friction slowing the tube down" />
        <ParamSlider k="gravity" hint="Pulls the loose pieces to the bottom: they tumble as the tube turns" />
      </Section>
      <Section title="Liquid" icon={<Icon.Wave size={14} />}>
        <ParamSlider k="flowSpeed" />
        <ParamSlider k="fluidity" hint="Amplitude of the liquid deformation & drift" />
        <ParamSlider k="viscosity" hint="Thick liquids move slowly, smear and settle quickly" />
        <ParamSlider k="waveAmplitude" />
        <ParamSlider k="distortion" hint="Radially-symmetric lens breathing & twist" />
        <ParamSlider k="randomness" />
      </Section>
    </>
  );
}
