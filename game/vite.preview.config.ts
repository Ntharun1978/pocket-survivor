import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Builds the art preview page used by tools/sheet.mjs (never shipped).
export default defineConfig({
  base: './',
  define: { __VERSION_NAME__: '"preview"', __VERSION_CODE__: '"0"', __DEVHOOKS__: 'true' },
  plugins: [viteSingleFile({ removeViteModuleLoader: true })],
  build: {
    outDir: 'dist-preview',
    target: 'es2020',
    assetsInlineLimit: 100000000,
    cssCodeSplit: false,
    reportCompressedSize: false,
    rollupOptions: { input: 'preview.html' },
  },
});
