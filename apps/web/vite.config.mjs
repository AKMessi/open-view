import os from 'node:os';
import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  // Store Vite's pre-bundle cache in OS temp dir so tight project drives never hit ENOSPC
  cacheDir: path.join(os.tmpdir(), 'openview-vite-cache'),
  plugins: [react(), tailwindcss()],
  server: {
    host: '127.0.0.1',
    port: Number(process.env.OPENVIEW_WEB_PORT ?? '5173'),
    strictPort: true,
  },
  build: {
    target: 'es2022',
    sourcemap: true,
  },
});
