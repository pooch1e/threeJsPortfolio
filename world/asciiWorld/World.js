/**
 * Composition root for the ASCII scene. Owns the ascii grid actor that
 * renders the mouse-reactive character grid.
 */
import { createAsciiGrid } from "./actors/createAsciiGrid.js";

export class World {
  constructor(experience) {
    this.experience = experience;
    this.scene = experience.scene;

    // A WebGPU canvas clears to transparent unless told otherwise
    experience.renderer.setClearColor("black");

    this.asciiGrid = createAsciiGrid({
      scene: this.scene,
      mouse: experience.mouse,
      sizes: experience.sizes,
      debug: experience.debug,
      params: {
        gridCount: 100,
        rippleRadius: 10,
        baseBrightness: 0.45,
        glyphFontScale: 0.8,
      },
    });
  }

  update() {
    this.asciiGrid?.update();
  }

  destroy() {
    this.asciiGrid?.destroy();
  }
}
