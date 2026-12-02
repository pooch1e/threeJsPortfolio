import { BufferGeometry, Color, PointsNodeMaterial } from "three/webgpu";
import { Points, BufferAttribute } from "three";
export const createSineWave = ({ scene, debug, params }) => {
  const { count, amplitude, frequency, speed } = params;

  let geometry = new BufferGeometry();
  let positions = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    const x = (i / count) * 10 - 5;
    const y = Math.sin(x * frequency) * amplitude;
    const z = 0;

    positions[i3] = x;
    positions[i3 + 1] = y;
    positions[i3 + 2] = z;
  }

  geometry.setAttribute("position", new BufferAttribute(positions, 3));

  const material = new PointsNodeMaterial();
  material.colorNode = new Color('red')

  const points = new Points(geometry, material);
  scene.add(points);

  return {
    update(time) {
      if (time && positions) {
        // console.log(positions)

        const modulatedFrequency =
          frequency + Math.sin(time.elapsedTime * 0.00005);

        for (let i = 0; i < count; i++) {
          const i3 = i * 3;
          const x = positions[i3];
          positions[i3 + 1] =
            Math.sin(
              x * modulatedFrequency + time.elapsedTime * 0.001 * speed,
            ) * amplitude;
        }

        geometry.attributes.position.needsUpdate = true;
      }
    },
    destroy() {
      if (geometry) {
        geometry.dispose();
      }
      if (material) {
        material.dispose();
      }
      if (points) {
        scene.remove(points);
      }
    },
  };
};
