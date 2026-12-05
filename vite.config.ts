import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';

// Static site: everything runs in the browser. `base: './'` keeps all asset
// URLs relative, so the same build works on GitHub Pages
// (https://<user>.github.io/engrave-text/) and on any other host or sub-path.
export default defineConfig({
  base: './',
  plugins: [preact()],
  build: {
    // harfbuzzjs uses top-level await to initialise its WASM module.
    target: 'es2022',
    sourcemap: true,
  },
  optimizeDeps: {
    // harfbuzzjs finds its .wasm with `new URL('harfbuzz.wasm', import.meta.url)`.
    // Pre-bundling would move the JS away from the .wasm and break that URL.
    exclude: ['harfbuzzjs'],
  },
});
