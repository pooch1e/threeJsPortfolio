/**
 * FieldLayout — splash composition shared by login, signup and the experiment
 * index: a content column beside the live DotField, stacked beneath it on small
 * screens. The field cycles through the experiments until `activeSlug` picks
 * one.
 */
import HomeStyle from "./HomeStyle";
import DotField from "../components/field/DotField";
import { experiences, experienceBySlug } from "../config/experienceConfig";
import { usePrefersReducedMotion } from "../hooks/usePrefersReducedMotion";
import { useRotatingIndex } from "../hooks/useRotatingIndex";

const ROTATE_MS = 4500;

export default function FieldLayout({ activeSlug = null, children }) {
  const reducedMotion = usePrefersReducedMotion();
  const rotatingIndex = useRotatingIndex(experiences.length, {
    intervalMs: ROTATE_MS,
    paused: reducedMotion || activeSlug !== null,
  });
  const shown = experienceBySlug[activeSlug] ?? experiences[rotatingIndex];

  return (
    <HomeStyle>
      <DotField slug={shown.slug} />
      <main className="field-content">{children}</main>
    </HomeStyle>
  );
}
