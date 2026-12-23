/**
 * Test for the order of work in one BaseExperience frame.
 */
import { expect, it } from 'vitest';
import { BaseExperience } from './BaseExperience';

it('updates the world before rendering, so a frame shows its own state', () => {
  const order = [];
  class StubExperience extends BaseExperience {
    cameraOptions() {
      return { controls: false };
    }
    createRenderer() {
      return { update: () => order.push('render'), resize() {}, dispose() {} };
    }
    createWorld() {
      return { update: () => order.push('world') };
    }
  }

  const experience = new StubExperience(document.createElement('canvas'));
  experience.update();
  experience.destroy();

  expect(order).toEqual(['world', 'render']);
});
