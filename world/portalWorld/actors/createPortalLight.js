/**
 * createPortalLight — the overhead area light, the Portal scene's only light.
 */
import { DataTexture, RectAreaLight, RectAreaLightNode } from "three/webgpu";

const createTexel = (rgba) => {
  const texture = new DataTexture(new Uint8Array(rgba), 1, 1);
  texture.needsUpdate = true;
  return texture;
};

export const createPortalLight = ({ scene, params }) => {
  // The scene was lit and coloured under WebGL without the area-light lookup
  // tables, which leaves area lights diffuse-only. WebGPU refuses to run
  // without tables, so it gets an identity transform and a zero specular
  // term; the real ones would add highlights the scene never had.
  const transformTable = createTexel([255, 0, 0, 255]);
  const specularTable = createTexel([0, 0, 0, 0]);

  RectAreaLightNode.setLTC({
    LTC_FLOAT_1: transformTable,
    LTC_FLOAT_2: specularTable,
    LTC_HALF_1: transformTable,
    LTC_HALF_2: specularTable,
  });

  const light = new RectAreaLight(params.color, params.intensity);
  light.position.y = params.height;
  light.lookAt(0, 0, 0);
  scene.add(light);

  return {
    destroy() {
      scene.remove(light);
      light.dispose();
      transformTable.dispose();
      specularTable.dispose();
    },
  };
};
