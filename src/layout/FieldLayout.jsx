/**
 * FieldLayout — splash composition shared by login, signup and the experiment
 * index: a content column beside the live DotField, stacked beneath it on small
 * screens. The field cycles through the experiments until `activeSlug` picks
 * one, and a figure caption names whichever is showing.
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
      <p
        aria-hidden="true"
        className="field-caption font-offbit text-100 uppercase tracking-widest text-[var(--text-color-dark)]"
      >
        Fig. {shown.order} — {shown.name}
      </p>
      <main className="field-content">{children}</main>
    </HomeStyle>
  );
}
