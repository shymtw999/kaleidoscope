import { useEffect, useMemo, useRef, useState } from 'react';
import data from 'virtual:repo-data';
import type { RepoFile } from './types';
import { fileUrl, formatBytes, highlight, langMeta, relTime, renderMarkdown, type Route } from './util';
import { Icon } from '../ui/Icons';

interface TreeNode {
  name: string;
  path: string;
  dirs: Map<string, TreeNode>;
  files: RepoFile[];
}

const FILE_SET = new Set(data.files.map((f) => f.path));
const FILE_MAP = new Map(data.files.map((f) => [f.path, f]));
const COMMIT_MAP = new Map(data.commits.map((c) => [c.hash, c]));

function buildTree(files: RepoFile[]): TreeNode {
  const root: TreeNode = { name: '', path: '', dirs: new Map(), files: [] };
  for (const f of files) {
    const parts = f.path.split('/');
    let n = root;
    for (let i = 0; i < parts.length - 1; i++) {
      const p = parts.slice(0, i + 1).join('/');
      if (!n.dirs.has(parts[i])) n.dirs.set(parts[i], { name: parts[i], path: p, dirs: new Map(), files: [] });
      n = n.dirs.get(parts[i])!;
    }
    n.files.push(f);
  }
  return root;
}
const TREE = buildTree(data.files);

function findDir(path: string): TreeNode | null {
  if (!path) return TREE;
  let n: TreeNode | undefined = TREE;
  for (const part of path.split('/')) {
    n = n?.dirs.get(part);
    if (!n) return null;
  }
  return n ?? null;
}

function dirStats(n: TreeNode): { files: number; lines: number; last?: string } {
  let files = n.files.length;
  let lines = n.files.reduce((s, f) => s + (f.lines ?? 0), 0);
  const hashes = n.files.map((f) => f.lastCommit).filter(Boolean) as string[];
  for (const d of n.dirs.values()) {
    const s = dirStats(d);
    files += s.files;
    lines += s.lines;
    if (s.last) hashes.push(s.last);
  }
  const last = hashes.sort((a, b) => +new Date(COMMIT_MAP.get(b)!.date) - +new Date(COMMIT_MAP.get(a)!.date))[0];
  return { files, lines, last };
}

const textCache = new Map<string, Promise<string>>();
function loadText(path: string): Promise<string> {
  let p = textCache.get(path);
  if (!p) {
    p = fetch(fileUrl(path)).then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.text();
    });
    textCache.set(path, p);
  }
  return p;
}

export function CodeTab({ route, go }: { route: Extract<Route, { tab: 'code' }>; go: (r: Route) => void }) {
  const path = route.path ?? '';
  const isFile = FILE_SET.has(path);
  const dirPath = isFile ? path.split('/').slice(0, -1).join('/') : findDir(path) ? path : '';
  return (
    <div className="rp-code">
      <FileTree selected={path} openDir={dirPath} go={go} />
      <section className="rp-pane">
        <Breadcrumb path={isFile || findDir(path) ? path : ''} go={go} />
        {isFile ? <FileViewer file={FILE_MAP.get(path)!} line={route.line} go={go} /> : <DirView dir={findDir(path) ?? TREE} go={go} />}
      </section>
    </div>
  );
}

/* ───────────────────────────── tree ───────────────────────────── */

