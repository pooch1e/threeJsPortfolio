/**
 * Tests for the start-up order of BaseExperience: assets and an async renderer
 * can finish in either order, and the world must get its content both ways.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BaseExperience } from './BaseExperience';
import { TextureLoader } from 'three';
import { Resources } from './utils/Resources';

const sources = [{ name: 'model', type: 'texture', path: '/model.png' }];

const createExperience = (rendererReady, options) => {
  const buildContent = vi.fn();
  let loadTexture;
  vi.spyOn(TextureLoader.prototype, 'loadAsync').mockReturnValue(
    new Promise((resolve) => {
      loadTexture = resolve;
    }),
  );

  class StubExperience extends BaseExperience {
    createResources() {
      return new Resources(sources);
    }

    cameraOptions() {
      return { controls: false };
    }

    createRenderer() {
      return {
        ready: rendererReady,
        update() {},
        resize() {},
        dispose() {},
      };
    }

    createWorld() {
      this.resources.on('ready', buildContent);
      return { update() {}, destroy() {} };
    }
  }

  const experience = new StubExperience(document.createElement('canvas'), options);
  const finishLoading = async () => {
    loadTexture({ dispose() {} });
    await new Promise((resolve) => { setTimeout(resolve); });
  };

  return { experience, buildContent, finishLoading };
};

describe('BaseExperience start-up', () => {
  let initRenderer;
  let rendererReady;
  let running;

  beforeEach(() => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    rendererReady = new Promise((resolve) => {
      initRenderer = resolve;
    });
  });

  afterEach(() => {
    running?.destroy();
    vi.restoreAllMocks();
  });

  it('builds the content when assets finish before the renderer', async () => {
    const { experience, buildContent, finishLoading } =
      createExperience(rendererReady);
    running = experience;

    await finishLoading();
    expect(buildContent).not.toHaveBeenCalled();

    initRenderer();
    await rendererReady;
    expect(buildContent).toHaveBeenCalledTimes(1);
  });

  it('builds the content when the renderer finishes before the assets', async () => {
    const { experience, buildContent, finishLoading } =
      createExperience(rendererReady);
    running = experience;

    initRenderer();
    await rendererReady;
    expect(buildContent).not.toHaveBeenCalled();

    await finishLoading();
    expect(buildContent).toHaveBeenCalledTimes(1);
  });

  it('builds the content on a synchronous renderer', async () => {
    const { experience, buildContent, finishLoading } =
      createExperience(undefined);
    running = experience;

    await finishLoading();
    expect(buildContent).toHaveBeenCalledTimes(1);
  });

  it('builds nothing once destroyed before the renderer was ready', async () => {
    const { experience, buildContent, finishLoading } =
      createExperience(rendererReady);

    experience.destroy();
    await finishLoading();
    initRenderer();
    await rendererReady;

    expect(buildContent).not.toHaveBeenCalled();
  });

  it('reports a renderer that fails to start', async () => {
    const onError = vi.fn();
    const failure = new Error('no adapter');
    const { experience, buildContent } = createExperience(Promise.reject(failure), { onError });
    running = experience;

    await vi.waitFor(() => expect(onError).toHaveBeenCalledWith(failure));
    expect(buildContent).not.toHaveBeenCalled();
  });

  it('stays quiet when it fails after being destroyed', async () => {
    const onError = vi.fn();
    const { experience } = createExperience(Promise.reject(new Error('late')), { onError });

    experience.destroy();
    await Promise.resolve();
    await Promise.resolve();

    expect(onError).not.toHaveBeenCalled();
  });
});
