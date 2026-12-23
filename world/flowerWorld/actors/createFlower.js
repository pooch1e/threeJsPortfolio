/**
 * createFlower — draws the shared simulation's particles as one flower, with
 * its own position and palette.
 *
 * The model's painted red channel says which part of the flower a point
 * belongs to, blending along colorA -> colorBase -> colorB. A particle's life
 * then shades it slightly darker or lighter, for some depth rather than flat
 * blocks of colour.
 */
import { Color, PointsNodeMaterial, Sprite } from "three/webgpu";
import {
  Discard,
  Fn,
  instancedBufferAttribute,
  max,
  mix,
  positionView,
  screenDPR,
  screenSize,
  smoothstep,
  uniform,
  uv,
  varying,
  vec3,
} from "three/tsl";

export const createFlower = ({ scene, simulation, params }) => {
  const { position, colorBase, colorA, colorB, size } = params;

  const baseUniform = uniform(new Color(colorBase));
  const colorAUniform = uniform(new Color(colorA));
  const colorBUniform = uniform(new Color(colorB));
  const sizeUniform = uniform(size);

  const particle = simulation.particles.toAttribute();
  const traits = instancedBufferAttribute(simulation.traits);

  const partColour = mix(
    mix(colorAUniform, baseUniform, smoothstep(0, 0.5, traits.y)),
    colorBUniform,
    smoothstep(0.5, 1, traits.y),
  );
  const shaded = varying(
    mix(
      partColour.mul(0.75),
      mix(partColour, vec3(1), 0.15),
      particle.w,
    ),
  );

  const material = new PointsNodeMaterial({
    transparent: false,
    sizeAttenuation: false,
    alphaToCoverage: false,
  });
  material.positionNode = particle.xyz;
  // Most of these are under a device pixel. GL rounds such points up to one,
  // sprites would thin out and vanish.
  material.sizeNode = max(
    sizeUniform.mul(traits.x).mul(screenSize.y).div(positionView.z.negate()),
    1,
  ).div(screenDPR);
  material.colorNode = Fn(() => {
    Discard(uv().distance(0.5).greaterThan(0.5));
    return shaded;
  })();

  const flower = new Sprite(material);
  flower.count = simulation.count;
  flower.frustumCulled = false;
  flower.position.set(position.x, position.y, position.z);
  scene.add(flower);

  return {
    destroy() {
      scene.remove(flower);
      material.dispose();
    },
  };
};
