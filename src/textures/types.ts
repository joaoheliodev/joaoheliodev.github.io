import type { CanvasTexture, Texture } from 'three';
import {
  DEFAULT_TEXTURE_QUALITY,
  LAYER_COLORS,
  type TextureTierQuality,
} from './palette';

export { DEFAULT_TEXTURE_QUALITY, LAYER_COLORS, type TextureTierQuality };

export interface MarbleTextureSet {
  map: Texture;
  normalMap: Texture;
  roughnessMap: Texture;
}

export interface BronzeTextureSet {
  bumpMap: Texture;
  roughnessMap: Texture;
}

export interface KeyTesseraTextureSet {
  map: Texture;
  normalMap: Texture | null;
  roughnessMap: Texture;
}

export interface PlateTextureSet {
  map: Texture;
  bumpMap: Texture;
}

export interface PersistentCounterPlateEntry {
  set: PlateTextureSet;
  colorCanvas: HTMLCanvasElement;
  bumpCanvas: HTMLCanvasElement;
  lastCount: number;
  lastFontsReady: boolean;
  mapTex: CanvasTexture;
  bumpTex: CanvasTexture;
}

export interface WaxSealTextureSet {
  map: Texture;
  normalMap: Texture;
}
