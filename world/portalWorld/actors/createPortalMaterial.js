/**
 * createPortalMaterial — the swirling light inside the arch. `uv(0)` places a
 * point in scene units around the centre; `uv(1).x` runs from 0 at the stones
 * to 1 in the middle, so the bright rim follows the arch's six sides.
 */
import { DoubleSide, MeshBasicNodeMaterial } from "three/webgpu";
import {
  atan,
  color,
  cos,
  float,
  mix,
  mx_noise_float,
  sin,
  smoothstep,
  uniform,
  uv,
  vec3,
} from "three/tsl";

const TWIST = 2.6;
const SPIN = 0.12;
const DRIFT = 0.18;

export const createPortalMaterial = ({ innerColor, rimColor }) => {
  const seconds = uniform(0);
  const inner = uniform(color(innerColor));
  const rim = uniform(color(rimColor));

  const point = uv(0).sub(0.5).mul(2);
  const radius = point.length();
  const angle = atan(point.y, point.x)
    .add(float(1).sub(radius).mul(TWIST))
    .sub(seconds.mul(SPIN));
  const swirled = vec3(cos(angle).mul(radius), sin(angle).mul(radius), seconds.mul(DRIFT));

  const warp = mx_noise_float(swirled.mul(2.2));
  const clouds = mx_noise_float(swirled.mul(3.4).add(warp.mul(1.4))).mul(0.5).add(0.5);
  const wisps = smoothstep(0.35, 0.85, clouds);

  const distanceFromRim = uv(1).x;
  const rimLight = smoothstep(0.42, 0, distanceFromRim.add(warp.mul(0.12)));

  const material = new MeshBasicNodeMaterial({ side: DoubleSide });
  material.colorNode = mix(inner, rim, wisps.mul(0.75).add(rimLight).clamp(0, 1));

  return { material, seconds, inner, rim };
};
