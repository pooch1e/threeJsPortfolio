/**
 * Tests for the flower particle buffers.
 */
import { describe, expect, it } from "vitest";
import { buildRestParticles, longestSpan } from "./flowerHelpers";

describe("longestSpan", () => {
  it("picks the longest axis of the bounding box", () => {
    expect(longestSpan([-1, 0, 0, 1, 5, 0, 0, 2, 1])).toBe(5);
  });

  it("is zero without points", () => {
    expect(longestSpan([])).toBe(0);
  });
});

describe("buildRestParticles", () => {
  it("scales the model to the target span and packs life into w", () => {
    const particles = buildRestParticles([0, 0, 0, 1, 2, 0], 3, () => 0.25);

    expect([...particles]).toEqual([0, 0, 0, 0.25, 1.5, 3, 0, 0.25]);
  });

  it("leaves a degenerate model unscaled", () => {
    expect([...buildRestParticles([1, 1, 1], 3, () => 0)]).toEqual([1, 1, 1, 0]);
  });
});
