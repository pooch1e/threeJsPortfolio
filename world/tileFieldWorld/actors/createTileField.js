/**
 * createTileField — the grid itself. One mesh per rule, all six sharing a
 * single InstancedBufferGeometry of one instance per cell, so a rule costs a
 * draw call and a set of uniforms rather than a copy of the grid.
 *
 * Nothing about the field is computed in JavaScript: each rule's TSL
 * vertexNode reads its cell from aCell, evaluates the noise, applies the
 * cursor offsets, tests its rule's band and discards the cell by collapsing it
 * behind the far plane. The cursor is therefore a single uniform write per
 * step.
 *
 * Geometry is built from a plain InstancedBufferGeometry rather than an
 * InstancedMesh because the instances carry no per-instance matrix — position
 * comes entirely from aCell — and an InstancedMesh would both upload a matrix
 * per cell and derive its culling bounds from those identity matrices.
 *
 * `params` is read live on every step, so the debug panel edits it in place.
 */
import {
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  MeshBasicNodeMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  Vector2,
} from "three/webgpu";
import {
  Discard,
  Fn,
  attribute,
  cameraProjectionMatrix,
  distance,
  max,
  mix,
  modelViewMatrix,
  positionGeometry,
  select,
  texture,
  uniform,
  uv,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import { perlinClassic3D } from "../../shaders/tsl/perlinClassic3D";
import { SPRITE_SOURCE, SPRITES, MAX_COLS, MAX_ROWS } from "../tileFieldConfig";
import {
  computeGridDimensions,
  cursorToGridSpace,
  gridDiagonal,
} from "../utils/tileFieldHelpers";

const MAX_CELLS = MAX_COLS * MAX_ROWS;
const CURSOR_AT_REST = { x: 1e4, y: 1e4 };

const buildGeometry = () => {
  const plane = new PlaneGeometry(1, 1);
  const geometry = new InstancedBufferGeometry();
  geometry.index = plane.index;
  geometry.setAttribute("position", plane.attributes.position);
  geometry.setAttribute("uv", plane.attributes.uv);
  geometry.setAttribute(
    "aCell",
    new InstancedBufferAttribute(
      new Float32Array(MAX_CELLS * 2),
      2,
    ).setUsage(DynamicDrawUsage),
  );

  return geometry;
};

const createSharedUniforms = () => ({
  grid: uniform(new Vector2()),
  cursor: uniform(new Vector2()),
  cursorRadius: uniform(new Vector2()),
  cursorMagnitude: uniform(new Vector2()),
  valueMin: uniform(0),
  alphaThreshold: uniform(0),
});

const createRuleUniforms = () => ({
  fieldFrequency: uniform(0),
  fieldZ: uniform(0),
  band: uniform(new Vector2()),
  jGain: uniform(new Vector2()),
  lGain: uniform(new Vector2()),
  offset: uniform(0),
  size: uniform(0),
});

const createRuleMaterial = (shared, rule) => {
  const cell = attribute("aCell", "vec2");

  const noise = perlinClassic3D(
    vec3(cell.mul(rule.fieldFrequency), rule.fieldZ),
  );
  const value = mix(shared.valueMin, 1, noise.mul(0.5).add(0.5)).toVar();

  // aCell counts rows downwards from the top, as the original sketch does
  const inset = rule.offset.add(rule.size.mul(0.5));
  const centre = vec2(
    cell.x.add(inset).sub(shared.grid.x.mul(0.5)),
    shared.grid.y.mul(0.5).sub(cell.y.add(inset)),
  ).toVar();

  // radius <= 0 collapses t to 1: j reads as fully-near, l as fully-far,
  // matching the two falloffs' opposite directions
  const falloff = distance(centre, shared.cursor)
    .div(max(shared.cursorRadius, vec2(1e-4)))
    .clamp(0, 1)
    .toVar();
  const j = shared.cursorMagnitude.x.mul(falloff.x);
  const l = shared.cursorMagnitude.y.mul(falloff.y.oneMinus());

  const low = value.sub(rule.jGain.x.mul(j)).add(rule.lGain.x.mul(l));
  const high = value.sub(rule.jGain.y.mul(j)).add(rule.lGain.y.mul(l));
  const outsideBand = low
    .lessThanEqual(rule.band.x)
    .or(high.greaterThanEqual(rule.band.y));

  const tilePosition = vec4(
    positionGeometry.xy.mul(rule.size).add(centre),
    0,
    1,
  );
  // Beyond the far plane in both WebGPU's 0..w and WebGL's -w..w depth range,
  // so the cell is clipped before rasterising rather than drawn transparent
  const behindFarPlane = vec4(0, 0, 2, 1);

  const sprite = texture();
  const material = new MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
  });
  material.vertexNode = select(
    outsideBand,
    behindFarPlane,
    cameraProjectionMatrix.mul(modelViewMatrix).mul(tilePosition),
  );
  material.colorNode = Fn(() => {
    const colour = sprite.sample(uv()).toVar();
    Discard(colour.a.lessThan(shared.alphaThreshold));
    return colour;
  })();

  return { material, sprite };
};

