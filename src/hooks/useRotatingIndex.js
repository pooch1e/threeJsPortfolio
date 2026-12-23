/**
 * useRotatingIndex — steps through 0..length-1 on a timer, holding still while
 * `paused`. Each unpause waits a full interval before moving on.
 */
import { useEffect, useState } from "react";

export const useRotatingIndex = (length, { intervalMs, paused = false }) => {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (paused || length < 2) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % length), intervalMs);
    return () => clearInterval(timer);
  }, [length, intervalMs, paused]);

  return index;
};
