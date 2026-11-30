import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';
import type { ThemeMode } from '../../data/codexData';
import { clampByte, hash2D, lerpNum, tileFbm, tileValueNoise } from '../math/noise';
import { heightCanvasToNormalTexture } from '../math/normalMap';
import {
  getBronzeCache,
  getWaxSealCache,
  marbleCache,
  setBronzeCache,
  setWaxSealCache,
} from '../textureCache';
import type { BronzeTextureSet, MarbleTextureSet, WaxSealTextureSet } from '../types';

function get2DContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('2D context unavailable');
  }
  return ctx;
}

/* --------------------------------------------------------------------------
   2. Domain-Warped fBm PBR Marble Maps (Cached per Theme)
   -------------------------------------------------------------------------- */
export function createMarbleSurfaceTextures(theme: ThemeMode): MarbleTextureSet {
  const cached = marbleCache.get(theme);
  if (cached) return cached;

  const size = 384; // Crisp 384x384 anisotropic repeat (44% fewer pixels than 512, identical visual detail)
  const invSize = 1 / size;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = get2DContext(colorCanvas);
  const colorImg = ctx.createImageData(size, size);
  const cData = colorImg.data;

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const bctx = get2DContext(heightCanvas);
  const bumpImg = bctx.createImageData(size, size);
  const bData = bumpImg.data;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rctx = get2DContext(roughCanvas);
  const roughImg = rctx.createImageData(size, size);
  const rData = roughImg.data;

  const isDark = theme === 'dark';

  for (let y = 0; y < size; y++) {
    const v = y * invSize;
    const rowOff = y * size;
    for (let x = 0; x < size; x++) {
      const u = x * invSize;
      const idx = (rowOff + x) << 2;

      const warp = tileFbm(u, v, 3, 4, 101);
      const secondary = tileFbm(u + warp * 0.35, v - warp * 0.3, 4, 3, 211);
      const grain = tileValueNoise(u * 28, v * 28, 28, 307);

      const primarySin = Math.abs(
        Math.sin((u * 2.8 + v * 2.1 + warp * 2.3 + secondary * 0.45) * Math.PI)
      );
      const oneMinusP = 1 - primarySin;
      const p2 = oneMinusP > 0 ? oneMinusP * oneMinusP : 0;
      const vein = p2 * p2 * p2; // ~pow(6) without expensive Math.pow

      const goldSin = Math.abs(Math.sin((u * 1.6 - v * 2.3 + warp * 2.8 + 0.65) * Math.PI));
      const oneMinusG = 1 - goldSin;
      const g2 = oneMinusG > 0 ? oneMinusG * oneMinusG : 0;
      const g4 = g2 * g2;
      const goldVein = g4 * g4 * oneMinusG * (0.4 + 0.6 * secondary);

      let r: number;
      let g: number;
      let b: number;

      if (isDark) {
        r = lerpNum(18, 34, secondary);
        g = lerpNum(26, 48, secondary);
        b = lerpNum(47, 82, secondary);
        r = lerpNum(r, 178, vein * 0.34);
        g = lerpNum(g, 181, vein * 0.34);
        b = lerpNum(b, 195, vein * 0.34);
        r = lerpNum(r, 214, goldVein * 0.68);
        g = lerpNum(g, 176, goldVein * 0.68);
        b = lerpNum(b, 84, goldVein * 0.68);
      } else {
        r = lerpNum(233, 249, secondary);
        g = lerpNum(223, 243, secondary);
        b = lerpNum(198, 229, secondary);
        r = lerpNum(r, 146, vein * 0.38);
        g = lerpNum(g, 132, vein * 0.38);
        b = lerpNum(b, 106, vein * 0.38);
        r = lerpNum(r, 174, goldVein * 0.5);
        g = lerpNum(g, 138, goldVein * 0.5);
        b = lerpNum(b, 64, goldVein * 0.5);
      }

      const dither = (grain - 0.5) * 6;
      cData[idx] = clampByte(r + dither + 0.5);
      cData[idx + 1] = clampByte(g + dither + 0.5);
      cData[idx + 2] = clampByte(b + dither + 0.5);
      cData[idx + 3] = 255;

      const bumpVal = Math.max(
        20,
        Math.min(235, (148 - vein * 72 - goldVein * 38 + (grain - 0.5) * 16 + 0.5) | 0)
      );
      bData[idx] = bumpVal;
      bData[idx + 1] = bumpVal;
      bData[idx + 2] = bumpVal;
      bData[idx + 3] = 255;

      const baseRough = lerpNum(68, 96, secondary) + (grain - 0.5) * 12;
      const roughVal = Math.max(
        48,
        Math.min(220, (baseRough + vein * 92 + goldVein * 44 + 0.5) | 0)
      );
      rData[idx] = roughVal;
      rData[idx + 1] = roughVal;
      rData[idx + 2] = roughVal;
      rData[idx + 3] = 255;
    }
  }

  ctx.putImageData(colorImg, 0, 0);
  bctx.putImageData(bumpImg, 0, 0);
  rctx.putImageData(roughImg, 0, 0);

  const map = new CanvasTexture(colorCanvas);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = RepeatWrapping;
  map.wrapT = RepeatWrapping;
  map.anisotropy = 4;

  const normalMap = heightCanvasToNormalTexture(heightCanvas, 2.2, true);
  heightCanvas.width = 0;
  heightCanvas.height = 0;

  const roughnessMap = new CanvasTexture(roughCanvas);
  roughnessMap.wrapS = RepeatWrapping;
  roughnessMap.wrapT = RepeatWrapping;
  roughnessMap.anisotropy = 4;

  const result: MarbleTextureSet = { map, normalMap, roughnessMap };
  marbleCache.set(theme, result);
  return result;
}

