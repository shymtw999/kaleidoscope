import { useMemo, useState } from 'react';
import data from 'virtual:repo-data';
import type { RepoFile } from './types';
import { formatBytes, fullTime, langMeta, relTime, type Route } from './util';

interface Rect { x: number; y: number; w: number; h: number }

/** Squarified treemap (Bruls et al.) — returns one rect per value, same order. */
function squarify(values: number[], rect: Rect): Rect[] {
  const total = values.reduce((a, b) => a + b, 0) || 1;
  const scale = (rect.w * rect.h) / total;
  const areas = values.map((v) => v * scale);
  const out: Rect[] = [];
  let r = { ...rect };
  let row: number[] = [];
  const worst = (rw: number[], s: number) => {
    const sum = rw.reduce((a, b) => a + b, 0);
    const mx = Math.max(...rw), mn = Math.min(...rw);
    return Math.max((s * s * mx) / (sum * sum), (sum * sum) / (s * s * mn));
  };
  const layout = (rw: number[]) => {
    const sum = rw.reduce((a, b) => a + b, 0);
    if (r.w >= r.h) {
      const cw = sum / r.h;
      let y = r.y;
      for (const a of rw) { out.push({ x: r.x, y, w: cw, h: a / cw }); y += a / cw; }
      r = { x: r.x + cw, y: r.y, w: r.w - cw, h: r.h };
    } else {
      const rh = sum / r.w;
      let x = r.x;
      for (const a of rw) { out.push({ x, y: r.y, w: a / rh, h: rh }); x += a / rh; }
      r = { x: r.x, y: r.y + rh, w: r.w, h: r.h - rh };
    }
  };
  for (const a of areas) {
    const side = Math.min(r.w, r.h);
    if (!row.length || worst([...row, a], side) <= worst(row, side)) row.push(a);
    else { layout(row); row = [a]; }
  }
  if (row.length) layout(row);
  return out;
}

const W = 1000, H = 520;

export function InsightsTab({ go }: { go: (r: Route) => void }) {
  const text = data.files.filter((f) => f.lines != null);
  const totalLines = text.reduce((s, f) => s + (f.lines ?? 0), 0);
  const authors = new Set(data.commits.map((c) => c.author));
  const first = data.commits[data.commits.length - 1];
  const head = data.commits[0];

  const langs = useMemo(() => {
    const m = new Map<string, { lines: number; files: number }>();
    for (const f of text) {
      if (f.path === 'package-lock.json') continue;
      const e = m.get(f.lang) ?? { lines: 0, files: 0 };
      e.lines += f.lines ?? 0;
      e.files++;
      m.set(f.lang, e);
    }
    return [...m.entries()].sort((a, b) => b[1].lines - a[1].lines);
  }, [text]);
  const langTotal = langs.reduce((s, [, v]) => s + v.lines, 0) || 1;

  return (
    <div className="rp-insights">
      <div className="rp-cards">
        <Stat label="Commits" value={data.commits.length} sub={head ? `latest ${relTime(head.date)}` : ''} onClick={() => go({ tab: 'commits' })} />
        <Stat label="Files" value={data.files.length} sub={formatBytes(data.files.reduce((s, f) => s + f.size, 0))} onClick={() => go({ tab: 'code' })} />
        <Stat label="Lines of code" value={totalLines.toLocaleString()} sub="text files at HEAD" />
        <Stat label="Contributors" value={authors.size} sub={[...authors].join(', ')} />
        <Stat label="Branch" value={data.branch} sub={head ? `HEAD ${head.short}` : ''} />
        <Stat label="Since" value={first ? new Date(first.date).toLocaleDateString() : '—'} sub={first ? fullTime(first.date) : ''} />
      </div>

      <section className="rp-card">
        <h3>Languages <span>by lines (excluding lockfile)</span></h3>
        <div className="rp-langbar">
          {langs.map(([l, v]) => (
            <i key={l} style={{ width: `${(v.lines / langTotal) * 100}%`, background: langMeta(l).color }} title={`${langMeta(l).name}: ${v.lines} lines`} />
          ))}
        </div>
        <div className="rp-legend">
          {langs.map(([l, v]) => (
            <span key={l}>
              <i style={{ background: langMeta(l).color }} />
              <b>{langMeta(l).name}</b> {((v.lines / langTotal) * 100).toFixed(1)}%
              <em>
                {v.lines.toLocaleString()} lines · {v.files} files
              </em>
            </span>
          ))}
        </div>
      </section>

      <Treemap files={text.filter((f) => f.path !== 'package-lock.json')} go={go} />

      <Architecture go={go} />

      <Activity go={go} />
    </div>
  );
}

