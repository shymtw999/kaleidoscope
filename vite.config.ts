import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GLSL sources are imported with `?raw`, so no extra plugin is needed.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, host: '127.0.0.1' },
  build: { target: 'es2021', sourcemap: false, chunkSizeWarningLimit: 900 },
});
