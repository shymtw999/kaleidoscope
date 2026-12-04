import { memo, useCallback, useState, type ReactNode } from 'react';
import { DEFAULT_PARAMS, PARAM_META, formatParam } from '../engine/params';
import type { NumericParamKey } from '../engine/types';
import { useStudio } from '../state/store';
import { Icon } from './Icons';

/* ───────────────────────── Slider bound to a parameter ─────────────────── */

interface ParamSliderProps {
  k: NumericParamKey;
  label?: string;
  hint?: string;
  min?: number;
  max?: number;
  disabled?: boolean;
}

export const ParamSlider = memo(function ParamSlider({ k, label, hint, min, max, disabled }: ParamSliderProps) {
  const value = useStudio((s) => s.params[k] as number);
  const set = useStudio((s) => s.set);
  const meta = PARAM_META[k];
  const lo = min ?? meta.min;
  const hi = max ?? meta.max;
  const pct = Math.max(0, Math.min(1, (value - lo) / (hi - lo)));
  const zero = lo < 0 && hi > 0 ? (0 - lo) / (hi - lo) : 0;
  const fillL = Math.min(zero, pct);
  const fillW = Math.abs(pct - zero);

  const onChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const v = parseFloat(e.target.value);
      set(k, (meta.integer ? Math.round(v) : v) as never);
    },
    [k, meta.integer, set],
  );
  const reset = useCallback(() => set(k, DEFAULT_PARAMS[k] as never), [k, set]);

  return (
    <div className={`ks-slider${disabled ? ' is-disabled' : ''}`} title={hint}>
      <div className="ks-slider__head">
        <span className="ks-slider__label" onDoubleClick={reset} title="Double-click to reset">
          {label ?? meta.label}
        </span>
        <span className="ks-slider__value">{formatParam(k, value)}</span>
      </div>
      <div className="ks-slider__track">
        <div className="ks-slider__rail" />
        <div className="ks-slider__fill" style={{ left: `${fillL * 100}%`, width: `${fillW * 100}%` }} />
        <div className="ks-slider__thumb" style={{ left: `${pct * 100}%` }} />
        <input
          type="range"
          min={lo}
          max={hi}
          step={meta.step}
          value={value}
          onChange={onChange}
          disabled={disabled}
          aria-label={label ?? meta.label}
        />
      </div>
    </div>
  );
});

/* ───────────────────────── Segmented control ───────────────────────────── */

export function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  size = 'md',
}: {
  value: T;
  options: { value: T; label: ReactNode; title?: string }[];
  onChange: (v: T) => void;
  size?: 'sm' | 'md';
}) {
  return (
    <div className={`ks-seg ks-seg--${size}`} role="radiogroup">
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          className={o.value === value ? 'is-active' : ''}
          onClick={() => onChange(o.value)}
          title={o.title}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ───────────────────────── Collapsible section ─────────────────────────── */

export function Section({
  title,
  icon,
  children,
  defaultOpen = true,
  aside,
}: {
  title: string;
  icon?: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
  aside?: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className={`ks-section${open ? ' is-open' : ''}`}>
      <header className="ks-section__head">
        <button type="button" className="ks-section__toggle" onClick={() => setOpen(!open)} aria-expanded={open}>
          {icon && <span className="ks-section__icon">{icon}</span>}
          <span className="ks-section__title">{title}</span>
          <Icon.Chevron size={14} className="ks-section__chev" />
        </button>
        {aside && <div className="ks-section__aside">{aside}</div>}
      </header>
      {open && <div className="ks-section__body">{children}</div>}
    </section>
  );
}

/* ───────────────────────── Color input ─────────────────────────────────── */

export function ColorDot({ value, onChange, title }: { value: string; onChange: (v: string) => void; title?: string }) {
  return (
    <label className="ks-color" title={title ?? value} style={{ ['--c' as string]: value }}>
      <input type="color" value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

/* ───────────────────────── Icon button ─────────────────────────────────── */

export function IconButton({
  children,
  label,
  onClick,
  active,
  kbd,
  variant = 'ghost',
  disabled,
}: {
  children: ReactNode;
  label: string;
  onClick?: () => void;
  active?: boolean;
  kbd?: string;
  variant?: 'ghost' | 'accent' | 'plain';
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className={`ks-btn ks-btn--${variant}${active ? ' is-active' : ''}`}
      onClick={onClick}
      title={kbd ? `${label}  (${kbd})` : label}
      aria-label={label}
      disabled={disabled}
    >
      {children}
    </button>
  );
}

export function Tabs<T extends string>({
  value,
  tabs,
  onChange,
}: {
  value: T;
  tabs: { id: T; label: string; icon: ReactNode }[];
  onChange: (t: T) => void;
}) {
  return (
    <nav className="ks-tabs" role="tablist">
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          aria-selected={t.id === value}
          className={t.id === value ? 'is-active' : ''}
          onClick={() => onChange(t.id)}
        >
          {t.icon}
          <span>{t.label}</span>
        </button>
      ))}
    </nav>
  );
}