function Stat({ label, value, sub, onClick }: { label: string; value: string | number; sub?: string; onClick?: () => void }) {
  const C = onClick ? 'button' : 'div';
  return (
    <C className={`rp-stat${onClick ? ' is-link' : ''}`} onClick={onClick} type={onClick ? 'button' : undefined}>
      <span>{label}</span>
      <b>{value}</b>
      {sub && <em title={sub}>{sub}</em>}
    </C>
  );
}

function Treemap({ files, go }: { files: RepoFile[]; go: (r: Route) => void }) {
  const [hover, setHover] = useState<RepoFile | null>(null);
  const groups = useMemo(() => {
    const m = new Map<string, RepoFile[]>();
    for (const f of files) {
      const dir = f.path.includes('/') ? f.path.split('/').slice(0, -1).join('/') : '(root)';
      if (!m.has(dir)) m.set(dir, []);
      m.get(dir)!.push(f);
    }
    const g = [...m.entries()].map(([dir, fs]) => ({ dir, files: fs.sort((a, b) => (b.lines ?? 0) - (a.lines ?? 0)), lines: fs.reduce((s, f) => s + Math.max(1, f.lines ?? 0), 0) }));
    g.sort((a, b) => b.lines - a.lines);
    const rects = squarify(g.map((x) => x.lines), { x: 0, y: 0, w: W, h: H });
    return g.map((x, i) => {
      const R = rects[i];
      const pad = { x: R.x + 2, y: R.y + 18, w: Math.max(1, R.w - 4), h: Math.max(1, R.h - 20) };
      const inner = squarify(x.files.map((f) => Math.max(1, f.lines ?? 0)), pad);
      return { ...x, rect: R, inner };
    });
  }, [files]);
  const pct = (r: Rect) => ({ left: `${(r.x / W) * 100}%`, top: `${(r.y / H) * 100}%`, width: `${(r.w / W) * 100}%`, height: `${(r.h / H) * 100}%` });

  return (
    <section className="rp-card">
      <h3>
        Codebase map <span>area = lines · colour = language · click to open</span>
      </h3>
      <div className="rp-treemap" onMouseLeave={() => setHover(null)}>
        {groups.map((g) => (
          <div key={g.dir} className="rp-tm-group" style={pct(g.rect)}>
            <span className="rp-tm-label">{g.dir}</span>
          </div>
        ))}
        {groups.flatMap((g) =>
          g.files.map((f, i) => {
            const r = g.inner[i];
            const big = r.w > 70 && r.h > 26;
            return (
              <button
                key={f.path}
                type="button"
                className={`rp-tm-cell${hover?.path === f.path ? ' is-hover' : ''}`}
                style={{ ...pct(r), ['--c' as string]: langMeta(f.lang).color }}
                onMouseEnter={() => setHover(f)}
                onFocus={() => setHover(f)}
                onClick={() => go({ tab: 'code', path: f.path })}
                aria-label={`${f.path}, ${f.lines} lines`}
              >
                {big && (
                  <>
                    <b>{f.path.split('/').pop()}</b>
                    <em>{f.lines}</em>
                  </>
                )}
              </button>
            );
          }),
        )}
      </div>
      <div className="rp-tm-info">
        {hover ? (
          <>
            <i className="rp-dot" style={{ background: langMeta(hover.lang).color }} />
            <b>{hover.path}</b> · {hover.lines} lines · {formatBytes(hover.size)}
            {hover.doc && <span className="rp-tm-doc">— {hover.doc.split('\n')[0]}</span>}
          </>
        ) : (
          <span className="rp-muted">Hover a block to inspect a file.</span>
        )}
      </div>
    </section>
  );
}

