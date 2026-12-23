/**
 * createAsciiGrid — a plane whose TSL material samples a glyph atlas to draw a
 * character grid that brightens around the cursor. Each cell's glyph and
 * brightness live in one texel of a data texture, rewritten every frame.
 */
import {
  CanvasTexture,
  DataTexture,
  LinearFilter,
  Mesh,
  MeshBasicNodeMaterial,
  NearestFilter,
  PlaneGeometry,
} from "three/webgpu";
import { floor, texture, uniform, uv, vec2, vec3 } from "three/tsl";
import { GLYPHS, writeCellData } from "../utils/asciiHelpers.js";

const GLYPH_SIZE_PX = 32;

const buildGlyphAtlas = (fontScale) => {
  const canvas = document.createElement("canvas");
  canvas.width = GLYPHS.length * GLYPH_SIZE_PX;
  canvas.height = GLYPH_SIZE_PX;

  const context = canvas.getContext("2d");
  context.fillStyle = "black";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "white";
  context.font = `${GLYPH_SIZE_PX * fontScale}px monospace`;
  context.textBaseline = "middle";
  context.textAlign = "center";

  [...GLYPHS].forEach((glyph, index) => {
    context.fillText(glyph, (index + 0.5) * GLYPH_SIZE_PX, GLYPH_SIZE_PX / 2);
  });

  const atlas = new CanvasTexture(canvas);
  atlas.minFilter = LinearFilter;
  atlas.magFilter = LinearFilter;
  // WebGPU samples any mipmaps that exist, whatever minFilter says, which
  // blurs the glyphs and bleeds one cell into the next
  atlas.generateMipmaps = false;
  return atlas;
};

const buildCellTexture = (cols, rows) => {
  const cellTexture = new DataTexture(
    new Uint8Array(cols * rows * 4),
    cols,
    rows,
  );
  cellTexture.minFilter = NearestFilter;
  cellTexture.magFilter = NearestFilter;
  return cellTexture;
};

export const createAsciiGrid = ({ scene, mouse, sizes, debug, params }) => {
  let hoveredCell = null;
  let cols;
  let rows;
  let debugFolder;

  const gridCountUniform = uniform(params.gridCount);
  const aspectUniform = uniform(sizes.aspect);

  const cellTextureNode = texture(buildCellTexture(1, 1));
  const atlasNode = texture(buildGlyphAtlas(params.glyphFontScale));

  const grid = vec2(aspectUniform.mul(gridCountUniform), gridCountUniform);
  const gridUv = uv().mul(grid);
  const localUv = gridUv.fract();
  const cell = floor(gridUv).clamp(vec2(0), grid.sub(1));
  const cellSample = cellTextureNode.sample(cell.add(0.5).div(grid));
  const glyphIndex = floor(cellSample.r.mul(255).add(0.5));

  const atlasUv = vec2(
    glyphIndex.add(localUv.x).div(GLYPHS.length),
    localUv.y.oneMinus(),
  );

  const material = new MeshBasicNodeMaterial();
  material.colorNode = vec3(atlasNode.sample(atlasUv).r.mul(cellSample.g));

  const geometry = new PlaneGeometry(10, 10);
  const plane = new Mesh(geometry, material);
  scene.add(plane);

  const updateCells = () => {
    writeCellData(cellTextureNode.value.image.data, {
      cols,
      rows,
      hoveredCell,
      rippleRadius: params.rippleRadius,
      baseBrightness: params.baseBrightness,
    });
    cellTextureNode.value.needsUpdate = true;
  };

  const buildCells = () => {
    cols = Math.round(sizes.aspect * params.gridCount);
    rows = params.gridCount;
    aspectUniform.value = sizes.aspect;
    gridCountUniform.value = params.gridCount;

    cellTextureNode.value.dispose();
    cellTextureNode.value = buildCellTexture(cols, rows);
    updateCells();
  };

  const rebuildAtlas = () => {
    atlasNode.value.dispose();
    atlasNode.value = buildGlyphAtlas(params.glyphFontScale);
  };

  const trackHover = () => {
    const [hit] = mouse.getIntersects([plane]);

    hoveredCell = hit
      ? {
          x: Math.floor(hit.uv.x * sizes.aspect * params.gridCount),
          y: Math.floor(hit.uv.y * params.gridCount),
        }
      : null;
  };

  const setDebug = () => {
    if (!debug?.active) return;

    debugFolder = debug.ui.addFolder("Ascii Experience");
    debugFolder
      .add(params, "baseBrightness", 0, 1, 0.01)
      .name("Base Brightness");
    debugFolder.add(params, "rippleRadius", 1, 30, 1).name("Ripple Radius");
    debugFolder
      .add(params, "glyphFontScale", 0.3, 1.2, 0.01)
      .name("Glyph Font Scale")
      .onChange(rebuildAtlas);
    debugFolder
      .add(params, "gridCount", 10, 300, 1)
      .name("Grid Count")
      .onChange(buildCells);
  };

  buildCells();
  setDebug();
  mouse.on("move.ascii", trackHover);
  sizes.on("resize.ascii", buildCells);

  return {
    update() {
      updateCells();
    },
    destroy() {
      mouse.off("move.ascii");
      sizes.off("resize.ascii");
      scene.remove(plane);
      geometry.dispose();
      material.dispose();
      cellTextureNode.value.dispose();
      atlasNode.value.dispose();
      debugFolder?.destroy();
    },
  };
};
