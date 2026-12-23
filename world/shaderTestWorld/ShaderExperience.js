/**
 * Entry point for the Shader scene. Starts with no assets, because the World
 * loads each demo's own when it is chosen, and wires a Mouse for the shaders
 * that raycast.
 */
import { World } from "./World.js";

import { Mouse } from "../utils/Mouse.js";
import { BaseExperience } from "../BaseExperience.js";
import { Resources } from "../utils/Resources.js";

export class ShaderExperience extends BaseExperience {
  createResources() {
    return new Resources([]);
  }

  createWorld() {
    return new World(this);
  }

  setupUtils() {
    this.mouse = new Mouse(this.canvas, this.camera);
  }
}
