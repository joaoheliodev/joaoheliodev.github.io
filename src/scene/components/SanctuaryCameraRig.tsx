import { useRef, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { MathUtils } from 'three';
import { FRAME_PRIORITY_UPDATE } from '../constants';
import { SCRATCH_LOOKAT } from '../lib/scratch';
import type { DampResidualTracker, SanctuaryMetrics } from '../types';

/* --------------------------------------------------------------------------
   0b. Smooth Frame-Rate-Independent Isometric Camera Glide (Zero React State)
   -------------------------------------------------------------------------- */
export function SanctuaryCameraRig({
  metricsRef,
  pointerRef,
  reducedMotionRef,
  residualRef,
}: {
  metricsRef: RefObject<SanctuaryMetrics>;
  pointerRef: RefObject<{ x: number; y: number }>;
  reducedMotionRef: RefObject<boolean>;
  residualRef: RefObject<DampResidualTracker>;
}) {
  const lookYRef = useRef(0.15);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.1);
    const { maxScroll, tabulaTop, pars1Top, vh } = metricsRef.current;
    const scrollProg = window.scrollY / maxScroll;
    const scrollCenter = window.scrollY + vh * 0.5;

    const tTabula = MathUtils.smoothstep(
      scrollCenter,
      tabulaTop - vh * 0.25,
      tabulaTop + vh * 0.35
    );
    const tChapters = MathUtils.smoothstep(
      scrollCenter,
      pars1Top - vh * 0.3,
      pars1Top + vh * 0.2
    );

    const focusPull = tTabula * (1 - tChapters);
    const px = reducedMotionRef.current ? 0 : (pointerRef.current?.x ?? 0) * 0.16;
    const py = reducedMotionRef.current ? 0 : (pointerRef.current?.y ?? 0) * 0.1;

    const targetCamX = -7.2 + focusPull * 0.32 + px;
    const targetCamY = 7.6 - focusPull * 0.22 - scrollProg * 0.28 - py;
    const targetCamZ = 7.6 - focusPull * 0.28;
    const targetLookY = 0.15 - scrollProg * 0.16;

    if (reducedMotionRef.current) {
      state.camera.position.set(targetCamX, targetCamY, targetCamZ);
      lookYRef.current = targetLookY;
      SCRATCH_LOOKAT.set(0, targetLookY, 0);
      state.camera.lookAt(SCRATCH_LOOKAT);
      residualRef.current.cameraDelta = 0;
      return;
    }

    state.camera.position.x = MathUtils.damp(state.camera.position.x, targetCamX, 3.4, dt);
    state.camera.position.y = MathUtils.damp(state.camera.position.y, targetCamY, 3.4, dt);
    state.camera.position.z = MathUtils.damp(state.camera.position.z, targetCamZ, 3.4, dt);
    lookYRef.current = MathUtils.damp(lookYRef.current, targetLookY, 3.4, dt);

    SCRATCH_LOOKAT.set(0, lookYRef.current, 0);
    state.camera.lookAt(SCRATCH_LOOKAT);

    residualRef.current.cameraDelta =
      Math.abs(state.camera.position.x - targetCamX) +
      Math.abs(state.camera.position.y - targetCamY) +
      Math.abs(state.camera.position.z - targetCamZ) +
      Math.abs(lookYRef.current - targetLookY);
  }, FRAME_PRIORITY_UPDATE);

  return null;
}
