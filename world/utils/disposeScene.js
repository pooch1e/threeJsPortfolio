/**
 * disposeScene — frees the GPU memory held by everything under `scene`:
 * geometries, materials, and textures whether they sit on the material or in a
 * shader's uniforms. Also frees a Scene's own background and environment.
 */
const disposeValue = (value) => {
  if (Array.isArray(value)) value.forEach(disposeValue);
  else if (typeof value?.dispose === "function") value.dispose();
};

const disposeMaterial = (material) => {
  Object.values(material).forEach(disposeValue);
  Object.values(material.uniforms ?? {}).forEach((uniform) => disposeValue(uniform?.value));
  material.dispose();
};

export function disposeScene(scene) {
  scene.traverse((child) => {
    // Every Sprite shares one geometry that three owns
    if (!child.isSprite) child.geometry?.dispose();
    if (child.material) [child.material].flat().forEach(disposeMaterial);
  });

  disposeValue(scene.background);
  disposeValue(scene.environment);
}
