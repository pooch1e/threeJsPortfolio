/**
 * createDotField tests — lifecycle behaviour that a screenshot can't show:
 * listeners and frames are released, and reduced motion never loops.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createDotField } from "./createDotField";

const colours = { rest: "#aaa", pattern: "#00f", heat: "#f00" };
const context = {
  setTransform: vi.fn(),
  clearRect: vi.fn(),
  fillRect: vi.fn(),
};
const createCanvas = () => ({ getContext: () => context });

describe("createDotField", () => {
  beforeEach(() => {
    vi.spyOn(window, "requestAnimationFrame").mockReturnValue(7);
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

  it("removes every window listener it added and cancels its frame", () => {
    const added = vi.spyOn(window, "addEventListener");
    const removed = vi.spyOn(window, "removeEventListener");
    const field = createDotField({ canvas: createCanvas(), pattern: () => 1, colours });
    field.destroy();

    const pairs = (spy) => spy.mock.calls.map(([type, handler]) => [type, handler]);
    expect(pairs(removed)).toEqual(expect.arrayContaining(pairs(added)));
    expect(window.cancelAnimationFrame).toHaveBeenCalledWith(7);
  });

  it("draws stills instead of looping under reduced motion", () => {
    const field = createDotField({
      canvas: createCanvas(),
      pattern: () => 0,
      colours,
      reducedMotion: true,
    });
    const nextPattern = vi.fn(() => 1);
    context.clearRect.mockClear();
    field.setPattern(nextPattern);

    expect(window.requestAnimationFrame).not.toHaveBeenCalled();
    expect(nextPattern).toHaveBeenCalled();
    expect(context.clearRect).toHaveBeenCalledTimes(1);
  });

  it("stays inert when the browser has no 2D context", () => {
    const field = createDotField({ canvas: { getContext: () => null }, pattern: () => 1, colours });
    expect(() => {
      field.setPattern(() => 0);
      field.destroy();
    }).not.toThrow();
  });
});
