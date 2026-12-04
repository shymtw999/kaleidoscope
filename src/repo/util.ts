import hljs from 'highlight.js/lib/core';
import typescript from 'highlight.js/lib/languages/typescript';
import javascript from 'highlight.js/lib/languages/javascript';
import json from 'highlight.js/lib/languages/json';
import css from 'highlight.js/lib/languages/css';
import xml from 'highlight.js/lib/languages/xml';
import markdown from 'highlight.js/lib/languages/markdown';
import glsl from 'highlight.js/lib/languages/glsl';
import bash from 'highlight.js/lib/languages/bash';
import yaml from 'highlight.js/lib/languages/yaml';
import { Marked, type Tokens } from 'marked';

hljs.registerLanguage('typescript', typescript);
hljs.registerLanguage('javascript', javascript);
hljs.registerLanguage('json', json);
hljs.registerLanguage('css', css);
hljs.registerLanguage('xml', xml);
hljs.registerLanguage('markdown', markdown);
hljs.registerLanguage('glsl', glsl);
hljs.registerLanguage('bash', bash);
hljs.registerLanguage('yaml', yaml);

const HL_ALIAS: Record<string, string> = { html: 'xml', svg: 'xml', shell: 'bash', ts: 'typescript', tsx: 'typescript', sh: 'bash', js: 'javascript' };

export function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function highlight(code: string, lang: string): string {
  const l = HL_ALIAS[lang] ?? lang;
  if (!hljs.getLanguage(l) || code.length > 400_000) return escapeHtml(code);
  try {
    return hljs.highlight(code, { language: l, ignoreIllegals: true }).value;
  } catch {
    return escapeHtml(code);
  }
}

/** Language display meta: name + colour (used for bars, dots and legends). */
export const LANG_META: Record<string, { name: string; color: string }> = {
  typescript: { name: 'TypeScript', color: '#5aa8ff' },
  glsl: { name: 'GLSL', color: '#b678ff' },
  css: { name: 'CSS', color: '#ff6ad5' },
  markdown: { name: 'Markdown', color: '#7cf3ff' },
  json: { name: 'JSON', color: '#f3c87a' },
  html: { name: 'HTML', color: '#ff8a5c' },
  svg: { name: 'SVG', color: '#ffb35c' },
  javascript: { name: 'JavaScript', color: '#ffe66b' },
  image: { name: 'Image', color: '#6be3a8' },
  gitignore: { name: 'Git', color: '#8a8f9f' },
  text: { name: 'Text', color: '#8a8f9f' },
};
export const langMeta = (l: string) => LANG_META[l] ?? { name: l, color: '#8a8f9f' };

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}

export function relTime(iso: string): string {
  const d = new Date(iso).getTime();
  const s = Math.round((Date.now() - d) / 1000);
  if (s < 60) return '刚刚';
  if (s < 3600) return `${Math.floor(s / 60)} 分钟前`;
  if (s < 86400) return `${Math.floor(s / 3600)} 小时前`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)} 天前`;
  return new Date(iso).toLocaleDateString();
}

export function fullTime(iso: string): string {
  return new Date(iso).toLocaleString();
}

export const fileUrl = (p: string) => `./repo-files/${p.split('/').map(encodeURIComponent).join('/')}`;
export const commitUrl = (h: string) => `./repo-commits/${h}.json`;

/* ───────────────────────── hash routing ───────────────────────── */

export type Route =
  | { tab: 'code'; path?: string; line?: number }
  | { tab: 'commits'; hash?: string }
  | { tab: 'insights' };

export function parseHash(h: string): Route {
  const s = decodeURIComponent(h.replace(/^#\/?/, ''));
  if (s.startsWith('commits')) {
    const hash = s.split('/')[1];
    return { tab: 'commits', hash: hash || undefined };
  }
  if (s.startsWith('insights')) return { tab: 'insights' };
  const rest = s.startsWith('code') ? s.slice(5) : '';
  const m = /^(.*?)(?::L(\d+))?$/.exec(rest);
  return { tab: 'code', path: m?.[1] || undefined, line: m?.[2] ? +m[2] : undefined };
}

export function routeHash(r: Route): string {
  if (r.tab === 'commits') return `#/commits${r.hash ? '/' + r.hash : ''}`;
  if (r.tab === 'insights') return '#/insights';
  return `#/code${r.path ? '/' + r.path : ''}${r.line ? ':L' + r.line : ''}`;
}

/* ───────────────────────── markdown ───────────────────────── */

function resolveRel(base: string, href: string): string {
  const dir = base.includes('/') ? base.slice(0, base.lastIndexOf('/') + 1) : '';
  const parts = (dir + href).split('/');
  const out: string[] = [];
  for (const p of parts) {
    if (p === '..') out.pop();
    else if (p !== '.' && p !== '') out.push(p);
  }
  return out.join('/');
}

/** Renders repository markdown: raw HTML is escaped, relative links open inside the browser page. */
export function renderMarkdown(md: string, filePath: string, isTracked: (p: string) => boolean): string {
  const marked = new Marked({ gfm: true, breaks: false });
  marked.use({
    renderer: {
      html({ text }: Tokens.HTML | Tokens.Tag) {
        // allow a tiny safe subset used in READMEs
        if (/^<\/?(sub|sup|br|kbd)\s*\/?>$/i.test(text.trim())) return text;
        return escapeHtml(text);
      },
      image({ href, text }: Tokens.Image) {
        const src = /^(https?:)?\/\//.test(href) ? href : fileUrl(resolveRel(filePath, href));
        return `<img src="${escapeHtml(src)}" alt="${escapeHtml(text)}" loading="lazy" />`;
      },
      link(this: { parser: { parseInline: (t: Tokens.Generic[]) => string } }, { href, tokens }: Tokens.Link) {
        const inner = this.parser.parseInline(tokens);
        if (/^https?:\/\//.test(href)) return `<a href="${escapeHtml(href)}" target="_blank" rel="noreferrer">${inner}</a>`;
        if (href.startsWith('#')) return `<a href="${escapeHtml(href)}">${inner}</a>`;
        const target = resolveRel(filePath, href.split('#')[0]);
        if (isTracked(target)) return `<a href="#/code/${escapeHtml(target)}">${inner}</a>`;
        return `<span class="md-deadlink">${inner}</span>`;
      },
      code({ text, lang }: Tokens.Code) {
        const l = (lang ?? '').trim();
        return `<pre class="md-code"><code class="hljs">${l ? highlight(text, l) : escapeHtml(text)}</code></pre>`;
      },
    },
  });
  return marked.parse(md, { async: false }) as string;
}
