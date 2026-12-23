/**
 * Tests for EventEmitter: namespaces, the three ways to unsubscribe, call order
 * and return values.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import EventEmitter from './EventEmitter';

describe('EventEmitter', () => {
  let emitter;
  let first;
  let second;

  beforeEach(() => {
    emitter = new EventEmitter();
    first = vi.fn();
    second = vi.fn();
  });

  it('passes its arguments to every listener, in any namespace', () => {
    emitter.on('move', first);
    emitter.on('move.tiles', second);
    emitter.trigger('move', [1, 2]);

    expect(first).toHaveBeenCalledWith(1, 2);
    expect(second).toHaveBeenCalledWith(1, 2);
  });

  it('triggers a single namespace', () => {
    emitter.on('move', first);
    emitter.on('move.tiles', second);
    emitter.trigger('move.tiles');

    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('runs listeners without a namespace first', () => {
    const order = [];
    emitter.on('resize.tiles', () => order.push('tiles'));
    emitter.on('resize', () => order.push('base'));
    emitter.trigger('resize');

    expect(order).toEqual(['base', 'tiles']);
  });

  it('listens to several names at once', () => {
    emitter.on('move click', first);
    emitter.trigger('move');
    emitter.trigger('click');

    expect(first).toHaveBeenCalledTimes(2);
  });

  it('removes only the given callback', () => {
    emitter.on('move', first);
    emitter.on('move', second);
    emitter.off('move', first);
    emitter.trigger('move');

    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('removes one namespace, or every one when none is named', () => {
    emitter.on('move', first);
    emitter.on('move.tiles', second);

    emitter.off('move.tiles');
    emitter.trigger('move');
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).not.toHaveBeenCalled();

    emitter.off('move');
    emitter.trigger('move');
    expect(first).toHaveBeenCalledTimes(1);
  });

  it('removes a whole namespace', () => {
    emitter.on('move.tiles', first);
    emitter.on('resize.tiles', first);
    emitter.on('resize', second);
    emitter.off('.tiles');
    emitter.trigger('move');
    emitter.trigger('resize');

    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('returns a function from on() that removes just that listener', () => {
    const unsubscribe = emitter.on('move', first);
    emitter.on('move', first);
    unsubscribe();
    emitter.trigger('move');

    expect(first).toHaveBeenCalledTimes(1);
  });

  it('returns what the last listener returned', () => {
    emitter.on('ask', () => 'first');
    emitter.on('ask', () => 'last');

    expect(emitter.trigger('ask')).toBe('last');
    expect(emitter.trigger('nobody')).toBeUndefined();
  });

  it('ignores an unknown event in a known namespace', () => {
    emitter.on('move.tiles', first);

    expect(() => emitter.trigger('resize.tiles')).not.toThrow();
    expect(() => emitter.off('resize.tiles')).not.toThrow();
  });

  it('refuses a listener that could never run', () => {
    expect(() => emitter.on('', first)).toThrow('needs an event name');
    expect(() => emitter.on('move')).toThrow("on('move') needs a callback");
  });
});
