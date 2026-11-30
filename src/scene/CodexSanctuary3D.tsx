import { useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { NeutralToneMapping } from 'three';
import { TESSERAE } from '../data/tesseraeData';
import {
  ARCH_COUNT,
  COL_COUNT,
  FINIAL_POSITIONS,
  FOOT_POSITIONS,
  LAUREL_COUNT,
  MOTE_COUNT,
  ROSETTE_COUNT,
  SPOKE_COUNT,
  TRIGLYPH_COUNT,
  WISP_COUNT,
} from './constants';
import { SanctuaryScene } from './SanctuaryScene';
import type { CodexSanctuary3DProps, SanctuaryMetrics } from './types';

export type { CodexSanctuary3DProps };

/* --------------------------------------------------------------------------
   6. Exported R3F Canvas Wrapper (Shared ResizeObserver Metrics — Zero Reflow)
   -------------------------------------------------------------------------- */
export function CodexSanctuary3D({
  theme,
  pressCount,
  selectedId,
  hoveredId,
  pressPulseRef,
  onHoverTessera,
  onSelectTessera,
  onWebGLStatus,
}: CodexSanctuary3DProps) {
  const reducedMotionRef = useRef(false);
  const pointerRef = useRef({ x: 0, y: 0 });
  const metricsRef = useRef<SanctuaryMetrics>({
    maxScroll: 4000,
    vh: 900,
    tabulaTop: 850,
    pars1Top: 1900,
    colophonTop: 4600,
    isNarrow: false,
    isCompactDesktop: false,
    isMobile: false,
  });
  const [webglDisabled, setWebglDisabled] = useState(false);
  const [fontsReady, setFontsReady] = useState(false);

  useEffect(() => {
    let alive = true;
    let fontFallbackTimer = 0;
    if (document.fonts && document.fonts.ready) {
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
    } else {
      setFontsReady(true);
    }

    const measure = () => {
      const vh = Math.max(1, window.innerHeight);
      const docH = Math.max(vh + 1, document.documentElement.scrollHeight);
      const sy = window.scrollY;
      const tabulaEl = document.getElementById('tabula-3d');
      const pars1El = document.getElementById('pars-i');
      const colophonEl = document.getElementById('colophon');

      const vw = window.innerWidth;
      metricsRef.current = {
        maxScroll: Math.max(1, docH - vh),
        vh,
        tabulaTop: tabulaEl ? tabulaEl.getBoundingClientRect().top + sy : vh * 0.95,
        pars1Top: pars1El ? pars1El.getBoundingClientRect().top + sy : vh * 2.2,
        colophonTop: colophonEl ? colophonEl.getBoundingClientRect().top + sy : docH - vh,
        isNarrow: vw < 960,
        isCompactDesktop: vw >= 960 && vw < 1260,
        isMobile: vw < 640,
      };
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
    const onChange = (e: MediaQueryListEvent) => {
      reducedMotionRef.current = e.matches;
    };
    mq.addEventListener('change', onChange);

    try {
      const probe = document.createElement('canvas');
      const ok = !!(probe.getContext('webgl2') || probe.getContext('webgl'));
      if (!ok) {
        setWebglDisabled(true);
        onWebGLStatus(false);
      } else {
        onWebGLStatus(true);
      }
    } catch {
      setWebglDisabled(true);
      onWebGLStatus(false);
    }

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
      mq.removeEventListener('change', onChange);
      window.removeEventListener('pointermove', onPointerMove);
      document.body.style.cursor = '';
    };
  }, [onWebGLStatus]);

  if (webglDisabled) {
    return <div className="webgl-fallback" aria-hidden="true" />;
  }

  return (
    <div className="sanctuary-stage" aria-hidden="true">
      <Canvas
        shadows="soft"
        dpr={[1, 2]}
        camera={{ position: [-7.2, 7.6, 7.6], fov: 34, near: 0.5, far: 80 }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          alpha: true,
          toneMapping: NeutralToneMapping,
          toneMappingExposure: theme === 'dark' ? 1.08 : 1.0,
        }}
        onCreated={({ gl, camera }) => {
          camera.lookAt(0, 0.15, 0);
          window.__CODEX_WEBGL_STATS__ = () => ({
            drawCalls: gl.info.render.calls,
            triangles: gl.info.render.triangles,
            instances:
              MOTE_COUNT +
              WISP_COUNT +
              COL_COUNT * 7 +
              ROSETTE_COUNT * 2 +
              ARCH_COUNT +
              SPOKE_COUNT * 2 +
              FOOT_POSITIONS.length +
              FINIAL_POSITIONS.length +
              TRIGLYPH_COUNT +
              LAUREL_COUNT +
              TESSERAE.length,
          });
          gl.domElement.addEventListener(
            'webglcontextlost',
            (e) => {
              e.preventDefault();
              document.body.style.cursor = '';
              setWebglDisabled(true);
              onWebGLStatus(false);
            },
            { once: true }
          );
        }}
      >
        <SanctuaryScene
          theme={theme}
          fontsReady={fontsReady}
          pressCount={pressCount}
          selectedId={selectedId}
          hoveredId={hoveredId}
          pressPulseRef={pressPulseRef}
          metricsRef={metricsRef}
          reducedMotionRef={reducedMotionRef}
          pointerRef={pointerRef}
          onHoverTessera={onHoverTessera}
          onSelectTessera={onSelectTessera}
        />
      </Canvas>
    </div>
  );
}
