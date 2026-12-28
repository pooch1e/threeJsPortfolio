/**
 * SoundToggle — floating button that turns a scene's audio on and off. Sound is
 * off until the visitor presses it.
 */
import { useCallback, useSyncExternalStore } from "react";
import { Volume, VolumeOff } from "./icons";

const LABELS = {
  off: "Sound off",
  loading: "Sound loading…",
  on: "Sound on",
  error: "Sound failed, retry",
};

export default function SoundToggle({ audio }) {
  const subscribe = useCallback(
    (onChange) => audio.on("change", onChange),
    [audio],
  );
  const status = useSyncExternalStore(subscribe, () => audio.status);

  const wanted = status === "on" || status === "loading";
  const StateIcon = wanted ? Volume : VolumeOff;

  return (
    <button
      type="button"
      className={
        "fixed z-20 left-4 top-28 flex items-center gap-2 h-10 px-3 rounded-full text-sm " +
        "bg-[var(--color-bg)]/80 border hover:text-[var(--text-alt)] hover:border-[var(--text-alt)] transition-colors focus-visible:outline-none focus-visible:shadow-[var(--shadow-focus)] " +
        (wanted
          ? "text-[var(--text-alt)] border-accent"
          : "text-[var(--text-primary)] border-transparent")
      }
      onClick={() => (wanted ? audio.disable() : audio.enable())}
      aria-pressed={wanted}>
      <StateIcon size={16} aria-hidden="true" />
      <span aria-live="polite">{LABELS[status]}</span>
    </button>
  );
}
