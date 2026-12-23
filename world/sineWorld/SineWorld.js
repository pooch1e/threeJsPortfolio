/**
 * Composition root for the Sine scene. Owns the SinePoints object that
 * renders a point cloud along an animated sine wave.
 */
import { createSineWave } from "./actors/createSineWave";
export default class SineWorld {
  constructor(experience) {
    this.experience = experience;
    this.scene = experience.scene;
    this.sine = createSineWave({
      scene: this.scene,
      inspector: experience.debug.active ? experience.renderer.renderer.inspector : null,
      params: {
        count: 100,
        size: 25,
        amplitude: 2,
        frequency: 2,
        speed: 1,
      },
    });
  }

  update(time) {
    if (this.sine) {
      this.sine.update(time);
    }
  }

  destroy() {
    if (this.sine) {
      this.sine.destroy();
    }
  }
}
