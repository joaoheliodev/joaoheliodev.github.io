import type { TesseraSkill } from '../data/tesseraeData';

export const LAYER_COLORS: Record<TesseraSkill['layer'], string> = {
  L1: '#E4C774', // Soft Honey Gold
  L2: '#C85254', // Muted Wax Crimson
  L3: '#68AFD2', // Soft Liturgical Sapphire
  L7: '#55AE7B', // Verdigris Sage
};

export interface TextureTierQuality {
  marbleSize: 384 | 256 | 192;
  marbleOctaves: readonly [number, number];
  bronzeSize: 256 | 192 | 128;
  bronzeOctaves: 3 | 2 | 1;
  waxSealSize: 256 | 192 | 128;
  tesseraSize: 256 | 128;
  tesseraNormalMap: boolean;
  backdropSize: 512 | 384 | 256;
  architraveWidth: 512 | 256;
  architraveHeight: 64 | 32;
  maxAnisotropy: 4 | 2 | 1;
}

export const DEFAULT_TEXTURE_QUALITY: TextureTierQuality = {
  marbleSize: 384,
  marbleOctaves: [4, 3],
  bronzeSize: 256,
  bronzeOctaves: 3,
  waxSealSize: 256,
  tesseraSize: 256,
  tesseraNormalMap: true,
  backdropSize: 512,
  architraveWidth: 512,
  architraveHeight: 64,
  maxAnisotropy: 4,
};
