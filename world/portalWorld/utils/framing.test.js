/**
 * Tests for framing: the fitted sphere touches the tighter side of the view.
 */
import { describe, it, expect } from "vitest";
import { fitDistance } from "./framing";

describe("fitDistance", () => {
  it("is limited by the vertical field of view in landscape", () => {
    expect(fitDistance({ radius: 1, fov: 60, aspect: 1 })).toBeCloseTo(2);
    expect(fitDistance({ radius: 1, fov: 60, aspect: 2 })).toBeCloseTo(2);
  });

  it("stands further back in portrait, where the width is tighter", () => {
    const aspect = Math.tan(Math.PI / 12) / Math.tan(Math.PI / 4);

    expect(fitDistance({ radius: 1, fov: 90, aspect })).toBeCloseTo(1 / Math.sin(Math.PI / 12));
  });

  it("scales with the radius", () => {
    const view = { fov: 45, aspect: 0.5 };

    expect(fitDistance({ radius: 3, ...view })).toBeCloseTo(3 * fitDistance({ radius: 1, ...view }));
  });
});
