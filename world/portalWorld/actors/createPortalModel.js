/**
 * createPortalModel — puts the baked model in the scene and gives each of its
 * three meshes its own material. The meshes are named by
 * resources/portal/bake.py, which also bakes all the lighting into `baked`.
 */
import { MeshBasicNodeMaterial } from "three/webgpu";
import { disposeScene } from "../../utils/disposeScene.js";
import { createPortalMaterial } from "./createPortalMaterial.js";

const MAX_ANISOTROPY = 8;

const replaceMaterial = (mesh, material) => {
  mesh.material.dispose();
  mesh.material = material;
};

const createBakedMaterial = (map) => {
  map.anisotropy = MAX_ANISOTROPY;
  return new MeshBasicNodeMaterial({ map });
};

export const createPortalModel = ({ scene, resources, debugFolder, params }) => {
  const model = resources.items.portalModel?.scene;
  if (!model) return { update() {}, destroy() {} };

  const baked = model.getObjectByName("baked");
  const lampGlass = model.getObjectByName("lampGlass");
  const portalSurface = model.getObjectByName("portalSurface");
  const portal = createPortalMaterial(params);

  replaceMaterial(baked, createBakedMaterial(baked.material.map));
  replaceMaterial(lampGlass, new MeshBasicNodeMaterial({ color: params.lampColor }));
  replaceMaterial(portalSurface, portal.material);
  scene.add(model);

  debugFolder?.addColor(portal.inner, "value").name("portalInner");
  debugFolder?.addColor(portal.rim, "value").name("portalRim");

  return {
    update(time) {
      portal.seconds.value = time.elapsedTime * 0.001;
    },
    destroy() {
      scene.remove(model);
      disposeScene(model);
    },
  };
};
