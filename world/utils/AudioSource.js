/**
 * AudioSource — plays a music file through a three Audio once the visitor turns
 * sound on, taps it with an analyser, and exposes a smoothed 0–1 `level` for
 * scenes to drive visuals with, plus named triggers that fire when a frequency band crosses a
 * threshold. Each trigger can carry its own analysis EQ to duck frequencies
 * bleeding into its band, and every one of its numbers is tunable live from the
 * debug panel. Experiences opt in through BaseExperience's audioOptions() hook.
 */
import EventEmitter from "./EventEmitter";
import { AudioListener, Audio, AudioAnalyser, AudioLoader } from "three";
import { AudioSpectrumDebug } from "./AudioSpectrumDebug";
import {
  normalizeLevel,
  smoothLevel,
  binRangeForHz,
  averageBand,
  spectrumBandEdges,
  sampleSpectrumBands,
  buildBinGains,
  createTriggerState,
  nextTriggerState,
} from "./audioHelpers";

const TRIGGER_COLOURS = ["#ff4b4b", "#3ddc84", "#4b9bff", "#ffd23d"];

// a touch pointerdown does not count as user activation, so touch screens need
// the events that fire when the finger lifts
const GESTURE_EVENTS = [
  "pointerdown",
  "pointerup",
  "click",
  "keydown",
  "touchend",
];

export class AudioSource extends EventEmitter {
  constructor({
    camera,
    path,
    loop = true,
    volume = 0.5,
    fftSize = 512,
    smoothing = 0.15,
    smoothingTimeConstant = 0.2,
    triggers = {},
    debug,
  }) {
    super();
    this.smoothing = smoothing;
    this.level = 0;
    this.bands = null;
    this.destroyed = false;
    this.path = path;
    this.wanted = false;
    this.loading = false;
    this.failed = false;
    this.debug = debug;

    this.listener = new AudioListener();
    camera.add(this.listener);

    this.sound = new Audio(this.listener);
    this.sound.setLoop(loop);
    this.sound.setVolume(volume);

    this.analyser = new AudioAnalyser(this.sound, fftSize);

    // three leaves this at the AnalyserNode default of 0.8, which lowpasses
    // the spectrum hard enough to flatten the transients triggers fire on
    this.analyser.analyser.smoothingTimeConstant = smoothingTimeConstant;

    this.triggers = Object.fromEntries(
      Object.entries(triggers).map(([name, options], index) => [
        name,
        {
          eq: [],
          colour: TRIGGER_COLOURS[index % TRIGGER_COLOURS.length],
          ...options,
          ...createTriggerState(),
          // materialised rather than left to nextTriggerState's defaults so the
          // debug panel has real numbers to bind sliders to
          holdMs: options.holdMs ?? 0,
          releaseThreshold: options.releaseThreshold ?? options.threshold * 0.7,
          level: 0,
          fired: false,
          fireCount: 0,
        },
      ]),
    );

    Object.values(this.triggers).forEach((trigger) =>
      this.rebuildTriggerGains(trigger),
    );

    this.stateHandler = () => this.handleStateChange();
    this.listener.context.addEventListener("statechange", this.stateHandler);

    this.setDebug();
  }

  // not fetched until asked for: a decoded track costs a phone tens of megabytes
  load() {
    if (this.loading || this.sound.buffer) return;
    this.loading = true;

    new AudioLoader().load(
      this.path,
      (buffer) => {
        if (this.destroyed) return;

        this.loading = false;
        this.sound.setBuffer(buffer);
        this.trigger("change");
        if (this.wanted) this.requestPlay();
      },
      undefined,
      (error) => {
        if (this.destroyed) return;

        console.error(`AudioSource failed to load ${this.path}`, error);
        this.loading = false;
        this.disable();
        this.failed = true;
        this.trigger("change");
      },
    );
  }

  get status() {
    if (this.failed) return "error";
    if (!this.wanted) return "off";
    return this.sound.buffer ? "on" : "loading";
  }

  // call from a click or key handler: the context only resumes inside one
  enable() {
    this.wanted = true;
    this.failed = false;
    this.load();
    this.requestPlay();
    this.trigger("change");
  }

  disable() {
    this.wanted = false;
    this.stopListeningForGesture();
    if (this.sound.isPlaying) this.sound.pause();
    this.releasePlaybackSession();
    this.trigger("change");
  }

  rebuildTriggerGains(trigger) {
    const { sampleRate } = this.listener.context;
    trigger.gains = buildBinGains(
      trigger.eq,
      sampleRate,
      this.analyser.analyser.frequencyBinCount,
    );
  }

  // only armed while recovering from an interruption, so any tap on the page
  // brings the sound back
  listenForGesture() {
    if (this.gestureHandler) return;
    this.gestureHandler = () => this.requestPlay();
    GESTURE_EVENTS.forEach((event) =>
      window.addEventListener(event, this.gestureHandler),
    );
  }

  stopListeningForGesture() {
    if (!this.gestureHandler) return;
    GESTURE_EVENTS.forEach((event) =>
      window.removeEventListener(event, this.gestureHandler),
    );
    this.gestureHandler = null;
  }

  requestPlay() {
    this.play().catch(() => {});
  }

  // iOS interrupts the context on a lock, call or app switch, and only a fresh
  // gesture is sure to bring it back
  handleStateChange() {
    if (!this.wanted) return;
    if (this.listener.context.state === "running") this.requestPlay();
    else this.listenForGesture();
  }

