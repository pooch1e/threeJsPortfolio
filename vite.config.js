import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import glsl from 'vite-plugin-glsl';

// https://vite.dev/config/
export default defineConfig({
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test/setup.js',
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
          // Core vendor — loaded once, cached long-term
          'vendor-three': ['three'],
          'vendor-react': ['react', 'react-dom', 'react-router-dom'],
          'vendor-gsap': ['gsap'],
          'vendor-csm': ['three-custom-shader-material'],

          // Each world experience as its own async chunk
          'world-animal': [
            './world/animalWorld/ModelExperience.js',
            './world/animalWorld/actors/createEnvironment.js',
            './world/animalWorld/actors/createFloor.js',
            './world/animalWorld/actors/createFox.js',
            './world/animalWorld/actors/createRat.js',
            './world/animalWorld/World.js',
          ],
          'world-portal': [
            './world/portalWorld/Portal.js',
            './world/portalWorld/PortalExperience.js',
          ],
          'world-pointcloud': [
            './world/pointCloudWorld/Point.js',
            './world/pointCloudWorld/World.js',
            './world/pointCloudWorld/PointExperience.js',
          ],
          'world-sine': [
            './world/sineWorld/actors/createSineWave.js',
            './world/sineWorld/SineExperience.js',
          ],
          'world-tilefield': [
            './world/tileFieldWorld/TileField.js',
            './world/tileFieldWorld/World.js',
            './world/tileFieldWorld/TileFieldExperience.js',
          ],
          'world-ascii': [
            './world/asciiWorld/Ascii.js',
            './world/asciiWorld/AsciiExperience.js',
          ],
          // Shader world modules are already dynamically imported via shaderConfig.js
          // so they will naturally split — only the experience shell goes here
          'world-shader': [
            './world/shaderTestWorld/ShaderExperience.js',
          ],
        },
      },
    },
    // Raise the warning limit slightly — Three.js vendor chunk is intentionally large
    chunkSizeWarningLimit: 800,
  },
});
