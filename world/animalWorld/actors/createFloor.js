/**
 * createFloor — textured circular ground plane the fox and rat stand on.
 */
import { CircleGeometry, SRGBColorSpace, RepeatWrapping, MeshStandardMaterial, Mesh } from 'three';

export const createFloor = ({ scene, resources }) => {
  const geometry = new CircleGeometry(5, 64);

  const colorTexture = resources.items.grassColorTexture;
  colorTexture.colorSpace = SRGBColorSpace;
  colorTexture.repeat.set(1.5, 1.5);
  colorTexture.wrapS = RepeatWrapping;
  colorTexture.wrapT = RepeatWrapping;

  const normalTexture = resources.items.grassNormalTexture;
  normalTexture.repeat.set(1.5, 1.5);
  normalTexture.wrapS = RepeatWrapping;
  normalTexture.wrapT = RepeatWrapping;

  const material = new MeshStandardMaterial({
    map: colorTexture,
    normalMap: normalTexture,
  });

  const mesh = new Mesh(geometry, material);
  mesh.rotation.x = -Math.PI * 0.5;
  mesh.receiveShadow = true;
  scene.add(mesh);

  return {
    destroy() {
      scene.remove(mesh);
      geometry.dispose();
      material.dispose();
      colorTexture.dispose();
      normalTexture.dispose();
    },
  };
};
