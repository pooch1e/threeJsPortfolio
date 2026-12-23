/**
 * shaderPractices — every demo the shader page can show: how to import it and
 * which assets it needs, so choosing a demo downloads that demo only.
 */
export const shaderPractices = {
  basicShader: { load: () => import('./BasicShader'), assets: [] },
  wavesShader: { load: () => import('./Waves'), assets: [] },
  galaxyShader: { load: () => import('./Galaxy'), assets: [] },
  leePerryShader: {
    load: () => import('./LeePerry'),
    assets: ['leePerryModel', 'leePerryColor', 'leePerryNormal', 'environmentMapTexture'],
  },
  coffeeSmokeShader: { load: () => import('./CoffeeSmoke'), assets: ['coffeeSmokeModel', 'perlinNoisePng'] },
  hologramShader: { load: () => import('./Hologram'), assets: ['suzanneModel'] },
  fireworksShader: { load: () => import('./Fireworks'), assets: ['fireworksTextures'] },
  lightingBasicsShader: { load: () => import('./LightingBasics'), assets: ['suzanneModel'] },
  halftoneShader: { load: () => import('./Halftone'), assets: ['suzanneModel'] },
  earthShader: { load: () => import('./Earth'), assets: ['earthTextures'] },
  particlesAnimationShader: { load: () => import('./ParticleAnimation'), assets: ['glowTexture', 'joelTypeTexture'] },
  morphingParticlesShader: { load: () => import('./ParticleMorph'), assets: ['dracoModels'] },
  gppuFlowFieldShader: { load: () => import('./GppuFlowField'), assets: ['shipModel'] },
  wobblySphereShader: { load: () => import('./WobblySphere'), assets: ['urbanStreet'] },
  proceduralTerrain: { load: () => import('./ProceduralTerrain'), assets: ['spruitSunset', 'cubeBaseTest3'] },
  slicedModel: { load: () => import('./SlicedModel'), assets: ['aerodynamicMapTexture', 'gearsModel'] },
  postProcessing: { load: () => import('./PostProcessing'), assets: ['environmentMapTexture', 'helmetModel'] },
};
