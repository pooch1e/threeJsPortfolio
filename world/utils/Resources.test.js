/**
 * Tests for Resources' 'ready' event, including listeners added after loading
 * has already finished.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Resources } from './Resources';

const sources = [{ name: 'model', type: 'stubbed', path: '/model.glb' }];

describe('Resources ready event', () => {
  let resources;
  let callback;

  beforeEach(() => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    resources = new Resources(sources);
    callback = vi.fn();
  });

  afterEach(() => vi.restoreAllMocks());

  it('calls an early listener once, when loading finishes', () => {
    resources.on('ready', callback);
    expect(callback).not.toHaveBeenCalled();

    resources.sourceLoaded(sources[0], {});
    expect(callback).toHaveBeenCalledTimes(1);
  });

  it('calls a late listener at once, namespaced or not', () => {
    resources.sourceLoaded(sources[0], {});

    resources.on('ready', callback);
    resources.on('ready.scene', callback);

    expect(callback).toHaveBeenCalledTimes(2);
  });

  it('does not replay other events', () => {
    resources.sourceLoaded(sources[0], {});
    resources.on('progress', callback);

    expect(callback).not.toHaveBeenCalled();
  });

  it('can be unsubscribed before loading finishes', () => {
    resources.on('ready', callback);
    resources.off('ready');
    resources.sourceLoaded(sources[0], {});

    expect(callback).not.toHaveBeenCalled();
  });
});