function FileTree({ selected, openDir, go }: { selected: string; openDir: string; go: (r: Route) => void }) {
  const [open, setOpen] = useState<Set<string>>(() => new Set(['src', 'src/engine', 'src/engine/shaders', 'src/ui', 'src/repo']));
  const [q, setQ] = useState('');
  useEffect(() => {
    if (!openDir) return;
    setOpen((s) => {
      const next = new Set(s);
      const parts = openDir.split('/');
      for (let i = 1; i <= parts.length; i++) next.add(parts.slice(0, i).join('/'));
      return next;
    });
  }, [openDir]);

  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return null;
    return data.files
      .map((f) => ({ f, score: fuzzy(f.path.toLowerCase(), s) }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 60)
      .map((x) => x.f);
  }, [q]);

  const toggle = (p: string) =>
    setOpen((s) => {
      const n = new Set(s);
      if (n.has(p)) n.delete(p);
      else n.add(p);
      return n;
    });

  return (
    <aside className="rp-tree">
      <div className="rp-tree__search">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <circle cx="11" cy="11" r="6.5" />
          <path d="m20 20-4.2-4.2" />
        </svg>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Go to file…"
          aria-label="Filter files"
          onKeyDown={(e) => {
            if (e.key === 'Enter' && results?.[0]) {
              go({ tab: 'code', path: results[0].path });
              setQ('');
            }
            if (e.key === 'Escape') setQ('');
          }}
        />
        <kbd>/</kbd>
      </div>
      <div className="rp-tree__body">
        {results ? (
          results.length ? (
            results.map((f) => (
              <button key={f.path} type="button" className={`rp-node rp-node--result${selected === f.path ? ' is-selected' : ''}`} onClick={() => go({ tab: 'code', path: f.path })}>
                <Dot lang={f.lang} />
                <span className="rp-node__name">{f.path.split('/').pop()}</span>
                <span className="rp-node__dir">{f.path.split('/').slice(0, -1).join('/')}</span>
              </button>
            ))
          ) : (
            <p className="rp-muted rp-pad">No file matches “{q}”.</p>
          )
        ) : (
          <TreeLevel node={TREE} depth={0} open={open} toggle={toggle} selected={selected} go={go} />
        )}
      </div>
      <footer className="rp-tree__foot">
        {data.files.length} files · {formatBytes(data.files.reduce((s, f) => s + f.size, 0))}
      </footer>
    </aside>
  );
}

function fuzzy(text: string, q: string): number {
  if (text.includes(q)) return 100 - text.length * 0.1 + (text.endsWith(q) ? 20 : 0) + (text.split('/').pop()!.includes(q) ? 30 : 0);
  let i = 0;
  for (const ch of text) if (ch === q[i]) i++;
  return i === q.length ? 10 - text.length * 0.05 : 0;
}

function TreeLevel({ node, depth, open, toggle, selected, go }: { node: TreeNode; depth: number; open: Set<string>; toggle: (p: string) => void; selected: string; go: (r: Route) => void }) {
  const dirs = [...node.dirs.values()].sort((a, b) => a.name.localeCompare(b.name));
  const files = [...node.files].sort((a, b) => a.path.localeCompare(b.path));
  return (
    <>
      {dirs.map((d) => {
        const isOpen = open.has(d.path);
        return (
          <div key={d.path}>
            <button
              type="button"
              className={`rp-node rp-node--dir${selected === d.path ? ' is-selected' : ''}`}
              style={{ paddingLeft: 10 + depth * 14 }}
              onClick={() => {
                toggle(d.path);
              }}
              onDoubleClick={() => go({ tab: 'code', path: d.path })}
              aria-expanded={isOpen}
              title="Click to expand · double-click to open folder"
            >
              <svg className={`rp-chev${isOpen ? ' is-open' : ''}`} width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
                <path d="M3 2l4 3-4 3" fill="none" stroke="currentColor" strokeWidth="1.4" />
              </svg>
              <FolderIcon open={isOpen} />
              <span className="rp-node__name">{d.name}</span>
            </button>
            {isOpen && <TreeLevel node={d} depth={depth + 1} open={open} toggle={toggle} selected={selected} go={go} />}
          </div>
        );
      })}
      {files.map((f) => (
        <button
          key={f.path}
          type="button"
          className={`rp-node${selected === f.path ? ' is-selected' : ''}`}
          style={{ paddingLeft: 24 + depth * 14 }}
          onClick={() => go({ tab: 'code', path: f.path })}
          title={`${f.path} · ${f.lines != null ? f.lines + ' lines · ' : ''}${formatBytes(f.size)}`}
        >
          <Dot lang={f.lang} />
          <span className="rp-node__name">{f.path.split('/').pop()}</span>
        </button>
      ))}
    </>
  );
}

function Dot({ lang }: { lang: string }) {
  return <i className="rp-dot" style={{ background: langMeta(lang).color }} />;
}

function FolderIcon({ open }: { open: boolean }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" className="rp-folder">
      {open ? <path d="M3 7.5V18a1.5 1.5 0 0 0 1.5 1.5h13.2a1.5 1.5 0 0 0 1.4-1l2.4-6.5a1 1 0 0 0-.9-1.4H7.4a1.5 1.5 0 0 0-1.4 1L3 19M3 7.5A1.5 1.5 0 0 1 4.5 6h4l2 2h6a1.5 1.5 0 0 1 1.5 1.5V11" /> : <path d="M3 6.5A1.5 1.5 0 0 1 4.5 5h4.2l2 2.2h8.8A1.5 1.5 0 0 1 21 8.7v9.8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5Z" />}
    </svg>
  );
}

