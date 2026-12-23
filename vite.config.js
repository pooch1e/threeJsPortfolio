/**
 * Vite and Vitest config for the frontend: React, GLSL imports, vendor chunk
 * splitting, and the jsdom test environment.
 */
import { configDefaults, defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import glsl from 'vite-plugin-glsl';

const VENDOR_CHUNKS = [
  // Vite's dynamic-import helper is used by the entry. Left alone, Rollup may
  // place it in a Three.js chunk, which the entry would then have to preload.
  ['vendor-react', /vite\/preload-helper/],
  ['vendor-react', /\/node_modules\/(react|react-dom|react-router|react-router-dom|scheduler)\//],
  // three and three/webgpu are separate builds over a shared three.core, so
  // core needs its own chunk or WebGL scenes would download the WebGPU build.
  ['vendor-three-core', /\/three\/build\/three\.core\./],
  ['vendor-three-webgpu', /\/three\/build\/three\.(webgpu|tsl)\./],
  ['vendor-three-webgl', /\/three\/build\/three\.module\./],
  ['vendor-gsap', /\/node_modules\/gsap\//],
];

const vendorChunk = (id) => VENDOR_CHUNKS.find(([, pattern]) => pattern.test(id))?.[0];

// https://vite.dev/config/
export default defineConfig({
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test/setup.js',
    // The Worker suite runs in workerd through its own config (cd worker && npm test)
    // and .claude/worktrees holds agents' full checkouts of this repo
    exclude: [...configDefaults.exclude, 'worker/**', '.claude/**'],
  },
  plugins: [
    react(),
    glsl({
      include: '**/*.glsl',
      exclude: 'node_modules/**',
    }),
  ],
  optimizeDeps: {
    include: ['three/webgpu', 'three/tsl'],
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: vendorChunk,
      },
    },
    // The Three.js builds cannot be split further, so allow for their size
    chunkSizeWarningLimit: 800,
  },
});
