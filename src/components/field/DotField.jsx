/**
 * DotField — decorative dot-matrix canvas fixed behind the splash, signup and
 * index pages. Draws the sketch belonging to `slug`; see createDotField.
 */
import { useEffect, useRef } from "react";
import { usePrefersReducedMotion } from "../../hooks/usePrefersReducedMotion";
import { createDotField } from "./createDotField";
import { patternFor } from "./patterns";

const readColours = () => {
  const styles = getComputedStyle(document.documentElement);
  return {
    rest: styles.getPropertyValue("--color-bg-light"),
    pattern: styles.getPropertyValue("--object-alt"),
    heat: styles.getPropertyValue("--text-primary"),
  };
};

export default function DotField({ slug }) {
  const canvasRef = useRef(null);
  const fieldRef = useRef(null);
  const slugRef = useRef(slug);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    const field = createDotField({
      canvas: canvasRef.current,
      pattern: patternFor(slugRef.current),
      colours: readColours(),
      reducedMotion,
    });
    fieldRef.current = field;
    return () => field.destroy();
  }, [reducedMotion]);

  useEffect(() => {
    slugRef.current = slug;
    fieldRef.current?.setPattern(patternFor(slug));
  }, [slug]);

  return <canvas ref={canvasRef} aria-hidden="true" className="dot-field" />;
}
