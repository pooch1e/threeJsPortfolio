/**
 * ShaderSwitchListButton — floating popover list for switching the active shader.
 */
import { useState } from 'react';
import { usePresence } from '../hooks/usePresence';

const SHADERS = [
  { key: 'basicShader', label: 'Basic Perlin Noise' },
  { key: 'wavesShader', label: 'Waves' },
  { key: 'galaxyShader', label: 'Galaxy' },
  { key: 'leePerryShader', label: 'Lee Perry' },
  { key: 'coffeeSmokeShader', label: 'Coffee Smoke' },
  { key: 'hologramShader', label: 'Holograms' },
  { key: 'fireworksShader', label: 'Fireworks' },
  { key: 'lightingBasicsShader', label: 'Lighting Basics' },
  { key: 'halftoneShader', label: 'Halftone Shader' },
  { key: 'earthShader', label: 'Earth' },
  { key: 'particlesAnimationShader', label: 'Mouse Particles Animation' },
  { key: 'morphingParticlesShader', label: 'Morphing Particles' },
  { key: 'gppuFlowFieldShader', label: 'GPPU Flow Field' },
  { key: 'wobblySphereShader', label: 'Wobbly Sphere' },
  { key: 'proceduralTerrain', label: 'Procedural Terrain' },
  { key: 'slicedModel', label: 'Sliced Model' },
  { key: 'postProcessing', label: 'Post Processing' },
];

export default function ShaderSwitchListButton({ setShaderChoice, isLoading }) {
  const [isOpen, setIsOpen] = useState(false);
  const { mounted, visible } = usePresence(isOpen);

  const handleButtonClick = (shaderName) => {
    setShaderChoice(shaderName);
    setIsOpen(false);
  };

  return (
    <div className="fixed top-28 left-4 z-20">
      <button
        onClick={() => setIsOpen(!isOpen)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        className="px-4 h-10 rounded-full bg-[var(--color-bg)]/80 text-[var(--text-primary)]
          border border-transparent hover:text-[var(--text-alt)] hover:border-[var(--text-alt)]
          transition-colors focus-visible:outline-none focus-visible:shadow-[var(--shadow-focus)] font-offbit text-100 uppercase tracking-widest">
        Shaders
      </button>
      <span role="status" className="ml-3 font-offbit text-100 uppercase tracking-widest text-[var(--text-primary)]">
        {isLoading && 'Loading…'}
      </span>

      {mounted && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setIsOpen(false)}></div>
          <ul
            data-visible={visible}
            className="presence origin-top-left absolute left-0 mt-2 w-56 max-h-[70vh] overflow-y-auto rounded-md
              bg-[#1a1a1a] border border-gray-700 shadow-xl z-20 py-1">
            {SHADERS.map(({ key, label }) => (
              <li
                key={key}
                className="px-4 py-2 font-offbit text-100 text-gray-200 hover:bg-gray-800 hover:text-[var(--object-alt)]
                  cursor-pointer transition-colors"
                onClick={() => handleButtonClick(key)}>
                {label}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