  // iOS mutes Web Audio with the ring/silent switch unless the page asks for a
  // playback session. Safari only: other browsers have no navigator.audioSession
  claimPlaybackSession() {
    const session = navigator.audioSession;
    if (!session) return;

    this.previousSessionType ??= session.type;
    session.type = "playback";
  }

  releasePlaybackSession() {
    if (this.previousSessionType === undefined) return;

    navigator.audioSession.type = this.previousSessionType;
  }

  async play() {
    if (!this.wanted) return;

    const { context } = this.listener;
    this.claimPlaybackSession();
    // not just "suspended": iOS also reports "interrupted"
    if (context.state !== "running") await context.resume();
    if (this.destroyed || !this.wanted || context.state !== "running") return;
    if (!this.sound.buffer) return;

    if (!this.sound.isPlaying) this.sound.play();
    this.stopListeningForGesture();
  }

  /* Opts a scene into per-band spectrum readings, returning the array that is
     refilled every frame. Held here rather than sampled by the scene so the
     band layout and its buffers are allocated once, and so several objects can
     share one reading. */
  setBandCount(bandCount) {
    this.bands = new Float32Array(bandCount);
    this.bandSample = new Float32Array(bandCount);
    this.bandEdges = spectrumBandEdges(
      bandCount,
      this.analyser.analyser.frequencyBinCount,
    );

    return this.bands;
  }

  get isPlaying() {
    return this.sound.isPlaying;
  }

  update(time) {
    const data = this.analyser.getFrequencyData();

    this.level = smoothLevel(
      this.level,
      normalizeLevel(averageBand(data, 0, data.length)),
      this.smoothing,
    );

    this.updateBands(data);
    this.updateTriggers(data, time.elapsedTime);
    this.spectrumDebug?.draw(data, this.listener.context.sampleRate);
  }

  updateBands(data) {
    if (!this.bands) return;

    sampleSpectrumBands(data, this.bandEdges, this.bandSample);

    for (let i = 0; i < this.bands.length; i++) {
      this.bands[i] = smoothLevel(
        this.bands[i],
        this.bandSample[i],
        this.smoothing,
      );
    }
  }

  updateTriggers(data, elapsedTime) {
    const { sampleRate } = this.listener.context;

    Object.values(this.triggers).forEach((trigger) => {
      const { start, end } = binRangeForHz(trigger.band, sampleRate, data.length);
      trigger.level = normalizeLevel(
        averageBand(data, start, end, trigger.gains),
      );

      const { armed, lastFiredAt, fired } = nextTriggerState(
        trigger,
        trigger.level,
        trigger,
        elapsedTime,
      );

      trigger.armed = armed;
      trigger.lastFiredAt = lastFiredAt;
      trigger.fired = fired;
      if (fired) trigger.fireCount++;
    });
  }

  setDebug() {
    if (!this.debug?.active) return;

    this.debugFolder = this.debug.ui.addFolder("Audio");

    this.debugFolder
      .add(this.sound, "isPlaying")
      .name("Playing")
      .listen()
      .disable();

    this.debugFolder
      .add(this, "level", 0, 1)
      .name("Overall Level")
      .listen()
      .disable();

    this.debugFolder
      .add({ volume: this.sound.getVolume() }, "volume", 0, 1, 0.01)
      .name("Volume")
      .onChange((value) => this.sound.setVolume(value));

    this.spectrumDebug = new AudioSpectrumDebug(this.debugFolder, this);

    Object.entries(this.triggers).forEach(([name, trigger]) =>
      this.setTriggerDebug(name, trigger),
    );
  }

  setTriggerDebug(name, trigger) {
    const folder = this.debugFolder.addFolder(`Trigger: ${name}`);
    const nyquist = this.listener.context.sampleRate / 2;

    folder.add(trigger, "level", 0, 1).name("Level").listen().disable();
    folder.add(trigger, "fireCount").name("Fires").listen().disable();

    const band = { low: trigger.band[0], high: trigger.band[1] };
    folder
      .add(band, "low", 0, nyquist, 10)
      .name("Band Low (Hz)")
      .onChange((value) => {
        trigger.band = [value, band.high];
      });
    folder
      .add(band, "high", 0, nyquist, 10)
      .name("Band High (Hz)")
      .onChange((value) => {
        trigger.band = [band.low, value];
      });

    folder.add(trigger, "threshold", 0, 1, 0.01).name("Threshold");
    folder
      .add(trigger, "releaseThreshold", 0, 1, 0.01)
      .name("Release");
    folder.add(trigger, "holdMs", 0, 1000, 10).name("Hold (ms)");

    trigger.eq.forEach((eqBand) => {
      folder
        .add(eqBand, "gain", 0, 2, 0.05)
        .name(`EQ ${eqBand.band[0]}-${eqBand.band[1]}Hz`)
        .onChange(() => this.rebuildTriggerGains(trigger));
    });
  }

  destroy() {
    this.destroyed = true;
    this.stopListeningForGesture();
    this.listener.context.removeEventListener("statechange", this.stateHandler);
    this.releasePlaybackSession();

    this.spectrumDebug?.destroy();
    this.debugFolder?.destroy();

    if (this.sound.isPlaying) this.sound.stop();
    this.sound.disconnect();
    this.analyser.analyser.disconnect();
    this.listener.gain.disconnect();
    this.listener.removeFromParent();
  }
}
