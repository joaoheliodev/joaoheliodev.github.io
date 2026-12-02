import type { RefObject } from 'react';
import type { BufferGeometry, Material, Texture } from 'three';
import type { ThemeMode } from '../data/codexData';
import type { TesseraSkill } from '../data/tesseraeData';
import type { BronzeTextureSet, MarbleTextureSet } from '../textures';
import type { ActiveGpuTier, TierRenderConfig } from './gpuTier';

export interface MoteSeed {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
  scale: number;
  tintIndex: number;
}

export interface WispSeed {
  candleSign: -1 | 1;
  phase: number;
  speed: number;
  swayAmp: number;
  swayFreq: number;
  scaleBase: number;
}

export interface SanctuaryMetrics {
  maxScroll: number;
  vh: number;
  tabulaTop: number;
  pars1Top: number;
  colophonTop: number;
  isNarrow: boolean;
  isCompactDesktop: boolean;
  isMobile: boolean;
  p0Pos: [number, number, number];
  p1Pos: [number, number, number];
  p2Pos: [number, number, number];
  p3Pos: [number, number, number];
  p0ry: number;
  p0s: number;
  p1s: number;
  p3s: number;
}

export interface DampResidualTracker {
  cameraDelta: number;
  monolithDelta: number;
  keyDelta: number;
}

export interface StoneKeyProps {
  skill: TesseraSkill;
  position: [number, number, number];
  theme: ThemeMode;
  fontsReady: boolean;
  textureVersion: number;
  keyGeometry: BufferGeometry;
  topPlaneGeo: BufferGeometry;
  jewelCapsuleGeo: BufferGeometry;
  hitboxGeo: BufferGeometry;
  hitboxMat: Material;
  usePhysicalMaterial: boolean;
  marbleTextures: MarbleTextureSet;
  isSelected: boolean;
  isHovered: boolean;
  pressPulseRef: RefObject<Record<string, number>>;
  reducedMotionRef: RefObject<boolean>;
  residualRef: RefObject<DampResidualTracker>;
  onHover: (id: string | null) => void;
  onSelect: (id: string) => void;
}

export interface MonolithProps {
  theme: ThemeMode;
  fontsReady: boolean;
  textureVersion: number;
  tierConfig: TierRenderConfig;
  pressCount: number;
  selectedId: string | null;
  hoveredId: string | null;
  pressPulseRef: RefObject<Record<string, number>>;
  metricsRef: RefObject<SanctuaryMetrics>;
  reducedMotionRef: RefObject<boolean>;
  pointerRef: RefObject<{ x: number; y: number }>;
  residualRef: RefObject<DampResidualTracker>;
  marbleTextures: MarbleTextureSet;
  bronzeTextures: BronzeTextureSet;
  candleHaloTex: Texture;
  onHoverTessera: (id: string | null) => void;
  onSelectTessera: (id: string) => void;
}

export interface SanctuarySceneProps {
  theme: ThemeMode;
  fontsReady: boolean;
  tierConfig: TierRenderConfig;
  keepDualThemeWarm: boolean;
  frameloop: 'always' | 'demand' | 'never';
  force3d: boolean;
  pressCount: number;
  selectedId: string | null;
  hoveredId: string | null;
  pressPulseRef: RefObject<Record<string, number>>;
  metricsRef: RefObject<SanctuaryMetrics>;
  reducedMotionRef: RefObject<boolean>;
  pointerRef: RefObject<{ x: number; y: number }>;
  onHoverTessera: (id: string | null) => void;
  onSelectTessera: (id: string) => void;
  onFirstFrame?: () => void;
  onStepDownTier: () => void;
}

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

export interface SanctuaryCanvasStageProps extends CodexSanctuary3DProps {
  initialTier?: ActiveGpuTier;
  force3d?: boolean;
  onFirstFrame?: () => void;
  onDegradeToFallback?: () => void;
}

declare global {
  interface Window {
    __CODEX_WEBGL_STATS__?: () => {
      drawCalls: number;
      triangles: number;
      instances: number;
      tier: number;
      texturesReady: boolean;
    };
  }
}
