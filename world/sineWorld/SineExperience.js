/**
 * Entry point for the Sine scene.
 */
import SineWorld from "./SineWorld.js";
import { BaseExperience } from "../BaseExperience.js";
import { TslBaseExperience } from "../../tslWorld/TslBaseExperience.js";

export class SineExperience extends TslBaseExperience {
  createWorld() {
    return new SineWorld(this);
  }
}
