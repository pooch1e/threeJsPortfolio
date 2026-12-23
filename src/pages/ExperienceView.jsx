/**
 * ExperienceView — the /experience/:slug page. Loads the Experience class named
 * in the config and renders it full-screen with floating chrome. A failed load
 * is rethrown while rendering so the app's error boundary can show it.
 */
import { useEffect, useState } from "react";
import { useParams, Navigate } from "react-router-dom";
import { experienceBySlug } from "../config/experienceConfig";
import ExperienceCanvas from "../components/ExperienceCanvas";
import ExperienceChrome from "../components/ExperienceChrome";
import ShaderView from "./ShaderView";
import LoadingOverlay from "../components/LoadingOverlay";

export default function ExperienceView() {
  const { slug } = useParams();
  const cfg = experienceBySlug[slug];

  const [ExpClass, setExpClass] = useState(null);
  const [loadError, setLoadError] = useState(null);

  useEffect(() => {
    if (!cfg || cfg.custom) return;
    let active = true;
    setExpClass(null);
    setLoadError(null);
    cfg
      .load()
      .then((cls) => active && setExpClass(() => cls))
      .catch((error) => active && setLoadError(error));
    return () => {
      active = false;
    };
  }, [cfg]);

  if (!cfg) return <Navigate to="/homepage" replace />;

  if (cfg.custom === "shader") {
    return (
      <>
        <ExperienceChrome debugDefault />
        <ShaderView />
      </>
    );
  }

  if (loadError) throw loadError;
  if (!ExpClass) return <LoadingOverlay />;

  return (
    <>
      <ExperienceChrome />
      <ExperienceCanvas experienceClass={ExpClass} canvasClassName={cfg.canvasClassName} options={cfg.options} />
    </>
  );
}
