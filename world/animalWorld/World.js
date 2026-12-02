/**
 * Composition root for the Animal scene. Builds the floor, fox, rat and
 * environment once the GLTF models have loaded, then drives the fox's
 * animation mixer each frame.
 */
import { createEnvironment } from "./actors/createEnvironment.js";
import { createFloor } from "./actors/createFloor.js";
import { createFox } from "./actors/createFox.js";
import { createRat } from "./actors/createRat.js";
export class World {
  constructor(experience) {
    this.experience = experience;
    this.scene = experience.scene;
    this.resources = experience.resources;

    this.resources.on("ready", () => {
      const { scene, resources, debug } = experience;
      this.floor = createFloor({ scene, resources });
      this.fox = createFox({ scene, resources, debug });
      this.rat = createRat({ scene, resources });
      this.environment = createEnvironment({ scene, resources, debug });
    });
  }

  update(time) {
    this.fox?.update(time);
  }

  // Unsubscribing matters more than the child cleanup: leaving the route
  // before resources finish would otherwise let 'ready' build objects into
  // an already-disposed scene and GUI.
  destroy() {
    this.resources.off("ready");
    this.floor?.destroy?.();
    this.fox?.destroy?.();
    this.rat?.destroy?.();
    this.environment?.destroy?.();
  }
}
