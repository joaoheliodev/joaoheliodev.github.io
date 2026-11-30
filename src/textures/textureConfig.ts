import {
  DataTexture,
  LinearFilter,
  NoColorSpace,
  RepeatWrapping,
  RGBAFormat,
  SRGBColorSpace,
  Texture,
  UnsignedByteType,
} from 'three';
import type { TransferredMap } from './worker/protocol';

/* --------------------------------------------------------------------------
   Texture Filtering, Mipmap Suppression & Clamped Anisotropy Helpers (O2-09)
   -------------------------------------------------------------------------- */

let rendererMaxAnisotropy = 4;
let tierMaxAnisotropy: 4 | 2 | 1 = 4;

export function setRendererMaxAnisotropy(maxAniso: number): void {
  rendererMaxAnisotropy = Math.max(1, maxAniso | 0);
}

export function setTierMaxAnisotropy(maxAniso: 4 | 2 | 1): void {
  tierMaxAnisotropy = maxAniso;
}

export function getEffectiveAnisotropy(): number {
  return Math.max(1, Math.min(tierMaxAnisotropy, rendererMaxAnisotropy));
}

export function configureSurfaceTexture(tex: Texture, maxAniso?: number): void {
  const limit = maxAniso ?? tierMaxAnisotropy;
  tex.anisotropy = Math.max(1, Math.min(limit, rendererMaxAnisotropy));
}

export function configureSoftAtmosphericTexture(tex: Texture): void {
  tex.generateMipmaps = false;
  tex.minFilter = LinearFilter;
  tex.anisotropy = 1;
}

export function createSolidPlaceholderTexture(
  r: number,
  g: number,
  b: number,
  options: { srgb?: boolean; repeat?: boolean } = {}
): DataTexture {
  const data = new Uint8Array([r & 255, g & 255, b & 255, 255]);
  const tex = new DataTexture(data, 1, 1, RGBAFormat, UnsignedByteType);
  tex.colorSpace = options.srgb ? SRGBColorSpace : NoColorSpace;
  if (options.repeat) {
    tex.wrapS = RepeatWrapping;
    tex.wrapT = RepeatWrapping;
  }
  tex.generateMipmaps = false;
  tex.minFilter = LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

export function transferredMapToTexture(
  item: TransferredMap,
  options: { srgb?: boolean; repeat?: boolean; softAtmospheric?: boolean } = {}
): Texture {
  let tex: Texture;
  if (item.kind === 'bitmap') {
    tex = new Texture(item.bitmap);
    // ImageBitmap already decoded with imageOrientation: 'flipY' in worker
    tex.flipY = false;
  } else {
    const dataTex = new DataTexture(
      new Uint8Array(item.buffer),
      item.width,
      item.height,
      RGBAFormat,
      UnsignedByteType
    );
    dataTex.flipY = true;
    dataTex.generateMipmaps = !options.softAtmospheric;
    tex = dataTex;
  }

  tex.colorSpace = options.srgb ? SRGBColorSpace : NoColorSpace;
  if (options.repeat) {
    tex.wrapS = RepeatWrapping;
    tex.wrapT = RepeatWrapping;
  }
  if (options.softAtmospheric) {
    configureSoftAtmosphericTexture(tex);
  } else {
    configureSurfaceTexture(tex);
  }
  tex.needsUpdate = true;
  return tex;
}

export function disposeTextureWithImage(tex: Texture): void {
  const img = tex.image as { close?: () => void; width?: number; height?: number } | null | undefined;
  if (img && typeof img.close === 'function') {
    try {
      img.close();
    } catch {
      // Ignore already-closed ImageBitmap
    }
  }
  tex.dispose();
}

export function closeTransferredPayload(payload: Record<string, TransferredMap>): void {
  for (const item of Object.values(payload)) {
    if (item.kind === 'bitmap') {
      try {
        item.bitmap.close();
      } catch {
        // Ignore
      }
    }
  }
}
