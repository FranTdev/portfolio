import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
    // three.js is one module of about 690 kB and cannot be split further.
    // It only loads with `view` or `enter` (dynamic import), never on the first page load.
    chunkSizeWarningLimit: 800
  }
});
