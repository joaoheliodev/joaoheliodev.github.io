import type {
  TransferredMap,
  WorkerFontSpec,
  WorkerRequest,
  WorkerResponse,
} from './worker/protocol';

/* --------------------------------------------------------------------------
   Main-Thread Web Worker Client with Priority Queue & Graceful Fallback
   -------------------------------------------------------------------------- */

type RequestBody =
  | Omit<Extract<WorkerRequest, { type: 'INIT_FONTS' }>, 'id'>
  | Omit<Extract<WorkerRequest, { type: 'GEN_MARBLE' }>, 'id'>
  | Omit<Extract<WorkerRequest, { type: 'GEN_BRONZE' }>, 'id'>
  | Omit<Extract<WorkerRequest, { type: 'GEN_WAX_SEAL' }>, 'id'>
  | Omit<Extract<WorkerRequest, { type: 'GEN_TESSERA_BATCH' }>, 'id'>
  | Omit<Extract<WorkerRequest, { type: 'GEN_ARCHITRAVE' }>, 'id'>
  | Omit<Extract<WorkerRequest, { type: 'GEN_BACKDROP' }>, 'id'>;

export type JobPriority = 'high' | 'low';

interface PendingJob {
  id: number;
  body: RequestBody;
  priority: JobPriority;
  cancelled: boolean;
  resolve: (payload: Record<string, TransferredMap>) => void;
  reject: (err: Error) => void;
}

export interface WorkerCapabilities {
  available: boolean;
  offscreenSupported: boolean;
  fontsSupported: boolean;
}

let workerInstance: Worker | null = null;
let workerFailed = false;
let initPromise: Promise<WorkerCapabilities> | null = null;
let capabilities: WorkerCapabilities = {
  available: false,
  offscreenSupported: false,
  fontsSupported: false,
};

let nextRequestId = 1;
const inFlight = new Map<
  number,
  {
    resolve: (res: Extract<WorkerResponse, { ok: true }>) => void;
    reject: (err: Error) => void;
  }
>();
const highQueue: PendingJob[] = [];
const lowQueue: PendingJob[] = [];
let activeCount = 0;
const MAX_CONCURRENT = 2;

function resolveFontUrls(): WorkerFontSpec[] {
  if (typeof window === 'undefined' || typeof document === 'undefined') return [];
  const baseHref = document.baseURI || window.location.href;
  const fontUrl = (file: string) => new URL(`./fonts/${file}`, baseHref).href;

  return [
    {
      family: 'Fraunces',
      url: fontUrl('fraunces-latin.woff2'),
      weight: '400 800',
      style: 'normal',
    },
    {
      family: 'Fraunces',
      url: fontUrl('fraunces-latin-ext.woff2'),
      weight: '400 800',
      style: 'normal',
    },
    {
      family: 'Fraunces',
      url: fontUrl('fraunces-italic-latin.woff2'),
      weight: '400 600',
      style: 'italic',
    },
    {
      family: 'JetBrains Mono',
      url: fontUrl('jetbrains-mono-latin.woff2'),
      weight: '400 600',
      style: 'normal',
    },
  ];
}

function getOrSpawnWorker(): Worker | null {
  if (workerFailed || typeof Worker === 'undefined') return null;
  if (workerInstance) return workerInstance;

  try {
    const worker = new Worker(new URL('./worker/texture.worker.ts', import.meta.url), {
      type: 'module',
      name: 'codex-sanctuary-textures',
    });

    worker.onmessage = (ev: MessageEvent<WorkerResponse>) => {
      const msg = ev.data;
      const entry = inFlight.get(msg.id);
      if (!entry) return;
      inFlight.delete(msg.id);

      if (msg.ok) {
        entry.resolve(msg);
      } else {
        entry.reject(new Error(msg.error));
      }
    };

    worker.onerror = () => {
      workerFailed = true;
      capabilities = { available: false, offscreenSupported: false, fontsSupported: false };
      for (const [, pending] of inFlight) {
        pending.reject(new Error('Texture worker encountered an uncaught error'));
      }
      inFlight.clear();
      workerInstance?.terminate();
      workerInstance = null;
    };

    workerInstance = worker;
    return worker;
  } catch {
    workerFailed = true;
    return null;
  }
}

