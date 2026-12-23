/**
 * World for the Shader scene. Unlike the other worlds it swaps its content at
 * runtime: requestShader() downloads a demo and its assets, then replaces the
 * one on screen. Only the latest request is shown, and a demo that fails falls
 * back to the basic shader.
 *
 * `resolution` (device pixels) and `viewport` (CSS pixels) follow the window.
 * Demos put them in uniforms as they are, not copies, so they stay up to date.
 */
import { Vector2 } from 'three';
import { shaderPractices } from './shaderConfig';
import { Environment } from './Environment.js';
import { pickSources } from '../sources/pickSources.js';

const FALLBACK = 'basicShader';

export class World {
  constructor(experience) {
    this.experience = experience;
    this.scene = experience.scene;
    this.resources = experience.resources;
    this.shader = null;
    this.environment = null;
    this.latestRequest = 0;

    this.resolution = new Vector2();
    this.viewport = new Vector2();
    this.measure();
    experience.sizes.on('resize.shaderWorld', () => this.measure());

    this.requestShader(FALLBACK);
  }

  measure() {
    const { width, height, pixelRatio } = this.experience.sizes;
    this.viewport.set(width, height);
    this.resolution.set(width, height).multiplyScalar(pixelRatio);
  }

  async requestShader(key, canvas2D = null) {
    this.latestRequest += 1;
    const request = this.latestRequest;

    try {
      const { load, assets } = shaderPractices[key];
      const [{ default: ShaderClass }] = await Promise.all([
        load(),
        this.resources.load(pickSources(...assets)),
      ]);
      if (request !== this.latestRequest) return;

      this.show(key, ShaderClass, canvas2D);
    } catch (error) {
      if (request !== this.latestRequest) return;
      if (key === FALLBACK) {
        this.experience.fail(error);
        return;
      }
      console.error(`Failed to load ${key}, falling back to ${FALLBACK}:`, error);
      await this.requestShader(FALLBACK);
    }
  }

  // Demos share models and the scene background, so the old one has to let go
  // of them before the new one is built
  show(key, ShaderClass, canvas2D) {
    this.clear();

    const existing = new Set(this.scene.children);
    try {
      this.shader = new ShaderClass(this, canvas2D);
      if (key === 'leePerryShader') this.environment = new Environment(this);
    } catch (error) {
      this.clear();
      this.scene.remove(...this.scene.children.filter((child) => !existing.has(child)));
      throw error;
    }
  }

  clear() {
    this.shader?.destroy();
    this.shader = null;
    this.environment?.destroy();
    this.environment = null;

    this.scene.background = null;
    this.scene.environment = null;
    this.scene.backgroundBlurriness = 0;
  }

  update(time) {
    this.shader?.update(time);
  }

  destroy() {
    this.experience.sizes.off('resize.shaderWorld');
    this.latestRequest += 1;
    this.clear();
  }
}
