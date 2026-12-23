import { ShaderMaterial, Uniform, Color, DoubleSide, AdditiveBlending, SphereGeometry, Mesh, TorusKnotGeometry } from 'three';
import holographicVertex from './shaders/holographic/vertex.glsl';
import holographicFragment from './shaders/holographic/fragment.glsl';
export default class Hologram {
  constructor(world) {
    this.world = world;
    this.scene = this.world.scene;
    this.debug = this.world.experience.debug;
    this.resources = this.world.resources;

    this.paramaters = {
      color: '#70c1ff',
    };

    // Setup
    this.material = new ShaderMaterial({
      vertexShader: holographicVertex,
      fragmentShader: holographicFragment,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: new Uniform(0),
        uColor: new Uniform(new Color(this.paramaters.color)),
      },
      side: DoubleSide,
      blending: AdditiveBlending,
    });
    this.resource = this.resources.items.suzanneModel;

    this.setModels();
    this.setDebug();
  }

  setModels() {
    this.setSphere();
    this.setSuzanne();
    this.setTorus();
  }

  setSphere() {
    this.sphereGeometry = new SphereGeometry(1);

    this.sphereMesh = new Mesh(this.sphereGeometry, this.material);
    this.sphereMesh.position.x = 1;
    this.sphereMesh.position.y = 2;
    this.scene.add(this.sphereMesh);
  }

  setSuzanne() {
    this.suzanneModel = this.resource.scene.clone();
    this.suzanneModel.traverse((child) => {
      if (child.isMesh) {
        child.material = this.material;
      }
    });

    this.suzanneModel.position.y = 2;

    this.scene.add(this.suzanneModel);
  }

  setTorus() {
    this.torusGeometry = new TorusKnotGeometry(1);
    this.torusMesh = new Mesh(this.torusGeometry, this.material);
    this.torusMesh.position.x = -2;
    this.torusMesh.position.y = 2;

    this.scene.add(this.torusMesh);
  }

  setDebug() {
    if (this.debug.active) {
      this.debugFolder = this.debug.ui.addFolder('Holograph UI');

      this.debugFolder.addColor(this.paramaters, 'color').onChange(() => {
        this.material.uniforms.uColor.value.set(this.paramaters.color);
      });
    }
  }
  update(time) {
    if (time && this.material) {
      // Sphere
      this.sphereMesh.rotation.x = time.elapsedTime * 0.002;
      this.sphereMesh.rotation.y = time.elapsedTime * 0.001;

      // Suzanne
      this.suzanneModel.rotation.x = time.elapsedTime * 0.002;
      this.suzanneModel.rotation.y = time.elapsedTime * 0.001;

      // Torus
      this.torusMesh.rotation.x = time.elapsedTime * 0.002;
      this.torusMesh.rotation.y = time.elapsedTime * 0.001;

      // Uniforms

      this.material.uniforms.uTime.value = time.elapsedTime;
    }
  }
  destroy() {
    // Model
    if (this.suzanneModel) {
      this.scene.remove(this.suzanneModel);
      this.suzanneModel.traverse((child) => {
        if (child.isMesh) {
          child.geometry?.dispose();

          if (child.material) {
            if (child.material.map) child.material.map.dispose();
            if (child.material.normalMap) child.material.normalMap.dispose();
            child.material.dispose();
          }
        }
      });
    }

    if (this.sphereMesh) {
      this.scene.remove(this.sphereMesh);
      this.sphereMesh.traverse((child) => {
        if (child.isMesh) {
          child.geometry?.dispose();
          this.material?.dispose();
        }
      });
    }
    if (this.torusMesh) {
      this.scene.remove(this.torusMesh);
      this.torusMesh.traverse((child) => {
        if (child.isMesh) {
          child.geometry?.dispose();
          this.material?.dispose();
        }
      });
    }

    if (this.debugFolder) {
      this.debugFolder.destroy();
    }
  }
}
