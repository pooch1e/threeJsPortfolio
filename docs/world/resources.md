# Resources (`world/utils/Resources.js`)

Loads the assets a scene asks for, and frees them. `extends EventEmitter` (see [event-emitter.md](event-emitter.md)).

## Manifest (`world/sources/sources.js`)

One array lists every asset in the project. A scene picks its own by name, so it downloads nothing else:

```js
createResources() {
  return new Resources(pickSources("foxModel", "grassColorTexture"));
}
```

`pickSources()` throws on a name that isn't in the manifest. An entry looks like this:

```js
{ name: "foxModel", type: "gltfModel", path: "/static/models/Fox/glTF/Fox.gltf" }
```

| `type` | Loader |
|---|---|
| `"gltfModel"` | `GLTFLoader` (with `DRACOLoader`, decoder path `/static/draco/`) |
| `"texture"` | `TextureLoader` |
| `"hdrTexture"` | `HDRLoader` |
| `"cubeTexture"` | `CubeTextureLoader` (`path` is an array of 6 face URLs) |
| `"textureArray"` | `TextureLoader` for each path, kept in order |

An unknown type throws.

## Lifecycle

- `'ready'` fires once every asset has settled, and at once for a listener added later.
- A failed asset is stored as `null` and named in `failed`, so one bad file can't stall the scene. If the scene then can't be built, `BaseExperience` reports the error and the error page shows.
- `load(sources)` fetches more later without repeating a download. The shader page uses it for each demo.
- `destroy()` frees everything loaded, including anything still on its way. `BaseExperience` calls it.

## Consuming loaded assets

Once `'ready'` fires, `items` is a flat `name -> asset` map. Object classes read the keys they need directly:

```js
// world/portalWorld/actors/createPortalModel.js
const model = resources.items.portalModel?.scene;
```

```js
// world/flowerWorld/actors/createFlowerSimulation.js
const model = resources.items.flowerModel.scene;
```

## Real `Resources` vs. stub `EventEmitter`

A scene's `World` constructor takes one of two paths:

- **Real loading** — `new Resources(pickSources(...))`, with scene construction in `resources.on("ready", ...)`. Used by `portalWorld`, `animalWorld`, `flowerWorld` and `tileFieldWorld`. `shaderTestWorld` starts empty and loads per demo.
- **Stub `EventEmitter`** — the `BaseExperience` default, for scenes with no assets: `rectPerception`, `pointCloudWorld`, `sineWorld` and `asciiWorld`.

WebGPU scenes build their `World` only after the renderer has initialised, by which time a warm cache may already have finished loading. `Resources.on('ready', …)` therefore runs a late subscriber's callback at once instead of leaving the scene blank.

If you're adding a new scene, check whether it needs external assets before deciding which path to take — the stub keeps the constructor shape identical, so switching later is a small change, not a rewrite.

See [index.md](index.md) for the wider architecture this fits into.
