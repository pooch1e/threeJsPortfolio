/**
 * Entry point for the Portal scene, rendered on WebGPU. Loads only the portal
 * model, then builds the World.
 */
import { World } from "./World.js";
import { TslBaseExperience } from "../../tslWorld/TslBaseExperience.js";
import { Resources } from "../utils/Resources.js";
import { sources } from "../sources/sources.js";

export class PortalExperience extends TslBaseExperience {
  createResources() {
    return new Resources(
      sources.filter((source) => source.name === "portalModel"),
    );
  }

  rendererOptions() {
    return { directOutput: true };
  }

  createWorld() {
    return new World(this);
  }
}
