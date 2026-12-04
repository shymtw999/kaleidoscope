import { memo, useEffect, useMemo, useState } from 'react';
import data from 'virtual:repo-data';
import type { Commit, CommitPatch, FilePatch } from './types';
import { commitUrl, fullTime, highlight, langMeta, relTime, type Route } from './util';
import { CommitIcon } from './RepoApp';

const LANG_OF = new Map(data.files.map((f) => [f.path, f.lang]));
const langFor = (p: string) => LANG_OF.get(p) ?? (p.split('.').pop() === 'ts' ? 'typescript' : 'text');

export function CommitsTab({ route, go }: { route: Extract<Route, { tab: 'commits' }>; go: (r: Route) => void }) {
  const [q, setQ] = useState('');
  const selected = data.commits.find((c) => c.hash === route.hash || c.short === route.hash) ?? data.commits[0];
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return data.commits;
    return data.commits.filter((c) => `${c.subject} ${c.body} ${c.author} ${c.hash} ${c.files.map((f) => f.path).join(' ')}`.toLowerCase().includes(s));
  }, [q]);
  const maxChurn = Math.max(1, ...data.commits.map((c) => c.add + c.del));

  if (!selected) return <p className="rp-pad rp-muted">This repository has no commits yet.</p>;

  return (
    <div className="rp-commits">
      <aside className="rp-timeline">
        <div className="rp-tree__search">
          <CommitIcon />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search commits, files, authors…" aria-label="Search commits" />
        </div>
        <ol>
          {list.map((c, i) => (
            <li key={c.hash}>
              <button type="button" className={`rp-citem${c.hash === selected.hash ? ' is-selected' : ''}`} onClick={() => go({ tab: 'commits', hash: c.hash })}>
                <span className="rp-citem__rail" aria-hidden="true">
                  <i className={i === 0 && !q ? 'is-head' : ''} />
                </span>
                <span className="rp-citem__main">
                  <span className="rp-citem__subject">{c.subject}</span>
                  <span className="rp-citem__meta">
                    <code>{c.short}</code> {c.author} · {relTime(c.date)}
                    {i === 0 && !q && <em className="rp-tag">HEAD</em>}
                    {c.parents.length === 0 && <em className="rp-tag rp-tag--root">root</em>}
                  </span>
                  <span className="rp-churn" title={`+${c.add} −${c.del} in ${c.files.length} files`}>
                    <i className="add" style={{ width: `${(c.add / maxChurn) * 100}%` }} />
                    <i className="del" style={{ width: `${(c.del / maxChurn) * 100}%` }} />
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      </aside>
      <CommitDetail key={selected.hash} commit={selected} go={go} />
    </div>
  );
}

function CommitDetail({ commit, go }: { commit: Commit; go: (r: Route) => void }) {
  const [patch, setPatch] = useState<CommitPatch | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const idx = data.commits.findIndex((c) => c.hash === commit.hash);

  useEffect(() => {
    let live = true;
    fetch(commitUrl(commit.hash))
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((p: CommitPatch) => {
        if (!live) return;
        setPatch(p);
        // Expand small diffs automatically; huge ones (e.g. the initial import) start collapsed.
        let budget = 600;
        const auto = new Set<string>();
        for (const f of p.files) {
          if (!f.binary && f.lines.length <= budget) {
            auto.add(f.path);
            budget -= f.lines.length;
          }
        }
        setOpen(auto);
      })
      .catch((e) => live && setError(String(e)));
    return () => {
      live = false;
    };
  }, [commit.hash]);

  const maxFile = Math.max(1, ...commit.files.map((f) => (f.add ?? 0) + (f.del ?? 0)));
  const toggle = (p: string) =>
    setOpen((s) => {
      const n = new Set(s);
      if (n.has(p)) n.delete(p);
      else n.add(p);
      return n;
    });

  return (
    <section className="rp-pane rp-cdetail">
      <header className="rp-cdetail__head">
        <div className="rp-cdetail__nav">
          <button type="button" className="rp-btn rp-btn--sm" disabled={idx >= data.commits.length - 1} onClick={() => go({ tab: 'commits', hash: data.commits[idx + 1].hash })}>
            ← Older
          </button>
          <button type="button" className="rp-btn rp-btn--sm" disabled={idx <= 0} onClick={() => go({ tab: 'commits', hash: data.commits[idx - 1].hash })}>
            Newer →
          </button>
        </div>
        <h2>{commit.subject}</h2>
        {commit.body && <pre className="rp-cdetail__body">{commit.body}</pre>}
        <div className="rp-cdetail__meta">
          <span className="rp-avatar">{commit.author.slice(0, 1).toUpperCase()}</span>
          <b>{commit.author}</b>
          <span className="rp-muted" title={fullTime(commit.date)}>
            committed {relTime(commit.date)}
          </span>
          <span className="rp-grow" />
          <code className="rp-hash" title="Click to copy" onClick={() => navigator.clipboard?.writeText(commit.hash)}>
            {commit.hash}
          </code>
        </div>
        <div className="rp-cdetail__stats">
          <span>
            <b>{commit.files.length}</b> files changed
          </span>
          <span className="rp-add">+{commit.add.toLocaleString()}</span>
          <span className="rp-del">−{commit.del.toLocaleString()}</span>
          {commit.parents[0] && (
            <button type="button" className="rp-link" onClick={() => go({ tab: 'commits', hash: commit.parents[0] })}>
              parent {commit.parents[0].slice(0, 7)}
            </button>
          )}
          <span className="rp-grow" />
          <button type="button" className="rp-link" onClick={() => setOpen(new Set(patch?.files.filter((f) => !f.binary).map((f) => f.path)))}>
            Expand all
          </button>
          <button type="button" className="rp-link" onClick={() => setOpen(new Set())}>
            Collapse all
          </button>
        </div>
      </header>

      <div className="rp-cfiles">
        {commit.files.map((f) => (
          <button key={f.path} type="button" className="rp-cfile" onClick={() => {
            setOpen((s) => new Set(s).add(f.path));
            document.getElementById(`diff-${f.path}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }}>
            <i className="rp-dot" style={{ background: langMeta(langFor(f.path)).color }} />
            <span className="rp-cfile__path">{f.path}</span>
            {f.add == null ? (
              <span className="rp-muted">binary</span>
            ) : (
              <>
                <span className="rp-add">+{f.add}</span>
                <span className="rp-del">−{f.del}</span>
              </>
            )}
            <span className="rp-minibar">
              <i className="add" style={{ width: `${((f.add ?? 0) / maxFile) * 100}%` }} />
              <i className="del" style={{ width: `${((f.del ?? 0) / maxFile) * 100}%` }} />
            </span>
          </button>
        ))}
      </div>

      <div className="rp-diffs">
        {error && <p className="rp-pad rp-muted">Could not load diff: {error}</p>}
        {!patch && !error && <div className="rp-skeleton" />}
        {patch?.files.map((f) => (
          <DiffFile key={f.path} f={f} open={open.has(f.path)} toggle={() => toggle(f.path)} go={go} />
        ))}
      </div>
    </section>
  );
}

const DiffFile = memo(function DiffFile({ f, open, toggle, go }: { f: FilePatch; open: boolean; toggle: () => void; go: (r: Route) => void }) {
  const lang = langFor(f.path);
  const tracked = LANG_OF.has(f.path);
  return (
    <div className="rp-diff" id={`diff-${f.path}`}>
      <header>
        <button type="button" className="rp-diff__toggle" onClick={toggle} aria-expanded={open}>
          <svg className={`rp-chev${open ? ' is-open' : ''}`} width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
            <path d="M3 2l4 3-4 3" fill="none" stroke="currentColor" strokeWidth="1.4" />
          </svg>
          <span className={`rp-status rp-status--${f.status}`}>{f.status}</span>
          <span className="rp-diff__path">{f.path}</span>
        </button>
        <span className="rp-grow" />
        {f.binary ? <span className="rp-muted">binary</span> : <span className="rp-muted">{f.lines.filter((l) => l.t !== '@').length} lines</span>}
        {tracked && (
          <button type="button" className="rp-btn rp-btn--sm" onClick={() => go({ tab: 'code', path: f.path })}>
            View file
          </button>
        )}
      </header>
      {open && !f.binary && <DiffBody f={f} lang={lang} />}
      {open && f.binary && <p className="rp-pad rp-muted">Binary file changed.</p>}
    </div>
  );
});

function DiffBody({ f, lang }: { f: FilePatch; lang: string }) {
  const rows = useMemo(
    () =>
      f.lines.map((l) => ({
        ...l,
        html: l.t === '@' ? l.s.replace(/&/g, '&amp;').replace(/</g, '&lt;') : highlight(l.s, lang),
      })),
    [f, lang],
  );
  return (
    <div className="rp-diff__body">
      <table>
        <tbody>
          {rows.map((r, i) =>
            r.t === '@' ? (
              <tr key={i} className="hunk">
                <td colSpan={3} dangerouslySetInnerHTML={{ __html: r.html }} />
              </tr>
            ) : (
              <tr key={i} className={r.t === '+' ? 'add' : r.t === '-' ? 'del' : ''}>
                <td className="ln">{r.a ?? ''}</td>
                <td className="ln">{r.b ?? ''}</td>
                <td className="code">
                  <span className="sign">{r.t === ' ' ? ' ' : r.t === '+' ? '+' : '−'}</span>
                  <code className="hljs" dangerouslySetInnerHTML={{ __html: r.html || ' ' }} />
                </td>
              </tr>
            ),
          )}
        </tbody>
      </table>
      {f.truncated && <p className="rp-pad rp-muted">Diff truncated — open the file to see everything.</p>}
    </div>
  );
}
