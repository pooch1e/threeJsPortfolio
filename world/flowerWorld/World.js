/**
 * Composition root for the Flower scene. Owns three sub-systems:
 *  - createFlowerSimulation: one shared flow-field particle simulation.
 *  - createFlower (x3, FLOWER_PLACEMENTS below): each draws that shared
 *    simulation at its own position with its own palette.
 *  - createTextGrid: decorative scrolling-text tiles parented to the camera,
 *    so they read as a fixed background regardless of camera orbit.
 */
import { createFlower } from "./actors/createFlower.js";
import { createFlowerSimulation } from "./actors/createFlowerSimulation.js";
import { createTextGrid } from "./actors/createTextGrid.js";

const FLOWER_PLACEMENTS = [
  {
    position: { x: -2.5, y: -1, z: 1 },
    colorBase: "#2A2D33",
    colorA: "#3B5C8C",
    colorB: "#8C3B5C",
  },
  {
    position: { x: 0, y: -1, z: 1 },
    colorBase: "#332E2A",
    colorA: "#8C6B3B",
    colorB: "#8C3B4E",
  },
  {
    position: { x: 2.5, y: -1, z: 1 },
    colorBase: "#2E2A33",
    colorA: "#3B8C6B",
    colorB: "#5C3B8C",
  },
];

export class World {
  constructor(experience) {
    this.experience = experience;
    this.scene = experience.scene;

    experience.renderer.setClearColor("#C3C0C2");

    this.simulation = createFlowerSimulation({
      scene: this.scene,
      resources: experience.resources,
      renderer: experience.renderer.renderer,
      debug: experience.debug,
      params: { span: 3, fieldInfluence: 0.5, decayPerSecond: 0.3 },
    });
    this.flowers = FLOWER_PLACEMENTS.map((placement) =>
      createFlower({
        scene: this.scene,
        simulation: this.simulation,
        params: { ...placement, size: 0.005 },
      }),
    );
    this.textGrid = createTextGrid({
      scene: this.scene,
      camera: experience.camera.perspectiveCamera,
      sizes: experience.sizes,
    });
  }

  update(time) {
    this.simulation.update(time);
    this.textGrid.update();
  }

  destroy() {
    this.flowers.forEach((flower) => flower.destroy());
    this.simulation.destroy();
    this.textGrid.destroy();
  }
}
