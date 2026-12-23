/**
 * Entry point for the Flower scene, rendered on WebGPU. Loads the flower GLTF
 * model, then builds the World (compute-driven particle flowers and a
 * background text grid) once that model has finished loading.
 */
import { TslBaseExperience } from "../../tslWorld/TslBaseExperience.js";
import { World } from "./World.js";
import { Resources } from "../utils/Resources.js";
import { sources } from "../sources/sources.js";

export class FlowerExperience extends TslBaseExperience {
  createResources() {
    return new Resources(
      sources.filter((source) => source.name === "flowerModel"),
    );
  }

  rendererOptions() {
    return { directOutput: true };
  }

  createWorld() {
    return new World(this);
  }

  initWorld() {
    this.resources.on("ready", () => {
      this.world = this.createWorld();
    });
  }
}
