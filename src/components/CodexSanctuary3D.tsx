import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useState,
  type CSSProperties,
  type RefObject,
} from 'react';
import type { ThemeMode } from '../data/codexData';
import { detectInitialGpuTier, type GpuTier } from '../scene/gpuProbe';

/* --------------------------------------------------------------------------
   Lightweight Pre-Lazy Gate (< 2 KB, ZERO 'three' / '@react-three/fiber' imports)
   - Tier 0 (no WebGL / software rasterizer): renders static SVG poster with
     .webgl-fallback and NEVER downloads Three.js or R3F (~255 KB gzip saved).
   - Tier 1/2/3: renders poster immediately, schedules 3D chunk on idle, and
     cross-fades smoothly once <Canvas> renders its first frame.
   -------------------------------------------------------------------------- */

export interface CodexSanctuary3DProps {
  theme: ThemeMode;
  pressCount: number;
  selectedId: string | null;
  hoveredId: string | null;
  pressPulseRef: RefObject<Record<string, number>>;
  onHoverTessera: (id: string | null) => void;
  onSelectTessera: (id: string) => void;
  onWebGLStatus: (available: boolean) => void;
}

const LazySanctuaryCanvas = lazy(() =>
  import('../scene/CodexSanctuary3D').then((m) => ({ default: m.SanctuaryCanvasStage }))
);

type IdleWindow = Window & {
  requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
  cancelIdleCallback?: (id: number) => void;
};

const POSTER_CONTAINER_BASE: CSSProperties = {
  position: 'fixed',
  inset: 0,
  zIndex: 0,
  pointerEvents: 'none',
  overflow: 'hidden',
  transition: 'opacity 420ms cubic-bezier(0.22, 1, 0.36, 1)',
};

const POSTER_IMG_STYLE: CSSProperties = {
  width: '100%',
  height: '100%',
  objectFit: 'cover',
  objectPosition: 'center',
  display: 'block',
};

export function SanctuaryStaticPoster({
  theme,
  isFallback = true,
  fadedOut = false,
}: {
  theme: ThemeMode;
  isFallback?: boolean;
  fadedOut?: boolean;
}) {
  const posterSrc = `./poster-${theme}.svg`;
  return (
    <div
      className={isFallback ? 'webgl-fallback' : undefined}
      aria-hidden="true"
      style={{
        ...POSTER_CONTAINER_BASE,
        opacity: fadedOut ? 0 : 1,
      }}
    >
      <img
        src={posterSrc}
        alt=""
        decoding="async"
        style={{
          ...POSTER_IMG_STYLE,
          opacity: theme === 'dark' ? 0.94 : 0.9,
        }}
      />
    </div>
  );
}

export function CodexSanctuary3D(props: CodexSanctuary3DProps) {
  const { theme, onWebGLStatus } = props;
  const [{ tier: initialTier, force3d }] = useState(() => detectInitialGpuTier());
  const [activeTier, setActiveTier] = useState<GpuTier>(initialTier);
  const [mountCanvas, setMountCanvas] = useState(false);
  const [firstFrameReady, setFirstFrameReady] = useState(false);
  const [posterHiddenDone, setPosterHiddenDone] = useState(false);

  const isFallback = activeTier === 0;

  useEffect(() => {
    onWebGLStatus(!isFallback);
  }, [isFallback, onWebGLStatus]);

  useEffect(() => {
    if (isFallback) return;

    let timerId = 0;
    let idleId = 0;
    const win = window as IdleWindow;

    if (win.requestIdleCallback) {
      idleId = win.requestIdleCallback(
        () => {
          idleId = 0;
          setMountCanvas(true);
        },
        { timeout: 240 }
      );
    } else {
      timerId = window.setTimeout(() => {
        timerId = 0;
        setMountCanvas(true);
      }, 120);
    }

    return () => {
      if (timerId !== 0) window.clearTimeout(timerId);
      if (idleId !== 0) win.cancelIdleCallback?.(idleId);
    };
  }, [isFallback]);

  useEffect(() => {
    if (!firstFrameReady || isFallback) return;
    const id = window.setTimeout(() => {
      setPosterHiddenDone(true);
    }, 450);
    return () => window.clearTimeout(id);
  }, [firstFrameReady, isFallback]);

  const handleFirstFrame = useCallback(() => {
    setFirstFrameReady(true);
  }, []);

  const handleDegradeToFallback = useCallback(() => {
    setActiveTier(0);
    setFirstFrameReady(false);
    setPosterHiddenDone(false);
  }, []);

  if (isFallback) {
    return <SanctuaryStaticPoster theme={theme} isFallback fadedOut={false} />;
  }

  return (
    <>
      {!posterHiddenDone && (
        <SanctuaryStaticPoster
          theme={theme}
          isFallback={!firstFrameReady}
          fadedOut={firstFrameReady}
        />
      )}
      {mountCanvas && (
        <Suspense fallback={null}>
          <LazySanctuaryCanvas
            {...props}
            initialTier={activeTier}
            force3d={force3d}
            onFirstFrame={handleFirstFrame}
            onDegradeToFallback={handleDegradeToFallback}
          />
        </Suspense>
      )}
    </>
  );
}
