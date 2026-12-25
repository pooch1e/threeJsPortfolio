/**
 * TslRenderer — WebGPU counterpart of world/objects/Renderer.js. Wraps
 * WebGPURenderer behind the same resize()/update() surface and exposes a
 * `ready` promise that resolves once the async device setup has finished;
 * nothing may render before then.
 *
 * `directOutput` tone-maps and encodes inside each material, the way
 * WebGLRenderer does, instead of in a final full-screen pass. Transparent
 * edges and additive glows then blend in display space, so scenes ported from
 * WebGL keep their look. Scenes using it set their backdrop through
 * setClearColor(), which leaves the colour untouched by tone mapping.
 */
import {
  WebGPURenderer,
  CineonToneMapping,
  Color,
  DirectRenderPipeline,
  InspectorBase,
  LinearSRGBColorSpace,
  NoToneMapping,
} from 'three/webgpu';

export class TslRenderer {
  constructor({
    canvas,
    sizes,
    scene,
    camera,
    forceWebGL = false,
    inspector = false,
    toneMapping = CineonToneMapping,
    directOutput = false,
  }) {
    this.canvas = canvas;
    this.sizes = sizes;
    this.scene = scene;
    this.camera = camera;
    this.directOutput = directOutput;

    this.renderer = new WebGPURenderer({
      canvas: this.canvas,
      antialias: true,
      forceWebGL,
    });
    this.renderer.toneMapping = toneMapping;
    this.renderer.toneMappingExposure = 1.75;
    this.renderer.setPixelRatio(this.sizes.pixelRatio);
    this.renderer.setSize(this.sizes.width, this.sizes.height);

    this.ready = this.setupAndInit(inspector);
  }

  async setupAndInit(inspector) {
    if (inspector) await this.attachInspector();
    if (this.directOutput) await this.initDirectOutput();
    else await this.renderer.init();
  }

  async attachInspector() {
    const { Inspector } = await import('three/addons/inspector/Inspector.js');
    if (this.disposed) return;

    this.inspector = new Inspector();
    this.renderer.inspector = this.inspector;
  }

  async initDirectOutput() {
    const { toneMapping, outputColorSpace } = this.renderer;

    // The WebGL fallback only asks for an antialiased canvas when no output
    // pass looks necessary at init, so the output settings are held back
    this.renderer.toneMapping = NoToneMapping;
    this.renderer.outputColorSpace = LinearSRGBColorSpace;
    await this.renderer.init();
    this.renderer.toneMapping = toneMapping;
    this.renderer.outputColorSpace = outputColorSpace;

    this.pipeline = new DirectRenderPipeline(this.renderer);
  }

  setClearColor(color) {
    const clearColor = new Color(color);
    // Clears bypass the materials, and with them the output encoding
    if (this.directOutput) clearColor.convertLinearToSRGB();
    this.renderer.setClearColor(clearColor, 1);
  }

  resize() {
    this.renderer.setPixelRatio(this.sizes.pixelRatio);
    this.renderer.setSize(this.sizes.width, this.sizes.height);
  }

  dispose() {
    this.disposed = true;
    this.detachInspector();
    this.pipeline?.dispose();

    // The WebGL fallback backend calls loseContext() on dispose. A StrictMode remount reuses the same attached canvas, so disposing here would kill the context the next renderer is drawing to.
    this.ready.then(() => {
      if (!this.canvas.isConnected) this.renderer.dispose();
    }, () => {});
  }

  detachInspector() {
    const { inspector } = this;
    if (!inspector) return;

    // Inspectors chain console hooks, so this one must be unhooked before the next renderer installs its own, i.e. synchronously, not after `ready`.
    this.renderer.inspector = new InspectorBase();

    // Inspector's own async init appends its panel after renderer.init() with no disposed check, so remove it again once that has run.
    const removePanel = () => {
      inspector.domElement.remove();
      inspector._domObserver?.disconnect();
    };
    this.ready.then(removePanel, removePanel);
  }

  update() {
    if (this.pipeline) {
      this.pipeline.render(this.scene, this.camera.perspectiveCamera);
      return;
    }

    this.renderer.render(this.scene, this.camera.perspectiveCamera);
  }
}
