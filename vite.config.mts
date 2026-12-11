import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { TanStackRouterVite } from '@tanstack/router-plugin/vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [TanStackRouterVite(), react()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: { host: '127.0.0.1', proxy: { '/v1': 'http://127.0.0.1:3101' } },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalized = id.replace(/\\/g, '/');
          if (!normalized.includes('node_modules')) return undefined;
          if (normalized.includes('@myriaddreamin')) return 'typst';
          if (
            normalized.includes('react-pdf') ||
            normalized.includes('pdfjs-dist')
          ) {
            return 'pdf-viewer';
          }
          if (normalized.includes('slate')) return 'slate';
          if (normalized.includes('@dnd-kit')) return 'dnd-kit';
          if (normalized.includes('@tanstack')) return 'tanstack';
          if (
            normalized.includes('/react-dom/') ||
            normalized.includes('/react/')
          ) {
            return 'react-vendor';
          }
          return undefined;
        },
      },
    },
  },
});
