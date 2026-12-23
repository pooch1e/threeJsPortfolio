/**
 * Vite and Vitest config for the frontend: React, GLSL imports, vendor chunk
 * splitting, and the jsdom test environment.
 */
import { configDefaults, defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import glsl from 'vite-plugin-glsl';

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
        manualChunks: {
          'vendor-three': ['three'],
          'vendor-react': ['react', 'react-dom', 'react-router-dom'],
          'vendor-gsap': ['gsap'],
          'vendor-csm': ['three-custom-shader-material'],
        },
      },
    },
    // Raise the warning limit slightly — Three.js vendor chunk is intentionally large
    chunkSizeWarningLimit: 800,
  },
});
