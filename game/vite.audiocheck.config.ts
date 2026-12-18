import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Builds the audio test page used by tools/audio-check.mjs (never shipped).
export default defineConfig({
  base: './',
  define: { __VERSION_NAME__: '"audiocheck"', __VERSION_CODE__: '"0"', __DEVHOOKS__: 'true' },
  plugins: [viteSingleFile({ removeViteModuleLoader: true })],
  build: {
    outDir: 'dist-audiocheck',
    target: 'es2020',
    assetsInlineLimit: 100000000,
    cssCodeSplit: false,
    reportCompressedSize: false,
    rollupOptions: { input: 'audio-check.html' },
  },
});
