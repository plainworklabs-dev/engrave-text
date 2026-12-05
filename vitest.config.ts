import { defineConfig } from 'vitest/config';

// Tests run in Node: the core (shaping, geometry, exporters) has no DOM
// dependency, and harfbuzzjs loads its WASM from disk in Node.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    testTimeout: 30_000,
  },
});
