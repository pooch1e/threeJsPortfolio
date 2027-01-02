# Scenes under `world/`

Nine scene directories exist under `world/` (excluding shared `world/objects/`, `world/utils/`, `world/sources/`), each following the [Experience → World → Objects pattern](experience-pattern.md). Routes are `/experience/<slug>`, set in `src/config/experienceConfig.js`.

1. **`rectPerception`** (`rects`) — `RectExperience` → `World` → `Ribbon`. Procedurally generated vertical "ribbons" of stacked planes arranged left-to-right; a perspective/orbit-camera study. No external assets.

2. **`pointCloudWorld`** (`pointCloud`) — `PointExperience` → `World` → `Point`. A `Points` cloud (1000 pts) perturbed with Perlin/Improved noise, plus a randomly-reconnecting `LineSegments` network; animates by oscillating point Y positions and rewiring line endpoints each tick. No external assets.

3. **`portalWorld`** (`portalblend`) — `PortalExperience` (WebGPU, loads only `portalModel`) → `World` (real [`Resources`](resources.md)) → `createPortalModel` (lighting baked into one texture, plus `createPortalMaterial`'s animated TSL surface) and `createFireflies` (additive TSL sprites). No runtime lights. The model is edited in `resources/portal/portal.blend` and exported by `resources/portal/bake.py`.

4. **`asciiWorld`** (`ascii`) — `AsciiExperience` (WebGPU, adds `Mouse`) → `World` → `createAsciiGrid`. A plane rendering a grid of glyphs (ASCII-art look) in TSL from a canvas glyph atlas and a per-cell `DataTexture`, with mouse-driven ripple interaction. Glyph selection lives in `utils/asciiHelpers.js`.

5. **`shaderTestWorld`** (`shaders`) — `ShaderExperience` (adds `Mouse`) → `World` → dynamically-loaded "shader practice" modules. `World` uses `shaderConfig.js` (registry key → dynamic `import()` and assets) covering ~16 mini demos: basic, waves, galaxy, Lee Perry Smith, coffee smoke, hologram, fireworks, lighting basics, halftone, earth, particles animation, morphing particles, GPGPU flow field, wobbly sphere, procedural terrain, sliced model, post-processing. `requestShader(key)` downloads a demo with the assets `shaderConfig.js` names for it, then replaces the one on screen. Only the latest request is shown. Effectively a sub-router of many WebGL/GLSL demos inside one scene.

6. **`animalWorld`** (`animalPage`) — `ModelExperience` → `World` (real `Resources`) → `createFloor`, `createFox`, `createRat`, `createEnvironment`. Loads fox and rat GLTF models + PBR textures, sets up a circular grass floor and sunlight/environment map, animates the fox via `AnimationMixer` (idle/walking/running crossfades).

7. **`flowerWorld`** (`flower`) — `FlowerExperience` (WebGPU, loads only `flowerModel`, filtered from the shared manifest) → `World` → `createFlowerSimulation` (one shared flow-field particle simulation, a 15fps TSL compute pass over a storage buffer seeded from the `flowerModel` vertices), `createFlower` ×3 (instanced sprites drawing that buffer with their own palettes) and `createTextGrid` (camera-parented scrolling text backdrop).

8. **`sineWorld`** (`sineWave`) — `SineExperience` (WebGPU, no assets) → `SineWorld` (a default export) → `createSineWave`. Instanced sprites riding a sine wave computed on the GPU. `?debug=true` opens the WebGPU Inspector with its controls.

9. **`tileFieldWorld`** (`tiles`) — `TileFieldExperience` (WebGPU, orthographic camera, adds `Mouse`) → `World` → `createTileField`. A noise-gated grid of sprites that reorganises around the cursor. See its [README](../../world/tileFieldWorld/README.md).

See [index.md](index.md) for the top-level overview.
