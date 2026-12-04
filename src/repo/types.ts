/** Shape of the data produced by vite/repoPlugin.ts from the local git repository. */

export interface RepoFile {
  path: string;
  size: number;
  /** null for binary files */
  lines: number | null;
  binary: boolean;
  lang: string;
  /** First doc-comment of a source file (module description), if any. */
  doc?: string;
  /** Hash of the last commit touching the file. */
  lastCommit?: string;
}

export interface CommitFileStat {
  path: string;
  /** null for binary changes */
  add: number | null;
  del: number | null;
}

export interface Commit {
  hash: string;
  short: string;
  author: string;
  email: string;
  date: string;
  subject: string;
  body: string;
  parents: string[];
  files: CommitFileStat[];
  add: number;
  del: number;
}

export interface RepoData {
  name: string;
  branch: string;
  head: string;
  remote: string | null;
  remoteWeb: string | null;
  generatedAt: string;
  dirty: { path: string; status: string }[];
  files: RepoFile[];
  commits: Commit[];
}

export interface PatchHunkLine {
  t: ' ' | '+' | '-' | '@';
  s: string;
  a?: number;
  b?: number;
}

export interface FilePatch {
  path: string;
  status: 'added' | 'deleted' | 'modified';
  binary: boolean;
  truncated: boolean;
  lines: PatchHunkLine[];
}

export interface CommitPatch {
  hash: string;
  files: FilePatch[];
}
