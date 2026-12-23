/**
 * Composition root for the Portal scene. Builds the portal model, the area
 * light above it and the drifting fireflies once the model has loaded, and
 * owns the backdrop colour.
 */
import { createFireflies } from "./actors/createFireflies.js";
import { createPortalLight } from "./actors/createPortalLight.js";
import { createPortalModel } from "./actors/createPortalModel.js";

export class World {
  constructor(experience) {
    this.experience = experience;
    this.scene = experience.scene;
    this.resources = experience.resources;
    this.debug = experience.debug;
    this.params = { clearColor: "#43351e" };

    this.resources.on("ready", () => this.build());
  }

  build() {
    const { scene, resources } = this;

    this.applyClearColor();
    this.setDebug();

    this.light = createPortalLight({
      scene,
      params: { color: "white", intensity: 5, height: 10 },
    });
    this.model = createPortalModel({ scene, resources });
    this.fireflies = createFireflies({
      scene,
      debugFolder: this.debugFolder,
      params: {
        count: 30,
        size: 100,
        spread: 4,
        depth: 2,
        depthOffset: 1,
        height: 2,
      },
    });
  }

  applyClearColor() {
    this.experience.renderer.setClearColor(this.params.clearColor);
  }

  setDebug() {
    if (!this.debug?.active) return;

    this.debugFolder = this.debug.ui.addFolder("Portal Blend");
    this.debugFolder
      .addColor(this.params, "clearColor")
      .onChange(() => this.applyClearColor());
  }

  update(time) {
    this.fireflies?.update(time);
  }

  destroy() {
    this.resources.off("ready");
    this.fireflies?.destroy();
    this.model?.destroy();
    this.light?.destroy();
    this.debugFolder?.destroy();
  }
}
