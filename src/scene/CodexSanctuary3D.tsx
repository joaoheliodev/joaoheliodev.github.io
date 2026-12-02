import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { NeutralToneMapping } from 'three';
import { TESSERAE } from '../data/tesseraeData';
import {
  sanctuaryTextureStore,
  setRendererMaxAnisotropy,
  shouldKeepDualThemeWarm,
} from '../textures';
import {
  ARCH_COUNT,
  COL_COUNT,
  FINIAL_POSITIONS,
  FOOT_POSITIONS,
  LAUREL_COUNT,
  ROSETTE_COUNT,
  screenOffset,
  SPOKE_COUNT,
  TRIGLYPH_COUNT,
} from './constants';
import { detectInitialGpuTier } from './gpuProbe';
import { getTierRenderConfig, type ActiveGpuTier } from './gpuTier';
import { SanctuaryScene } from './SanctuaryScene';
import type {
  CodexSanctuary3DProps,
  SanctuaryCanvasStageProps,
  SanctuaryMetrics,
} from './types';

export type { CodexSanctuary3DProps, SanctuaryCanvasStageProps };

function computeSanctuaryMetrics(
  vw: number,
  vh: number,
  docH: number,
  tabulaTop: number,
  pars1Top: number,
  colophonTop: number
): SanctuaryMetrics {
  const isNarrow = vw < 960;
  const isCompactDesktop = vw >= 960 && vw < 1260;
  const isMobile = vw < 640;

  // Pre-compute isometric targets once per resize/measure (O2-08: 0 array allocs in useFrame)
  const p0Pos = isNarrow
    ? screenOffset(isMobile ? -0.16 : 0, -1.65, isMobile ? -0.95 : -0.5)
    : isCompactDesktop
      ? screenOffset(2.38, -0.22, -0.45)
      : screenOffset(2.26, -0.2, 0);

  const p1Pos = isMobile
    ? screenOffset(-0.16, -0.1, -1.1)
    : isNarrow
      ? screenOffset(0, -0.08, -0.65)
      : screenOffset(0, -0.66, 0.35);

  const p2Pos = screenOffset(0, -0.25, -4.8);
  const p3Pos = isNarrow ? screenOffset(0, -1.75, -0.8) : screenOffset(1.92, -0.2, -0.2);

  return {
    maxScroll: Math.max(1, docH - vh),
    vh,
    tabulaTop,
    pars1Top,
    colophonTop,
    isNarrow,
    isCompactDesktop,
    isMobile,
    p0Pos,
    p1Pos,
    p2Pos,
    p3Pos,
    p0ry: isNarrow ? -0.62 : -0.48,
    p0s: isMobile ? 0.44 : isNarrow ? 0.52 : isCompactDesktop ? 0.63 : 0.74,
    p1s: isMobile ? 0.44 : isNarrow ? 0.56 : 0.92,
    p3s: isNarrow ? 0.5 : 0.74,
  };
}

/* --------------------------------------------------------------------------
   6. R3F Canvas Stage (Adaptive frameloop, VRAM Store Lifecycle & 4-Tier Cuts)
   -------------------------------------------------------------------------- */
