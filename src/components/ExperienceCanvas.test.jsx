/**
 * ExperienceCanvas tests — only a scene with audio gets a sound button.
 */
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import ExperienceCanvas from "./ExperienceCanvas";

class SilentScene {
  destroy() {}
}

class AudioScene extends SilentScene {
  audio = { status: "off", on: () => () => {} };
}

const renderScene = (experienceClass) =>
  render(
    <MemoryRouter>
      <ExperienceCanvas experienceClass={experienceClass} />
    </MemoryRouter>,
  );

describe("ExperienceCanvas", () => {
  it("offers sound for a scene with audio", () => {
    renderScene(AudioScene);

    expect(screen.getByRole("button", { name: "Sound off" })).toBeTruthy();
  });

  it("offers no sound button for a silent scene", () => {
    renderScene(SilentScene);

    expect(screen.queryByRole("button")).toBeNull();
  });
});
