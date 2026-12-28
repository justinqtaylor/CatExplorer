import { defineConfig } from 'vite';
import { catReader } from './server/dev.mjs';

export default defineConfig({
  base: './',
  plugins: [catReader()], // only on the test server
  build: {
    target: 'esnext',
    chunkSizeWarningLimit: 1200,
    // Plain names (no hashes), so publishing a new version overwrites the old one instead of piling up files.
    rollupOptions: { output: { entryFileNames: 'assets/[name].js', chunkFileNames: 'assets/[name].js', assetFileNames: 'assets/[name][extname]' } },
  },
  // The same for the helper that makes the ground of Salt Cay
  worker: { format: 'es', rollupOptions: { output: { entryFileNames: 'assets/[name].js' } } },
});
