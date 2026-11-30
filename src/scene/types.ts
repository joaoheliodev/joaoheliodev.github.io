import type { RefObject } from 'react';
import type { BufferGeometry, CanvasTexture } from 'three';
import type { ThemeMode } from '../data/codexData';
import type { TesseraSkill } from '../data/tesseraeData';
import type { BronzeTextureSet, MarbleTextureSet } from '../textures';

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
}

export interface StoneKeyProps {
  skill: TesseraSkill;
  position: [number, number, number];
  theme: ThemeMode;
  fontsReady: boolean;
  keyGeometry: BufferGeometry;
  marbleTextures: MarbleTextureSet;
  isSelected: boolean;
  isHovered: boolean;
  pressPulseRef: RefObject<Record<string, number>>;
  reducedMotionRef: RefObject<boolean>;
  onHover: (id: string | null) => void;
  onSelect: (id: string) => void;
}

export interface MonolithProps {
  theme: ThemeMode;
  fontsReady: boolean;
  pressCount: number;
  selectedId: string | null;
  hoveredId: string | null;
  pressPulseRef: RefObject<Record<string, number>>;
  metricsRef: RefObject<SanctuaryMetrics>;
  reducedMotionRef: RefObject<boolean>;
  pointerRef: RefObject<{ x: number; y: number }>;
  marbleTextures: MarbleTextureSet;
  bronzeTextures: BronzeTextureSet;
  candleHaloTex: CanvasTexture;
  onHoverTessera: (id: string | null) => void;
  onSelectTessera: (id: string) => void;
}

export type SanctuarySceneProps = Omit<
  MonolithProps,
  'marbleTextures' | 'bronzeTextures' | 'candleHaloTex'
>;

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

declare global {
  interface Window {
    __CODEX_WEBGL_STATS__?: () => {
      drawCalls: number;
      triangles: number;
      instances: number;
    };
  }
}
