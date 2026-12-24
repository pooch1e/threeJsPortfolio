/**
 * Resources — loads the assets it is given and exposes them on `items` by name,
 * emitting 'ready' once every one has settled. load() can fetch more later, for
 * scenes that swap content at runtime.
 *
 * A failed asset becomes null and is listed in `failed`, so one bad file cannot
 * stall the scene. If a 'ready' listener then throws, `onError` receives it.
 *
 * A 'ready' listener added after loading has finished runs at once: WebGPU scenes
 * build their world only after the renderer has initialised, by which time a warm
 * cache may already have loaded everything.
 *
 * Resources owns what it loads: destroy() frees it, including anything that
 * arrives afterwards.
 */
import EventEmitter from './EventEmitter.js';
import { TextureLoader, CubeTextureLoader } from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { disposeScene } from './disposeScene.js';

const disposeItem = (item) => {
  if (Array.isArray(item)) item.forEach(disposeItem);
  else if (item?.scene) disposeScene(item.scene);
  else item?.dispose?.();
};

export class Resources extends EventEmitter {
  constructor(sources) {
    super();

    this.items = {};
    this.failed = [];
    this.requests = new Map();
    this.isReady = false;
    this.destroyed = false;
    this.onError = (error) => console.error(error);

    this.setLoaders();
    this.load(sources)
      .then(() => this.markReady())
      .catch((error) => this.onError(error));
  }

  on(names, callback) {
    const result = super.on(names, callback);

    if (this.isReady && callback) {
      const isReadyEvent = (name) => this.resolveName(name).value === 'ready';
      if (this.resolveNames(names).some(isReadyEvent)) callback();
    }

    return result;
  }

  setLoaders() {
    const textures = new TextureLoader();
    const cubes = new CubeTextureLoader();
    const hdrs = new HDRLoader();
    const models = new GLTFLoader();
    this.dracoLoader = new DRACOLoader().setDecoderPath('/static/draco/');
    models.setDRACOLoader(this.dracoLoader);

    this.loadByType = {
      gltfModel: ({ path }) => models.loadAsync(path),
      texture: ({ path }) => textures.loadAsync(path),
      hdrTexture: ({ path }) => hdrs.loadAsync(path),
      cubeTexture: ({ path }) => cubes.loadAsync(path),
      textureArray: ({ name, path }) =>
        Promise.all(
          path.map((url, index) =>
            this.settle(`${name}[${index}]`, textures.loadAsync(url)),
          ),
        ),
    };
  }

  /* Resolves once every source has settled. A source already requested is not fetched again. */
  load(sources) {
    const unknown = sources.find(({ type }) => !this.loadByType[type]);
    if (unknown) {
      throw new Error(`Unknown source type "${unknown.type}" for "${unknown.name}"`);
    }

    return Promise.all(
      sources.map((source) => {
        const { name, type } = source;
        if (!this.requests.has(name)) {
          const request = this.settle(name, this.loadByType[type](source));
          this.requests.set(name, request.then((item) => this.store(name, item)));
        }
        return this.requests.get(name);
      }),
    );
  }

  async settle(label, loading) {
    try {
      return await loading;
    } catch (error) {
      console.error(`Error loading ${label}:`, error);
      this.failed.push(label);
      return null;
    }
  }

  store(name, item) {
    if (this.destroyed) disposeItem(item);
    else this.items[name] = item;
  }

  markReady() {
    if (this.destroyed) return;
    this.isReady = true;
    this.trigger('ready');
  }

  destroy() {
    this.destroyed = true;
    Object.values(this.items).forEach(disposeItem);
    this.dracoLoader.dispose();
  }
}
