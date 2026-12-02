/* --------------------------------------------------------------------------
   Lightweight Synchronous WebGL & Platform Tier Probe (ZERO Three / R3F Imports)
   Shared by pre-lazy gate (< 2 KB) to avoid downloading Three.js on Tier 0.
   -------------------------------------------------------------------------- */

export type GpuTier = 0 | 1 | 2 | 3;

export interface GpuProbeSignals {
  webglSupported: boolean;
  renderer: string;
  maxTextureSize: number;
  force3d: boolean;
  isCoarsePointer: boolean;
  innerWidth: number;
  hardwareConcurrency: number;
  deviceMemory: number;
  saveData: boolean;
  prefersReducedMotion: boolean;
}

export interface GpuDetectionResult {
  tier: GpuTier;
  force3d: boolean;
}

const SOFTWARE_RENDERER_RE =
  /swiftshader|llvmpipe|softpipe|lavapipe|basic render driver|microsoft basic render|software/i;

const ENTRY_GPU_RE =
  /uhd graphics 60[05]|uhd graphics 610|hd graphics [45]\d\d|mali-g5[127]|mali-t|adreno \(tm\) [345]\d\d|adreno \(tm\) 61[025689]|powervr|vivante|videocore/i;

const INTEGRATED_GPU_RE =
  /intel\(r\) (uhd|iris|hd)|amd radeon\(tm\) graphics|apple m1\b|adreno|mali/i;

export function classifyGpuTierFromSignals(s: GpuProbeSignals): GpuTier {
  if (!s.webglSupported || s.maxTextureSize < 2048) {
    return 0;
  }

  const isSoftware = SOFTWARE_RENDERER_RE.test(s.renderer);
  if (isSoftware && !s.force3d) {
    return 0;
  }

  if (
    isSoftware ||
    s.isCoarsePointer ||
    s.innerWidth < 768 ||
    s.deviceMemory <= 4 ||
    s.hardwareConcurrency <= 4 ||
    s.saveData ||
    ENTRY_GPU_RE.test(s.renderer) ||
    (s.prefersReducedMotion && (s.innerWidth < 1024 || s.deviceMemory < 8))
  ) {
    return 1;
  }

  if (
    s.prefersReducedMotion ||
    INTEGRATED_GPU_RE.test(s.renderer) ||
    s.deviceMemory < 8 ||
    s.hardwareConcurrency <= 6 ||
    s.innerWidth < 1200
  ) {
    return 2;
  }

  return 3;
}

let cachedDetection: GpuDetectionResult | null = null;

export function detectInitialGpuTier(forceRecompute = false): GpuDetectionResult {
  if (cachedDetection && !forceRecompute) {
    return cachedDetection;
  }

  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return { tier: 0, force3d: false };
  }

  let force3d = false;
  try {
    force3d = new URLSearchParams(window.location.search).get('force3d') === '1';
  } catch {
    force3d = false;
  }

  let webglSupported = false;
  let renderer = '';
  let maxTextureSize = 0;

  try {
    const probe = document.createElement('canvas');
    probe.width = 1;
    probe.height = 1;

    const strictAttrs: WebGLContextAttributes = {
      failIfMajorPerformanceCaveat: !force3d,
      powerPreference: 'high-performance',
    };
    const fallbackAttrs: WebGLContextAttributes = {
      powerPreference: 'high-performance',
    };

    const gl =
      probe.getContext('webgl2', strictAttrs) ??
      probe.getContext('webgl', strictAttrs) ??
      probe.getContext('webgl2', fallbackAttrs) ??
      probe.getContext('webgl', fallbackAttrs);

    if (gl) {
      try {
        webglSupported = true;
        maxTextureSize = Number(gl.getParameter(gl.MAX_TEXTURE_SIZE)) || 2048;
        const dbg = gl.getExtension('WEBGL_debug_renderer_info');
        renderer = dbg
          ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) ?? '')
          : String(gl.getParameter(gl.RENDERER) ?? '');
      } finally {
        // Prevent phantom WebGL context leak (critical on iOS Safari / multi-tab limits)
        gl.getExtension('WEBGL_lose_context')?.loseContext();
      }
    }
    probe.width = 0;
    probe.height = 0;
  } catch {
    webglSupported = false;
  }

  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean };
  };

  const signals: GpuProbeSignals = {
    webglSupported,
    renderer,
    maxTextureSize,
    force3d,
    isCoarsePointer: window.matchMedia?.('(pointer: coarse)').matches ?? false,
    innerWidth: window.innerWidth || 1280,
    hardwareConcurrency: nav.hardwareConcurrency || 4,
    deviceMemory: typeof nav.deviceMemory === 'number' ? nav.deviceMemory : 8,
    saveData: nav.connection?.saveData === true,
    prefersReducedMotion: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
  };

  const result: GpuDetectionResult = {
    tier: classifyGpuTierFromSignals(signals),
    force3d,
  };
  cachedDetection = result;
  return result;
}
