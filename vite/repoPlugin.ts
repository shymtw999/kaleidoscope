/**
 * vite-plugin-repo — exposes the local git repository to the front-end.
 *
 *  • `virtual:repo-data`        tree of HEAD, commit history (numstat), status
 *  • `./repo-files/<path>`      raw file contents at HEAD
 *  • `./repo-commits/<h>.json`  parsed patch of a commit
 *
 * In dev these are served live by middleware (and the page reloads when a new
 * commit lands); in build they are emitted as static assets so the page works
 * on any static host. Only files tracked at HEAD can be read.
 */
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import type { Plugin, ViteDevServer } from 'vite';

const VIRTUAL = 'virtual:repo-data';
const RESOLVED = '\0' + VIRTUAL;
const MAX_PATCH_LINES_PER_FILE = 1500;

const LANG: Record<string, string> = {
  ts: 'typescript', tsx: 'typescript', js: 'javascript', mjs: 'javascript', cjs: 'javascript',
  json: 'json', css: 'css', html: 'html', md: 'markdown', glsl: 'glsl', frag: 'glsl', vert: 'glsl',
  svg: 'svg', png: 'image', jpg: 'image', jpeg: 'image', webp: 'image', gif: 'image',
  yml: 'yaml', yaml: 'yaml', sh: 'shell', txt: 'text',
};
const MIME: Record<string, string> = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', svg: 'image/svg+xml',
};

function langOf(p: string): string {
  const base = path.basename(p);
  if (base === '.gitignore') return 'gitignore';
  const ext = base.includes('.') ? base.split('.').pop()!.toLowerCase() : '';
  return LANG[ext] ?? 'text';
}

