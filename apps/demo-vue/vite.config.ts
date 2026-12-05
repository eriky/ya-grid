import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [vue()],
  server: {
    port: 5174,
  },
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
