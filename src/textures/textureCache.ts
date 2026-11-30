import type { CanvasTexture } from 'three';
import type { ThemeMode } from '../data/codexData';
import type {
  BronzeTextureSet,
  KeyTesseraTextureSet,
  MarbleTextureSet,
  PlateTextureSet,
  WaxSealTextureSet,
} from './types';

/* --------------------------------------------------------------------------
   Module-Level Persistent Texture Caches (ESM-Safe Accessors + :f0 Cleanup)
   -------------------------------------------------------------------------- */

export const marbleCache = new Map<ThemeMode, MarbleTextureSet>();
export const glowCache = new Map<ThemeMode, CanvasTexture>();
export const keyTesseraCache = new Map<string, KeyTesseraTextureSet>();
export const counterPlateCache = new Map<string, PlateTextureSet>();
export const architraveCache = new Map<string, PlateTextureSet>();
export const candleWaxCache = new Map<ThemeMode, CanvasTexture>();
export const floorCache = new Map<ThemeMode, CanvasTexture>();
export const roseCache = new Map<ThemeMode, CanvasTexture>();
export const shaftCache = new Map<ThemeMode, CanvasTexture>();
export const scrollParchmentCache = new Map<ThemeMode, CanvasTexture>();

let bronzeCache: BronzeTextureSet | null = null;
let candleHaloCache: CanvasTexture | null = null;
let contactShadowCache: CanvasTexture | null = null;
let waxSealCache: WaxSealTextureSet | null = null;
let incenseWispCache: CanvasTexture | null = null;

export function getBronzeCache(): BronzeTextureSet | null {
  return bronzeCache;
}

export function setBronzeCache(value: BronzeTextureSet | null): void {
  bronzeCache = value;
}

export function getCandleHaloCache(): CanvasTexture | null {
  return candleHaloCache;
}

export function setCandleHaloCache(value: CanvasTexture | null): void {
  candleHaloCache = value;
}

export function getContactShadowCache(): CanvasTexture | null {
  return contactShadowCache;
}

export function setContactShadowCache(value: CanvasTexture | null): void {
  contactShadowCache = value;
}

export function getWaxSealCache(): WaxSealTextureSet | null {
  return waxSealCache;
}

export function setWaxSealCache(value: WaxSealTextureSet | null): void {
  waxSealCache = value;
}

export function getIncenseWispCache(): CanvasTexture | null {
  return incenseWispCache;
}

export function setIncenseWispCache(value: CanvasTexture | null): void {
  incenseWispCache = value;
}

export function disposeKeyTesseraSet(entry: KeyTesseraTextureSet): void {
  entry.map.dispose();
  entry.normalMap.dispose();
  entry.roughnessMap.dispose();
}

export function disposePlateTextureSet(entry: PlateTextureSet): void {
  entry.map.dispose();
  entry.bumpMap.dispose();
}

export function disposeFallbackFontTextures(): void {
  for (const [key, entry] of keyTesseraCache) {
    if (key.endsWith(':f0')) {
      disposeKeyTesseraSet(entry);
      keyTesseraCache.delete(key);
    }
  }
  for (const [key, entry] of counterPlateCache) {
    if (key.endsWith(':f0')) {
      disposePlateTextureSet(entry);
      counterPlateCache.delete(key);
    }
  }
  for (const [key, entry] of architraveCache) {
    if (key.endsWith(':f0')) {
      disposePlateTextureSet(entry);
      architraveCache.delete(key);
    }
  }
}
