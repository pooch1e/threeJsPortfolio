/**
 * EventEmitter — named events with optional namespaces, after Three.js Journey.
 * 'resize.tiles' listens to 'resize' under the namespace 'tiles', so a scene can
 * remove its own listeners by name without touching anyone else's. Several names
 * can be given at once, separated by spaces, commas or slashes.
 *
 * Listeners without a namespace run first, then the rest in the order added.
 */
const BASE = 'base';

export default class EventEmitter {
  constructor() {
    this.listeners = [];
  }

  /* Returns a function that removes exactly this listener. */
  on(names, callback) {
    if (!names) throw new Error('on() needs an event name');
    if (typeof callback !== 'function') throw new Error(`on('${names}') needs a callback`);

    const added = this.resolveNames(names).map((name) => {
      const { value, namespace } = this.resolveName(name);
      return { value, namespace, callback };
    });
    this.listeners = [...this.listeners, ...added];

    return () => {
      this.listeners = this.listeners.filter((listener) => !added.includes(listener));
    };
  }

  /**
   * off('resize') removes it from every namespace, off('resize.tiles') from one,
   * and off('.tiles') removes the whole namespace. A callback narrows it further.
   */
  off(names, callback) {
    this.resolveNames(names).forEach((name) => {
      const target = this.resolveName(name);
      this.listeners = this.listeners.filter(
        (listener) =>
          !this.matches(listener, target) || (callback && listener.callback !== callback),
      );
    });

    return this;
  }

  /* Returns what the last listener returned, or undefined when there are none. */
  trigger(name, args = []) {
    const target = this.resolveName(this.resolveNames(name)[0]);
    const matching = this.listeners.filter((listener) => this.matches(listener, target));
    const isBase = ({ namespace }) => namespace === BASE;

    return [
      ...matching.filter(isBase),
      ...matching.filter((listener) => !isBase(listener)),
    ].reduce((_, { callback }) => callback(...args), undefined);
  }

  matches(listener, { value, namespace }) {
    return (
      (value === '' || listener.value === value) &&
      (namespace === BASE || listener.namespace === namespace)
    );
  }

  resolveNames(names) {
    return names
      .replace(/[^a-zA-Z0-9 ,/.]/g, '')
      .split(/[ ,/]+/)
      .filter(Boolean);
  }

  resolveName(name) {
    const [value, namespace] = name.split('.');
    return { value, namespace: namespace || BASE };
  }
}
