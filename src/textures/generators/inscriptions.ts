import { CanvasTexture, SRGBColorSpace } from 'three';
import type { ThemeMode } from '../../data/codexData';
import type { TesseraSkill } from '../../data/tesseraeData';
import { strokeRoundedRect } from '../math/canvasShapes';
import { heightCanvasToNormalTexture } from '../math/normalMap';
import {
  architraveCache,
  counterPlateCache,
  disposeKeyTesseraSet,
  disposePlateTextureSet,
  keyTesseraCache,
} from '../textureCache';
import { LAYER_COLORS, type KeyTesseraTextureSet, type PlateTextureSet } from '../types';

function get2DContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('2D context unavailable');
  }
  return ctx;
}

/* --------------------------------------------------------------------------
   4. Carved Stone Key-Tessera PBR Maps (Roman Numeral + Chiseled Marginalia)
   -------------------------------------------------------------------------- */
export function createKeyTesseraPbrTextures(
  skill: TesseraSkill,
  theme: ThemeMode,
  fontsReady = true
): KeyTesseraTextureSet {
  if (!fontsReady) {
    const readyCached = keyTesseraCache.get(`${skill.id}:${theme}:f1`);
    if (readyCached) return readyCached;
  } else {
    const staleKey = `${skill.id}:${theme}:f0`;
    const stale = keyTesseraCache.get(staleKey);
    if (stale) {
      disposeKeyTesseraSet(stale);
      keyTesseraCache.delete(staleKey);
    }
  }

  const cacheKey = `${skill.id}:${theme}:${fontsReady ? 'f1' : 'f0'}`;
  const cached = keyTesseraCache.get(cacheKey);
  if (cached) return cached;

  const size = 256;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = get2DContext(colorCanvas);

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const bctx = get2DContext(heightCanvas);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rctx = get2DContext(roughCanvas);

  const isDark = theme === 'dark';

  // Albedo background + organic mineral veining
  ctx.fillStyle = isDark ? '#1A2440' : '#EFE4CA';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = isDark ? 'rgba(228, 199, 116, 0.08)' : 'rgba(130, 96, 20, 0.1)';
  ctx.lineWidth = 1.3;
  for (let v = 0; v < 3; v++) {
    ctx.beginPath();
    const y0 = 38 + v * 74;
    ctx.moveTo(0, y0);
    ctx.bezierCurveTo(85, y0 - 16, 170, y0 + 18, size, y0 - 6);
    ctx.stroke();
  }

  // Subtle recessed bevel AO shading around key perimeter
  const edgeShade = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.25,
    size / 2,
    size / 2,
    size * 0.72
  );
  edgeShade.addColorStop(0, 'rgba(0,0,0,0)');
  edgeShade.addColorStop(1, isDark ? 'rgba(6, 10, 20, 0.34)' : 'rgba(120, 100, 62, 0.14)');
  ctx.fillStyle = edgeShade;
  ctx.fillRect(0, 0, size, size);

  // Neutral bump plateau & satin-matte roughness base
  bctx.fillStyle = '#969696';
  bctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#6A6A6A';
  rctx.fillRect(0, 0, size, size);

  const gold = isDark ? 'rgba(228, 199, 116, 0.56)' : 'rgba(122, 88, 16, 0.76)';
  const ink = isDark ? '#F5EEDD' : '#140F09';
  const muted = isDark ? '#BDB3A0' : '#3E3323';
  const layerCol = LAYER_COLORS[skill.layer];

  // Carved double Roman border across albedo, height, and roughness
  ctx.strokeStyle = gold;
  ctx.lineWidth = 2.5;
  strokeRoundedRect(ctx, 12, 12, size - 24, size - 24, 24);
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.4;
  strokeRoundedRect(ctx, 19, 19, size - 38, size - 38, 18);
  ctx.globalAlpha = 1;

  bctx.strokeStyle = '#323232';
  bctx.lineWidth = 3.2;
  strokeRoundedRect(bctx, 12, 12, size - 24, size - 24, 24);
  bctx.lineWidth = 1.5;
  strokeRoundedRect(bctx, 19, 19, size - 38, size - 38, 18);

  rctx.strokeStyle = '#404040';
  rctx.lineWidth = 3.2;
  strokeRoundedRect(rctx, 12, 12, size - 24, size - 24, 24);

  // Classical Roman numeral on top-left (replaces modern SaaS pill badge)
  ctx.font = '700 16px "Fraunces", Georgia, serif';
  ctx.fillStyle = layerCol;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(skill.roman, 29, 36);

  bctx.font = ctx.font;
  bctx.fillStyle = '#303030';
  bctx.textAlign = 'left';
  bctx.textBaseline = 'middle';
  bctx.fillText(skill.roman, 29, 36);

  // Tactile keyHint on top-right
  ctx.font = '600 17px "JetBrains Mono", monospace';
  ctx.fillStyle = muted;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(skill.keyHint, size - 29, 36);

  bctx.font = ctx.font;
  bctx.fillStyle = '#383838';
  bctx.textAlign = 'right';
  bctx.textBaseline = 'middle';
  bctx.fillText(skill.keyHint, size - 29, 36);

  // Delicate engraved upper hairline with central liturgical diamond inlay
  ctx.strokeStyle = isDark ? 'rgba(228, 199, 116, 0.28)' : 'rgba(130, 96, 20, 0.3)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(30, 54);
  ctx.lineTo(size / 2 - 10, 54);
  ctx.moveTo(size / 2 + 10, 54);
  ctx.lineTo(size - 30, 54);
  ctx.stroke();

  bctx.strokeStyle = '#4A4A4A';
  bctx.lineWidth = 1.4;
  bctx.beginPath();
  bctx.moveTo(30, 54);
  bctx.lineTo(size / 2 - 10, 54);
  bctx.moveTo(size / 2 + 10, 54);
  bctx.lineTo(size - 30, 54);
  bctx.stroke();

  // Central diamond jewel mark
  ctx.fillStyle = layerCol;
  ctx.beginPath();
  ctx.moveTo(size / 2, 49);
  ctx.lineTo(size / 2 + 5, 54);
  ctx.lineTo(size / 2, 59);
  ctx.lineTo(size / 2 - 5, 54);
  ctx.closePath();
  ctx.fill();

  bctx.fillStyle = '#D8D8D8';
  bctx.beginPath();
  bctx.moveTo(size / 2, 49);
  bctx.lineTo(size / 2 + 5, 54);
  bctx.lineTo(size / 2, 59);
  bctx.lineTo(size / 2 - 5, 54);
  bctx.closePath();
  bctx.fill();

  // Centered plump soft Fraunces label — auto-fit inside 190px
  let fontSize = 43;
  ctx.font = `700 ${fontSize}px "Fraunces", Georgia, serif`;
  while (ctx.measureText(skill.code).width > 190 && fontSize > 22) {
    fontSize -= 2;
    ctx.font = `700 ${fontSize}px "Fraunces", Georgia, serif`;
  }

  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(skill.code, size / 2, size / 2 + 6);

  bctx.font = ctx.font;
  bctx.fillStyle = '#222222';
  bctx.textAlign = 'center';
  bctx.textBaseline = 'middle';
  bctx.fillText(skill.code, size / 2, size / 2 + 6);

  rctx.font = ctx.font;
  rctx.fillStyle = '#C8C8C8';
  rctx.textAlign = 'center';
  rctx.textBaseline = 'middle';
  rctx.fillText(skill.code, size / 2, size / 2 + 6);

  // Bottom carved italic Latin inscription + corner brass micro-rivets
  ctx.font = 'italic 500 15px "Fraunces", Georgia, serif';
  ctx.fillStyle = isDark ? 'rgba(228, 199, 116, 0.72)' : 'rgba(130, 96, 20, 0.82)';
  ctx.fillText(skill.latin, size / 2, size - 36);

  bctx.font = ctx.font;
  bctx.fillStyle = '#383838';
  bctx.fillText(skill.latin, size / 2, size - 36);

  const rivets: [number, number][] = [
    [30, size - 32],
    [size - 30, size - 32],
  ];
  rivets.forEach(([rx, ry]) => {
    ctx.fillStyle = isDark ? '#C8A446' : '#96721B';
    ctx.beginPath();
    ctx.arc(rx, ry, 2.3, 0, Math.PI * 2);
    ctx.fill();

    bctx.fillStyle = '#D6D6D6';
    bctx.beginPath();
    bctx.arc(rx, ry, 2.3, 0, Math.PI * 2);
    bctx.fill();

    rctx.fillStyle = '#383838';
    rctx.beginPath();
    rctx.arc(rx, ry, 2.3, 0, Math.PI * 2);
    rctx.fill();
  });

  const map = new CanvasTexture(colorCanvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;

  const normalMap = heightCanvasToNormalTexture(heightCanvas, 3.0, false);
  heightCanvas.width = 0;
  heightCanvas.height = 0;

  const roughnessMap = new CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = 4;

  const result: KeyTesseraTextureSet = { map, normalMap, roughnessMap };
  keyTesseraCache.set(cacheKey, result);
  return result;
}

