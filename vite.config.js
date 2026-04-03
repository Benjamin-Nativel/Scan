import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';

export default defineConfig({
  plugins: [react()],
  base: './',
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    /** Écoute sur 0.0.0.0 : accès via http://<IP locale>:5173 (réseau LAN) */
    host: true,
  },
  preview: {
    host: true,
    port: 4173,
    strictPort: true,
  },
});
