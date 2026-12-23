/**
 * createTextGrid — decorative backdrop of small scrolling-text tiles spread
 * across the viewport. Tiles share a small fixed set of pre-painted, looping
 * textures (painted once, scrolled via texture offset, not redrawn per frame)
 * rather than each tile owning its own canvas.
 *
 * The whole grid is parented to the camera (not the scene), so it moves in
 * lockstep with camera orbit and reads as a fixed background rather than a
 * world-space object you could orbit around. Only children of the scene graph
 * are drawn, so the camera itself is added to the scene if it has no parent.
 *
 * GRID_DEPTH is a camera-local distance (not a world-space one): it has to
 * exceed the camera's orbit radius from the target (~5.1 units, from
 * Camera.js's (0, 1, 5) start position) so the grid plane sits beyond the
 * flowers from any orbit angle instead of drifting in front of them. Grid
 * width/height are derived from the camera's FOV and aspect at that depth so
 * the tiles exactly fill the frustum.
 */
import {
  CanvasTexture,
  ClampToEdgeWrapping,
  Group,
  LinearFilter,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  RepeatWrapping,
} from "three";

const TILE_SIZE_WORLD = 2.6;
const TILE_GAP = 0.6;
const GRID_DEPTH = -9;
const LINE_HEIGHT = 16;
const FONT_SIZE = 11;
const PADDING = 10;
const TEXTURE_WIDTH = 160;
const SCROLL_PX_PER_FRAME = 0.06;
const SOURCE_TEXTS = [
  ["flowField", "influence: 0.5", "noise: simplex4d"],
  ["particles: gpgpu", "size: 128x128", "decay: 0.3/s"],
  ["scene: FlowerScene", "children: 3", "model: gltf"],
];

const paintTexture = (lines) => {
  const canvas = document.createElement("canvas");
  canvas.width = TEXTURE_WIDTH;
  canvas.height = lines.length * LINE_HEIGHT + PADDING;

  const context = canvas.getContext("2d");
  context.fillStyle = "#000000";
  context.font = `${FONT_SIZE}px monospace`;
  context.textBaseline = "top";
  lines.forEach((line, index) => {
    context.fillText(line, PADDING * 0.5, PADDING * 0.5 + index * LINE_HEIGHT);
  });

  const texture = new CanvasTexture(canvas);
  texture.wrapS = ClampToEdgeWrapping;
  texture.wrapT = RepeatWrapping;
  texture.generateMipmaps = false;
  texture.minFilter = LinearFilter;
  texture.repeat.y = 0.7;

  return texture;
};

export const createTextGrid = ({ scene, camera, sizes }) => {
  const paintedTextures = SOURCE_TEXTS.map(paintTexture);
  const group = new Group();
  let tiles = [];

  if (!camera.parent) scene.add(camera);
  camera.add(group);

  const createTile = (paintedTexture, x, y) => {
    const texture = paintedTexture.clone();
    texture.needsUpdate = true;
    texture.offset.y = Math.random();

    const material = new MeshBasicMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
    });
    const geometry = new PlaneGeometry(TILE_SIZE_WORLD, TILE_SIZE_WORLD);
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, y, GRID_DEPTH);
    group.add(mesh);

    return { mesh, geometry, material, texture };
  };

  const buildGrid = () => {
    const verticalFov = (camera.fov * Math.PI) / 180;
    const viewHeight = 2 * Math.abs(GRID_DEPTH) * Math.tan(verticalFov / 2);
    const viewWidth = viewHeight * sizes.aspect;

    const cellSize = TILE_SIZE_WORLD + TILE_GAP;
    const cols = Math.max(1, Math.floor(viewWidth / cellSize));
    const rows = Math.max(1, Math.floor(viewHeight / cellSize));

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        tiles.push(
          createTile(
            paintedTextures[(row + col) % paintedTextures.length],
            (col - cols / 2 + 0.5) * cellSize,
            (row - rows / 2 + 0.5) * cellSize,
          ),
        );
      }
    }
  };

  const clearGrid = () => {
    tiles.forEach(({ mesh, geometry, material, texture }) => {
      group.remove(mesh);
      geometry.dispose();
      material.dispose();
      texture.dispose();
    });
    tiles = [];
  };

  buildGrid();
  sizes.on("resize.flowerTextGrid", () => {
    clearGrid();
    buildGrid();
  });

  return {
    update() {
      tiles.forEach(({ texture }) => {
        texture.offset.y -= SCROLL_PX_PER_FRAME / texture.image.height;
      });
    },
    destroy() {
      sizes.off("resize.flowerTextGrid");
      clearGrid();
      camera.remove(group);
      paintedTextures.forEach((texture) => texture.dispose());
    },
  };
};
