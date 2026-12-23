/**
 * simplexNoise4d — TSL port of the Ashima Arts / Ian McEwan 4D simplex noise
 * that drives the flower flow field, term for term with the GLSL original.
 */
import {
  Fn,
  clamp,
  dot,
  float,
  floor,
  fract,
  max,
  mod,
  step,
  vec2,
  vec3,
  vec4,
} from "three/tsl";

const UNSKEW = 0.138196601125010504;
const SKEW = 0.309016994374947451;

const permute = (x) => mod(x.mul(34).add(1).mul(x), 289);

const taylorInvSqrt = (r) => r.mul(-0.85373472095314).add(1.79284291400159);

const cornerGradient = /*@__PURE__*/ Fn(
  ([hash]) => {
    const steps = vec3(1 / 294, 1 / 49, 1 / 7);
    const xyz = floor(fract(vec3(hash).mul(steps)).mul(7))
      .mul(1 / 7)
      .sub(1)
      .toVar();
    const w = float(1.5).sub(dot(xyz.abs(), vec3(1))).toVar();

    const isNegative = step(0, vec4(xyz, w)).oneMinus().toVar();
    xyz.addAssign(isNegative.xyz.mul(2).sub(1).mul(isNegative.w));

    return vec4(xyz, w);
  },
  { hash: "float", return: "vec4" },
);

export const simplexNoise4d = /*@__PURE__*/ Fn(
  ([position]) => {
    const skewed = floor(position.add(dot(position, vec4(SKEW)))).toVar();
    const x0 = position
      .sub(skewed)
      .add(dot(skewed, vec4(UNSKEW)))
      .toVar();

    const isX = step(x0.yzw, x0.xxx).toVar();
    const isYZ = step(x0.zww, x0.yyz).toVar();
    const rank = vec4(
      isX.x.add(isX.y).add(isX.z),
      isX.x.oneMinus().add(isYZ.x).add(isYZ.y),
      isX.y.oneMinus().add(isYZ.x.oneMinus()).add(isYZ.z),
      isX.z.oneMinus().add(isYZ.y.oneMinus()).add(isYZ.z.oneMinus()),
    ).toVar();

    const i3 = clamp(rank, 0, 1).toVar();
    const i2 = clamp(rank.sub(1), 0, 1).toVar();
    const i1 = clamp(rank.sub(2), 0, 1).toVar();

    const x1 = x0.sub(i1).add(UNSKEW).toVar();
    const x2 = x0.sub(i2).add(2 * UNSKEW).toVar();
    const x3 = x0.sub(i3).add(3 * UNSKEW).toVar();
    const x4 = x0.sub(1).add(4 * UNSKEW).toVar();

    const cell = mod(skewed, 289).toVar();
    // GLSL's scalar permute floors its result as well; float error in the
    // vector one is left alone there, so it is here too
    const permuteScalar = (x) => floor(permute(x));
    const hash0 = permuteScalar(
      permuteScalar(
        permuteScalar(permuteScalar(cell.w).add(cell.z)).add(cell.y),
      ).add(cell.x),
    );
    const lane = (axis) => vec4(i1[axis], i2[axis], i3[axis], 1).add(cell[axis]);
    const hashes = permute(
      permute(permute(permute(lane("w")).add(lane("z"))).add(lane("y"))).add(
        lane("x"),
      ),
    ).toVar();

    const p0 = cornerGradient(hash0).toVar();
    const p1 = cornerGradient(hashes.x).toVar();
    const p2 = cornerGradient(hashes.y).toVar();
    const p3 = cornerGradient(hashes.z).toVar();
    const p4 = cornerGradient(hashes.w).toVar();

    const norm = taylorInvSqrt(
      vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)),
    ).toVar();
    p0.mulAssign(norm.x);
    p1.mulAssign(norm.y);
    p2.mulAssign(norm.z);
    p3.mulAssign(norm.w);
    p4.mulAssign(taylorInvSqrt(dot(p4, p4)));

    const m0 = max(
      vec3(0.6).sub(vec3(dot(x0, x0), dot(x1, x1), dot(x2, x2))),
      0,
    ).toVar();
    const m1 = max(vec2(0.6).sub(vec2(dot(x3, x3), dot(x4, x4))), 0).toVar();
    m0.mulAssign(m0);
    m1.mulAssign(m1);

    return dot(m0.mul(m0), vec3(dot(p0, x0), dot(p1, x1), dot(p2, x2)))
      .add(dot(m1.mul(m1), vec2(dot(p3, x3), dot(p4, x4))))
      .mul(49);
  },
  { position: "vec4", return: "float" },
);