export const createTileField = ({
  scene,
  camera,
  sizes,
  mouse,
  resources,
  params,
}) => {
  const textures = resources.items[SPRITE_SOURCE] ?? [];
  textures.forEach((spriteTexture) => {
    if (spriteTexture) spriteTexture.colorSpace = SRGBColorSpace;
  });

  const cursorNdc = new Vector2();
  let cursorPresent = false;
  let holdComplete = false;
  let firstUpdateAt = null;
  let lastStepAt = 0;
  let grid;

  const geometry = buildGeometry();
  const shared = createSharedUniforms();
  const fieldDrift = params.fields.map(() => 0);

  const rules = params.rules.map((rule, index) => {
    const uniforms = createRuleUniforms();
    const { material, sprite } = createRuleMaterial(shared, uniforms);

    const mesh = new Mesh(geometry, material);
    // Instances carry no matrices, so the geometry's bounds say nothing
    // about where the cells actually end up
    mesh.frustumCulled = false;
    // The original's later rules paint over its earlier ones
    mesh.renderOrder = index;
    scene.add(mesh);

    return { rule, uniforms, material, sprite, mesh };
  });

  const cursorGridPosition = () => {
    if (!cursorPresent || !holdComplete) return CURSOR_AT_REST;

    return cursorToGridSpace(
      cursorNdc.x,
      cursorNdc.y,
      grid.frustumWidth,
      grid.frustumHeight,
    );
  };

  /* The single place uniforms are written, so live debug edits have one seam
     to go through. */
  const applyParams = () => {
    const diagonal = gridDiagonal(grid.cols, grid.rows);
    const cursor = cursorGridPosition();

    shared.grid.value.set(grid.cols, grid.rows);
    shared.cursor.value.set(cursor.x, cursor.y);
    shared.cursorRadius.value.set(
      params.jRadiusFactor * diagonal,
      params.lRadiusFactor * diagonal,
    );
    shared.cursorMagnitude.value.set(params.jMagnitude, params.lMagnitude);
    shared.valueMin.value = params.valueMin;
    shared.alphaThreshold.value = params.alphaThreshold;

    rules.forEach(({ rule, uniforms, sprite, mesh }) => {
      uniforms.band.value.fromArray(rule.band);
      uniforms.jGain.value.fromArray(rule.jGain);
      uniforms.lGain.value.fromArray(rule.lGain);
      uniforms.offset.value = rule.offset;
      uniforms.size.value = rule.size;

      // Copied per rule rather than sharing one uniform per field: a compiled
      // node graph cannot be repointed when the panel switches a rule's field
      uniforms.fieldFrequency.value = params.fields[rule.field].frequency;
      uniforms.fieldZ.value = fieldDrift[rule.field];

      const spriteTexture = textures[SPRITES[rule.sprite]];
      mesh.visible = Boolean(spriteTexture);
      if (spriteTexture) sprite.value = spriteTexture;
    });
  };

  /* Sync, not debounced: the cursor mapping reads this frustum, so a stale
     copy mid-drag would offset the clearing from the pointer. */
  const rebuild = () => {
    grid = computeGridDimensions({
      width: sizes.width,
      height: sizes.height,
      cellDivisor: params.cellDivisor,
      bleed: params.bleed,
      mobileCellPx: params.mobileCellPx,
      mobileBreakpoint: params.mobileBreakpoint,
      maxCols: MAX_COLS,
      maxRows: MAX_ROWS,
    });

    if (grid.capped) {
      console.warn(
        `Tile field hit its ${MAX_COLS}x${MAX_ROWS} cell ceiling; cells are larger than cellDivisor asks for. Raise the ceiling or the divisor.`,
      );
    }

    const cells = geometry.attributes.aCell;
    for (let row = 0; row < grid.rows; row++) {
      for (let col = 0; col < grid.cols; col++) {
        cells.setXY(row * grid.cols + col, col, row);
      }
    }
    cells.needsUpdate = true;
    geometry.instanceCount = grid.cols * grid.rows;

    camera.setFrustumHeight(grid.frustumHeight);
    applyParams();
  };

  rebuild();
  sizes.on("resize.tileField", rebuild);
  mouse?.on("move.tileField", (position) => {
    cursorNdc.copy(position);
    cursorPresent = true;
  });
  mouse?.on("leave.tileField", () => {
    cursorPresent = false;
  });

  return {
    rebuild,
    /* Drift accumulates onto the offset, so changing one field's offset has to
       restart that field's accumulation — and only that field's, or nudging
       one slider would discard the other's drift. */
    resetFieldDrift(index) {
      fieldDrift[index] = params.fields[index].zOffset;
      applyParams();
    },
    update(time) {
      // Timed from the first frame this grid draws, not from the Experience's
      // clock: the sprites load first, and on a cold cache that alone can
      // outlast holdMs, skipping the static opening entirely
      firstUpdateAt ??= time.elapsedTime;

      if (!holdComplete) {
        if (time.elapsedTime - firstUpdateAt < params.holdMs) {
          applyParams();
          return;
        }

        holdComplete = true;
        lastStepAt = time.elapsedTime;
      }

      const sinceStep = time.elapsedTime - lastStepAt;
      if (sinceStep < params.stepMs) return;

      params.fields.forEach((field, index) => {
        fieldDrift[index] += field.zSpeed * (sinceStep / 1000);
      });

      lastStepAt = time.elapsedTime;
      applyParams();
    },
    destroy() {
      sizes.off("resize.tileField");
      mouse?.off("move.tileField");
      mouse?.off("leave.tileField");

      rules.forEach(({ mesh, material }) => {
        scene.remove(mesh);
        material.dispose();
      });

      // Textures belong to Resources, which outlives this scene's world
      geometry.dispose();
    },
  };
};
