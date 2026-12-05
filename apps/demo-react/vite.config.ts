import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        // The framework, the grid and the charts in chunks of their own, which a browser keeps
        // while the demo changes
        manualChunks(id) {
          if (id.includes('/packages/charts/')) return 'stramien-charts';
          if (id.includes('/packages/core/')) return 'stramien-core';
          if (id.includes('node_modules')) return 'vendor';
          return undefined;
        },
      },
    },
  },
});
