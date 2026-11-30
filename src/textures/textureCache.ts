import type { Texture } from 'three';
import type { ThemeMode } from '../data/codexData';
import { DEFAULT_TEXTURE_QUALITY, type TextureTierQuality } from './palette';
import { disposeTextureWithImage, setTierMaxAnisotropy } from './textureConfig';
import type {
  BronzeTextureSet,
  KeyTesseraTextureSet,
  MarbleTextureSet,
  PersistentCounterPlateEntry,
  PlateTextureSet,
  WaxSealTextureSet,
} from './types';
import { cancelLowPriorityWorkerJobs } from './workerClient';

/* --------------------------------------------------------------------------
   Ref-Counted Sanctuary VRAM Store with Dual-Theme Policy & Full Disposal
   (O2-05, O2-09 — React 19 StrictMode Safe + webglcontextlost Safe)
   -------------------------------------------------------------------------- */

export type TextureBucket = 'dark' | 'light' | 'shared';

export function shouldKeepDualThemeWarm(tier: 0 | 1 | 2 | 3): boolean {
  if (tier <= 1) return false;
  if (typeof navigator !== 'undefined') {
    const nav = navigator as Navigator & {
      deviceMemory?: number;
      connection?: { saveData?: boolean };
    };
    if (typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 4) {
      return false;
    }
    if (nav.connection?.saveData === true) {
      return false;
    }
  }
  return true;
}

export class SanctuaryTextureStore {
  private buckets: Record<TextureBucket, Map<string, Texture>> = {
    dark: new Map<string, Texture>(),
    light: new Map<string, Texture>(),
    shared: new Map<string, Texture>(),
  };

  private bucketEpochs: Record<TextureBucket, number> = {
    dark: 1,
    light: 1,
    shared: 1,
  };

  private marbleSets = new Map<ThemeMode, MarbleTextureSet>();
  private bronzeSet: BronzeTextureSet | null = null;
  private waxSealSet: WaxSealTextureSet | null = null;
  private keyTesseraSets = new Map<string, KeyTesseraTextureSet>();
  private architraveSets = new Map<ThemeMode, PlateTextureSet>();
  private counterPlates = new Map<ThemeMode, PersistentCounterPlateEntry>();
  private singleTextures = new Map<string, Texture>();

  private inFlight = new Set<string>();
  private readyJobs = new Set<string>();
  private listeners = new Set<() => void>();
  private version = 0;

  private activeMounts = 0;
  private keepDualThemeWarm = true;
  private activeTheme: ThemeMode = 'dark';
  private quality: TextureTierQuality = DEFAULT_TEXTURE_QUALITY;

  getMountCount(): number {
    return this.activeMounts;
  }

  getKeepDualThemeWarm(): boolean {
    return this.keepDualThemeWarm;
  }

  getActiveTheme(): ThemeMode {
    return this.activeTheme;
  }

  getQuality(): TextureTierQuality {
    return this.quality;
  }

  setQuality(next: TextureTierQuality): void {
    this.quality = next;
    setTierMaxAnisotropy(next.maxAnisotropy);
  }

  getBucketEpoch(bucket: TextureBucket): number {
    return this.bucketEpochs[bucket];
  }

  isEpochValid(bucket: TextureBucket, expectedEpoch: number): boolean {
    if (this.bucketEpochs[bucket] !== expectedEpoch) return false;
    if (bucket !== 'shared' && !this.keepDualThemeWarm && this.activeTheme !== bucket) {
      return false;
    }
    return true;
  }

  acquireMount(keepDualThemeWarm: boolean): () => void {
    this.activeMounts += 1;
    this.keepDualThemeWarm = keepDualThemeWarm;
    let released = false;
    return () => {
      if (released) return;
      released = true;
      this.activeMounts = Math.max(0, this.activeMounts - 1);
      if (this.activeMounts <= 0) {
        this.disposeAll();
      }
    };
  }

  setDualThemeWarmPolicy(keepDualThemeWarm: boolean): void {
    this.keepDualThemeWarm = keepDualThemeWarm;
    if (!keepDualThemeWarm) {
      cancelLowPriorityWorkerJobs();
      const inactive: ThemeMode = this.activeTheme === 'dark' ? 'light' : 'dark';
      this.disposeBucket(inactive);
    }
  }

