/**
 * ProjectCard — one entry in the experiment index. A real link, so it can be
 * opened in a new tab, that plays the page transition on a plain click and asks
 * the page to preview its experiment while hovered or focused.
 */
import { Link } from "react-router-dom";
import { transitionStore } from "../store/transitionStore";

const isPlainClick = (event) =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

export default function ProjectCard({ project, onPreview }) {
  const setTargetPath = transitionStore((s) => s.setTargetPath);
  const path = `/experience/${project.slug}`;

  const handleClick = (event) => {
    if (!isPlainClick(event)) return;
    event.preventDefault();
    setTargetPath(path);
  };

  return (
    <Link
      to={path}
      onClick={handleClick}
      onPointerEnter={() => onPreview?.(project.slug)}
      onFocus={() => onPreview?.(project.slug)}
      onBlur={() => onPreview?.(null)}
      className="experiment-link font-offbit"
    >
      <span className="experiment-order">{project.order}</span>
      <span className="experiment-name">{project.name}</span>
    </Link>
  );
}
