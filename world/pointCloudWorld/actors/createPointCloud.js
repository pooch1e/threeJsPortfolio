import { mx_cell_noise_float } from "three/src/nodes/materialx/MaterialXNoise.js"
import { color, float, instanceIndex, sin, uniform, vec3 } from "three/tsl"
import { PointsNodeMaterial, Sprite } from "three/webgpu"

export const createPointCloud = ({ scene, audio, params }) => {
  const uniforms = {
    count: uniform(params.count),
    size: uniform(params.size),
    color: color(params.color),
    scale: uniform(params.scale),
    sineAmplitude: uniform(params.sineAmplitude),
  }
  
  const x = float(instanceIndex).mul(params.count)
  const y = sin(x.mul(mx_cell_noise_float()).add(uniforms.sineAmplitude.mul(x)))
  

  const material = new PointsNodeMaterial();
  material.size = uniforms.size;
  material.sizeAttenuation = false;
  material.positionNode = vec3(x, y, float(Math.random()))

  

  const points = new Sprite(material)
  points.count = uniforms.count;
  points.frustumCulled = true;

  scene.add(points);

  return {
    uniforms: {
      count: uniforms.count,
      color: uniforms.color,
      scale: uniforms.scale,
      sineAmplitude: uniforms.sineAmplitude
    }
  }
}