/* --------------------------------------------------------------------------
   5. Engraved Counter Plate & Architrave Plaque (Cached)
   -------------------------------------------------------------------------- */
export function createCounterPlateTexture(
  count: number,
  theme: ThemeMode,
  fontsReady = true
): PlateTextureSet {
  const clamped = Math.min(999, Math.max(0, count));
  if (!fontsReady) {
    const readyCached = counterPlateCache.get(`${clamped}:${theme}:f1`);
    if (readyCached) return readyCached;
  } else {
    for (const [existingKey, existingSet] of counterPlateCache) {
      if (existingKey.endsWith(':f0')) {
        disposePlateTextureSet(existingSet);
        counterPlateCache.delete(existingKey);
      }
    }
  }

  const key = `${clamped}:${theme}:${fontsReady ? 'f1' : 'f0'}`;
  const cached = counterPlateCache.get(key);
  if (cached) return cached;

  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = get2DContext(canvas);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bctx = get2DContext(bumpCanvas);

  const isDark = theme === 'dark';
  ctx.fillStyle = isDark ? '#121A2E' : '#EDE2C7';
  ctx.fillRect(0, 0, w, h);

  bctx.fillStyle = '#969696';
  bctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.025)' : 'rgba(120,90,30,0.04)';
  ctx.lineWidth = 1;
  bctx.strokeStyle = '#888888';
  bctx.lineWidth = 1;
  for (let y = 4; y < h; y += 5) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
    bctx.beginPath();
    bctx.moveTo(0, y);
    bctx.lineTo(w, y);
    bctx.stroke();
  }

  ctx.strokeStyle = isDark ? '#C8A446' : '#96721B';
  ctx.lineWidth = 2.6;
  strokeRoundedRect(ctx, 7, 7, w - 14, h - 14, 16);

  bctx.strokeStyle = '#323232';
  bctx.lineWidth = 3;
  strokeRoundedRect(bctx, 7, 7, w - 14, h - 14, 16);

  const rivets: [number, number][] = [
    [18, 18],
    [w - 18, 18],
    [18, h - 18],
    [w - 18, h - 18],
  ];
  rivets.forEach(([rx, ry]) => {
    ctx.fillStyle = isDark ? '#D2AF48' : '#96721B';
    ctx.beginPath();
    ctx.arc(rx, ry, 2.2, 0, Math.PI * 2);
    ctx.fill();
    bctx.fillStyle = '#D8D8D8';
    bctx.beginPath();
    bctx.arc(rx, ry, 2.2, 0, Math.PI * 2);
    bctx.fill();
  });

  ctx.font = '600 16px "Fraunces", Georgia, serif';
  ctx.fillStyle = isDark ? '#E4C774' : '#96721B';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CVSTOS', w / 2, 33);

  bctx.font = ctx.font;
  bctx.fillStyle = '#303030';
  bctx.textAlign = 'center';
  bctx.textBaseline = 'middle';
  bctx.fillText('CVSTOS', w / 2, 33);

  const digits = String(clamped).padStart(2, '0');
  ctx.font = '700 50px "Fraunces", Georgia, serif';
  ctx.fillStyle = isDark ? '#F5EEDD' : '#2B241A';
  ctx.fillText(digits, w / 2, 85);

  bctx.font = ctx.font;
  bctx.fillStyle = '#242424';
  bctx.fillText(digits, w / 2, 85);

  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;

  const bumpMap = new CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = 4;

  if (counterPlateCache.size > 24) {
    const oldestKey = counterPlateCache.keys().next().value;
    if (oldestKey) {
      const evicted = counterPlateCache.get(oldestKey);
      if (evicted) {
        disposePlateTextureSet(evicted);
      }
      counterPlateCache.delete(oldestKey);
    }
  }

  const result: PlateTextureSet = { map, bumpMap };
  counterPlateCache.set(key, result);
  return result;
}