/* ───────────────────────────── breadcrumb ───────────────────────────── */

function Breadcrumb({ path, go }: { path: string; go: (r: Route) => void }) {
  const parts = path ? path.split('/') : [];
  return (
    <div className="rp-crumbs">
      <button type="button" onClick={() => go({ tab: 'code' })}>
        万华镜
      </button>
      {parts.map((p, i) => {
        const sub = parts.slice(0, i + 1).join('/');
        return (
          <span key={sub}>
            <i>/</i>
            {i === parts.length - 1 ? (
              <b>{p}</b>
            ) : (
              <button type="button" onClick={() => go({ tab: 'code', path: sub })}>
                {p}
              </button>
            )}
          </span>
        );
      })}
    </div>
  );
}

/* ───────────────────────────── directory view ───────────────────────────── */

function DirView({ dir, go }: { dir: TreeNode; go: (r: Route) => void }) {
  const head = data.commits[0];
  const entries = [
    ...[...dir.dirs.values()].sort((a, b) => a.name.localeCompare(b.name)).map((d) => ({ kind: 'dir' as const, name: d.name, path: d.path, stats: dirStats(d) })),
    ...[...dir.files].sort((a, b) => a.path.localeCompare(b.path)).map((f) => ({ kind: 'file' as const, name: f.path.split('/').pop()!, path: f.path, file: f })),
  ];
  const readme = dir.files.find((f) => /^readme\.md$/i.test(f.path.split('/').pop()!));
  return (
    <div className="rp-dir">
      {head && !dir.path && (
        <div className="rp-lastcommit">
          <span className="rp-avatar">{head.author.slice(0, 1).toUpperCase()}</span>
          <b>{head.author}</b>
          <button type="button" className="rp-link" onClick={() => go({ tab: 'commits', hash: head.hash })}>
            {head.subject}
          </button>
          <span className="rp-grow" />
          <code>{head.short}</code>
          <span className="rp-muted">{relTime(head.date)}</span>
          <button type="button" className="rp-chip" onClick={() => go({ tab: 'commits' })}>
            {data.commits.length} commits
          </button>
        </div>
      )}
      <div className="rp-table" role="table">
        {dir.path && (
          <button type="button" className="rp-row" onClick={() => go({ tab: 'code', path: dir.path.split('/').slice(0, -1).join('/') })}>
            <span className="rp-row__name rp-muted">..</span>
          </button>
        )}
        {entries.map((e) => {
          const hash = e.kind === 'dir' ? e.stats.last : e.file.lastCommit;
          const c = hash ? COMMIT_MAP.get(hash) : undefined;
          return (
            <button key={e.path} type="button" className="rp-row" onClick={() => go({ tab: 'code', path: e.path })}>
              <span className="rp-row__name">
                {e.kind === 'dir' ? <FolderIcon open={false} /> : <Dot lang={e.file.lang} />}
                {e.name}
              </span>
              <span className="rp-row__msg">{c?.subject ?? ''}</span>
              <span className="rp-row__meta">
                {e.kind === 'dir' ? `${e.stats.files} files` : e.file.lines != null ? `${e.file.lines} lines` : formatBytes(e.file.size)}
              </span>
              <span className="rp-row__time">{c ? relTime(c.date) : ''}</span>
            </button>
          );
        })}
      </div>
      {readme && (
        <article className="rp-readme">
          <header>
            <Icon.Bookmark size={14} /> {readme.path.split('/').pop()}
          </header>
          <Markdown path={readme.path} />
        </article>
      )}
    </div>
  );
}

function Markdown({ path }: { path: string }) {
  const [html, setHtml] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    loadText(path).then((t) => live && setHtml(renderMarkdown(t, path, (p) => FILE_SET.has(p))));
    return () => {
      live = false;
    };
  }, [path]);
  if (html == null) return <div className="rp-skeleton" />;
  return <div className="rp-md" dangerouslySetInnerHTML={{ __html: html }} />;
}

/* ───────────────────────────── file viewer ───────────────────────────── */

