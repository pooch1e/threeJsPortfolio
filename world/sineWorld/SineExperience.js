/**
 * Entry point for the Sine scene. Its controls live in the WebGPU Inspector,
 * which is loaded only in debug mode.
 */
import SineWorld from "./SineWorld.js";
import { TslBaseExperience } from "../../tslWorld/TslBaseExperience.js";

export class SineExperience extends TslBaseExperience {
  rendererOptions() {
    return { inspector: this.debug.active };
  }

  createWorld() {
    return new SineWorld(this);
  }
}
