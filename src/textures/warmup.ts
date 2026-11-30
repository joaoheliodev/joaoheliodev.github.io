import type { ThemeMode } from '../data/codexData';
import type { TesseraSkill } from '../data/tesseraeData';
import {
  createCandleWaxTexture,
  createCathedralGlowTexture,
  createLightShaftTexture,
  createScrollParchmentTexture,
  requestBackdropFromWorker,
} from './generators/atmosphereAndProps';
import { requestArchitraveFromWorker, requestTesseraBatchFromWorker } from './generators/inscriptions';
import { requestMarbleFromWorker } from './generators/pbrMaterials';
import { sanctuaryTextureStore } from './textureCache';
import { cancelLowPriorityWorkerJobs } from './workerClient';

type IdleCapableWindow = Window & {
  requestIdleCallback?: (cb: (deadline: IdleDeadline) => void) => number;
  cancelIdleCallback?: (handle: number) => void;
};

/* --------------------------------------------------------------------------
   Non-Blocking Low-Priority Worker Warmup for Opposite Theme (O2-09)
   Disabled automatically in Tier 1, deviceMemory <= 4, or Save-Data.
   -------------------------------------------------------------------------- */
export function warmAlternateThemeTextures(
  currentTheme: ThemeMode,
  fontsReady: boolean,
  skills: TesseraSkill[]
): () => void {
  if (!sanctuaryTextureStore.getKeepDualThemeWarm()) {
    return () => {
      // Disabled on low-memory / Tier 1 / Save-Data devices
    };
  }

  const alt: ThemeMode = currentTheme === 'dark' ? 'light' : 'dark';
  const tasks: (() => void)[] = [
    () => requestMarbleFromWorker(alt, 'low'),
    () => requestBackdropFromWorker(alt, 'low'),
    () => {
      createLightShaftTexture(alt);
      createCathedralGlowTexture(alt);
    },
    () => {
      createCandleWaxTexture(alt);
      createScrollParchmentTexture(alt);
    },
    ...(fontsReady
      ? [
          () => requestArchitraveFromWorker(alt, true, 'low'),
          () => requestTesseraBatchFromWorker(alt, skills, true, 'low'),
        ]
      : []),
  ];

  let idx = 0;
  let cancelled = false;
  let timerId = 0;
  let idleId = 0;

  const scheduleNext = () => {
    if (cancelled || idx >= tasks.length || !sanctuaryTextureStore.getKeepDualThemeWarm()) {
      return;
    }
    const win = window as IdleCapableWindow;
    if (win.requestIdleCallback) {
      idleId = win.requestIdleCallback((deadline) => {
        idleId = 0;
        if (cancelled || !sanctuaryTextureStore.getKeepDualThemeWarm()) return;
        do {
          const task = tasks[idx++];
          task?.();
        } while (idx < tasks.length && deadline.timeRemaining() > 8);
        scheduleNext();
      });
    } else {
      timerId = window.setTimeout(() => {
        timerId = 0;
        if (cancelled || idx >= tasks.length || !sanctuaryTextureStore.getKeepDualThemeWarm()) {
          return;
        }
        const task = tasks[idx++];
        task?.();
        scheduleNext();
      }, 60);
    }
  };

  timerId = window.setTimeout(() => {
    timerId = 0;
    scheduleNext();
  }, 650);

  return () => {
    cancelled = true;
    cancelLowPriorityWorkerJobs();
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
