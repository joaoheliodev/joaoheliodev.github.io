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
import { MOTE_COUNT, WISP_COUNT } from '../constants';
import { buildMoteGeometry } from '../geometries/architectureGeometries';
import { SCRATCH_COLOR, SCRATCH_OBJ } from '../lib/scratch';
import { createMoteSeeds, createWispSeeds } from '../lib/seeds';
import type { SanctuaryMetrics } from '../types';

// Isolated dummy Object3D for IncenseSmokeField (R1-15: prevents anisotropic wisp scale
// from polluting shared SCRATCH_OBJ used across static InstancedMesh setups)
const WISP_DUMMY = new Object3D();

/* --------------------------------------------------------------------------
   1. Single-Draw-Call InstancedMesh Parchment Slips & Gold Incense Motes
   -------------------------------------------------------------------------- */
export function DistantMoteField({
  theme,
  metricsRef,
  reducedMotionRef,
}: {
  theme: ThemeMode;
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
    if (!mesh || reducedMotionRef.current) return;
    const dt = Math.min(delta, 0.1);
    const scrollProg = window.scrollY / metricsRef.current.maxScroll;
    mesh.rotation.y = MathUtils.damp(
      mesh.rotation.y,
      scrollProg * 0.35 + state.clock.elapsedTime * 0.012,
      2.2,
      dt
    );
    mesh.position.y = Math.sin(state.clock.elapsedTime * 0.35) * 0.22;
  });

  return (
    <instancedMesh ref={meshRef} args={[geometry, material, MOTE_COUNT]} frustumCulled={false} />
  );
}

/* --------------------------------------------------------------------------
   1b. Single-Draw-Call Rising Candle Incense Wisps Above Both Votive Chalices
   -------------------------------------------------------------------------- */
export function IncenseSmokeField({
  theme,
  reducedMotionRef,
}: {
  theme: ThemeMode;
  reducedMotionRef: RefObject<boolean>;
}) {
  const meshRef = useRef<InstancedMesh>(null);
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
    material.opacity = theme === 'dark' ? 0.14 : 0.085;
  }, [material, theme]);

  useFrame((state) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const t = reducedMotionRef.current ? 1.2 : state.clock.elapsedTime;

    for (let i = 0; i < WISP_COUNT; i++) {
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
  });

  return (
    <instancedMesh ref={meshRef} args={[geometry, material, WISP_COUNT]} frustumCulled={false} />
  );
}