  onThemeActivated(active: ThemeMode): void {
    this.activeTheme = active;
    if (!this.keepDualThemeWarm) {
      cancelLowPriorityWorkerJobs();
      const inactive: ThemeMode = active === 'dark' ? 'light' : 'dark';
      this.disposeBucket(inactive);
    }
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getVersion = (): number => this.version;

  private bumpVersion(): void {
    this.version += 1;
    for (const listener of this.listeners) {
      listener();
    }
  }

  markInFlight(jobKey: string): boolean {
    if (this.inFlight.has(jobKey) || this.readyJobs.has(jobKey)) return false;
    this.inFlight.add(jobKey);
    return true;
  }

  clearInFlight(jobKey: string): void {
    this.inFlight.delete(jobKey);
  }

  markJobReady(jobKey: string): void {
    this.inFlight.delete(jobKey);
    this.readyJobs.add(jobKey);
    this.bumpVersion();
  }

  isJobReady(jobKey: string): boolean {
    return this.readyJobs.has(jobKey);
  }

  trackTexture(bucket: TextureBucket, key: string, tex: Texture): void {
    const map = this.buckets[bucket];
    const prev = map.get(key);
    if (prev && prev !== tex) {
      disposeTextureWithImage(prev);
    }
    map.set(key, tex);
  }

  getMarble(theme: ThemeMode): MarbleTextureSet | undefined {
    return this.marbleSets.get(theme);
  }

  setMarble(theme: ThemeMode, set: MarbleTextureSet): void {
    this.trackTexture(theme, `marble:${theme}:map`, set.map);
    this.trackTexture(theme, `marble:${theme}:normal`, set.normalMap);
    this.trackTexture(theme, `marble:${theme}:rough`, set.roughnessMap);
    this.marbleSets.set(theme, set);
  }

  getBronze(): BronzeTextureSet | null {
    return this.bronzeSet;
  }

  setBronze(set: BronzeTextureSet): void {
    this.trackTexture('shared', 'bronze:bump', set.bumpMap);
    this.trackTexture('shared', 'bronze:rough', set.roughnessMap);
    this.bronzeSet = set;
  }

  getWaxSeal(): WaxSealTextureSet | null {
    return this.waxSealSet;
  }

  setWaxSeal(set: WaxSealTextureSet): void {
    this.trackTexture('shared', 'waxSeal:map', set.map);
    this.trackTexture('shared', 'waxSeal:normal', set.normalMap);
    this.waxSealSet = set;
  }

  getKeyTessera(theme: ThemeMode, skillId: string): KeyTesseraTextureSet | undefined {
    return this.keyTesseraSets.get(`${theme}:${skillId}`);
  }

  setKeyTessera(theme: ThemeMode, skillId: string, set: KeyTesseraTextureSet): void {
    const prefix = `tessera:${theme}:${skillId}`;
    this.trackTexture(theme, `${prefix}:map`, set.map);
    if (set.normalMap) {
      this.trackTexture(theme, `${prefix}:normal`, set.normalMap);
    } else {
      const prevNormal = this.buckets[theme].get(`${prefix}:normal`);
      if (prevNormal) {
        disposeTextureWithImage(prevNormal);
        this.buckets[theme].delete(`${prefix}:normal`);
      }
    }
    this.trackTexture(theme, `${prefix}:rough`, set.roughnessMap);
    this.keyTesseraSets.set(`${theme}:${skillId}`, set);
  }

  getArchitrave(theme: ThemeMode): PlateTextureSet | undefined {
    return this.architraveSets.get(theme);
  }

  setArchitrave(theme: ThemeMode, set: PlateTextureSet): void {
    this.trackTexture(theme, `architrave:${theme}:map`, set.map);
    this.trackTexture(theme, `architrave:${theme}:bump`, set.bumpMap);
    this.architraveSets.set(theme, set);
  }

  getCounterPlate(theme: ThemeMode): PersistentCounterPlateEntry | undefined {
    return this.counterPlates.get(theme);
  }

  setCounterPlate(theme: ThemeMode, entry: PersistentCounterPlateEntry): void {
    this.trackTexture(theme, `counterPlate:${theme}:map`, entry.set.map);
    this.trackTexture(theme, `counterPlate:${theme}:bump`, entry.set.bumpMap);
    this.counterPlates.set(theme, entry);
  }

  getSingleTexture(bucket: TextureBucket, key: string): Texture | undefined {
    return this.singleTextures.get(`${bucket}:${key}`);
  }

  setSingleTexture(bucket: TextureBucket, key: string, tex: Texture): void {
    const fullKey = `${bucket}:${key}`;
    this.trackTexture(bucket, fullKey, tex);
    this.singleTextures.set(fullKey, tex);
  }

  getBucketTextureCount(bucket: TextureBucket): number {
    return this.buckets[bucket].size;
  }

  disposeBucket(bucket: TextureBucket): void {
    this.bucketEpochs[bucket] += 1;
    const map = this.buckets[bucket];
    for (const tex of map.values()) {
      disposeTextureWithImage(tex);
    }
    map.clear();

    for (const jobKey of Array.from(this.inFlight)) {
      if (jobKey.startsWith(`${bucket}:`)) {
        this.inFlight.delete(jobKey);
      }
    }
    for (const jobKey of Array.from(this.readyJobs)) {
      if (jobKey.startsWith(`${bucket}:`)) {
        this.readyJobs.delete(jobKey);
      }
    }

    for (const fullKey of Array.from(this.singleTextures.keys())) {
      if (fullKey.startsWith(`${bucket}:`)) {
        this.singleTextures.delete(fullKey);
      }
    }

    if (bucket === 'shared') {
      this.bronzeSet = null;
      this.waxSealSet = null;
    } else {
      this.marbleSets.delete(bucket);
      this.architraveSets.delete(bucket);
      const cp = this.counterPlates.get(bucket);
      if (cp) {
        cp.colorCanvas.width = 0;
        cp.colorCanvas.height = 0;
        cp.bumpCanvas.width = 0;
        cp.bumpCanvas.height = 0;
        this.counterPlates.delete(bucket);
      }
      for (const k of Array.from(this.keyTesseraSets.keys())) {
        if (k.startsWith(`${bucket}:`)) {
          this.keyTesseraSets.delete(k);
        }
      }
    }
  }

  disposeAll(): void {
    cancelLowPriorityWorkerJobs();
    this.disposeBucket('dark');
    this.disposeBucket('light');
    this.disposeBucket('shared');
    this.inFlight.clear();
    this.readyJobs.clear();
    this.bumpVersion();
  }
}

export const sanctuaryTextureStore = new SanctuaryTextureStore();
