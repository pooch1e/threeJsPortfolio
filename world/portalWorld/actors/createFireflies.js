/**
 * createFireflies — additive glowing points bobbing above the portal, drawn
 * with TSL as instanced sprites. `size` is in logical pixels at one unit of
 * view depth.
 */
import {
  AdditiveBlending,
  InstancedBufferAttribute,
  PointsNodeMaterial,
  Sprite,
} from "three/webgpu";
import {
  float,
  instancedBufferAttribute,
  max,
  positionView,
  screenDPR,
  sin,
  uniform,
  uv,
  vec3,
  vec4,
} from "three/tsl";

const buildPositions = ({ count, spread, depth, depthOffset }) => {
  const positions = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * spread;
    positions[i * 3 + 1] = (Math.random() - 0.5) * spread;
    positions[i * 3 + 2] = depthOffset + Math.random() * depth;
  }

  return positions;
};

export const createFireflies = ({ scene, debugFolder, params }) => {
  const { count, size, height } = params;

  const timeUniform = uniform(0);
  const sizeUniform = uniform(size);

  const restPosition = instancedBufferAttribute(
    new InstancedBufferAttribute(buildPositions(params), 3),
  );
  const scale = instancedBufferAttribute(
    new InstancedBufferAttribute(Float32Array.from({ length: count }, Math.random), 1),
  );

  const bob = sin(timeUniform.add(restPosition.x.mul(100))).mul(scale).mul(0.2);
  const strength = float(0.05).div(uv().distance(0.5)).sub(0.1).clamp(0, 1);

  const material = new PointsNodeMaterial({
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: false,
    alphaToCoverage: false,
  });
  material.positionNode = restPosition.add(vec3(0, bob, 0));
  // GL never rasterises a point below one device pixel, sprites happily do
  material.sizeNode = max(
    sizeUniform.mul(scale).div(positionView.z.negate()),
    float(1).div(screenDPR),
  );
  // fragmentNode skips tone mapping, which would dim the glow
  material.fragmentNode = vec4(1, 1, 1, strength);

  const fireflies = new Sprite(material);
  fireflies.count = count;
  fireflies.frustumCulled = false;
  fireflies.position.y = height;
  scene.add(fireflies);

  debugFolder?.add(sizeUniform, "value", 0, 500, 1).name("firefliesSize");

  return {
    update(time) {
      timeUniform.value = time.elapsedTime * 0.002;
    },
    destroy() {
      scene.remove(fireflies);
      material.dispose();
    },
  };
};
