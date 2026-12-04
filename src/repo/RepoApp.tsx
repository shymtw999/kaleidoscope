import { useCallback, useEffect, useMemo, useState } from 'react';
import data from 'virtual:repo-data';
import { parseHash, routeHash, relTime, type Route } from './util';
import { CodeTab } from './CodeTab';
import { CommitsTab } from './CommitsTab';
import { InsightsTab } from './InsightsTab';
import { Icon } from '../ui/Icons';

export function useRoute(): [Route, (r: Route) => void] {
  const [route, setRoute] = useState<Route>(() => parseHash(location.hash));
  useEffect(() => {
    const on = () => setRoute(parseHash(location.hash));
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const go = useCallback((r: Route) => {
    const h = routeHash(r);
    if (h !== location.hash) location.hash = h;
    else setRoute(r);
  }, []);
  return [route, go];
}

export function RepoApp() {
  const [route, go] = useRoute();
  const head = data.commits[0];
  const totalLines = useMemo(() => data.files.reduce((s, f) => s + (f.lines ?? 0), 0), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === '1') go({ tab: 'code' });
      if (e.key === '2') go({ tab: 'commits' });
      if (e.key === '3') go({ tab: 'insights' });
      if (e.key === '/' || e.key === 't') {
        const el = document.querySelector<HTMLInputElement>('.rp-tree__search input');
        if (el) {
          e.preventDefault();
          if (route.tab !== 'code') go({ tab: 'code' });
          setTimeout(() => el.focus(), 0);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, route.tab]);

  return (
    <div className="rp">
      <div className="rp-aurora" aria-hidden="true" />
      <header className="rp-head">
        <div className="rp-head__repo">
          <a className="rp-mark" href="./index.html" title="Open KALEIDO STUDIO">
            <Icon.Logo size={20} />
          </a>
          <div className="rp-head__title">
            <span className="rp-eyebrow">Repository</span>
            <h1>
              万华镜 <span className="rp-head__slash">/</span> <b>{data.remoteWeb ? data.remoteWeb.split('/').slice(-1)[0] : data.name}</b>
            </h1>
          </div>
          <span className="rp-pill rp-pill--branch" title="Current branch">
            <BranchIcon /> {data.branch}
          </span>
          {head && (
            <button type="button" className="rp-pill rp-pill--hash" onClick={() => go({ tab: 'commits', hash: head.hash })} title={`HEAD · ${head.subject}`}>
              {head.short}
            </button>
          )}
        </div>

        <nav className="rp-tabs" role="tablist">
          <Tab active={route.tab === 'code'} onClick={() => go({ tab: 'code', path: route.tab === 'code' ? route.path : undefined })} k="1">
            <Icon.Code size={15} /> Code <em>{data.files.length}</em>
          </Tab>
          <Tab active={route.tab === 'commits'} onClick={() => go({ tab: 'commits' })} k="2">
            <CommitIcon /> Commits <em>{data.commits.length}</em>
          </Tab>
          <Tab active={route.tab === 'insights'} onClick={() => go({ tab: 'insights' })} k="3">
            <Icon.Sparkle size={15} /> Insights
          </Tab>
        </nav>

        <div className="rp-head__actions">
          <span className="rp-head__meta" title={`${totalLines.toLocaleString()} lines of text in ${data.files.length} files`}>
            {totalLines.toLocaleString()} lines · updated {head ? relTime(head.date) : '—'}
          </span>
          {data.remoteWeb && (
            <a className="rp-btn" href={data.remoteWeb} target="_blank" rel="noreferrer" title={data.remote ?? ''}>
              <Icon.Link size={15} /> GitHub
            </a>
          )}
          <a className="rp-btn rp-btn--primary" href="./index.html">
            <Icon.Play size={14} /> Launch Studio
          </a>
        </div>
      </header>

      {data.dirty.length > 0 && (
        <div className="rp-dirty" title={data.dirty.map((d) => `${d.status} ${d.path}`).join('\n')}>
          <i /> 工作区有 {data.dirty.length} 处未提交的改动 — 页面展示的是 HEAD（{data.branch}@{head?.short}）的内容。
          <span>{data.dirty.slice(0, 4).map((d) => d.path).join(' · ')}{data.dirty.length > 4 ? ' …' : ''}</span>
        </div>
      )}

      <main className="rp-main">
        {route.tab === 'code' && <CodeTab route={route} go={go} />}
        {route.tab === 'commits' && <CommitsTab route={route} go={go} />}
        {route.tab === 'insights' && <InsightsTab go={go} />}
      </main>
    </div>
  );
}

function Tab({ active, onClick, children, k }: { active: boolean; onClick: () => void; children: React.ReactNode; k: string }) {
  return (
    <button type="button" role="tab" aria-selected={active} className={active ? 'is-active' : ''} onClick={onClick} title={`Shortcut: ${k}`}>
      {children}
    </button>
  );
}

export function BranchIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
      <circle cx="6" cy="5" r="2.2" />
      <circle cx="6" cy="19" r="2.2" />
      <circle cx="18" cy="7" r="2.2" />
      <path d="M6 7.2v9.6M18 9.2c0 5-6 4-12 7.6" />
    </svg>
  );
}

export function CommitIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <circle cx="12" cy="12" r="3.6" />
      <path d="M2.5 12h5.9M15.6 12h5.9" />
    </svg>
  );
}
