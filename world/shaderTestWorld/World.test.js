/**
 * Tests for the Shader scene's switching: only the latest choice is shown, the
 * old demo goes before the new one arrives, and failures fall back cleanly.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Object3D, Scene } from 'three';
import EventEmitter from '../utils/EventEmitter';
import { World } from './World';
import { shaderPractices } from './shaderConfig';

const settle = () => new Promise((resolve) => { setTimeout(resolve); });

describe('Shader World', () => {
  const original = { ...shaderPractices };
  let world;
  let log;
  let downloads;
  let experience;

  const demo = (name, { assets = [], throws = false } = {}) => {
    class Demo {
      constructor({ scene }) {
        log.push(`build ${name}`);
        this.scene = scene;
        this.mesh = new Object3D();
        this.mesh.name = name;
        scene.add(this.mesh);
        if (throws) throw new Error(`${name} is broken`);
      }
      destroy() {
        log.push(`destroy ${name}`);
        this.scene.remove(this.mesh);
      }
    }
    shaderPractices[name] = {
      assets,
      load: () => new Promise((resolve) => { downloads[name] = () => resolve({ default: Demo }); }),
    };
  };

  const onScreen = () => experience.scene.children.map(({ name }) => name);

  beforeEach(async () => {
    log = [];
    downloads = {};
    const sizes = Object.assign(new EventEmitter(), { width: 100, height: 50, pixelRatio: 2 });
    experience = { sizes, scene: new Scene(), resources: { load: vi.fn().mockResolvedValue() }, fail: vi.fn() };
    ['basicShader', 'first', 'second'].forEach((name) => demo(name));
    world = new World(experience);
    downloads.basicShader();
    await settle();
    log = [];
  });

  afterEach(() => {
    Object.keys(shaderPractices).forEach((key) => delete shaderPractices[key]);
    Object.assign(shaderPractices, original);
    vi.restoreAllMocks();
  });

  it('removes the old demo before building the new one', async () => {
    world.requestShader('first');
    downloads.first();
    await settle();

    expect(log).toEqual(['destroy basicShader', 'build first']);
    expect(onScreen()).toEqual(['first']);
  });

  it('shows only the latest choice, whichever downloads first', async () => {
    world.requestShader('first');
    world.requestShader('second');
    downloads.second();
    await settle();
    downloads.first();
    await settle();

    expect(onScreen()).toEqual(['second']);
    expect(log).not.toContain('build first');
  });

  it('builds nothing when the page is left during a download', async () => {
    world.requestShader('first');
    world.destroy();
    downloads.first();
    await settle();

    expect(onScreen()).toEqual([]);
    expect(log).toEqual(['destroy basicShader']);
  });

  it('keeps the resolution demos share up to date', () => {
    const { resolution, viewport } = world;
    Object.assign(experience.sizes, { width: 300, height: 200 });
    experience.sizes.trigger('resize');

    expect(resolution.toArray()).toEqual([600, 400]);
    expect(viewport.toArray()).toEqual([300, 200]);
  });

  it('downloads only the assets the demo names', () => {
    demo('withModel', { assets: ['suzanneModel'] });
    world.requestShader('withModel');

    expect(experience.resources.load).toHaveBeenLastCalledWith([expect.objectContaining({ name: 'suzanneModel' })]);
  });

  it('falls back to the basic shader and leaves nothing of a broken demo', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    demo('broken', { throws: true });
    world.requestShader('broken');
    downloads.broken();
    await settle();
    downloads.basicShader();
    await settle();

    expect(onScreen()).toEqual(['basicShader']);
    expect(experience.fail).not.toHaveBeenCalled();
  });

  it('reports a failure of the fallback itself', async () => {
    demo('basicShader', { throws: true });
    world.requestShader('basicShader');
    downloads.basicShader();
    await settle();

    expect(experience.fail).toHaveBeenCalledWith(expect.objectContaining({ message: 'basicShader is broken' }));
  });

  it('names assets that exist, for every real demo', async () => {
    const { pickSources } = await import('../sources/pickSources');
    Object.values(original).forEach(({ assets }) => expect(() => pickSources(...assets)).not.toThrow());
  });
});
