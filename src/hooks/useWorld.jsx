/**
 * useWorld — runs one Experience class on a canvas and destroys it on unmount.
 *
 * `options` are read only when the scene is built. A new object on every render
 * would otherwise rebuild it each time, so list any option that should rebuild
 * the scene in `dependencies`.
 */
import { useRef, useEffect } from 'react';

export function useWorld(worldClass, options = {}, dependencies = []) {
  const canvasRef = useRef(null);
  const worldRef = useRef(null);

  useEffect(() => {
    if (canvasRef.current && worldClass) {
      worldRef.current = new worldClass(canvasRef.current, options);
    }

    return () => {
      if (worldRef.current) {
        worldRef.current.destroy();
        worldRef.current = null;
      }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [worldClass, ...dependencies]);

  return { canvasRef, worldRef };
}