function sendRaw(
  body: RequestBody,
  timeoutMs = 8000
): Promise<Extract<WorkerResponse, { ok: true }>> {
  const worker = getOrSpawnWorker();
  if (!worker) {
    return Promise.reject(new Error('Texture worker unavailable'));
  }

  const id = nextRequestId++;
  const msg: WorkerRequest = { ...body, id };

  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      if (inFlight.delete(id)) {
        reject(new Error(`Texture worker request timed out (${body.type})`));
      }
    }, timeoutMs);

    inFlight.set(id, {
      resolve: (res) => {
        clearTimeout(timer);
        resolve(res);
      },
      reject: (err) => {
        clearTimeout(timer);
        reject(err);
      },
    });
    worker.postMessage(msg);
  });
}

export function ensureTextureWorkerReady(): Promise<WorkerCapabilities> {
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const worker = getOrSpawnWorker();
    if (!worker) {
      capabilities = { available: false, offscreenSupported: false, fontsSupported: false };
      return capabilities;
    }

    try {
      const res = await sendRaw(
        {
          type: 'INIT_FONTS',
          fontUrls: resolveFontUrls(),
        },
        3500
      );
      capabilities = {
        available: true,
        offscreenSupported: res.offscreenSupported === true,
        fontsSupported: res.fontsSupported === true,
      };
      return capabilities;
    } catch {
      workerFailed = true;
      workerInstance?.terminate();
      workerInstance = null;
      capabilities = { available: false, offscreenSupported: false, fontsSupported: false };
      return capabilities;
    }
  })();

  return initPromise;
}

function pumpQueue(): void {
  while (activeCount < MAX_CONCURRENT) {
    const next = highQueue.shift() ?? lowQueue.shift();
    if (!next) return;
    if (next.cancelled) continue;

    activeCount++;
    void (async () => {
      try {
        const caps = await ensureTextureWorkerReady();
        if (!caps.available) {
          throw new Error('Texture worker unavailable');
        }
        if (
          (next.body.type === 'GEN_WAX_SEAL' ||
            next.body.type === 'GEN_TESSERA_BATCH' ||
            next.body.type === 'GEN_ARCHITRAVE') &&
          (!caps.offscreenSupported || !caps.fontsSupported)
        ) {
          throw new Error('Worker OffscreenCanvas/fonts unsupported for typography');
        }
        if (next.body.type === 'GEN_BACKDROP' && !caps.offscreenSupported) {
          throw new Error('Worker OffscreenCanvas unsupported for backdrop');
        }

        const res = await sendRaw(next.body);
        next.resolve(res.payload);
      } catch (err) {
        next.reject(err instanceof Error ? err : new Error(String(err)));
      } finally {
        activeCount--;
        pumpQueue();
      }
    })();
  }
}

export function requestWorkerTextures(
  body: Exclude<RequestBody, { type: 'INIT_FONTS' }>,
  priority: JobPriority = 'high'
): { promise: Promise<Record<string, TransferredMap>>; cancel: () => void } {
  let jobRef: PendingJob | null = null;

  const promise = new Promise<Record<string, TransferredMap>>((resolve, reject) => {
    const job: PendingJob = {
      id: nextRequestId++,
      body,
      priority,
      cancelled: false,
      resolve,
      reject,
    };
    jobRef = job;

    if (priority === 'high') {
      highQueue.push(job);
    } else {
      lowQueue.push(job);
    }
    pumpQueue();
  });

  return {
    promise,
    cancel: () => {
      if (jobRef && !jobRef.cancelled) {
        jobRef.cancelled = true;
        jobRef.reject(new Error('Cancelled'));
      }
    },
  };
}

export function cancelLowPriorityWorkerJobs(): void {
  while (lowQueue.length > 0) {
    const job = lowQueue.shift();
    if (job && !job.cancelled) {
      job.cancelled = true;
      job.reject(new Error('Cancelled'));
    }
  }
}
