/**
 * InstantTransition — stands in for TransitionOverlay when that cannot run, for
 * example without WebGL. Links navigate by asking the overlay to cover the
 * screen first, so without a stand-in they would all stop working.
 */
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { transitionStore } from "../store/transitionStore";

export default function InstantTransition() {
  const navigate = useNavigate();
  const targetPath = transitionStore((s) => s.targetPath);
  const reset = transitionStore((s) => s.reset);

  useEffect(() => {
    if (!targetPath) return;
    navigate(targetPath);
    reset();
  }, [targetPath, navigate, reset]);

  return null;
}
