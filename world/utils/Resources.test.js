/**
 * Tests for Resources: the 'ready' event, including listeners added after
 * loading has finished, failed and unknown sources, loading more later, and
 * freeing what was loaded.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TextureLoader } from 'three';
import { Resources } from './Resources';

const source = (name) => ({ name, type: 'texture', path: `/${name}.png` });

describe('Resources', () => {
  let pending;
  let callback;

  const finish = async (path, texture = { dispose: vi.fn() }) => {
    pending[path].resolve(texture);
    await vi.waitFor(() => expect(pending[path].settled).toBe(true));
    await new Promise((resolve) => { setTimeout(resolve); });
    return texture;
  };

  beforeEach(() => {
    pending = {};
    callback = vi.fn();
    vi.spyOn(TextureLoader.prototype, 'loadAsync').mockImplementation((path) => {
      const promise = new Promise((resolve, reject) => {
        pending[path] = { resolve, reject, settled: false };
      });
      const settled = () => {
        pending[path].settled = true;
      };
      promise.then(settled, settled);
      return promise;
    });
  });

  afterEach(() => vi.restoreAllMocks());

  it('calls an early listener once, when every source has loaded', async () => {
    const resources = new Resources([source('a'), source('b')]);
    resources.on('ready', callback);

    const a = await finish('/a.png');
    expect(callback).not.toHaveBeenCalled();

    await finish('/b.png');
    expect(callback).toHaveBeenCalledTimes(1);
    expect(resources.items.a).toBe(a);
  });

  it('calls a late listener at once, namespaced or not, but replays nothing else', async () => {
    const resources = new Resources([source('a')]);
    await finish('/a.png');

    resources.on('ready', callback);
    resources.on('ready.scene', callback);
    resources.on('progress', callback);

    expect(callback).toHaveBeenCalledTimes(2);
  });

  it('can be unsubscribed before loading finishes', async () => {
    const resources = new Resources([source('a')]);
    resources.on('ready', callback);
    resources.off('ready');
    await finish('/a.png');

    expect(callback).not.toHaveBeenCalled();
  });

  it('becomes ready with nothing to load', async () => {
    new Resources([]).on('ready', callback);

    await vi.waitFor(() => expect(callback).toHaveBeenCalledTimes(1));
  });

  it('records a failed source as null and still becomes ready', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const resources = new Resources([source('a')]);
    resources.on('ready', callback);
    pending['/a.png'].reject(new Error('404'));

    await vi.waitFor(() => expect(callback).toHaveBeenCalledTimes(1));
    expect(resources.items.a).toBeNull();
    expect(resources.failed).toEqual(['a']);
  });

  it('keeps the rest of an array when one of its textures fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const resources = new Resources([{ name: 'set', type: 'textureArray', path: ['/0.png', '/1.png'] }]);
    pending['/0.png'].reject(new Error('404'));
    const second = await finish('/1.png');

    expect(resources.items.set).toEqual([null, second]);
    expect(resources.failed).toEqual(['set[0]']);
  });

  it('reports an error thrown while building the scene', async () => {
    const resources = new Resources([source('a')]);
    const failure = new Error('texture is null');
    resources.onError = vi.fn();
    resources.on('ready', () => {
      throw failure;
    });
    await finish('/a.png');

    expect(resources.onError).toHaveBeenCalledWith(failure);
  });

  it('rejects an unknown source type instead of never becoming ready', () => {
    expect(() => new Resources([{ name: 'clip', type: 'video', path: '/a.mp4' }])).toThrow(
      'Unknown source type "video" for "clip"',
    );
  });

  it('loads more later without fetching anything twice', async () => {
    const resources = new Resources([source('a')]);
    const more = resources.load([source('a'), source('b')]);
    await finish('/a.png');
    await finish('/b.png');
    await more;

    expect(TextureLoader.prototype.loadAsync).toHaveBeenCalledTimes(2);
    expect(Object.keys(resources.items)).toEqual(['a', 'b']);
  });

  it('frees everything it loaded, including late arrivals', async () => {
    const resources = new Resources([source('a'), source('b')]);
    resources.on('ready', callback);
    const a = await finish('/a.png');

    resources.destroy();
    const b = await finish('/b.png');

    expect(a.dispose).toHaveBeenCalled();
    expect(b.dispose).toHaveBeenCalled();
    expect(callback).not.toHaveBeenCalled();
  });
});
