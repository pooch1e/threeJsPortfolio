/**
 * AudioSource tests — unlocking and recovering playback the way iOS Safari
 * requires, against a stand-in for three's audio classes and the AudioContext.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { AudioSource } from "./AudioSource";

const audio = vi.hoisted(() => ({ context: null, sessionTypeAtResume: null }));

vi.mock("three", () => ({
  AudioListener: class {
    context = audio.context;
    gain = { disconnect() {} };
    removeFromParent() {}
  },
  Audio: class {
    isPlaying = false;
    buffer = null;
    setLoop() {}
    setVolume() {}
    setBuffer(buffer) {
      this.buffer = buffer;
    }
    play() {
      this.isPlaying = true;
    }
    stop() {
      this.isPlaying = false;
    }
    disconnect() {}
  },
  AudioAnalyser: class {
    analyser = { frequencyBinCount: 256, disconnect() {} };
  },
  AudioLoader: class {
    load(path, onLoad) {
      onLoad({});
    }
  },
}));

class FakeContext extends EventTarget {
  state = "suspended";
  sampleRate = 44100;
  resume = vi.fn(async () => {
    audio.sessionTypeAtResume = navigator.audioSession?.type;
  });

  moveTo(state) {
    this.state = state;
    this.dispatchEvent(new Event("statechange"));
  }
}

const settle = () =>
  new Promise((resolve) => {
    setTimeout(resolve);
  });

const gesture = async (type) => {
  window.dispatchEvent(new Event(type));
  await settle();
};

const createSource = () =>
  new AudioSource({ camera: { add() {} }, path: "/track.m4a" });

describe("AudioSource", () => {
  let source;

  beforeEach(() => {
    audio.context = new FakeContext();
    audio.sessionTypeAtResume = null;
    navigator.audioSession = { type: "auto" };
  });

  afterEach(() => {
    source.destroy();
    delete navigator.audioSession;
  });

  it("claims a playback session before resuming, so the silent switch does not mute it", async () => {
    source = createSource();
    await settle();

    expect(audio.sessionTypeAtResume).toBe("playback");
  });

  it("gives the session back when destroyed", async () => {
    source = createSource();
    await settle();
    source.destroy();

    expect(navigator.audioSession.type).toBe("auto");
  });

  it.each(["pointerup", "click", "touchend"])(
    "resumes inside a %s gesture",
    async (type) => {
      source = createSource();
      await settle();
      audio.context.resume.mockClear();

      window.dispatchEvent(new Event(type));

      expect(audio.context.resume).toHaveBeenCalled();
    },
  );

  it("resumes on the next gesture after iOS interrupts playback", async () => {
    source = createSource();
    audio.context.state = "running";
    await gesture("touchend");
    expect(source.isPlaying).toBe(true);

    audio.context.moveTo("interrupted");
    audio.context.resume.mockClear();
    await gesture("touchend");

    expect(audio.context.resume).toHaveBeenCalled();
  });

  it("stops listening for gestures once playback has recovered", async () => {
    source = createSource();
    audio.context.state = "running";
    await gesture("touchend");

    audio.context.moveTo("interrupted");
    audio.context.moveTo("running");
    await settle();
    audio.context.state = "interrupted";
    audio.context.resume.mockClear();
    await gesture("touchend");

    expect(audio.context.resume).not.toHaveBeenCalled();
  });

  it("leaves the shared context and the window alone once destroyed", async () => {
    source = createSource();
    await settle();
    source.destroy();
    audio.context.resume.mockClear();

    audio.context.moveTo("interrupted");
    await gesture("touchend");

    expect(audio.context.resume).not.toHaveBeenCalled();
  });
});
