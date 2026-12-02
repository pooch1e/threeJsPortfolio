import { SRGBColorSpace } from 'three';
import { disposeScene } from '../../utils/disposeScene';

export const createRat = ({ scene, resources }) => {
  // get rat textures/models

  const resource = resources.items.ratModel;
  const model = resource.scene;
  model.scale.set(50, 50, 50);

  const ratDiff = resources.items.ratDiffTexture;
  const ratNormal = resources.items.ratNormalTexture;
  const ratARM = resources.items.ratARMTexture;

  ratDiff.colorSpace = SRGBColorSpace;

  ratDiff.flipY = false;
  ratNormal.flipY = false;
  ratARM.flipY = false;

  // set uv on mesh
  model.traverse((child) => {
    if (child.isMesh) {
      if (!child.geometry.attributes.uv2) {
        child.geometry.setAttribute('uv2', child.geometry.attributes.uv)
      }

      child.material.map = ratDiff;
      child.material.normalMap = ratNormal;
      child.material.roughnessMap = ratARM;
      child.material.aoMap = ratARM;
      child.material.metalnessMap = ratARM;

      child.material.aoMapIntensity = 1;
      child.material.roughness = 1; // Let roughnessMap control it
      child.material.metalness = 1; // Let metalnessMap control it

      child.material.needsUpdate = true;
      child.castShadow = true;
      child.receiveShadow = true;
    }
  })
  scene.add(model);

  return {
    // not needed unless rat leaves IN scene, as useWorld orchestrates disposal
    destroy() {
      scene.remove(model);
      disposeScene(model);
    }  
  }
}