export function createArchitraveTexture(theme: ThemeMode, fontsReady = true): PlateTextureSet {
  if (!fontsReady) {
    const readyCached = architraveCache.get(`${theme}:f1`);
    if (readyCached) return readyCached;
  } else {
    const staleKey = `${theme}:f0`;
    const stale = architraveCache.get(staleKey);
    if (stale) {
      disposePlateTextureSet(stale);
      architraveCache.delete(staleKey);
    }
  }

  const key = `${theme}:${fontsReady ? 'f1' : 'f0'}`;
  const cached = architraveCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 64;
  const ctx = get2DContext(canvas);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 512;
  bumpCanvas.height = 64;
  const bctx = get2DContext(bumpCanvas);

  const isDark = theme === 'dark';
  ctx.fillStyle = isDark ? '#121A2E' : '#EDE2C7';
  ctx.fillRect(0, 0, 512, 64);

  bctx.fillStyle = '#969696';
  bctx.fillRect(0, 0, 512, 64);

  ctx.strokeStyle = isDark ? 'rgba(228, 199, 116, 0.52)' : 'rgba(150, 114, 27, 0.52)';
  ctx.lineWidth = 2;
  strokeRoundedRect(ctx, 5, 5, 502, 54, 12);

  bctx.strokeStyle = '#303030';
  bctx.lineWidth = 2.4;
  strokeRoundedRect(bctx, 5, 5, 502, 54, 12);

  let fontSize = 21;
  const label = 'Tabula Romana — Ex Silicio ad Nubem';
  ctx.font = `600 ${fontSize}px "Fraunces", Georgia, serif`;
  while (ctx.measureText(label).width > 472 && fontSize > 14) {
    fontSize -= 1;
    ctx.font = `600 ${fontSize}px "Fraunces", Georgia, serif`;
  }

  ctx.fillStyle = isDark ? '#E4C774' : '#322B20';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 256, 33);

  bctx.font = ctx.font;
  bctx.fillStyle = '#282828';
  bctx.textAlign = 'center';
  bctx.textBaseline = 'middle';
  bctx.fillText(label, 256, 33);

  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;

  const bumpMap = new CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = 4;

  const result: PlateTextureSet = { map, bumpMap };
  architraveCache.set(key, result);
  return result;
}
