import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  DoubleSide,
  MathUtils,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  type InstancedMesh,
} from 'three';
import type { ThemeMode } from '../../data/codexData';
import { createIncenseWispTexture } from '../../textures';
import { FRAME_PRIORITY_UPDATE, MOTE_COUNT, WISP_COUNT } from '../constants';
import { buildMoteGeometry } from '../geometries/architectureGeometries';
import { SCRATCH_COLOR, SCRATCH_OBJ } from '../lib/scratch';
import { createMoteSeeds, createWispSeeds } from '../lib/seeds';
import type { SanctuaryMetrics, WispSeed } from '../types';

// Isolated dummy Object3D for IncenseSmokeField (R1-15: prevents anisotropic wisp scale
// from polluting shared SCRATCH_OBJ used across static InstancedMesh setups)
const WISP_DUMMY = new Object3D();

function updateWispMatrices(
  mesh: InstancedMesh,
  seeds: WispSeed[],
  activeCount: number,
  t: number
): void {
  const limit = Math.min(WISP_COUNT, Math.max(0, activeCount));
  for (let i = 0; i < limit; i++) {
    const s = seeds[i];
    if (!s) continue;
    const cycle = (t * s.speed + s.phase) % 1;
    const baseX = s.candleSign * 2.64;
    const baseY = 0.43;
    const baseZ = -1.94;

    const rise = cycle * 1.35;
    const curlX = Math.sin(cycle * 5.2 + s.phase) * s.swayAmp * (0.4 + cycle * 1.4);
    const curlZ = Math.cos(cycle * 4.1 + s.phase * 1.3) * s.swayAmp * 0.8;
    const fadeEnvelope = Math.sin(cycle * Math.PI);
    const wScale = s.scaleBase * (0.65 + cycle * 1.25) * Math.max(0.01, fadeEnvelope);

    WISP_DUMMY.position.set(baseX + curlX, baseY + rise, baseZ + curlZ);
    WISP_DUMMY.rotation.set(0, -0.52, Math.sin(t * s.swayFreq + s.phase) * 0.18);
    WISP_DUMMY.scale.set(wScale, wScale * 1.45, wScale);
    WISP_DUMMY.updateMatrix();
    mesh.setMatrixAt(i, WISP_DUMMY.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
}

/* --------------------------------------------------------------------------
   1. Single-Draw-Call InstancedMesh Parchment Slips & Gold Incense Motes
   -------------------------------------------------------------------------- */
export function DistantMoteField({
  theme,
  moteCount,
  metricsRef,
  reducedMotionRef,
}: {
  theme: ThemeMode;
  moteCount: number;
  metricsRef: RefObject<SanctuaryMetrics>;
  reducedMotionRef: RefObject<boolean>;
}) {
  const meshRef = useRef<InstancedMesh>(null);
  const geometry = useMemo(() => buildMoteGeometry(), []);
  const material = useMemo(
    () =>
      new MeshStandardMaterial({
        color: '#ffffff',
        roughness: 0.88,
        metalness: 0.14,
        side: DoubleSide,
        transparent: true,
        opacity: 0.24,
      }),
    []
  );
  const seeds = useMemo(() => createMoteSeeds(), []);

  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    mesh.count = Math.min(MOTE_COUNT, Math.max(0, moteCount));
  }, [moteCount]);

  // eslint-disable-next-line react-hooks/immutability -- Three.js/R3F imperative GPU mutation
  useEffect(() => {
    // eslint-disable-next-line react-hooks/immutability -- Three.js/R3F imperative GPU mutation
    material.opacity = theme === 'dark' ? 0.24 : 0.2;
    const mesh = meshRef.current;
    if (!mesh) return;
    const palette: [string, string, string, string] =
      theme === 'dark'
        ? ['#28355C', '#C8A446', '#3A4A73', '#9E9072']
        : ['#DDD0B0', '#96721B', '#CFC09C', '#9E8C68'];

    seeds.forEach((s, i) => {
      SCRATCH_OBJ.position.set(s.x, s.y, s.z);
      SCRATCH_OBJ.rotation.set(s.rx, s.ry, s.rz);
      SCRATCH_OBJ.scale.setScalar(s.scale);
      SCRATCH_OBJ.updateMatrix();
      mesh.setMatrixAt(i, SCRATCH_OBJ.matrix);
      SCRATCH_COLOR.set(palette[s.tintIndex] ?? palette[0]);
      mesh.setColorAt(i, SCRATCH_COLOR);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [material, seeds, theme]);

  useFrame((state, delta) => {
    const mesh = meshRef.current;
    if (!mesh || mesh.count === 0 || reducedMotionRef.current) return;
    const dt = Math.min(delta, 0.1);
    const scrollProg = window.scrollY / metricsRef.current.maxScroll;
    mesh.rotation.y = MathUtils.damp(
      mesh.rotation.y,
      scrollProg * 0.35 + state.clock.elapsedTime * 0.012,
      2.2,
      dt
    );
    mesh.position.y = Math.sin(state.clock.elapsedTime * 0.35) * 0.22;
  }, FRAME_PRIORITY_UPDATE);

  return (
    <instancedMesh ref={meshRef} args={[geometry, material, MOTE_COUNT]} frustumCulled={false} />
  );
}

/* --------------------------------------------------------------------------
   1b. Single-Draw-Call Rising Candle Incense Wisps Above Both Votive Chalices
       (O2-02: Computes static t=1.2 pose ONCE under reducedMotion, 0 uploads/frame)
   -------------------------------------------------------------------------- */
export function IncenseSmokeField({
  theme,
  wispCount,
  reducedMotionRef,
}: {
  theme: ThemeMode;
  wispCount: number;
  reducedMotionRef: RefObject<boolean>;
}) {
  const meshRef = useRef<InstancedMesh>(null);
  const staticPoseAppliedRef = useRef(false);
  const wispTex = useMemo(() => createIncenseWispTexture(), []);
  const geometry = useMemo(() => new PlaneGeometry(1, 1.8), []);
  const material = useMemo(
    () =>
      new MeshBasicMaterial({
        map: wispTex,
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
        side: DoubleSide,
      }),
    [wispTex]
  );
  const seeds = useMemo(() => createWispSeeds(), []);

  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/immutability -- Three.js/R3F imperative GPU mutation
    material.opacity = theme === 'dark' ? 0.14 : 0.085;
  }, [material, theme]);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const clamped = Math.min(WISP_COUNT, Math.max(0, wispCount));
    mesh.count = clamped;
    staticPoseAppliedRef.current = false;
    if (clamped > 0 && reducedMotionRef.current) {
      updateWispMatrices(mesh, seeds, clamped, 1.2);
      staticPoseAppliedRef.current = true;
    }
  }, [reducedMotionRef, seeds, wispCount]);

  useFrame((state) => {
    const mesh = meshRef.current;
    if (!mesh || mesh.count === 0) return;

    if (reducedMotionRef.current) {
      if (staticPoseAppliedRef.current) return;
      updateWispMatrices(mesh, seeds, mesh.count, 1.2);
      staticPoseAppliedRef.current = true;
      return;
    }

    staticPoseAppliedRef.current = false;
    updateWispMatrices(mesh, seeds, mesh.count, state.clock.elapsedTime);
  }, FRAME_PRIORITY_UPDATE);

  if (wispCount <= 0) {
    return null;
  }

  return (
    <instancedMesh ref={meshRef} args={[geometry, material, WISP_COUNT]} frustumCulled={false} />
  );
}