/* --------------------------------------------------------------------------
   3. Brushed Antique Bronze PBR Maps (Cached Globally)
   -------------------------------------------------------------------------- */
export function createBrushedBronzeTextures(): BronzeTextureSet {
  const existing = getBronzeCache();
  if (existing) return existing;

  const size = 256;
  const invSize = 1 / size;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = get2DContext(bumpCanvas);
  const bumpImg = bctx.createImageData(size, size);
  const bData = bumpImg.data;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rctx = get2DContext(roughCanvas);
  const roughImg = rctx.createImageData(size, size);
  const rData = roughImg.data;

  for (let y = 0; y < size; y++) {
    const v = y * invSize;
    const rowStreak = hash2D(17, y, 509);
    const rowOff = y * size;
    for (let x = 0; x < size; x++) {
      const u = x * invSize;
      const idx = (rowOff + x) << 2;
      const patina = tileFbm(u, v, 4, 3, 601);
      const micro = tileValueNoise(u * 20, v * 8, 20, 613);
      const streak = rowStreak * 0.65 + micro * 0.35;

      const bVal = Math.max(85, Math.min(175, (122 + (streak - 0.5) * 38 + 0.5) | 0));
      bData[idx] = bVal;
      bData[idx + 1] = bVal;
      bData[idx + 2] = bVal;
      bData[idx + 3] = 255;

      const rVal = Math.max(56, Math.min(148, (78 + patina * 34 + (1 - streak) * 18 + 0.5) | 0));
      rData[idx] = rVal;
      rData[idx + 1] = rVal;
      rData[idx + 2] = rVal;
      rData[idx + 3] = 255;
    }
  }

  bctx.putImageData(bumpImg, 0, 0);
  rctx.putImageData(roughImg, 0, 0);

  const bumpMap = new CanvasTexture(bumpCanvas);
  bumpMap.wrapS = RepeatWrapping;
  bumpMap.wrapT = RepeatWrapping;
  bumpMap.anisotropy = 4;

  const roughnessMap = new CanvasTexture(roughCanvas);
  roughnessMap.wrapS = RepeatWrapping;
  roughnessMap.wrapT = RepeatWrapping;
  roughnessMap.anisotropy = 4;

  const result: BronzeTextureSet = { bumpMap, roughnessMap };
  setBronzeCache(result);
  return result;
}

/* --------------------------------------------------------------------------
   7. Embossed Crimson Sealing Wax Seal (SIGILLVM + ☧) Maps
   -------------------------------------------------------------------------- */
export function createWaxSealTextures(): WaxSealTextureSet {
  const existing = getWaxSealCache();
  if (existing) return existing;

  const size = 256;
  const c = size / 2;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = get2DContext(canvas);

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const bctx = get2DContext(heightCanvas);

  const waxGrad = ctx.createRadialGradient(c - 18, c - 18, 10, c, c, c - 4);
  waxGrad.addColorStop(0, '#BC4344');
  waxGrad.addColorStop(0.58, '#8E2627');
  waxGrad.addColorStop(0.82, '#B63F40');
  waxGrad.addColorStop(1, '#701B1C');
  ctx.fillStyle = waxGrad;
  ctx.fillRect(0, 0, size, size);

  bctx.fillStyle = '#5C5C5C';
  bctx.fillRect(0, 0, size, size);

  bctx.strokeStyle = '#CFCFCF';
  bctx.lineWidth = 22;
  bctx.beginPath();
  bctx.arc(c, c, 98, 0, Math.PI * 2);
  bctx.stroke();

  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const rx = c + Math.cos(a) * 102;
    const ry = c + Math.sin(a) * 102;
    bctx.fillStyle = i % 2 === 0 ? '#E4E4E4' : '#A6A6A6';
    bctx.beginPath();
    bctx.arc(rx, ry, 10, 0, Math.PI * 2);
    bctx.fill();
  }

  ctx.strokeStyle = '#D96465';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(c, c, 68, 0, Math.PI * 2);
  ctx.stroke();

  bctx.strokeStyle = '#DCDCDC';
  bctx.lineWidth = 5;
  bctx.beginPath();
  bctx.arc(c, c, 68, 0, Math.PI * 2);
  bctx.stroke();

  ctx.font = '700 48px "Fraunces", Georgia, serif';
  ctx.fillStyle = '#DF7576';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('☧', c, c - 10);

  ctx.font = '700 18px "Fraunces", Georgia, serif';
  ctx.fillText('SIGILLVM', c, c + 36);

  bctx.font = '700 48px "Fraunces", Georgia, serif';
  bctx.fillStyle = '#ECECEC';
  bctx.textAlign = 'center';
  bctx.textBaseline = 'middle';
  bctx.fillText('☧', c, c - 10);

  bctx.font = '700 18px "Fraunces", Georgia, serif';
  bctx.fillText('SIGILLVM', c, c + 36);

  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;

  const normalMap = heightCanvasToNormalTexture(heightCanvas, 3.2, false);
  heightCanvas.width = 0;
  heightCanvas.height = 0;

  const result: WaxSealTextureSet = { map, normalMap };
  setWaxSealCache(result);
  return result;
}
