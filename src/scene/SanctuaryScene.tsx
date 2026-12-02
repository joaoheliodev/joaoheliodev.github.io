import { useEffect, useRef, useSyncExternalStore } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { TESSERAE } from '../data/tesseraeData';
import {
  createBrushedBronzeTextures,
  createCandleHaloTexture,
  createMarbleSurfaceTextures,
  sanctuaryTextureStore,
  warmAlternateThemeTextures,
} from '../textures';
import { DistantMoteField } from './components/AtmosphereParticles';
import { CathedralBackdrop3D } from './components/CathedralBackdrop3D';
import { CathedralEnvironment } from './components/CathedralEnvironment';
import { SanctuaryCameraRig } from './components/SanctuaryCameraRig';
import { SanctuaryMonolith } from './components/SanctuaryMonolith';
import { FRAME_PRIORITY_POST, FRAME_PRIORITY_RESET } from './constants';
import type { DampResidualTracker, SanctuarySceneProps } from './types';

/* --------------------------------------------------------------------------
   5. Inner Scene: Demand-Loop Convergence Guard, FPS Hysteresis & Tier Cuts
   -------------------------------------------------------------------------- */
export function SanctuaryScene({
  theme,
  fontsReady,
  tierConfig,
  keepDualThemeWarm,
  frameloop,
  force3d,
  pressCount,
  selectedId,
  hoveredId,
  pressPulseRef,
  metricsRef,
  reducedMotionRef,
  pointerRef,
  onHoverTessera,
  onSelectTessera,
  onFirstFrame,
  onStepDownTier,
}: SanctuarySceneProps) {
  const { invalidate } = useThree();
  const textureVersion = useSyncExternalStore(
    sanctuaryTextureStore.subscribe,
    sanctuaryTextureStore.getVersion
  );

  const residualRef = useRef<DampResidualTracker>({
    cameraDelta: 0,
    monolithDelta: 0,
    keyDelta: 0,
  });

  const firstFrameFiredRef = useRef(false);
  const mountedAtRef = useRef(0);
  const fpsStateRef = useRef({
    warmupFrames: 0,
    windowFrames: 0,
    windowElapsed: 0,
    lowTier1Strikes: 0,
  });

  const sharedMarble = createMarbleSurfaceTextures(theme);
  const sharedBronze = createBrushedBronzeTextures();
  const sharedCandleHalo = createCandleHaloTexture();

  useEffect(() => {
    mountedAtRef.current = performance.now();
  }, []);

  // Repaint on async worker texture resolution, hover/click, pressCount, or theme switch
  useEffect(() => {
    invalidate();
  }, [hoveredId, invalidate, pressCount, selectedId, textureVersion, theme]);

  useEffect(() => {
    if (!keepDualThemeWarm) return;
    return warmAlternateThemeTextures(theme, fontsReady, TESSERAE);
  }, [fontsReady, keepDualThemeWarm, theme]);

  // Reset residual damping accumulator at start of each tick (priority <= 0 preserves R3F auto-render!)
  useFrame(() => {
    residualRef.current.cameraDelta = 0;
    residualRef.current.monolithDelta = 0;
    residualRef.current.keyDelta = 0;
  }, FRAME_PRIORITY_RESET);

  // End-of-frame: notify poster cross-fade, enforce isSettled in 'demand', and run FPS probe
  useFrame((state, delta) => {
    if (!firstFrameFiredRef.current) {
      const hasRenderedGeometry = state.gl.info.render.triangles > 1000;
      const marbleReady = sanctuaryTextureStore.isJobReady(`${theme}:marble`);
      const elapsedMs = performance.now() - mountedAtRef.current;
      if (hasRenderedGeometry && (marbleReady || elapsedMs > 220)) {
        firstFrameFiredRef.current = true;
        onFirstFrame?.();
      } else if (frameloop === 'demand') {
        state.invalidate();
      }
    }

    if (frameloop === 'demand' && !reducedMotionRef.current) {
      let latestPressedAt = 0;
      const pulses = pressPulseRef.current;
      if (pulses) {
        for (const item of TESSERAE) {
          const t = pulses[item.id] ?? 0;
          if (t > latestPressedAt) latestPressedAt = t;
        }
      }
      const totalDelta =
        residualRef.current.cameraDelta +
        residualRef.current.monolithDelta +
        residualRef.current.keyDelta;
      const isSettled = totalDelta < 1e-4 && performance.now() - latestPressedAt > 350;
      if (!isSettled) {
        state.invalidate();
      }
    }

    // Adaptive FPS hysteresis probe (active only during continuous visible rendering)
    if (frameloop === 'always' && !document.hidden && delta > 0 && delta <= 0.25) {
      const fps = fpsStateRef.current;
      if (fps.warmupFrames < 30) {
        fps.warmupFrames += 1;
        return;
      }

      fps.windowFrames += 1;
      fps.windowElapsed += delta;

      if (fps.windowFrames >= 90) {
        const avgFps = fps.windowFrames / Math.max(0.001, fps.windowElapsed);
        fps.windowFrames = 0;
        fps.windowElapsed = 0;

        if (tierConfig.tier > 1 && avgFps < 38) {
          fps.warmupFrames = 0;
          onStepDownTier();
        } else if (tierConfig.tier === 1 && !force3d) {
          if (avgFps < 20) {
            fps.lowTier1Strikes += 1;
            if (fps.lowTier1Strikes >= 2) {
              onStepDownTier();
            }
          } else {
            fps.lowTier1Strikes = 0;
          }
        }
      }
    }
  }, FRAME_PRIORITY_POST);

  const fogColor = theme === 'dark' ? '#111727' : '#F6F0E2';
  const castShadows = tierConfig.shadowMapSize > 0;
  const shadowSize = tierConfig.shadowMapSize || 512;

  return (
    <>
      <CathedralEnvironment theme={theme} keepDualThemeWarm={keepDualThemeWarm} />
      <SanctuaryCameraRig
        metricsRef={metricsRef}
        pointerRef={pointerRef}
        reducedMotionRef={reducedMotionRef}
        residualRef={residualRef}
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
        castShadow={castShadows}
        shadow-mapSize={[shadowSize, shadowSize]}
        shadow-bias={-0.0003}
        shadow-normalBias={0.025}
        shadow-camera-left={-5.5}
        shadow-camera-right={5.5}
        shadow-camera-top={5.5}
        shadow-camera-bottom={-5.5}
        shadow-camera-near={1}
        shadow-camera-far={25}
      />
      {tierConfig.enableSecondaryLights && (
        <directionalLight
          position={[5, 6, 7]}
          intensity={theme === 'dark' ? 0.52 : 0.42}
          color="#F2D680"
        />
      )}

      <CathedralBackdrop3D
        theme={theme}
        textureVersion={textureVersion}
        columnRadialSegs={tierConfig.columnRadialSegs}
        columnHeightSegs={tierConfig.columnHeightSegs}
        marbleTextures={sharedMarble}
        bronzeTextures={sharedBronze}
        candleHaloTex={sharedCandleHalo}
        metricsRef={metricsRef}
        reducedMotionRef={reducedMotionRef}
      />

      <DistantMoteField
        theme={theme}
        moteCount={tierConfig.moteCount}
        metricsRef={metricsRef}
        reducedMotionRef={reducedMotionRef}
      />

      <SanctuaryMonolith
        theme={theme}
        fontsReady={fontsReady}
        textureVersion={textureVersion}
        tierConfig={tierConfig}
        pressCount={pressCount}
        selectedId={selectedId}
        hoveredId={hoveredId}
        pressPulseRef={pressPulseRef}
        metricsRef={metricsRef}
        reducedMotionRef={reducedMotionRef}
        pointerRef={pointerRef}
        residualRef={residualRef}
        marbleTextures={sharedMarble}
        bronzeTextures={sharedBronze}
        candleHaloTex={sharedCandleHalo}
        onHoverTessera={onHoverTessera}
        onSelectTessera={onSelectTessera}
      />
    </>
  );
}
