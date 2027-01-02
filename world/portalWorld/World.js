/**
 * Composition root for the Portal scene. Builds the baked portal model
 * and the fireflies drifting over it once the model has loaded, and owns the
 * backdrop colour. Nothing here is lit at runtime.
 */
import { createFireflies } from "./actors/createFireflies.js";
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

    this.model = createPortalModel({
      scene,
      resources,
      debugFolder: this.debugFolder,
      params: { innerColor: "#f08a24", rimColor: "#fff2d2", lampColor: "#ffe6b0" },
    });
    this.fireflies = createFireflies({
      scene,
      debugFolder: this.debugFolder,
      params: { count: 30, size: 100, spread: 4, baseHeight: 0.4, height: 2.2 },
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
    this.model?.update(time);
    this.fireflies?.update(time);
  }

  destroy() {
    this.resources.off("ready");
    this.fireflies?.destroy();
    this.model?.destroy();
    this.debugFolder?.destroy();
  }
}
