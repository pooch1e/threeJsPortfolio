/**
 * Resources — loads the asset list it is given (GLTF, textures, HDR, cube
 * and texture arrays), exposing them on `items` and emitting 'ready' once
 * every source has resolved. Failed loads resolve as null so one bad asset
 * cannot stall the scene. 'ready' fires once and is not replayed, so anything
 * that may subscribe after loading (every WebGPU scene, whose world waits for
 * the renderer) goes through whenReady().
 */
import EventEmitter from './EventEmitter.js';
import { TextureLoader, CubeTextureLoader } from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
export class Resources extends EventEmitter {
  constructor(sources) {
    super();

    this.sources = sources;

    this.items = {};
    this.toLoad = this.sources.length;
    this.loaded = 0;
    this.isReady = false;

    this.setLoaders();

    this.startLoading();
  }

  whenReady(callback) {
    if (this.isReady) callback();
    else this.on('ready', callback);
  }

  setLoaders() {
    this.loaders = {};

    this.loaders.gltfLoader = new GLTFLoader();
    this.loaders.textureLoader = new TextureLoader();
    this.loaders.hdrLoader = new HDRLoader();
    this.loaders.cubeTextureLoader = new CubeTextureLoader();
    this.loaders.dracoLoader = new DRACOLoader();
    this.loaders.dracoLoader.setDecoderPath('/static/draco/');
    this.loaders.gltfLoader.setDRACOLoader(this.loaders.dracoLoader);
  }

  startLoading() {
    for (const source of this.sources) {
      if (source.type === 'gltfModel') {
        this.loaders.gltfLoader.load(
          source.path,
          (file) => {
            this.sourceLoaded(source, file);
          },
          undefined,
          (error) => {
            console.error(`Error loading ${source.name}:`, error);
            this.sourceLoaded(source, null);
          }
        );
      } else if (source.type === 'texture') {
        this.loaders.textureLoader.load(
          source.path,
          (file) => {
            this.sourceLoaded(source, file);
          },
          undefined,
          (error) => {
            console.error(`Error loading ${source.name}:`, error);
            this.sourceLoaded(source, null);
          }
        );
      } else if (source.type === 'hdrTexture') {
        this.loaders.hdrLoader.load(
          source.path,
          (file) => {
            this.sourceLoaded(source, file);
          },
          undefined,
          (error) => {
            console.error(`Error loading ${source.name}:`, error);
            this.sourceLoaded(source, null);
          }
        );
      } else if (source.type === 'cubeTexture') {
        this.loaders.cubeTextureLoader.load(
          source.path,
          (file) => {
            this.sourceLoaded(source, file);
          },
          undefined,
          (error) => {
            console.error(`Error loading ${source.name}:`, error);
            this.sourceLoaded(source, null);
          }
        );
      } else if (source.type === 'textureArray') {
        const textures = [];
        let loadedCount = 0;
        const totalTextures = source.path.length;

        source.path.forEach((path, index) => {
          this.loaders.textureLoader.load(
            path,
            (texture) => {
              textures[index] = texture;
              loadedCount++;
              if (loadedCount === totalTextures) {
                this.sourceLoaded(source, textures);
              }
            },
            undefined,
            (error) => {
              console.error(`Error loading ${source.name}[${index}]:`, error);
              textures[index] = null;
              loadedCount++;
              if (loadedCount === totalTextures) {
                this.sourceLoaded(source, textures);
              }
            }
          );
        });
      }
    }
  }

  sourceLoaded(source, file) {
    this.items[source.name] = file;
    this.loaded++;

    if (this.loaded === this.toLoad) {
      console.log('All resources loaded!');
      this.isReady = true;
      this.trigger('ready');
    }
  }
}
