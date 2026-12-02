/**
 * Composition root for the Sine scene. Owns the SinePoints object that
 * renders a point cloud along an animated sine wave.
 */
import { createSineWave } from "./actors/createSineWave";
import SinePoints from "./SineWave";
export default class SineWorld {
  constructor(experience) {
    this.experience = experience;
    this.scene = experience.scene;
    this.sine = createSineWave({
      scene: this.scene,
      debug: experience.debug,
      params: {
        count: 100,
        size: 5,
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
