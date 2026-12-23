/**
 * createFlowerSimulation — the single flow-field particle simulation every
 * flower renders, run as a TSL compute pass over a storage buffer that holds
 * one vec4 per model vertex: position in xyz, life in w.
 *
 * The noise only depends on a particle's local position and time, not on where
 * a flower sits in the scene, so one pass can drive many differently placed
 * and coloured flowers; each applies its own transform and palette.
 *
 * update() throttles the compute to TARGET_FPS: flower motion doesn't need to
 * recompute every render frame to look right, and this is the expensive part
 * of the scene.
 */
import {
  InstancedBufferAttribute,
  Mesh,
  MeshBasicNodeMaterial,
  PlaneGeometry,
} from "three/webgpu";
import {
  Fn,
  If,
  floor,
  instanceIndex,
  instancedArray,
  normalize,
  smoothstep,
  storage,
  uint,
  uniform,
  uv,
  vec3,
  vec4,
} from "three/tsl";
import { disposeScene } from "../../utils/disposeScene.js";
import { buildRestParticles } from "../utils/flowerHelpers.js";
import { simplexNoise4d } from "../utils/simplexNoise4d.js";

const TARGET_FPS = 15;
const TICK_INTERVAL = 1000 / TARGET_FPS;

export const createFlowerSimulation = ({
  scene,
  resources,
  renderer,
  debug,
  params,
}) => {
  const model = resources.items.flowerModel.scene;
  const { position, color } = model.children[0].geometry.attributes;
  const count = position.count;
  const restParticles = buildRestParticles(position.array, params.span);

  let sinceTick = 0;
  let debugFolder;
  let bufferView;

  const particles = instancedArray(new Float32Array(restParticles), "vec4");
  const rest = instancedArray(restParticles, "vec4");

  const timeUniform = uniform(0);
  const deltaUniform = uniform(TICK_INTERVAL * 0.001);
  const influenceUniform = uniform(params.fieldInfluence);

  const step = Fn(() => {
    const stored = particles.element(instanceIndex);
    const particle = stored.toVar();
    const origin = rest.element(instanceIndex).xyz.toVar();
    const time = timeUniform.mul(0.2).toVar();

    If(particle.w.greaterThanEqual(1), () => {
      particle.assign(vec4(origin, 0));
    }).Else(() => {
      // Each axis samples a different moment so the three channels are
      // independent; one shared sample would only ever push diagonally
      const flow = normalize(
        vec3(
          simplexNoise4d(vec4(particle.xyz, time)),
          simplexNoise4d(vec4(particle.xyz, time.add(1.1))),
          simplexNoise4d(vec4(particle.xyz, time.add(2.2))),
        ),
      ).toVar();

      const threshold = influenceUniform.sub(0.5).mul(-2);
      const strength = smoothstep(
        threshold,
        1,
        simplexNoise4d(vec4(origin.mul(0.2), time.add(1))),
      );

      particle.assign(
        vec4(
          particle.xyz.add(flow.mul(deltaUniform).mul(strength).mul(0.5)),
          particle.w.add(deltaUniform.mul(params.decayPerSecond)),
        ),
      );
    });

    stored.assign(particle);
  })().compute(count);

  const traits = new InstancedBufferAttribute(new Float32Array(count * 2), 2);
  for (let i = 0; i < count; i++) {
    traits.setXY(i, 0.5 + Math.random() * 0.5, color.getX(i));
  }

  const createBufferView = () => {
    const side = Math.ceil(Math.sqrt(count));
    const texel = floor(uv().mul(side)).min(side - 1);
    const index = uint(texel.y.mul(side).add(texel.x)).min(uint(count - 1));

    // The WebGL fallback can only read a buffer by index through a PBO. That
    // flag needs its own node: on `particles` it would also reroute the
    // compute's reads and freeze the simulation. Even so, three does not
    // refresh that PBO here, so the fallback's view stays on the first frame.
    const readable = storage(particles.value, "vec4", count).setPBO(true);

    const material = new MeshBasicNodeMaterial({ visible: false });
    material.colorNode = readable.element(index).xyz;

    const view = new Mesh(new PlaneGeometry(3, 3), material);
    view.position.x = 3;
    scene.add(view);
    return view;
  };

  const setDebug = () => {
    if (!debug?.active) return;

    bufferView = createBufferView();

    debugFolder = debug.ui.addFolder("Flower Flow Field");
    debugFolder
      .add(influenceUniform, "value", 0, 1, 0.001)
      .name("Flow Field Influence");
    debugFolder.add(bufferView.material, "visible").name("Show GPGPU Buffer");
  };

  setDebug();

  return {
    count,
    particles,
    /* Per-particle point size in x, painted vertex red in y. */
    traits,
    update(time) {
      sinceTick += time.deltaTime;
      if (sinceTick < TICK_INTERVAL) return;
      sinceTick = 0;

      timeUniform.value = time.elapsedTime * 0.001;
      renderer.compute(step);
    },
    destroy() {
      debugFolder?.destroy();

      if (bufferView) {
        scene.remove(bufferView);
        bufferView.geometry.dispose();
        bufferView.material.dispose();
      }

      step.dispose();
      particles.value.dispose();
      rest.value.dispose();
      disposeScene(model);
    },
  };
};
