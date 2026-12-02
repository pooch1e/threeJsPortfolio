/**
 * createEnvironment — sun light and HDR environment map for the Animal scene.
 * The env map is applied to every mesh already in the scene, so this must be
 * created after the other objects.
 */
import { DirectionalLight, SRGBColorSpace, Mesh, MeshStandardMaterial } from 'three';

export const createEnvironment = ({ scene, resources, debug }) => {
  const debugFolder = debug.active ? debug.ui.addFolder('environment') : null;

  const sunLight = new DirectionalLight('#ffffff', 4);
  sunLight.castShadow = true;
  sunLight.shadow.camera.far = 15;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.normalBias = 0.05;
  sunLight.position.set(3, 3, -2.25);
  scene.add(sunLight);

  const environmentMap = {
    intensity: 0.4,
    texture: resources.items.environmentMapTexture,
  };
  environmentMap.texture.colorSpace = SRGBColorSpace;
  scene.environment = environmentMap.texture;

  const updateMaterials = () => {
    scene.traverse((child) => {
      if (child instanceof Mesh && child.material instanceof MeshStandardMaterial) {
        child.material.envMap = environmentMap.texture;
        child.material.envMapIntensity = environmentMap.intensity;
        child.material.needsUpdate = true;
      }
    });
  };
  updateMaterials();

  if (debugFolder) {
    debugFolder.add(sunLight, 'intensity').name('sunLightIntensity').min(0).max(10).step(0.001);
    debugFolder.add(sunLight.position, 'x').name('sunLightX').min(-5).max(5).step(0.001);
    debugFolder.add(sunLight.position, 'y').name('sunLightY').min(-5).max(5).step(0.001);
    debugFolder.add(sunLight.position, 'z').name('sunLightZ').min(-5).max(5).step(0.001);
    debugFolder
      .add(environmentMap, 'intensity')
      .name('envMap Intensity')
      .min(0)
      .max(4)
      .step(0.001)
      .onChange(updateMaterials);
  }

  return {
    destroy() {
      scene.remove(sunLight);
      sunLight.dispose();
      scene.environment = null;
      environmentMap.texture.dispose();
      debugFolder?.destroy();
    },
  };
};
