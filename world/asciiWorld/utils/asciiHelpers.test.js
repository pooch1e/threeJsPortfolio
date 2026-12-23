/**
 * Tests for the ASCII grid's glyph and brightness selection.
 */
import { describe, expect, it } from "vitest";
import { RESTING_GLYPH, resolveCell, writeCellData } from "./asciiHelpers";

const settings = { rippleRadius: 10, baseBrightness: 0.45 };

describe("resolveCell", () => {
  it("gives the hovered cell the densest glyph at full brightness", () => {
    expect(resolveCell({ dx: 0, dy: 0, ...settings })).toEqual({
      glyph: 0,
      brightness: 1,
    });
  });

  it("highlights the four direct neighbours but not the diagonals", () => {
    const neighbour = { glyph: 2, brightness: 0.75 };

    expect(resolveCell({ dx: 1, dy: 0, ...settings })).toEqual(neighbour);
    expect(resolveCell({ dx: 0, dy: -1, ...settings })).toEqual(neighbour);
    expect(resolveCell({ dx: 1, dy: 1, ...settings })).not.toEqual(neighbour);
  });

  it("fades the ripple out to the resting glyph at its radius", () => {
    expect(resolveCell({ dx: 5, dy: 0, ...settings }).glyph).toBe(3);

    const edge = resolveCell({ dx: 10, dy: 0, ...settings });
    expect(edge.glyph).toBe(RESTING_GLYPH);
    expect(edge.brightness).toBeCloseTo(0.45);
  });

  it("rests outside the ripple", () => {
    expect(resolveCell({ dx: 11, dy: 0, ...settings })).toEqual({
      glyph: RESTING_GLYPH,
      brightness: 0.45,
    });
  });
});

describe("writeCellData", () => {
  it("rests every cell when nothing is hovered", () => {
    const cellData = new Uint8Array(3 * 2 * 4);
    writeCellData(cellData, { cols: 3, rows: 2, hoveredCell: null, ...settings });

    for (let i = 0; i < 6; i++) {
      expect([...cellData.slice(i * 4, i * 4 + 4)]).toEqual([7, 115, 0, 255]);
    }
  });

  it("writes cells row-major around the hovered one", () => {
    const cellData = new Uint8Array(3 * 2 * 4);
    writeCellData(cellData, {
      cols: 3,
      rows: 2,
      hoveredCell: { x: 2, y: 1 },
      ...settings,
    });

    expect(cellData[(1 * 3 + 2) * 4]).toBe(0);
    expect(cellData[(1 * 3 + 1) * 4]).toBe(2);
  });
});
