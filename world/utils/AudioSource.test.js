/**
 * AudioSource tests — turning sound on and off, and recovering playback the way iOS
 * Safari requires, against a stand-in for three's audio classes and the AudioContext.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { AudioSource } from "./AudioSource";

const audio = vi.hoisted(() => ({
  context: null,
  sessionTypeAtResume: null,
  loads: 0,
  fails: false,
}));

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
    pause() {
      this.isPlaying = false;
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
    load(path, onLoad, onProgress, onError) {
      audio.loads += 1;
      if (audio.fails) onError(new Error("missing"));
      else onLoad({});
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
    audio.loads = 0;
    audio.fails = false;
    navigator.audioSession = { type: "auto" };
  });

  afterEach(() => {
    source.destroy();
    delete navigator.audioSession;
  });

  const playing = async () => {
    source = createSource();
    audio.context.state = "running";
    source.enable();
    await settle();
  };

  it("neither loads nor plays until sound is turned on", async () => {
    source = createSource();
    audio.context.state = "running";
    await gesture("touchend");

    expect(audio.loads).toBe(0);
    expect(source.isPlaying).toBe(false);
    expect(source.status).toBe("off");
  });

  it("resumes synchronously, with a playback session, when turned on", () => {
    source = createSource();

    source.enable();

    expect(audio.context.resume).toHaveBeenCalled();
    expect(audio.sessionTypeAtResume).toBe("playback");
  });

  it("plays when turned on, and pauses and gives the session back when turned off", async () => {
    await playing();
    expect(source.isPlaying).toBe(true);
    expect(source.status).toBe("on");

    source.disable();

    expect(source.isPlaying).toBe(false);
    expect(source.status).toBe("off");
    expect(navigator.audioSession.type).toBe("auto");
  });

  it("stays silent if turned off before the context resumes", async () => {
    source = createSource();
    audio.context.resume = vi.fn(async () => {
      audio.context.state = "running";
    });

    source.enable();
    source.disable();
    await settle();

    expect(source.isPlaying).toBe(false);
  });

  it("reports a track that fails to load, and tries again when asked", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    audio.fails = true;
    source = createSource();

    source.enable();
    expect(source.status).toBe("error");

    audio.fails = false;
    source.enable();
    expect(source.status).toBe("on");
  });

  it.each(["pointerup", "click", "touchend"])(
    "resumes inside a %s gesture after iOS interrupts playback",
    async (type) => {
      await playing();
      audio.context.moveTo("interrupted");
      audio.context.resume.mockClear();

      window.dispatchEvent(new Event(type));

      expect(audio.context.resume).toHaveBeenCalled();
    },
  );

  it("stops listening for gestures once playback has recovered", async () => {
    await playing();
    audio.context.moveTo("interrupted");
    audio.context.moveTo("running");
    await settle();
    audio.context.state = "interrupted";
    audio.context.resume.mockClear();

    await gesture("touchend");

    expect(audio.context.resume).not.toHaveBeenCalled();
  });

  it("ignores interruptions while sound is off", async () => {
    await playing();
    source.disable();
    audio.context.resume.mockClear();

    audio.context.moveTo("interrupted");
    await gesture("touchend");

    expect(audio.context.resume).not.toHaveBeenCalled();
  });

  it("leaves the shared context and the window alone once destroyed", async () => {
    await playing();
    source.destroy();
    audio.context.resume.mockClear();

    audio.context.moveTo("interrupted");
    await gesture("touchend");

    expect(audio.context.resume).not.toHaveBeenCalled();
    expect(navigator.audioSession.type).toBe("auto");
  });
});
