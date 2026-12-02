/**
 * Composition root for the Animal scene. Builds the floor, fox, rat and
 * environment once the GLTF models have loaded, then drives the fox's
 * animation mixer each frame.
 */
import { Environment } from './Environment.js';
import { Floor } from './Floor.js';
import { createFox } from './createFox.js';
import { createRat } from './createRat.js';
export class World {
  constructor(experience) {
    this.experience = experience;
    this.scene = experience.scene;
    this.resources = experience.resources;

    this.resources.on('ready', () => {
      this.floor = new Floor(experience);
      this.fox = createFox({scene: this.scene, resources: this.resources, debug: this.experience.debug})
      this.rat = createRat({scene: this.scene, resources: this.resources});
      this.environment = new Environment(experience);
    });
  }

  update(time) {
    if (this.fox) {
      this.fox?.update(time);
    }
  }

  // Unsubscribing matters more than the child cleanup: leaving the route
  // before resources finish would otherwise let 'ready' build objects into
  // an already-disposed scene and GUI.
  destroy() {
    this.resources.off('ready');
    this.floor?.destroy?.();
    this.fox?.destroy?.();
    this.rat?.destroy?.();
    this.environment?.destroy?.();
  }
}
