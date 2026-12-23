/**
 * HomePage — index of every experiment. Pointing at or focusing an entry makes
 * the dot field behind the page sketch that experiment.
 */
import { useState } from "react";
import ProjectCard from "../components/ProjectCard";
import UserDropdown from "../components/UserDropdown";
import FieldLayout from "../layout/FieldLayout";
import { experiences } from "../config/experienceConfig";

export default function HomePage() {
  const [activeSlug, setActiveSlug] = useState(null);

  return (
    <>
      <div className="fixed top-4 right-4 z-20">
        <UserDropdown />
      </div>
      <FieldLayout activeSlug={activeSlug}>
        <h1 className="splash-title font-dirtyline">Experiments</h1>
        <ul className="experiment-list" onPointerLeave={() => setActiveSlug(null)}>
          {experiences.map((project) => (
            <li key={project.slug}>
              <ProjectCard project={project} onPreview={setActiveSlug} />
            </li>
          ))}
        </ul>
      </FieldLayout>
    </>
  );
}
