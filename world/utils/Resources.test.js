/**
 * Tests for Resources.whenReady — the late-subscriber path WebGPU scenes rely
 * on when a warm cache finishes loading before the renderer has initialised.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Resources } from './Resources';

const sources = [{ name: 'model', type: 'stubbed', path: '/model.glb' }];

describe('Resources.whenReady', () => {
  beforeEach(() => vi.spyOn(console, 'log').mockImplementation(() => {}));
  afterEach(() => vi.restoreAllMocks());

  it('waits for loading when subscribed early, and calls back once', () => {
    const resources = new Resources(sources);
    const callback = vi.fn();

    resources.whenReady(callback);
    expect(callback).not.toHaveBeenCalled();

    resources.sourceLoaded(sources[0], {});
    expect(callback).toHaveBeenCalledTimes(1);
  });

  it('calls back immediately when loading has already finished', () => {
    const resources = new Resources(sources);
    resources.sourceLoaded(sources[0], {});

    const callback = vi.fn();
    resources.whenReady(callback);

    expect(callback).toHaveBeenCalledTimes(1);
  });

  it('can be unsubscribed before loading finishes', () => {
    const resources = new Resources(sources);
    const callback = vi.fn();

    resources.whenReady(callback);
    resources.off('ready');
    resources.sourceLoaded(sources[0], {});

    expect(callback).not.toHaveBeenCalled();
  });
});
