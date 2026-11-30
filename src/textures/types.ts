import type { CanvasTexture } from 'three';
import type { TesseraSkill } from '../data/tesseraeData';

export const LAYER_COLORS: Record<TesseraSkill['layer'], string> = {
  L1: '#E4C774', // Soft Honey Gold
  L2: '#C85254', // Muted Wax Crimson
  L3: '#68AFD2', // Soft Liturgical Sapphire
  L7: '#55AE7B', // Verdigris Sage
};

export interface MarbleTextureSet {
  map: CanvasTexture;
  normalMap: CanvasTexture;
  roughnessMap: CanvasTexture;
}

export interface BronzeTextureSet {
  bumpMap: CanvasTexture;
  roughnessMap: CanvasTexture;
}

export interface KeyTesseraTextureSet {
  map: CanvasTexture;
  normalMap: CanvasTexture;
  roughnessMap: CanvasTexture;
}

export interface PlateTextureSet {
  map: CanvasTexture;
  bumpMap: CanvasTexture;
}

export interface WaxSealTextureSet {
  map: CanvasTexture;
  normalMap: CanvasTexture;
}
