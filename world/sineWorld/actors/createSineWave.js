/**
 * createSineWave — factory for a row of points riding an animated sine wave,
 * rendered on WebGPU with TSL. Each point is an instanced sprite whose
 * position is computed entirely on the GPU from its instance index.
 */
import { PointsNodeMaterial, Sprite } from "three/webgpu";
import {
  checker,
  color,
  float,
  instanceIndex,
  sin,
  time,
  uniform,
  uv,
  vec3,
} from "three/tsl";

export const createSineWave = ({ scene, params, inspector }) => {
  const { count, size, amplitude, frequency, speed } = params;

  const amplitudeUniform = uniform(amplitude);
  const frequencyUniform = uniform(frequency);
  const speedUniform = uniform(speed);

  const x = float(instanceIndex).div(count).mul(10).sub(5);
  const modulatedFrequency = frequencyUniform.add(sin(time.mul(0.5)));
  const y = sin(x.mul(modulatedFrequency).add(time.mul(speedUniform))).mul(
    amplitudeUniform,
  );

  const material = new PointsNodeMaterial();
  material.size = size;
  material.sizeAttenuation = false;
  material.colorNode = color("red");
  material.opacityNode = checker(uv().mul(4));
  material.positionNode = vec3(x, y, 0);

  if (inspector) {
    const gui = inspector.createParameters("Points Uniforms");
    gui.add(amplitudeUniform, "value", 1, 3, 0.2).name("amplitude");
    gui.add(frequencyUniform, "value", 1, 5, 0.2).name("frequency");
    gui.add(speedUniform, "value", 1, 5, 0.1).name("speed");
  }

  // WebGpu only honours sprites if you want points with sizes, points only renders pixel with size of 1 (tiny)
  const points = new Sprite(material);
  points.count = count;
  points.frustumCulled = false;
  scene.add(points);

  return {
    uniforms: {
      amplitude: amplitudeUniform,
      frequency: frequencyUniform,
      speed: speedUniform,
    },
    update() {},
    destroy() {
      material.dispose();
      scene.remove(points);
    },
  };
};