export function repoPlugin(): Plugin {
  let root = process.cwd();
  const git = (args: string[], maxBuffer = 64 * 1024 * 1024): Buffer =>
    execFileSync('git', args, { cwd: root, maxBuffer, stdio: ['ignore', 'pipe', 'ignore'] });
  const gitStr = (args: string[]) => git(args).toString('utf8');

  function tracked(): Set<string> {
    return new Set(gitStr(['ls-tree', '-r', '--name-only', '-z', 'HEAD']).split('\0').filter(Boolean));
  }

  function collect() {
    let branch = 'HEAD', head = '', remote: string | null = null;
    try { branch = gitStr(['rev-parse', '--abbrev-ref', 'HEAD']).trim(); } catch { /* detached */ }
    try { head = gitStr(['rev-parse', 'HEAD']).trim(); } catch { return emptyData(); }
    try { remote = gitStr(['remote', 'get-url', 'origin']).trim().replace(/\/\/[^@/]+@/, '//'); } catch { remote = null; }
    let remoteWeb: string | null = null;
    if (remote) {
      const m = /^(?:https?:\/\/|git@)([^/:]+)[/:](.+?)(?:\.git)?$/.exec(remote);
      if (m) remoteWeb = `https://${m[1]}/${m[2]}`;
    }

    // ── commits (with numstat) ──
    const raw = gitStr(['log', '--no-renames', '--date=iso-strict', '--numstat', '--pretty=format:%x1e%H%x1f%P%x1f%an%x1f%ae%x1f%ad%x1f%s%x1f%b%x1f']);
    const commits = raw.split('\x1e').filter((s) => s.trim()).map((block) => {
      const parts = block.split('\x1f');
      const [hash, parents, author, email, date, subject, body] = parts;
      const statText = parts.slice(7).join('\x1f');
      const files = statText.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
        const [a, d, ...p] = l.split('\t');
        return { path: p.join('\t'), add: a === '-' ? null : +a, del: d === '-' ? null : +d };
      });
      return {
        hash, short: hash.slice(0, 7), author, email, date, subject, body: (body ?? '').trim(),
        parents: parents ? parents.split(' ').filter(Boolean) : [],
        files,
        add: files.reduce((s, f) => s + (f.add ?? 0), 0),
        del: files.reduce((s, f) => s + (f.del ?? 0), 0),
      };
    });
    const lastCommit = new Map<string, string>();
    for (const c of commits) for (const f of c.files) if (!lastCommit.has(f.path)) lastCommit.set(f.path, c.hash);

    // ── tree at HEAD ──
    const tree = gitStr(['ls-tree', '-r', '-l', '-z', 'HEAD']).split('\0').filter(Boolean);
    const files = tree.map((entry) => {
      const tab = entry.indexOf('\t');
      const meta = entry.slice(0, tab).split(/\s+/);
      const p = entry.slice(tab + 1);
      const size = +meta[3] || 0;
      const lang = langOf(p);
      let lines: number | null = null;
      let binary = lang === 'image' && !p.endsWith('.svg');
      let doc: string | undefined;
      if (!binary && size < 4 * 1024 * 1024) {
        const buf = git(['cat-file', 'blob', meta[2]]);
        if (buf.includes(0)) binary = true;
        else {
          const text = buf.toString('utf8');
          lines = text.length ? text.split('\n').length - (text.endsWith('\n') ? 1 : 0) : 0;
          if (/\.(ts|tsx|glsl|frag|vert)$/.test(p)) {
            // Module doc = a comment block that appears before the first declaration.
            const firstDecl = text.search(/^(export |function |class |const |let |interface |type |uniform |in |out |precision |#define )/m);
            const head = firstDecl >= 0 ? text.slice(0, firstDecl) : text.slice(0, 4000);
            const m = /\/\*\*?([\s\S]*?)\*\//.exec(head) ?? /^((?:[ \t]*\/\/.*\n)+)/m.exec(head);
            if (m) doc = m[1].split('\n').map((l) => l.replace(/^\s*(\*|\/\/)\s?/, '').trimEnd()).join('\n').trim().slice(0, 900) || undefined;
          }
        }
      }
      return { path: p, size, lines, binary, lang, doc, lastCommit: lastCommit.get(p) };
    });

    // ── working tree status ──
    const dirty = gitStr(['status', '--porcelain']).split('\n').filter(Boolean).map((l) => ({ status: l.slice(0, 2).trim(), path: l.slice(3) }));

    return {
      name: path.basename(root), branch, head, remote, remoteWeb,
      generatedAt: new Date().toISOString(), dirty, files, commits,
    };
  }

  function emptyData() {
    return { name: path.basename(root), branch: 'none', head: '', remote: null, remoteWeb: null, generatedAt: new Date().toISOString(), dirty: [], files: [], commits: [] };
  }

  function patchOf(hash: string) {
    const text = gitStr(['show', '--no-renames', '--format=', '--patch', hash]);
    const files: unknown[] = [];
    for (const chunk of text.split(/^diff --git /m).slice(1)) {
      const lines = chunk.split('\n');
      const m = /^a\/(.+?) b\/(.+)$/.exec(lines[0]);
      const p = m ? m[2] : lines[0];
      const status = chunk.includes('\nnew file mode') ? 'added' : chunk.includes('\ndeleted file mode') ? 'deleted' : 'modified';
      const binary = /\nBinary files /.test(chunk);
      const out: { t: string; s: string; a?: number; b?: number }[] = [];
      let a = 0, b = 0, truncated = false;
      let inHunk = false;
      for (const l of lines) {
        const h = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@(.*)$/.exec(l);
        if (h) {
          a = +h[1]; b = +h[2]; inHunk = true;
          out.push({ t: '@', s: l });
          continue;
        }
        if (!inHunk) continue;
        if (out.length >= MAX_PATCH_LINES_PER_FILE) { truncated = true; break; }
        if (l.startsWith('+')) out.push({ t: '+', s: l.slice(1), b: b++ });
        else if (l.startsWith('-')) out.push({ t: '-', s: l.slice(1), a: a++ });
        else if (l.startsWith(' ')) out.push({ t: ' ', s: l.slice(1), a: a++, b: b++ });
      }
      files.push({ path: p, status, binary, truncated, lines: out });
    }
    return { hash, files };
  }

  function readFile(p: string): { body: Buffer; type: string } | null {
    if (!tracked().has(p)) return null;
    const ext = p.split('.').pop()!.toLowerCase();
    return { body: git(['show', `HEAD:${p}`]), type: MIME[ext] ?? 'text/plain; charset=utf-8' };
  }

  function middleware(server: ViteDevServer) {
    server.middlewares.use((req, res, next) => {
      const url = decodeURIComponent((req.url ?? '').split('?')[0]);
      try {
        let m = /^\/repo-files\/(.+)$/.exec(url);
        if (m) {
          const f = readFile(m[1]);
          if (!f) { res.statusCode = 404; return res.end('not tracked'); }
          res.setHeader('Content-Type', f.type);
          res.setHeader('Cache-Control', 'no-store');
          return res.end(f.body);
        }
        m = /^\/repo-commits\/([0-9a-f]{7,40})\.json$/.exec(url);
        if (m) {
          res.setHeader('Content-Type', 'application/json');
          return res.end(JSON.stringify(patchOf(m[1])));
        }
      } catch {
        res.statusCode = 500;
        return res.end('git error');
      }
      next();
    });
  }

  return {
    name: 'kaleido-repo',
    configResolved(cfg) {
      root = cfg.root;
    },
    resolveId(id) {
      if (id === VIRTUAL) return RESOLVED;
    },
    load(id) {
      if (id === RESOLVED) return `export default ${JSON.stringify(collect())};`;
    },
    configureServer(server) {
      middleware(server);
      // Reload the repo page when HEAD moves (new commit, checkout…).
      const watched = [path.join(root, '.git', 'logs', 'HEAD'), path.join(root, '.git', 'index')];
      server.watcher.add(watched);
      server.watcher.on('change', (f) => {
        if (!watched.includes(f)) return;
        const mod = server.moduleGraph.getModuleById(RESOLVED);
        if (mod) server.moduleGraph.invalidateModule(mod);
        server.ws.send({ type: 'full-reload', path: '/repo.html' });
      });
    },
    generateBundle() {
      const data = collect();
      for (const f of data.files) {
        try {
          this.emitFile({ type: 'asset', fileName: `repo-files/${f.path}`, source: new Uint8Array(git(['show', `HEAD:${f.path}`])) });
        } catch { /* skip unreadable */ }
      }
      for (const c of data.commits) {
        this.emitFile({ type: 'asset', fileName: `repo-commits/${c.hash}.json`, source: JSON.stringify(patchOf(c.hash)) });
      }
    },
  };
}
