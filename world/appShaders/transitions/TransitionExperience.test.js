/**
 * Tests for TransitionExperience: it draws only when asked or resized, and stops
 * listening once destroyed.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TransitionExperience } from "./TransitionExperience";

const renderer = vi.hoisted(() => ({
  render: vi.fn(),
  setSize: vi.fn(),
  setPixelRatio: vi.fn(),
  setAnimationLoop: vi.fn(),
  dispose: vi.fn(),
}));

vi.mock("three", async (importOriginal) => ({
  ...(await importOriginal()),
  WebGLRenderer: class {
    constructor() {
      Object.assign(this, renderer);
    }
  },
}));

describe("TransitionExperience", () => {
  let experience;

  beforeEach(() => {
    vi.clearAllMocks();
    experience = new TransitionExperience(document.createElement("canvas"));
  });

  afterEach(() => experience.destroy());

  it("runs no loop of its own", () => {
    expect(renderer.setAnimationLoop).not.toHaveBeenCalled();
  });

  it("redraws after a resize, which clears the canvas", () => {
    renderer.render.mockClear();
    window.dispatchEvent(new Event("resize"));

    expect(renderer.render).toHaveBeenCalledTimes(1);
  });

  it("ignores resizes once destroyed", () => {
    experience.destroy();
    renderer.render.mockClear();
    window.dispatchEvent(new Event("resize"));

    expect(renderer.render).not.toHaveBeenCalled();
  });
});
