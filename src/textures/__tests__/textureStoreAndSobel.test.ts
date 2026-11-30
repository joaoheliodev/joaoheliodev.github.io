import { LinearFilter, Texture } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { heightRgbaToNormalRgba } from '../math/sobelCore';
import { SanctuaryTextureStore } from '../textureCache';
import {
  configureSoftAtmosphericTexture,
  configureSurfaceTexture,
  setRendererMaxAnisotropy,
  setTierMaxAnisotropy,
} from '../textureConfig';

describe('sobelCore — Pure 3x3 Height-to-Normal Rgba Conversion', () => {
  it('produz normal plana Z+ (128, 128, 255, 255) para mapa de altura uniforme', () => {
    const w = 8;
    const h = 8;
    const flat = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < flat.length; i += 4) {
      flat[i] = 140;
      flat[i + 1] = 140;
      flat[i + 2] = 140;
      flat[i + 3] = 255;
    }

    const normal = heightRgbaToNormalRgba(flat, w, h, 2.5, true);
    expect(normal).toHaveLength(w * h * 4);
    for (let i = 0; i < normal.length; i += 4) {
      expect(normal[i]).toBe(128);
      expect(normal[i + 1]).toBe(128);
      expect(normal[i + 2]).toBe(255);
      expect(normal[i + 3]).toBe(255);
    }
  });

  it('inclina X negativamente quando a rampa cresce para a direita', () => {
    const w = 4;
    const h = 4;
    const ramp = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        const val = x * 80;
        ramp[idx] = val;
        ramp[idx + 1] = val;
        ramp[idx + 2] = val;
        ramp[idx + 3] = 255;
      }
    }

    const normal = heightRgbaToNormalRgba(ramp, w, h, 3.0, false);
    const centerIdx = (1 * w + 1) * 4;
    expect(normal[centerIdx]).toBeLessThan(90);
    expect(normal[centerIdx + 1]).toBe(128);
    expect(normal[centerIdx + 2]).toBeGreaterThan(128);
  });
});

describe('SanctuaryTextureStore — RefCount, Dual-Theme Policy & Full Disposal', () => {
  it('preserva ambos os temas quentes em Tier 2/3 e descarta tudo apenas quando activeMounts zera (StrictMode safe)', () => {
    const store = new SanctuaryTextureStore();
    const releaseFirst = store.acquireMount(true);
    const releaseSecond = store.acquireMount(true);

    const darkTex = new Texture();
    const lightTex = new Texture();
    const darkDispose = vi.spyOn(darkTex, 'dispose');
    const lightDispose = vi.spyOn(lightTex, 'dispose');

    store.setSingleTexture('dark', 'glow', darkTex);
    store.setSingleTexture('light', 'glow', lightTex);

    store.onThemeActivated('dark');
    expect(store.getBucketTextureCount('dark')).toBe(1);
    expect(store.getBucketTextureCount('light')).toBe(1);
    expect(lightDispose).not.toHaveBeenCalled();

    releaseFirst();
    expect(store.getMountCount()).toBe(1);
    expect(darkDispose).not.toHaveBeenCalled();

    releaseSecond();
    expect(store.getMountCount()).toBe(0);
    expect(darkDispose).toHaveBeenCalledTimes(1);
    expect(lightDispose).toHaveBeenCalledTimes(1);
    expect(store.getBucketTextureCount('dark')).toBe(0);
    expect(store.getBucketTextureCount('light')).toBe(0);
  });

  it('evicta imediatamente o tema inativo quando keepDualThemeWarm=false (Tier 1 / baixa RAM)', () => {
    const store = new SanctuaryTextureStore();
    const release = store.acquireMount(false);

    const darkTex = new Texture();
    const lightTex = new Texture();
    const darkDispose = vi.spyOn(darkTex, 'dispose');

    store.onThemeActivated('dark');
    store.setSingleTexture('dark', 'glow', darkTex);
    store.setSingleTexture('light', 'glow', lightTex);

    store.onThemeActivated('light');
    expect(darkDispose).toHaveBeenCalledTimes(1);
    expect(store.getBucketTextureCount('dark')).toBe(0);
    expect(store.getBucketTextureCount('light')).toBe(1);

    release();
  });

  it('desliga mipmaps nas texturas atmosféricas suaves e clampa anisotropia pela GPU e pelo Tier', () => {
    const soft = new Texture();
    configureSoftAtmosphericTexture(soft);
    expect(soft.generateMipmaps).toBe(false);
    expect(soft.minFilter).toBe(LinearFilter);

    setRendererMaxAnisotropy(2);
    setTierMaxAnisotropy(4);
    const surface = new Texture();
    configureSurfaceTexture(surface);
    expect(surface.anisotropy).toBe(2);

    setRendererMaxAnisotropy(16);
    setTierMaxAnisotropy(2);
    configureSurfaceTexture(surface);
    expect(surface.anisotropy).toBe(2);
  });
});
