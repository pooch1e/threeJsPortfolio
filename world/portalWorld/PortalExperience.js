/**
 * Entry point for the Portal scene, rendered on WebGPU. Loads only the portal
 * model, frames it to fit the viewport and keeps the orbit above ground.
 */
import { NoToneMapping, Vector3 } from "three";
import { World } from "./World.js";
import { TslBaseExperience } from "../../tslWorld/TslBaseExperience.js";
import { Resources } from "../utils/Resources.js";
import { pickSources } from "../sources/pickSources.js";
import { fitDistance } from "./utils/framing.js";

const FOV = 45;
const SCENE_RADIUS = 2.5;
const TARGET = new Vector3(0, 0.75, 0);
const VIEW_DIRECTION = new Vector3(0.3, 0.3, 1).normalize();

export class PortalExperience extends TslBaseExperience {
  createResources() {
    return new Resources(pickSources("portalModel"));
  }

  // The bake is already tone mapped, so a second curve would wash it out
  rendererOptions() {
    return { toneMapping: NoToneMapping, directOutput: true };
  }

  cameraOptions() {
    return { fov: FOV };
  }

  setupCamera() {
    const { active, controls } = this.camera;
    this.fittedDistance = this.measureFit();

    active.position.copy(VIEW_DIRECTION).multiplyScalar(this.fittedDistance).add(TARGET);

    controls.target.copy(TARGET);
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.enablePan = false;
    this.limitZoom();
    controls.update();
  }

  measureFit() {
    const aspect = this.sizes.width / this.sizes.height;
    return fitDistance({ radius: SCENE_RADIUS, fov: FOV, aspect });
  }

  limitZoom() {
    this.camera.controls.minDistance = this.fittedDistance * 0.45;
    this.camera.controls.maxDistance = this.fittedDistance * 1.6;
  }

  resize() {
    const previous = this.fittedDistance;
    this.fittedDistance = this.measureFit();
    this.limitZoom();
    this.camera.active.position
      .sub(TARGET)
      .multiplyScalar(this.fittedDistance / previous)
      .add(TARGET);

    super.resize();
  }

  createWorld() {
    return new World(this);
  }
}
