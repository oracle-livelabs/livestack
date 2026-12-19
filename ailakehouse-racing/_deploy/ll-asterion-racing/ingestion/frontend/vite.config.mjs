import { defineConfig } from 'vite';

const proxy = { '/api': process.env.ASTERION_API_TARGET || 'http://127.0.0.1:3001' };

export default defineConfig({
  esbuild: { jsx: 'automatic' },
  build: {
    rollupOptions: {
      output: { manualChunks: { charts: ['recharts'], maps: ['react-leaflet'] } }
    }
  },
  server: { proxy },
  preview: { proxy }
});
