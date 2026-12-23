/**
 * ShaderView — the shader demos page. Unlike the other experiences it defaults
 * debug to on, swaps demos at runtime, and gives one of them a second 2D canvas.
 */
import { useState, useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import ExperienceCanvas from "../components/ExperienceCanvas";
import { ShaderExperience } from "../../world/shaderTestWorld/ShaderExperience";
import ShaderSwitchListButton from "../components/ShaderSwitchListButton";

export default function ShaderView() {
  const [shaderChoice, setShaderChoice] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const canvas2dRef = useRef(null);
  const worldRefRef = useRef(null);

  const [searchParams] = useSearchParams();
  const debugMode = searchParams.get("debug") !== "false";

  useEffect(() => {
    const world = worldRefRef.current?.current?.world;
    if (!shaderChoice || !world) return undefined;

    let isCurrent = true;
    setIsLoading(true);
    world.requestShader(shaderChoice, canvas2dRef.current).finally(() => {
      if (isCurrent) setIsLoading(false);
    });
    return () => {
      isCurrent = false;
    };
  }, [shaderChoice, debugMode]);

  return (
    <ExperienceCanvas
      experienceClass={ShaderExperience}
      debugDefault
      className="bg-[#798086]">
      {({ worldRef }) => {
        worldRefRef.current = worldRef;
        return (
          <>
            <ShaderSwitchListButton setShaderChoice={setShaderChoice} isLoading={isLoading} />
            {shaderChoice === "particlesAnimationShader" && (
              <canvas
                ref={canvas2dRef}
                className="fixed w-[256px] h-[256px] top-14 left-0 z-10 pointer-events-none"></canvas>
            )}
          </>
        );
      }}
    </ExperienceCanvas>
  );
}
