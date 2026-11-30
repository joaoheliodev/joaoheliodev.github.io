import type { TextureTierQuality } from '../textures/palette';
import type { GpuTier } from './gpuProbe';

export type ActiveGpuTier = Exclude<GpuTier, 0>;

export interface TierRenderConfig {
  tier: ActiveGpuTier;
  dpr: number | [number, number];
  antialias: boolean;
  shadows: false | true | 'soft';
  shadowMapSize: 0 | 1024 | 2048;
  moteCount: number;
  wispCount: number;
  usePhysicalAltarPlinths: boolean;
  usePhysicalProps: boolean;
  enableSecondaryLights: boolean;
  columnRadialSegs: 40 | 60;
  columnHeightSegs: 4 | 6;
  keyBevelSegments: 3 | 5;
  keyCurveSegments: 8 | 12;
  demandInDenseChapters: boolean;
  textures: TextureTierQuality;
}

export const TIER_CONFIGS: Record<ActiveGpuTier, TierRenderConfig> = {
  3: {
    tier: 3,
    dpr: [1, 2],
    antialias: true,
    shadows: 'soft',
    shadowMapSize: 2048,
    moteCount: 160,
    wispCount: 16,
    usePhysicalAltarPlinths: true,
    usePhysicalProps: true,
    enableSecondaryLights: true,
    columnRadialSegs: 60,
    columnHeightSegs: 6,
    keyBevelSegments: 5,
    keyCurveSegments: 12,
    demandInDenseChapters: false,
    textures: {
      marbleSize: 384,
      marbleOctaves: [4, 3],
      bronzeSize: 256,
      bronzeOctaves: 3,
      waxSealSize: 256,
      tesseraSize: 256,
      tesseraNormalMap: true,
      backdropSize: 512,
      architraveWidth: 512,
      architraveHeight: 64,
      maxAnisotropy: 4,
    },
  },
  2: {
    tier: 2,
    dpr: [1, 1.5],
    antialias: true,
    shadows: true,
    shadowMapSize: 1024,
    moteCount: 80,
    wispCount: 8,
    usePhysicalAltarPlinths: true,
    usePhysicalProps: false,
    enableSecondaryLights: true,
    columnRadialSegs: 60,
    columnHeightSegs: 6,
    keyBevelSegments: 3,
    keyCurveSegments: 8,
    demandInDenseChapters: true,
    textures: {
      marbleSize: 256,
      marbleOctaves: [3, 2],
      bronzeSize: 192,
      bronzeOctaves: 2,
      waxSealSize: 192,
      tesseraSize: 256,
      tesseraNormalMap: true,
      backdropSize: 384,
      architraveWidth: 512,
      architraveHeight: 64,
      maxAnisotropy: 2,
    },
  },
  1: {
    tier: 1,
    dpr: 1,
    antialias: false,
    shadows: false,
    shadowMapSize: 0,
    moteCount: 28,
    wispCount: 0,
    usePhysicalAltarPlinths: false,
    usePhysicalProps: false,
    enableSecondaryLights: false,
    columnRadialSegs: 40,
    columnHeightSegs: 4,
    keyBevelSegments: 3,
    keyCurveSegments: 8,
    demandInDenseChapters: true,
    textures: {
      marbleSize: 192,
      marbleOctaves: [2, 1],
      bronzeSize: 128,
      bronzeOctaves: 1,
      waxSealSize: 128,
      tesseraSize: 128,
      tesseraNormalMap: false,
      backdropSize: 256,
      architraveWidth: 256,
      architraveHeight: 32,
      maxAnisotropy: 1,
    },
  },
};

export function getTierRenderConfig(tier: ActiveGpuTier): TierRenderConfig {
  return TIER_CONFIGS[tier];
}
