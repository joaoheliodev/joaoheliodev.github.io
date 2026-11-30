import { useEffect, useMemo } from 'react';
import { TESSERAE } from '../data/tesseraeData';
import {
  createBrushedBronzeTextures,
  createCandleHaloTexture,
  createMarbleSurfaceTextures,
  disposeFallbackFontTextures,
  warmAlternateThemeTextures,
} from '../textures';
import { DistantMoteField } from './components/AtmosphereParticles';
import { CathedralBackdrop3D } from './components/CathedralBackdrop3D';
import { CathedralEnvironment } from './components/CathedralEnvironment';
import { SanctuaryCameraRig } from './components/SanctuaryCameraRig';
import { SanctuaryMonolith } from './components/SanctuaryMonolith';
import type { SanctuarySceneProps } from './types';

/* --------------------------------------------------------------------------
   5. Inner Scene Wiring Shared PBR Maps, IBL Environment & Atmospheric Fog
   -------------------------------------------------------------------------- */
export function SanctuaryScene({
  theme,
  fontsReady,
  pressCount,
  selectedId,
  hoveredId,
  pressPulseRef,
  metricsRef,
  reducedMotionRef,
  pointerRef,
  onHoverTessera,
  onSelectTessera,
}: SanctuarySceneProps) {
  const sharedMarble = useMemo(() => createMarbleSurfaceTextures(theme), [theme]);
  const sharedBronze = useMemo(() => createBrushedBronzeTextures(), []);
  const sharedCandleHalo = useMemo(() => createCandleHaloTexture(), []);

  useEffect(() => {
    if (fontsReady) {
      disposeFallbackFontTextures();
    }
    return warmAlternateThemeTextures(theme, fontsReady, TESSERAE);
  }, [theme, fontsReady]);

  const fogColor = theme === 'dark' ? '#111727' : '#F6F0E2';

  return (
    <>
      <CathedralEnvironment theme={theme} />
      <SanctuaryCameraRig
        metricsRef={metricsRef}
        pointerRef={pointerRef}
        reducedMotionRef={reducedMotionRef}
      />
      <fog attach="fog" args={[fogColor, 14, 25.5]} />

      <ambientLight intensity={theme === 'dark' ? 0.36 : 0.62} />
      <hemisphereLight
        args={[
          theme === 'dark' ? '#8CA6D9' : '#FFFBF0',
          theme === 'dark' ? '#1A233A' : '#D8CAA8',
          theme === 'dark' ? 0.42 : 0.56,
        ]}
      />
      <directionalLight
        position={[-6, 10, -2]}
        intensity={theme === 'dark' ? 2.25 : 1.75}
        color={theme === 'dark' ? '#FFF6DD' : '#FFFFFF'}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0003}
        shadow-normalBias={0.025}
        shadow-camera-left={-5.5}
        shadow-camera-right={5.5}
        shadow-camera-top={5.5}
        shadow-camera-bottom={-5.5}
        shadow-camera-near={1}
        shadow-camera-far={25}
      />
      <directionalLight
        position={[5, 6, 7]}
        intensity={theme === 'dark' ? 0.52 : 0.42}
        color="#F2D680"
      />

      <CathedralBackdrop3D
        theme={theme}
        marbleTextures={sharedMarble}
        bronzeTextures={sharedBronze}
        candleHaloTex={sharedCandleHalo}
        metricsRef={metricsRef}
        reducedMotionRef={reducedMotionRef}
      />

      <DistantMoteField
        theme={theme}
        metricsRef={metricsRef}
        reducedMotionRef={reducedMotionRef}
      />

      <SanctuaryMonolith
        theme={theme}
        fontsReady={fontsReady}
        pressCount={pressCount}
        selectedId={selectedId}
        hoveredId={hoveredId}
        pressPulseRef={pressPulseRef}
        metricsRef={metricsRef}
        reducedMotionRef={reducedMotionRef}
        pointerRef={pointerRef}
        marbleTextures={sharedMarble}
        bronzeTextures={sharedBronze}
        candleHaloTex={sharedCandleHalo}
        onHoverTessera={onHoverTessera}
        onSelectTessera={onSelectTessera}
      />
    </>
  );
}
