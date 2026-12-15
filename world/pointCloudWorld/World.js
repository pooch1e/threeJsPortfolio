/**
 * Composition root for the Point Cloud scene. Owns the point cloud actor that
 * renders the animated points and their random line connections.
 */
import { createPointCloud } from "./actors/createPointCloud";

export class World {
  constructor(experience) {
    this.experience = experience;
    this.scene = experience.scene;

    this.pointCloud = createPointCloud({
      scene: this.scene,
      audio: experience.audio,
      debug: experience.debug,
      params: {
        count: 1000,
        size: 0.05,
        color: 0xffffff,
        scale: 0.01,
        bandCount: 64,
        audioGain: 3,
        sineAmplitude: 0.5,
        connectionsPerPoint: 1,
        lineColor: 0xffffff,
        lineOpacity: 0.3,
        chanceToConnect: 0.5,
        rewiresPerBeat: 40,
      },
    });
  }

  update(time) {
    this.pointCloud?.update(time);
  }

  destroy() {
    this.pointCloud?.destroy();
  }
}