function FileViewer({ file, line, go }: { file: RepoFile; line?: number; go: (r: Route) => void }) {
  const [text, setText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<'preview' | 'source'>('preview');
  const [copied, setCopied] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);
  const isMd = file.lang === 'markdown';
  const isImg = file.lang === 'image' || file.path.endsWith('.svg');
  const last = file.lastCommit ? COMMIT_MAP.get(file.lastCommit) : undefined;

  useEffect(() => {
    setText(null);
    setError(null);
    if (file.binary && !file.path.endsWith('.svg')) return;
    let live = true;
    loadText(file.path)
      .then((t) => live && setText(t))
      .catch((e) => live && setError(String(e)));
    return () => {
      live = false;
    };
  }, [file.path, file.binary]);

  const html = useMemo(() => (text != null && !(isMd && mode === 'preview') ? highlight(text, file.lang) : ''), [text, file.lang, isMd, mode]);
  const lineCount = text != null ? text.split('\n').length - (text.endsWith('\n') ? 1 : 0) : 0;

  useEffect(() => {
    if (!line || !bodyRef.current || text == null) return;
    const el = bodyRef.current.querySelector<HTMLElement>(`[data-ln="${line}"]`);
    el?.scrollIntoView({ block: 'center' });
  }, [line, text, mode]);

  const copy = async () => {
    if (text == null) return;
    await navigator.clipboard?.writeText(text).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  };

  return (
    <div className="rp-file">
      <div className="rp-file__bar">
        <span className="rp-file__lang">
          <Dot lang={file.lang} /> {langMeta(file.lang).name}
        </span>
        <span className="rp-muted">
          {file.lines != null ? `${file.lines} lines · ` : ''}
          {formatBytes(file.size)}
        </span>
        {last && (
          <button type="button" className="rp-file__commit" onClick={() => go({ tab: 'commits', hash: last.hash })} title={last.subject}>
            <code>{last.short}</code> {last.subject}
          </button>
        )}
        <span className="rp-grow" />
        {isMd && (
          <div className="rp-seg">
            <button type="button" className={mode === 'preview' ? 'is-active' : ''} onClick={() => setMode('preview')}>
              Preview
            </button>
            <button type="button" className={mode === 'source' ? 'is-active' : ''} onClick={() => setMode('source')}>
              Source
            </button>
          </div>
        )}
        {!file.binary && (
          <button type="button" className="rp-btn rp-btn--sm" onClick={copy}>
            <Icon.Copy size={13} /> {copied ? 'Copied' : 'Copy'}
          </button>
        )}
        <a className="rp-btn rp-btn--sm" href={fileUrl(file.path)} target="_blank" rel="noreferrer">
          Raw
        </a>
      </div>
      {file.doc && (
        <div className="rp-file__doc">
          <Icon.Sparkle size={13} />
          <p>{file.doc}</p>
        </div>
      )}
      <div className="rp-file__body" ref={bodyRef}>
        {error ? (
          <p className="rp-pad rp-muted">Could not load file: {error}</p>
        ) : isImg ? (
          <div className="rp-img">
            <img src={fileUrl(file.path)} alt={file.path} />
          </div>
        ) : file.binary ? (
          <p className="rp-pad rp-muted">Binary file ({formatBytes(file.size)}) — not shown.</p>
        ) : text == null ? (
          <div className="rp-skeleton" />
        ) : isMd && mode === 'preview' ? (
          <div className="rp-md rp-pad">
            <div dangerouslySetInnerHTML={{ __html: renderMarkdown(text, file.path, (p) => FILE_SET.has(p)) }} />
          </div>
        ) : (
          <div className="rp-codeview">
            <div className="rp-gutter" aria-hidden="true">
              {Array.from({ length: lineCount }, (_, i) => (
                <a
                  key={i}
                  data-ln={i + 1}
                  className={line === i + 1 ? 'is-hl' : ''}
                  href={`#/code/${file.path}:L${i + 1}`}
                  onClick={(e) => {
                    e.preventDefault();
                    go({ tab: 'code', path: file.path, line: line === i + 1 ? undefined : i + 1 });
                  }}
                >
                  {i + 1}
                </a>
              ))}
            </div>
            <div className="rp-codewrap">
              {line && line <= lineCount && <div className="rp-linehl" style={{ top: `calc(${line - 1} * var(--lh) + 14px)` }} />}
              <pre>
                <code className="hljs" dangerouslySetInnerHTML={{ __html: html }} />
              </pre>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
