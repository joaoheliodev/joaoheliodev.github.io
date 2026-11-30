import { MOTE_COUNT, WISP_COUNT } from '../constants';
import type { MoteSeed, WispSeed } from '../types';

export function createMoteSeeds(): MoteSeed[] {
  let seed = 0x73c91a;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  return Array.from({ length: MOTE_COUNT }, (_, i) => ({
    x: (rand() - 0.5) * 24,
    y: (rand() - 0.5) * 14 - 1.5,
    z: -1 - rand() * 14,
    rx: rand() * Math.PI,
    ry: rand() * Math.PI,
    rz: rand() * Math.PI,
    scale: 0.45 + rand() * 0.85,
    tintIndex: i % 4,
  }));
}

export function createWispSeeds(): WispSeed[] {
  return Array.from({ length: WISP_COUNT }, (_, i) => ({
    candleSign: i % 2 === 0 ? -1 : 1,
    phase: (i / WISP_COUNT) * Math.PI * 2,
    speed: 0.26 + (i % 4) * 0.04,
    swayAmp: 0.045 + (i % 3) * 0.018,
    swayFreq: 1.4 + (i % 5) * 0.28,
    scaleBase: 0.11 + (i % 3) * 0.035,
  }));
}
