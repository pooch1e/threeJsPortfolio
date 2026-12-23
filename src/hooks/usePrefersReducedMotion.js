/**
 * usePrefersReducedMotion — tracks the OS reduced-motion setting, including
 * changes made while the page is open.
 */
import { useSyncExternalStore } from "react";

const QUERY = "(prefers-reduced-motion: reduce)";

const subscribe = (onChange) => {
  const media = window.matchMedia(QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
};

const getSnapshot = () => window.matchMedia(QUERY).matches;

export const usePrefersReducedMotion = () => useSyncExternalStore(subscribe, getSnapshot);
