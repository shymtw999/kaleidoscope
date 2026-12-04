import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';
import { repoPlugin } from './vite/repoPlugin';

// GLSL sources are imported with `?raw`, so no extra plugin is needed.
// Two pages: the studio (index.html) and the repository browser (repo.html).
export default defineConfig({
  base: './',
  plugins: [react(), repoPlugin()],
  server: { port: 5188, strictPort: true, host: '127.0.0.1' },
  preview: { port: 5189, strictPort: true, host: '127.0.0.1' },
  build: {
    target: 'es2021',
    sourcemap: false,
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        repo: resolve(__dirname, 'repo.html'),
      },
    },
  },
});
