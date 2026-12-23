/**
 * asciiHelpers — decides which glyph each cell of the ASCII grid shows and how
 * bright it is, kept pure so it can be tested. Glyphs run from densest to
 * emptiest; cells rest on "." and grow denser towards the hovered cell.
 */
export const GLYPHS = "@#%+=-:. ";
export const RESTING_GLYPH = GLYPHS.indexOf(".");

const NEIGHBOUR_GLYPH = 2;
const NEIGHBOUR_BRIGHTNESS = 0.75;

export function resolveCell({ dx, dy, rippleRadius, baseBrightness }) {
  const distance = Math.sqrt(dx * dx + dy * dy);

  if (distance === 0) return { glyph: 0, brightness: 1 };
  if (distance === 1) {
    return { glyph: NEIGHBOUR_GLYPH, brightness: NEIGHBOUR_BRIGHTNESS };
  }
  if (distance > rippleRadius) {
    return { glyph: RESTING_GLYPH, brightness: baseBrightness };
  }

  const falloff = distance / rippleRadius;
  return {
    glyph: Math.floor(falloff * RESTING_GLYPH),
    brightness: 1 - falloff * 0.55,
  };
}

/* `hoveredCell` is null when the pointer is off the grid. */
export function writeCellData(
  cellData,
  { cols, rows, hoveredCell, rippleRadius, baseBrightness },
) {
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const { glyph, brightness } = resolveCell({
        dx: hoveredCell ? hoveredCell.x - x : Infinity,
        dy: hoveredCell ? hoveredCell.y - y : Infinity,
        rippleRadius,
        baseBrightness,
      });

      const index = (y * cols + x) * 4;
      cellData[index] = glyph;
      cellData[index + 1] = Math.round(brightness * 255);
      cellData[index + 3] = 255;
    }
  }
}
