import type { ThemeMode } from '../../data/codexData';
import type { TesseraSkill } from '../../data/tesseraeData';

export type TesseraGlyphSpec = Pick<
  TesseraSkill,
  'id' | 'roman' | 'keyHint' | 'code' | 'layer' | 'latin'
>;

export interface WorkerFontSpec {
  family: string;
  url: string;
  weight: string;
  style: 'normal' | 'italic';
}

export type WorkerRequest =
  | {
      id: number;
      type: 'INIT_FONTS';
      fontUrls: WorkerFontSpec[];
    }
  | {
      id: number;
      type: 'GEN_MARBLE';
      theme: ThemeMode;
      size: number;
      octaves: readonly [number, number];
    }
  | {
      id: number;
      type: 'GEN_BRONZE';
      size: number;
      octaves: number;
    }
  | {
      id: number;
      type: 'GEN_WAX_SEAL';
      size: number;
    }
  | {
      id: number;
      type: 'GEN_TESSERA_BATCH';
      theme: ThemeMode;
      size: number;
      includeNormal: boolean;
      skills: TesseraGlyphSpec[];
    }
  | {
      id: number;
      type: 'GEN_ARCHITRAVE';
      theme: ThemeMode;
      width: number;
      height: number;
    }
  | {
      id: number;
      type: 'GEN_BACKDROP';
      theme: ThemeMode;
      size: number;
    };

export type TransferredMap =
  | { kind: 'bitmap'; bitmap: ImageBitmap }
  | { kind: 'rgba'; buffer: ArrayBuffer; width: number; height: number };

export type WorkerResponse =
  | {
      id: number;
      ok: true;
      payload: Record<string, TransferredMap>;
      offscreenSupported?: boolean;
      fontsSupported?: boolean;
    }
  | {
      id: number;
      ok: false;
      error: string;
    };
