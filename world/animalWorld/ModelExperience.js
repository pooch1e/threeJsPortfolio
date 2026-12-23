/**
 * Entry point for the Animal scene. Loads the GLTF models and builds the
 * World that renders the fox, rat, floor and lighting.
 */
import { World } from "./World.js";
import { BaseExperience } from "../BaseExperience.js";
import { Resources } from "../utils/Resources.js";
import { pickSources } from "../sources/pickSources.js";

export class ModelExperience extends BaseExperience {
  createResources() {
    return new Resources(
      pickSources(
        "foxModel",
        "ratModel",
        "ratDiffTexture",
        "ratNormalTexture",
        "ratARMTexture",
        "grassColorTexture",
        "grassNormalTexture",
        "environmentMapTexture",
      ),
    );
  }

  createWorld() {
    return new World(this);
  }
}
