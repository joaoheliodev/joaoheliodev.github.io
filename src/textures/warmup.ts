import type { ThemeMode } from '../data/codexData';
import type { TesseraSkill } from '../data/tesseraeData';
import {
  createBasilicaFloorTexture,
  createCandleWaxTexture,
  createCathedralGlowTexture,
  createLightShaftTexture,
  createScrollParchmentTexture,
  createSoftRoseWindowTexture,
} from './generators/atmosphereAndProps';
import { createArchitraveTexture, createKeyTesseraPbrTextures } from './generators/inscriptions';
import { createMarbleSurfaceTextures } from './generators/pbrMaterials';

type IdleCapableWindow = Window & {
  requestIdleCallback?: (cb: () => void) => number;
  cancelIdleCallback?: (handle: number) => void;
};

/* --------------------------------------------------------------------------
   10. Non-Blocking Idle Warmup for Opposite Theme (Zero-Lag Theme Switching)
   -------------------------------------------------------------------------- */
export function warmAlternateThemeTextures(
  currentTheme: ThemeMode,
  fontsReady: boolean,
  skills: TesseraSkill[]
): () => void {
  const alt: ThemeMode = currentTheme === 'dark' ? 'light' : 'dark';
  const tasks: Array<() => void> = [
    () => createMarbleSurfaceTextures(alt),
    () => createBasilicaFloorTexture(alt),
    () => createSoftRoseWindowTexture(alt),
    () => createLightShaftTexture(alt),
    () => createCathedralGlowTexture(alt),
    () => createCandleWaxTexture(alt),
    () => createScrollParchmentTexture(alt),
    // Never warm :f0 fallback-font inscriptions; wait until fontsReady === true
    ...(fontsReady
      ? [
          () => createArchitraveTexture(alt, true),
          ...skills.map((s) => () => createKeyTesseraPbrTextures(s, alt, true)),
        ]
      : []),
  ];

  let idx = 0;
  let cancelled = false;
  let timerId = 0;
  let idleId = 0;

  const scheduleNext = () => {
    if (cancelled || idx >= tasks.length) return;
    const win = window as IdleCapableWindow;
    if (win.requestIdleCallback) {
      idleId = win.requestIdleCallback(() => {
        idleId = 0;
        if (cancelled || idx >= tasks.length) return;
        const task = tasks[idx++];
        task?.();
        scheduleNext();
      });
    } else {
      timerId = window.setTimeout(() => {
        timerId = 0;
        if (cancelled || idx >= tasks.length) return;
        const task = tasks[idx++];
        task?.();
        scheduleNext();
      }, 45);
    }
  };

  timerId = window.setTimeout(() => {
    timerId = 0;
    scheduleNext();
  }, 600);

  return () => {
    cancelled = true;
    if (timerId !== 0) {
      window.clearTimeout(timerId);
      timerId = 0;
    }
    if (idleId !== 0) {
      (window as IdleCapableWindow).cancelIdleCallback?.(idleId);
      idleId = 0;
    }
  };
}
