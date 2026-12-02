import { describe, expect, it } from 'vitest';
import {
  FRAME_PRIORITY_POST,
  FRAME_PRIORITY_RESET,
  FRAME_PRIORITY_UPDATE,
} from '../constants';
import { buildFlutedColumnGeometry } from '../geometries/architectureGeometries';
import { classifyGpuTierFromSignals, type GpuProbeSignals } from '../gpuProbe';
import { getTierRenderConfig } from '../gpuTier';

const BASE_DESKTOP: GpuProbeSignals = {
  webglSupported: true,
  renderer: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Direct3D11 vs_5_0 ps_5_0)',
  maxTextureSize: 16384,
  force3d: false,
  isCoarsePointer: false,
  innerWidth: 1440,
  hardwareConcurrency: 12,
  deviceMemory: 16,
  saveData: false,
  prefersReducedMotion: false,
};

describe('GPU 4-Tier Classification & Geometry Symmetry', () => {
  it('classifica ausência de WebGL ou SwiftShader como Tier 0 (exceto com ?force3d=1)', () => {
    expect(classifyGpuTierFromSignals({ ...BASE_DESKTOP, webglSupported: false })).toBe(0);
    expect(
      classifyGpuTierFromSignals({
        ...BASE_DESKTOP,
        renderer: 'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)))',
      })
    ).toBe(0);
    expect(
      classifyGpuTierFromSignals({
        ...BASE_DESKTOP,
        renderer: 'llvmpipe (LLVM 17.0.6, 256 bits)',
        force3d: true,
      })
    ).toBe(1);
  });

  it('classifica mobile, pouca RAM ou Save-Data como Tier 1, iGPU como Tier 2 e dGPU como Tier 3', () => {
    expect(classifyGpuTierFromSignals(BASE_DESKTOP)).toBe(3);
    expect(
      classifyGpuTierFromSignals({
        ...BASE_DESKTOP,
        renderer: 'ANGLE (Intel, Intel(R) Iris(R) Xe Graphics)',
      })
    ).toBe(2);
    expect(
      classifyGpuTierFromSignals({
        ...BASE_DESKTOP,
        isCoarsePointer: true,
        innerWidth: 390,
        deviceMemory: 4,
      })
    ).toBe(1);
    expect(classifyGpuTierFromSignals({ ...BASE_DESKTOP, saveData: true })).toBe(1);
  });

  it('mantém radialSegs múltiplo de 20 nos fustes canelados (60×6 desktop e 40×4 Tier 1)', () => {
    const t3 = getTierRenderConfig(3);
    const t1 = getTierRenderConfig(1);
    expect(t3.columnRadialSegs % 20).toBe(0);
    expect(t1.columnRadialSegs % 20).toBe(0);
    expect([t3.columnRadialSegs, t3.columnHeightSegs]).toEqual([60, 6]);
    expect([t1.columnRadialSegs, t1.columnHeightSegs]).toEqual([40, 4]);

    const desktopGeo = buildFlutedColumnGeometry(5.2, t3.columnRadialSegs, t3.columnHeightSegs);
    const mobileGeo = buildFlutedColumnGeometry(5.2, t1.columnRadialSegs, t1.columnHeightSegs);
    expect(desktopGeo.index?.count).toBe(60 * 6 * 6);
    expect(mobileGeo.index?.count).toBe(40 * 4 * 6);
    desktopGeo.dispose();
    mobileGeo.dispose();
  });

  it('mantém todas as prioridades de useFrame <= 0 para não desativar o auto-render do R3F', () => {
    expect(FRAME_PRIORITY_RESET).toBeLessThan(FRAME_PRIORITY_UPDATE);
    expect(FRAME_PRIORITY_UPDATE).toBeLessThan(FRAME_PRIORITY_POST);
    expect(FRAME_PRIORITY_POST).toBeLessThanOrEqual(0);
  });
});
