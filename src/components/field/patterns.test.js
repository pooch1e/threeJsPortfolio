/**
 * patterns tests — every experiment has its own sketch, and every sketch stays
 * finite, visible and inside the area the layout reserves for it.
 */
import { describe, it, expect } from "vitest";
import { experiences } from "../../config/experienceConfig";
import { patterns, patternFor } from "./patterns";

const TIMES = [0, 1.7, 60, 3600];
const samplesFor = (pattern, extent) => {
  const samples = [];
  for (const t of TIMES) {
    for (let y = -extent; y <= extent; y += 0.1) {
      for (let x = -extent; x <= extent; x += 0.1) samples.push({ x, y, value: pattern(x, y, t) });
    }
  }
  return samples;
};

describe("patterns", () => {
  it.each(experiences.map((e) => e.slug))("has a sketch for %s", (slug) => {
    expect(patterns[slug]).toBeTypeOf("function");
  });

  it.each(Object.entries(patterns))("%s is finite and visible", (_, pattern) => {
    const samples = samplesFor(pattern, 2);
    expect(samples.every(({ value }) => Number.isFinite(value))).toBe(true);
    expect(samples.some(({ value }) => value > 0.5)).toBe(true);
  });

  it.each(Object.entries(patterns))("%s leaves the page around it empty", (_, pattern) => {
    const outside = samplesFor(pattern, 3).filter(({ x, y }) => Math.max(Math.abs(x), Math.abs(y)) > 1.25);
    expect(outside.every(({ value }) => value <= 0)).toBe(true);
  });

  it("falls back to a sketch for an unknown slug", () => {
    expect(patternFor("not-an-experiment")).toBeTypeOf("function");
  });
});