export function SanctuaryCanvasStage({
  theme,
  pressCount,
  selectedId,
  hoveredId,
  pressPulseRef,
  onHoverTessera,
  onSelectTessera,
  onWebGLStatus,
  initialTier,
  force3d: force3dProp,
  onFirstFrame,
  onDegradeToFallback,
}: SanctuaryCanvasStageProps) {
  const [{ defaultTier, detectedForce3d }] = useState(() => {
    const res = detectInitialGpuTier();
    const resolvedTier: ActiveGpuTier = initialTier ?? (res.tier === 0 ? 1 : res.tier);
    return {
      defaultTier: resolvedTier,
      detectedForce3d: force3dProp ?? res.force3d,
    };
  });

  const [tier, setTier] = useState<ActiveGpuTier>(defaultTier);
  const [webglLost, setWebglLost] = useState(false);
  const [fontsReady, setFontsReady] = useState(
    () => typeof document !== 'undefined' && !('fonts' in document)
  );
  const [frameloop, setFrameloop] = useState<'always' | 'demand' | 'never'>(() =>
    typeof document !== 'undefined' && document.hidden ? 'never' : 'always'
  );

  const reducedMotionRef = useRef(false);
  const pointerRef = useRef({ x: 0, y: 0 });
  const invalidateRef = useRef<(() => void) | null>(null);
  const metricsRef = useRef<SanctuaryMetrics>(
    computeSanctuaryMetrics(1280, 900, 4900, 850, 1900, 4600)
  );

  const tierConfig = useMemo(() => getTierRenderConfig(tier), [tier]);
  const keepDualThemeWarm = useMemo(() => shouldKeepDualThemeWarm(tier), [tier]);

  // Synchronize quality BEFORE child render reads textures
  sanctuaryTextureStore.setQuality(tierConfig.textures);

  // Ref-counted VRAM ownership (React 19 StrictMode safe)
  useEffect(() => {
    return sanctuaryTextureStore.acquireMount(keepDualThemeWarm);
    // Intentionally scoped to mount/unmount lifecycle; policy updates handled below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    sanctuaryTextureStore.setDualThemeWarmPolicy(keepDualThemeWarm);
  }, [keepDualThemeWarm]);

  useEffect(() => {
    sanctuaryTextureStore.onThemeActivated(theme);
  }, [theme]);

  const recomputeFrameloop = useCallback((demandInChapters: boolean) => {
    if (document.hidden) {
      setFrameloop('never');
      return;
    }
    if (reducedMotionRef.current) {
      setFrameloop('demand');
      return;
    }
    if (demandInChapters) {
      const { pars1Top, colophonTop, vh } = metricsRef.current;
      const sy = window.scrollY;
      if (sy > pars1Top + vh * 0.4 && sy < colophonTop - vh * 0.6) {
        setFrameloop('demand');
        return;
      }
    }
    setFrameloop('always');
  }, []);

  useEffect(() => {
    let alive = true;
    let fontFallbackTimer = 0;
    if ('fonts' in document) {
      const timeoutPromise = new Promise<void>((resolve) => {
        fontFallbackTimer = window.setTimeout(resolve, 1200);
      });
      void Promise.race([document.fonts.ready, timeoutPromise])
        .then(() => {
          window.clearTimeout(fontFallbackTimer);
          if (alive) setFontsReady(true);
        })
        .catch(() => {
          window.clearTimeout(fontFallbackTimer);
          if (alive) setFontsReady(true);
        });
    }

    const measure = () => {
      const vh = Math.max(1, window.innerHeight);
      const docH = Math.max(vh + 1, document.documentElement.scrollHeight);
      const sy = window.scrollY;
      const tabulaEl = document.getElementById('tabula-3d');
      const pars1El = document.getElementById('pars-i');
      const colophonEl = document.getElementById('colophon');
      const vw = window.innerWidth;

      metricsRef.current = computeSanctuaryMetrics(
        vw,
        vh,
        docH,
        tabulaEl ? tabulaEl.getBoundingClientRect().top + sy : vh * 0.95,
        pars1El ? pars1El.getBoundingClientRect().top + sy : vh * 2.2,
        colophonEl ? colophonEl.getBoundingClientRect().top + sy : docH - vh
      );
      recomputeFrameloop(tierConfig.demandInDenseChapters);
      invalidateRef.current?.();
    };

    measure();
    window.addEventListener('resize', measure, { passive: true });
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => measure());
      ro.observe(document.body);
    }
    const settleTimer = window.setTimeout(measure, 450);

    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    reducedMotionRef.current = mq.matches;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sincroniza o frameloop com o estado externo (matchMedia/visibilidade) na montagem
    recomputeFrameloop(tierConfig.demandInDenseChapters);

    const onMotionChange = (e: MediaQueryListEvent) => {
      reducedMotionRef.current = e.matches;
      recomputeFrameloop(tierConfig.demandInDenseChapters);
      invalidateRef.current?.();
    };
    mq.addEventListener('change', onMotionChange);

    const onVisibilityChange = () => {
      recomputeFrameloop(tierConfig.demandInDenseChapters);
      if (!document.hidden) {
        invalidateRef.current?.();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    const onScroll = () => {
      recomputeFrameloop(tierConfig.demandInDenseChapters);
      invalidateRef.current?.();
    };
    window.addEventListener('scroll', onScroll, { passive: true });

    const onPointerMove = (e: PointerEvent) => {
      pointerRef.current.x = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      pointerRef.current.y = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    return () => {
      alive = false;
      window.clearTimeout(fontFallbackTimer);
      window.removeEventListener('resize', measure);
      ro?.disconnect();
      window.clearTimeout(settleTimer);
      mq.removeEventListener('change', onMotionChange);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pointermove', onPointerMove);
      document.body.style.cursor = '';
    };
  }, [recomputeFrameloop, tierConfig.demandInDenseChapters]);

  const handleStepDownTier = useCallback(() => {
    setTier((prev) => {
      if (prev === 3) return 2;
      if (prev === 2) return 1;
      sanctuaryTextureStore.disposeAll();
      setWebglLost(true);
      onWebGLStatus(false);
      onDegradeToFallback?.();
      return 1;
    });
  }, [onDegradeToFallback, onWebGLStatus]);

  if (webglLost) {
    return <div className="webgl-fallback" aria-hidden="true" />;
  }

  return (
    <div className="sanctuary-stage" aria-hidden="true">
      <Canvas
        frameloop={frameloop}
        shadows={tierConfig.shadows}
        dpr={tierConfig.dpr}
        camera={{ position: [-7.2, 7.6, 7.6], fov: 34, near: 0.5, far: 80 }}
        gl={{
          antialias: tierConfig.antialias,
          powerPreference: 'high-performance',
          alpha: true,
          toneMapping: NeutralToneMapping,
          toneMappingExposure: theme === 'dark' ? 1.08 : 1.0,
        }}
        onCreated={({ gl, camera, invalidate }) => {
          invalidateRef.current = invalidate;
          setRendererMaxAnisotropy(gl.capabilities.getMaxAnisotropy());
          camera.lookAt(0, 0.15, 0);

          window.__CODEX_WEBGL_STATS__ = () => {
            const activeTheme = sanctuaryTextureStore.getActiveTheme();
            const texturesReady =
              sanctuaryTextureStore.isJobReady(`${activeTheme}:marble`) &&
              sanctuaryTextureStore.isJobReady(`${activeTheme}:tesseraBatch`) &&
              sanctuaryTextureStore.isJobReady(`${activeTheme}:architrave`) &&
              sanctuaryTextureStore.isJobReady('shared:waxSeal');

            return {
              drawCalls: gl.info.render.calls,
              triangles: gl.info.render.triangles,
              instances:
                tierConfig.moteCount +
                tierConfig.wispCount +
                COL_COUNT * 7 +
                ROSETTE_COUNT * 2 +
                ARCH_COUNT * 3 +
                SPOKE_COUNT * 2 +
                FOOT_POSITIONS.length +
                FINIAL_POSITIONS.length +
                TRIGLYPH_COUNT +
                LAUREL_COUNT +
                TESSERAE.length,
              tier: tierConfig.tier,
              texturesReady,
            };
          };

          gl.domElement.addEventListener(
            'webglcontextlost',
            (e) => {
              e.preventDefault();
              document.body.style.cursor = '';
              sanctuaryTextureStore.disposeAll();
              setWebglLost(true);
              onWebGLStatus(false);
              onDegradeToFallback?.();
            },
            { once: true }
          );
        }}
      >
        <SanctuaryScene
          theme={theme}
          fontsReady={fontsReady}
          tierConfig={tierConfig}
          keepDualThemeWarm={keepDualThemeWarm}
          frameloop={frameloop}
          force3d={detectedForce3d}
          pressCount={pressCount}
          selectedId={selectedId}
          hoveredId={hoveredId}
          pressPulseRef={pressPulseRef}
          metricsRef={metricsRef}
          reducedMotionRef={reducedMotionRef}
          pointerRef={pointerRef}
          onHoverTessera={onHoverTessera}
          onSelectTessera={onSelectTessera}
          {...(onFirstFrame ? { onFirstFrame } : {})}
          onStepDownTier={handleStepDownTier}
        />
      </Canvas>
    </div>
  );
}

export function CodexSanctuary3D(props: CodexSanctuary3DProps) {
  return <SanctuaryCanvasStage {...props} />;
}
