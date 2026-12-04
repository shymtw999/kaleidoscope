/// <reference types="vite/client" />

declare module 'virtual:repo-data' {
  const data: import('./repo/types').RepoData;
  export default data;
}
