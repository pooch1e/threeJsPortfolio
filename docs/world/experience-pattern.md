# The Experience → World → Objects chain

Every scene follows the same four-tier chain from React down to individual meshes:

```
ExperienceView → useWorld hook → *Experience class → World class → leaf object classes
```

This doc traces one concrete example — `rectPerception` (`/experience/rects`) — file by file. Read the files themselves for the code; this explains why each layer exists.

## 1. Page (`src/pages/ExperienceView.jsx`)

One page serves every scene. It finds the slug in `src/config/experienceConfig.js`, imports that scene's Experience class on demand, and hands it to `ExperienceCanvas`, which renders the `<canvas>` and reads `?debug=true` from the URL. A scene that fails to load or start is rethrown while rendering, so the error boundary in `App.jsx` can show it.

## 2. `useWorld` hook (`src/hooks/useWorld.jsx`)

Bridges React's lifecycle to the imperative Experience class: it creates `new WorldClass(canvas, options)` once the canvas mounts, and calls `destroy()` on unmount or when `dependencies` change. `options` are read only when the scene is built. Despite the name, it works with any Experience class.

## 3. Experience class (`world/rectPerception/RectExperience.js`)

Extends `BaseExperience`, whose constructor creates the core utilities, camera, renderer and render loop. A scene overrides hooks instead of the constructor: `createWorld()` is required, and `createResources()`, `cameraOptions()`, `audioOptions()`, `setupCamera()` and `setupUtils()` are optional. [architecture.md](../architecture.md) has the full table.

Each frame updates the camera, audio and world, then renders. `destroy()` removes listeners, destroys the world, then frees the scene, controls and renderer.

## 4. World class (`world/rectPerception/World.js`)

```js
constructor(rectExperience) {
  this.rectExperience = rectExperience;
  this.debug = this.rectExperience.debug;
  this.scene = this.rectExperience.scene;
  this.resources = this.rectExperience.resources;
  // ... builds scene content, e.g. instantiates Ribbon objects
}
```

`World` takes the Experience instance as its only constructor arg and pulls out what it needs (`scene`, `debug`, `resources`, `time`). Scenes with no async assets (like this one) build scene content directly in the constructor; scenes with real `Resources` defer to `resources.on('ready', () => { ... })` instead (see [resources.md](resources.md)).

## 5. Leaf object class (`world/rectPerception/Ribbon.js`)

The bottom of the chain — takes config (`{ world, xOffset, xWidth, ... }`), pulls `scene`/`debug`/`time` off `world`/`world.rectExperience`, builds Three.js primitives (`PlaneGeometry` meshes grouped into a `Group`), and adds them to `scene`.

## Shared object utilities used along the way

- `world/objects/Camera.js` — `Camera({ canvas, fov=75, sizes, near=0.1, far=2000, controls=true })`. Wraps a `PerspectiveCamera` + optional `OrbitControls`. Exposes `.resize()` and `.update()`.
- `world/objects/Renderer.js` — `Renderer({ canvas, sizes, scene, camera })`. Wraps `WebGLRenderer` (tone mapping, shadow map, size/pixel-ratio). Exposes `.resize()` and `.update()`, which calls `renderer.render(scene, camera.perspectiveCamera)` (skipped when `usePostProcessing` is true, used by `shaderTestWorld/PostProcessing.js`).

## Variant: scenes with real asset loading

`portalWorld` and `animalWorld` follow the identical chain but swap the `resources` stub for a real [`Resources`](resources.md) instance and defer scene construction until its `'ready'` event fires. See `world/portalWorld/` or `world/animalWorld/` for that variant end to end.

See [scenes.md](scenes.md) for the full list of scenes and how each one varies on this pattern, and [index.md](index.md) for the top-level overview.