const PIPELINE = [
  { file: 'src/engine/shaders/flow.frag', title: 'Flow', desc: 'Source-space fluid: advection, viscosity, pointer splats' },
  { file: 'src/engine/shaders/background.frag', title: 'Backplate', desc: 'Backgrounds, central back-light, uploaded image' },
  { file: 'src/engine/shaders/source.frag', title: 'Object chamber', desc: 'SDF pieces × 23 materials, mirror-aware culling' },
  { file: 'src/engine/shaders/kaleido.frag', title: 'Mirror fold', desc: 'Reflection groups, bounce attenuation, falloff, grade' },
  { file: 'src/engine/shaders/final.frag', title: 'Composite', desc: 'Cross-fade, vignette, grain → screen' },
];

function Architecture({ go }: { go: (r: Route) => void }) {
  const modules = data.files.filter((f) => /^src\/engine\/[^/]+\.ts$/.test(f.path)).sort((a, b) => (b.lines ?? 0) - (a.lines ?? 0));
  const firstPara = (d?: string) => {
    const s = (d ?? '').split(/\n\s*\n/)[0].replace(/\s+/g, ' ').trim();
    return s.length <= 180 ? s : s.slice(0, s.lastIndexOf(' ', 178)) + '…';
  };
  return (
    <section className="rp-card">
      <h3>
        Architecture <span>GPU frame pipeline & engine modules — click to open source</span>
      </h3>
      <div className="rp-pipeline">
        {PIPELINE.map((p, i) => (
          <div key={p.file} className="rp-pipe-step">
            <button type="button" onClick={() => go({ tab: 'code', path: p.file })}>
              <em>{i + 1}</em>
              <b>{p.title}</b>
              <span>{p.desc}</span>
              <code>{p.file.split('/').pop()}</code>
            </button>
            {i < PIPELINE.length - 1 && <i className="rp-pipe-arrow" aria-hidden="true" />}
          </div>
        ))}
      </div>
      <div className="rp-modules">
        {modules.map((m) => (
          <button key={m.path} type="button" className="rp-module" onClick={() => go({ tab: 'code', path: m.path })}>
            <header>
              <b>{m.path.split('/').pop()!.replace('.ts', '')}</b>
              <em>{m.lines} lines</em>
            </header>
            <p>{firstPara(m.doc) || 'Engine module.'}</p>
          </button>
        ))}
      </div>
    </section>
  );
}

function Activity({ go }: { go: (r: Route) => void }) {
  const commits = [...data.commits].reverse();
  const max = Math.max(1, ...commits.map((c) => Math.max(c.add, c.del)));
  return (
    <section className="rp-card">
      <h3>
        Commit activity <span>additions / deletions per commit, oldest → newest</span>
      </h3>
      <div className="rp-activity">
        {commits.map((c) => (
          <button key={c.hash} type="button" className="rp-act" onClick={() => go({ tab: 'commits', hash: c.hash })} title={`${c.short} · ${c.subject}\n+${c.add} −${c.del}`}>
            <span className="rp-act__bars">
              <i className="add" style={{ height: `${Math.sqrt(c.add / max) * 100}%` }} />
              <i className="del" style={{ height: `${Math.sqrt(c.del / max) * 100}%` }} />
            </span>
            <code>{c.short}</code>
            <span className="rp-act__msg">{c.subject}</span>
            <em>
              <span className="rp-add">+{c.add}</span> <span className="rp-del">−{c.del}</span>
            </em>
          </button>
        ))}
      </div>
    </section>
  );
}
