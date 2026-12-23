/**
 * perlinClassic3D — TSL port of Stefan Gustavson's classic Perlin 3D noise,
 * term for term with ../includes/perlinClassic3D.glsl. Scenes have thresholds
 * tuned to this exact field, so it is not interchangeable with mx_noise.
 */
import { Fn, dot, floor, fract, mix, mod, step, vec2, vec3, vec4 } from "three/tsl";

const permute = (x) => mod(x.mul(34).add(1).mul(x), 289);

const taylorInvSqrt = (r) => r.mul(-0.85373472095314).add(1.79284291400159);

const fade = (t) =>
  t.mul(t).mul(t).mul(t.mul(t.mul(6).sub(15)).add(10));

const cornerGradients = (hash) => {
  const scaled = hash.div(7).toVar();
  const y = fract(floor(scaled).div(7)).sub(0.5).toVar();
  const x = fract(scaled).toVar();
  const z = vec4(0.5).sub(x.abs()).sub(y.abs()).toVar();
  const below = step(z, vec4(0)).toVar();

  const gx = x.sub(below.mul(step(0, x).sub(0.5))).toVar();
  const gy = y.sub(below.mul(step(0, y).sub(0.5))).toVar();

  const gradients = ["x", "y", "z", "w"].map((lane) =>
    vec3(gx[lane], gy[lane], z[lane]).toVar(),
  );
  const norm = taylorInvSqrt(
    vec4(...gradients.map((gradient) => dot(gradient, gradient))),
  ).toVar();

  return gradients.map((gradient, index) =>
    gradient.mul(norm[["x", "y", "z", "w"][index]]),
  );
};

export const perlinClassic3D = /*@__PURE__*/ Fn(
  ([position]) => {
    const cell = floor(position).toVar();
    const near = mod(cell, 289).toVar();
    const far = mod(cell.add(1), 289).toVar();
    const f0 = fract(position).toVar();
    const f1 = f0.sub(1).toVar();

    const ix = vec4(near.x, far.x, near.x, far.x);
    const iy = vec4(near.y, near.y, far.y, far.y);
    const ixy = permute(permute(ix).add(iy)).toVar();

    const [g000, g100, g010, g110] = cornerGradients(permute(ixy.add(near.z)));
    const [g001, g101, g011, g111] = cornerGradients(permute(ixy.add(far.z)));

    const nearFace = vec4(
      dot(g000, f0),
      dot(g100, vec3(f1.x, f0.y, f0.z)),
      dot(g010, vec3(f0.x, f1.y, f0.z)),
      dot(g110, vec3(f1.x, f1.y, f0.z)),
    );
    const farFace = vec4(
      dot(g001, vec3(f0.x, f0.y, f1.z)),
      dot(g101, vec3(f1.x, f0.y, f1.z)),
      dot(g011, vec3(f0.x, f1.y, f1.z)),
      dot(g111, f1),
    );

    const blend = fade(f0).toVar();
    const alongZ = mix(nearFace, farFace, blend.z).toVar();
    const alongY = mix(
      vec2(alongZ.x, alongZ.y),
      vec2(alongZ.z, alongZ.w),
      blend.y,
    ).toVar();

    return mix(alongY.x, alongY.y, blend.x).mul(2.2);
  },
  { position: "vec3", return: "float" },
);
