/**
 * SoundToggle tests — the button reflects the audio's status and turns it on
 * and off.
 */
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import EventEmitter from "../../world/utils/EventEmitter";
import SoundToggle from "./SoundToggle";

const fakeAudio = () => {
  const audio = new EventEmitter();
  audio.status = "off";
  audio.moveTo = (status) => {
    audio.status = status;
    audio.trigger("change");
  };
  audio.enable = vi.fn(() => audio.moveTo("loading"));
  audio.disable = vi.fn(() => audio.moveTo("off"));
  return audio;
};

describe("SoundToggle", () => {
  it("starts off and follows the audio as it loads, plays and stops", () => {
    const audio = fakeAudio();
    render(<SoundToggle audio={audio} />);
    const button = screen.getByRole("button", { name: "Sound off" });
    expect(button.getAttribute("aria-pressed")).toBe("false");

    fireEvent.click(button);
    expect(audio.enable).toHaveBeenCalled();
    expect(button.textContent).toBe("Sound loading…");

    act(() => audio.moveTo("on"));
    expect(button.textContent).toBe("Sound on");
    expect(button.getAttribute("aria-pressed")).toBe("true");

    fireEvent.click(button);
    expect(audio.disable).toHaveBeenCalled();
    expect(button.textContent).toBe("Sound off");
  });

  it("retries after a failed load", () => {
    const audio = fakeAudio();
    audio.status = "error";
    render(<SoundToggle audio={audio} />);

    fireEvent.click(screen.getByRole("button"));

    expect(audio.enable).toHaveBeenCalled();
  });
});
