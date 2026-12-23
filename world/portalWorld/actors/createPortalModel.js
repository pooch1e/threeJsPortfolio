/**
 * createPortalModel — places the loaded portal model in the scene.
 */
import { disposeScene } from "../../utils/disposeScene.js";

// The model ships without normals, so three derives them per pixel. On WebGPU
// that yields black pixels along creases; real per-face normals look the same
// without them.
const bakeFaceNormals = (model) => {
  model.traverse((child) => {
    if (!child.isMesh || child.geometry.attributes.normal) return;

    const faceted = child.geometry.toNonIndexed();
    faceted.computeVertexNormals();
    child.geometry.dispose();
    child.geometry = faceted;
    child.material.flatShading = false;
  });
};

export const createPortalModel = ({ scene, resources }) => {
  const model = resources.items.portalModel?.scene;
  if (!model) return { destroy() {} };

  bakeFaceNormals(model);
  model.rotation.y = -90;
  model.position.z = 2;
  scene.add(model);

  return {
    destroy() {
      scene.remove(model);
      disposeScene(model);
    },
  };
};
