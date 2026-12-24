import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Version comes from the Android version file so the settings screen, the APK
// manifest and the docs can never disagree.
const props = readFileSync(fileURLToPath(new URL('../android/version.properties', import.meta.url)), 'utf8');
const prop = (k: string) => (props.match(new RegExp(`^${k}=(.*)$`, 'm')) || [])[1]?.trim() ?? '0';

export default defineConfig(({ mode }) => ({
  base: './',
  define: {
    __VERSION_NAME__: JSON.stringify(prop('versionName')),
    __VERSION_CODE__: JSON.stringify(prop('versionCode')),
    // Test hooks (window.__ww) exist only in the "devhooks" build used for
    // automated playtests and screenshots. They are compiled out of the APK.
    __DEVHOOKS__: JSON.stringify(mode === 'devhooks' || mode === 'development'),
  },
  plugins: [viteSingleFile({ removeViteModuleLoader: true })],
  build: {
    target: 'es2020',
    assetsInlineLimit: 100000000,
    cssCodeSplit: false,
    chunkSizeWarningLimit: 4000,
    reportCompressedSize: false,
  },
  test: { include: ['tests/**/*.test.ts'], environment: 'node', testTimeout: 120_000 },
}));
