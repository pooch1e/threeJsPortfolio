/**
 * ExperienceCanvas — full-screen canvas running one Experience class, with debug
 * mode taken from the URL. A renderer that fails to start is rethrown while
 * rendering so the app's error boundary can show it.
 */
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useWorld } from "../hooks/useWorld";

export default function ExperienceCanvas({
  experienceClass,
  debugDefault = false,
  options = {},
  className,
  canvasClassName,
  children,
}) {
  const [searchParams] = useSearchParams();
  const debugMode = debugDefault
    ? searchParams.get("debug") !== "false" // default ON
    : searchParams.get("debug") === "true"; // default OFF

  const [startError, setStartError] = useState(null);

  const { canvasRef, worldRef } = useWorld(
    experienceClass,
    { debug: debugMode, onError: setStartError, ...options },
    [debugMode]
  );

  if (startError) throw startError;

  return (
    <div className={`w-full h-screen ${className ?? ""}`}>
      <canvas ref={canvasRef} className={`w-full h-full block ${canvasClassName ?? ""}`} />
      {typeof children === "function" ? children({ worldRef }) : children}
    </div>
  );
}
