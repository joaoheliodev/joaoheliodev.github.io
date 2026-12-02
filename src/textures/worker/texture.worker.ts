import { strokeRoundedRect } from '../math/canvasShapes';
import { clampByte, hash2D, lerpNum, tileFbm, tileValueNoise } from '../math/noise';
import { heightRgbaToNormalRgba } from '../math/sobelCore';
import { LAYER_COLORS } from '../palette';
import type {
  TesseraGlyphSpec,
  TransferredMap,
  WorkerFontSpec,
  WorkerRequest,
  WorkerResponse,
} from './protocol';

/* --------------------------------------------------------------------------
   Dedicated Procedural Texture Worker (ZERO 'three' imports!)
   Synthesizes fBm marble/bronze, Sobel normal maps, and OffscreenCanvas
   inscriptions off-main-thread with persistent Cache API ('codex-textures-v2').
   -------------------------------------------------------------------------- */

interface WorkerFontFaceSet {
  add?: (font: FontFace) => void;
  ready?: Promise<unknown>;
}

interface DedicatedWorkerScope {
  postMessage(message: WorkerResponse, transfer?: Transferable[]): void;
  onmessage: ((ev: MessageEvent<WorkerRequest>) => void) | null;
  caches?: CacheStorage;
  fonts?: WorkerFontFaceSet;
}

const workerSelf = globalThis as unknown as DedicatedWorkerScope;
const CACHE_NAME = 'codex-textures-v2';

let fontsReadyPromise: Promise<boolean> | null = null;
let fontsLoaded = false;

function hasOffscreenCanvas(): boolean {
  if (typeof OffscreenCanvas === 'undefined') return false;
  try {
    const probe = new OffscreenCanvas(1, 1);
    return probe.getContext('2d') !== null;
  } catch {
    return false;
  }
}

function getOffscreen2D(w: number, h: number): {
  canvas: OffscreenCanvas;
  ctx: OffscreenCanvasRenderingContext2D;
} {
  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('OffscreenCanvas 2D context unavailable');
  }
  return { canvas, ctx };
}

async function openTextureCache(): Promise<Cache | null> {
  if (!workerSelf.caches) return null;
  try {
    return await workerSelf.caches.open(CACHE_NAME);
  } catch {
    return null;
  }
}

function buildCacheUrl(key: string): string {
  return `https://codex.local/tex/v2/${key}.png`;
}

async function readCachedBitmap(key: string): Promise<ImageBitmap | null> {
  if (typeof createImageBitmap !== 'function') return null;
  const cache = await openTextureCache();
  if (!cache) return null;
  try {
    const match = await cache.match(buildCacheUrl(key));
    if (!match) return null;
    const blob = await match.blob();
    return await createImageBitmap(blob, {
      imageOrientation: 'flipY',
      premultiplyAlpha: 'none',
      colorSpaceConversion: 'none',
    });
  } catch {
    return null;
  }
}

function persistCanvasToCacheInBackground(key: string, canvas: OffscreenCanvas): void {
  if (typeof canvas.convertToBlob !== 'function') return;
  void (async () => {
    try {
      const cache = await openTextureCache();
      if (!cache) return;
      const blob = await canvas.convertToBlob({ type: 'image/png' });
      await cache.put(
        buildCacheUrl(key),
        new Response(blob, { headers: { 'Content-Type': 'image/png' } })
      );
    } catch {
      // Ignore quota or private-mode Cache API failures
    }
  })();
}

async function canvasToTransferredMap(
  key: string,
  canvas: OffscreenCanvas
): Promise<TransferredMap> {
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(canvas, {
      imageOrientation: 'flipY',
      premultiplyAlpha: 'none',
      colorSpaceConversion: 'none',
    });
    persistCanvasToCacheInBackground(key, canvas);
    return { kind: 'bitmap', bitmap };
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('OffscreenCanvas context lost');
  }
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const copy = new Uint8ClampedArray(img.data);
  return { kind: 'rgba', buffer: copy.buffer, width: canvas.width, height: canvas.height };
}

async function rgbaToTransferredMap(
  key: string,
  rgba: Uint8ClampedArray,
  width: number,
  height: number
): Promise<TransferredMap> {
  if (hasOffscreenCanvas() && typeof createImageBitmap === 'function') {
    const { canvas, ctx } = getOffscreen2D(width, height);
    const img = ctx.createImageData(width, height);
    img.data.set(rgba);
    ctx.putImageData(img, 0, 0);
    return canvasToTransferredMap(key, canvas);
  }
  const out = rgba.byteOffset === 0 && rgba.byteLength === rgba.buffer.byteLength
    ? rgba
    : new Uint8ClampedArray(rgba);
  return { kind: 'rgba', buffer: out.buffer as ArrayBuffer, width, height };
}

function collectTransferables(payload: Record<string, TransferredMap>): Transferable[] {
  const list: Transferable[] = [];
  for (const item of Object.values(payload)) {
    if (item.kind === 'bitmap') {
      list.push(item.bitmap);
    } else {
      list.push(item.buffer);
    }
  }
  return list;
}

async function loadWorkerFonts(specs: WorkerFontSpec[]): Promise<boolean> {
  if (fontsLoaded) return true;
  if (fontsReadyPromise) return fontsReadyPromise;

  fontsReadyPromise = (async () => {
    if (
      typeof FontFace === 'undefined' ||
      !workerSelf.fonts ||
      typeof workerSelf.fonts.add !== 'function'
    ) {
      return false;
    }

    let loadedCount = 0;
    await Promise.all(
      specs.map(async (spec) => {
        let timer: ReturnType<typeof setTimeout> | undefined;
        try {
          const face = new FontFace(spec.family, `url(${JSON.stringify(spec.url)})`, {
            weight: spec.weight,
            style: spec.style,
          });
          const timeout = new Promise<never>((_, reject) => {
            timer = setTimeout(() => reject(new Error('Font subset load timeout')), 2500);
          });
          const loaded = await Promise.race([face.load(), timeout]);
          workerSelf.fonts?.add?.(loaded);
          loadedCount++;
        } catch {
          // Individual subset failure handled via loadedCount check
        } finally {
          if (timer !== undefined) clearTimeout(timer);
        }
      })
    );

    fontsLoaded = loadedCount >= 2;
    return fontsLoaded;
  })();

  return fontsReadyPromise;
}

async function generateMarble(
  theme: 'dark' | 'light',
  size: number,
  octaves: readonly [number, number]
): Promise<Record<string, TransferredMap>> {
  const prefix = `marble/${theme}/${size}/${octaves[0]}-${octaves[1]}`;
  const [cachedMap, cachedNormal, cachedRough] = await Promise.all([
    readCachedBitmap(`${prefix}/map`),
    readCachedBitmap(`${prefix}/normal`),
    readCachedBitmap(`${prefix}/rough`),
  ]);

  if (cachedMap && cachedNormal && cachedRough) {
    return {
      map: { kind: 'bitmap', bitmap: cachedMap },
      normalMap: { kind: 'bitmap', bitmap: cachedNormal },
      roughnessMap: { kind: 'bitmap', bitmap: cachedRough },
    };
  }
  cachedMap?.close();
  cachedNormal?.close();
  cachedRough?.close();

  const invSize = 1 / size;
  const pixelLen = size * size * 4;
  const cData = new Uint8ClampedArray(pixelLen);
  const bData = new Uint8ClampedArray(pixelLen);
  const rData = new Uint8ClampedArray(pixelLen);
  const isDark = theme === 'dark';
  const [warpOct, secOct] = octaves;

  for (let y = 0; y < size; y++) {
    const v = y * invSize;
    const rowOff = y * size;
    for (let x = 0; x < size; x++) {
      const u = x * invSize;
      const idx = (rowOff + x) << 2;

      const warp = tileFbm(u, v, 3, warpOct, 101);
      const secondary = tileFbm(u + warp * 0.35, v - warp * 0.3, 4, secOct, 211);
      const grain = tileValueNoise(u * 28, v * 28, 28, 307);

      const primarySin = Math.abs(
        Math.sin((u * 2.8 + v * 2.1 + warp * 2.3 + secondary * 0.45) * Math.PI)
      );
      const oneMinusP = 1 - primarySin;
      const p2 = oneMinusP > 0 ? oneMinusP * oneMinusP : 0;
      const vein = p2 * p2 * p2;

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

  const normalData = heightRgbaToNormalRgba(bData, size, size, 2.2, true);

  const [map, normalMap, roughnessMap] = await Promise.all([
    rgbaToTransferredMap(`${prefix}/map`, cData, size, size),
    rgbaToTransferredMap(`${prefix}/normal`, normalData, size, size),
    rgbaToTransferredMap(`${prefix}/rough`, rData, size, size),
  ]);

  return { map, normalMap, roughnessMap };
}

async function generateBronze(
  size: number,
  octaves: number
): Promise<Record<string, TransferredMap>> {
  const prefix = `bronze/${size}/${octaves}`;
  const [cachedBump, cachedRough] = await Promise.all([
    readCachedBitmap(`${prefix}/bump`),
    readCachedBitmap(`${prefix}/rough`),
  ]);

  if (cachedBump && cachedRough) {
    return {
      bumpMap: { kind: 'bitmap', bitmap: cachedBump },
      roughnessMap: { kind: 'bitmap', bitmap: cachedRough },
    };
  }
  cachedBump?.close();
  cachedRough?.close();

  const invSize = 1 / size;
  const pixelLen = size * size * 4;
  const bData = new Uint8ClampedArray(pixelLen);
  const rData = new Uint8ClampedArray(pixelLen);

  for (let y = 0; y < size; y++) {
    const v = y * invSize;
    const rowStreak = hash2D(17, y, 509);
    const rowOff = y * size;
    for (let x = 0; x < size; x++) {
      const u = x * invSize;
      const idx = (rowOff + x) << 2;
      const patina = tileFbm(u, v, 4, octaves, 601);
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

  const [bumpMap, roughnessMap] = await Promise.all([
    rgbaToTransferredMap(`${prefix}/bump`, bData, size, size),
    rgbaToTransferredMap(`${prefix}/rough`, rData, size, size),
  ]);

  return { bumpMap, roughnessMap };
}

async function generateWaxSeal(size: number): Promise<Record<string, TransferredMap>> {
  if (!hasOffscreenCanvas() || !fontsLoaded) {
    throw new Error('OffscreenCanvas or worker fonts unavailable for wax seal');
  }

  const prefix = `waxSeal/${size}`;
  const [cachedMap, cachedNormal] = await Promise.all([
    readCachedBitmap(`${prefix}/map`),
    readCachedBitmap(`${prefix}/normal`),
  ]);

  if (cachedMap && cachedNormal) {
    return {
      map: { kind: 'bitmap', bitmap: cachedMap },
      normalMap: { kind: 'bitmap', bitmap: cachedNormal },
    };
  }
  cachedMap?.close();
  cachedNormal?.close();

  const scale = size / 256;
  const c = 128;
  const { canvas: colorCanvas, ctx } = getOffscreen2D(size, size);
  const { ctx: bctx } = getOffscreen2D(size, size);
  ctx.scale(scale, scale);
  bctx.scale(scale, scale);

  const waxGrad = ctx.createRadialGradient(c - 18, c - 18, 10, c, c, c - 4);
  waxGrad.addColorStop(0, '#BC4344');
  waxGrad.addColorStop(0.58, '#8E2627');
  waxGrad.addColorStop(0.82, '#B63F40');
  waxGrad.addColorStop(1, '#701B1C');
  ctx.fillStyle = waxGrad;
  ctx.fillRect(0, 0, 256, 256);

  bctx.fillStyle = '#5C5C5C';
  bctx.fillRect(0, 0, 256, 256);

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

  const hData = bctx.getImageData(0, 0, size, size).data;
  const normalRgba = heightRgbaToNormalRgba(hData, size, size, 3.2, false);

  const [map, normalMap] = await Promise.all([
    canvasToTransferredMap(`${prefix}/map`, colorCanvas),
    rgbaToTransferredMap(`${prefix}/normal`, normalRgba, size, size),
  ]);

  return { map, normalMap };
}

async function generateSingleTessera(
  skill: TesseraGlyphSpec,
  theme: 'dark' | 'light',
  size: number,
  includeNormal: boolean
): Promise<Record<string, TransferredMap>> {
  const prefix = `tessera/${theme}/${size}/${skill.id}`;
  const [cachedMap, cachedNormal, cachedRough] = await Promise.all([
    readCachedBitmap(`${prefix}/map`),
    includeNormal ? readCachedBitmap(`${prefix}/normal`) : Promise.resolve(null),
    readCachedBitmap(`${prefix}/rough`),
  ]);

  if (cachedMap && cachedRough && (!includeNormal || cachedNormal)) {
    const res: Record<string, TransferredMap> = {
      [`${skill.id}:map`]: { kind: 'bitmap', bitmap: cachedMap },
      [`${skill.id}:rough`]: { kind: 'bitmap', bitmap: cachedRough },
    };
    if (includeNormal && cachedNormal) {
      res[`${skill.id}:normal`] = { kind: 'bitmap', bitmap: cachedNormal };
    }
    return res;
  }
  cachedMap?.close();
  cachedNormal?.close();
  cachedRough?.close();

  const base = 256;
  const scale = size / base;
  const { canvas: colorCanvas, ctx } = getOffscreen2D(size, size);
  const { canvas: roughCanvas, ctx: rctx } = getOffscreen2D(size, size);
  const heightSurface = includeNormal ? getOffscreen2D(size, size) : null;
  const bctx = heightSurface?.ctx ?? null;

  ctx.scale(scale, scale);
  rctx.scale(scale, scale);
  bctx?.scale(scale, scale);

  const isDark = theme === 'dark';

  ctx.fillStyle = isDark ? '#1A2440' : '#EFE4CA';
  ctx.fillRect(0, 0, base, base);

  ctx.strokeStyle = isDark ? 'rgba(228, 199, 116, 0.08)' : 'rgba(130, 96, 20, 0.1)';
  ctx.lineWidth = 1.3;
  for (let v = 0; v < 3; v++) {
    ctx.beginPath();
    const y0 = 38 + v * 74;
    ctx.moveTo(0, y0);
    ctx.bezierCurveTo(85, y0 - 16, 170, y0 + 18, base, y0 - 6);
    ctx.stroke();
  }

  const edgeShade = ctx.createRadialGradient(
    base / 2,
    base / 2,
    base * 0.25,
    base / 2,
    base / 2,
    base * 0.72
  );
  edgeShade.addColorStop(0, 'rgba(0,0,0,0)');
  edgeShade.addColorStop(1, isDark ? 'rgba(6, 10, 20, 0.34)' : 'rgba(120, 100, 62, 0.14)');
  ctx.fillStyle = edgeShade;
  ctx.fillRect(0, 0, base, base);

  if (bctx) {
    bctx.fillStyle = '#969696';
    bctx.fillRect(0, 0, base, base);
  }
  rctx.fillStyle = '#6A6A6A';
  rctx.fillRect(0, 0, base, base);

  const gold = isDark ? 'rgba(228, 199, 116, 0.56)' : 'rgba(122, 88, 16, 0.76)';
  const ink = isDark ? '#F5EEDD' : '#140F09';
  const muted = isDark ? '#BDB3A0' : '#3E3323';
  const layerCol = LAYER_COLORS[skill.layer];

  ctx.strokeStyle = gold;
  ctx.lineWidth = 2.5;
  strokeRoundedRect(ctx, 12, 12, base - 24, base - 24, 24);
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.4;
  strokeRoundedRect(ctx, 19, 19, base - 38, base - 38, 18);
  ctx.globalAlpha = 1;

  if (bctx) {
    bctx.strokeStyle = '#323232';
    bctx.lineWidth = 3.2;
    strokeRoundedRect(bctx, 12, 12, base - 24, base - 24, 24);
    bctx.lineWidth = 1.5;
    strokeRoundedRect(bctx, 19, 19, base - 38, base - 38, 18);
  }

  rctx.strokeStyle = '#404040';
  rctx.lineWidth = 3.2;
  strokeRoundedRect(rctx, 12, 12, base - 24, base - 24, 24);

  ctx.font = '700 16px "Fraunces", Georgia, serif';
  ctx.fillStyle = layerCol;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(skill.roman, 29, 36);

  if (bctx) {
    bctx.font = ctx.font;
    bctx.fillStyle = '#303030';
    bctx.textAlign = 'left';
    bctx.textBaseline = 'middle';
    bctx.fillText(skill.roman, 29, 36);
  }

  ctx.font = '600 17px "JetBrains Mono", monospace';
  ctx.fillStyle = muted;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(skill.keyHint, base - 29, 36);

  if (bctx) {
    bctx.font = ctx.font;
    bctx.fillStyle = '#383838';
    bctx.textAlign = 'right';
    bctx.textBaseline = 'middle';
    bctx.fillText(skill.keyHint, base - 29, 36);
  }

  ctx.strokeStyle = isDark ? 'rgba(228, 199, 116, 0.28)' : 'rgba(130, 96, 20, 0.3)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(30, 54);
  ctx.lineTo(base / 2 - 10, 54);
  ctx.moveTo(base / 2 + 10, 54);
  ctx.lineTo(base - 30, 54);
  ctx.stroke();

  if (bctx) {
    bctx.strokeStyle = '#4A4A4A';
    bctx.lineWidth = 1.4;
    bctx.beginPath();
    bctx.moveTo(30, 54);
    bctx.lineTo(base / 2 - 10, 54);
    bctx.moveTo(base / 2 + 10, 54);
    bctx.lineTo(base - 30, 54);
    bctx.stroke();
  }

  ctx.fillStyle = layerCol;
  ctx.beginPath();
  ctx.moveTo(base / 2, 49);
  ctx.lineTo(base / 2 + 5, 54);
  ctx.lineTo(base / 2, 59);
  ctx.lineTo(base / 2 - 5, 54);
  ctx.closePath();
  ctx.fill();

  if (bctx) {
    bctx.fillStyle = '#D8D8D8';
    bctx.beginPath();
    bctx.moveTo(base / 2, 49);
    bctx.lineTo(base / 2 + 5, 54);
    bctx.lineTo(base / 2, 59);
    bctx.lineTo(base / 2 - 5, 54);
    bctx.closePath();
    bctx.fill();
  }

  let fontSize = 43;
  ctx.font = `700 ${fontSize}px "Fraunces", Georgia, serif`;
  while (ctx.measureText(skill.code).width > 190 && fontSize > 22) {
    fontSize -= 2;
    ctx.font = `700 ${fontSize}px "Fraunces", Georgia, serif`;
  }

  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(skill.code, base / 2, base / 2 + 6);

  if (bctx) {
    bctx.font = ctx.font;
    bctx.fillStyle = '#222222';
    bctx.textAlign = 'center';
    bctx.textBaseline = 'middle';
    bctx.fillText(skill.code, base / 2, base / 2 + 6);
  }

  rctx.font = ctx.font;
  rctx.fillStyle = '#C8C8C8';
  rctx.textAlign = 'center';
  rctx.textBaseline = 'middle';
  rctx.fillText(skill.code, base / 2, base / 2 + 6);

  ctx.font = 'italic 500 15px "Fraunces", Georgia, serif';
  ctx.fillStyle = isDark ? 'rgba(228, 199, 116, 0.72)' : 'rgba(130, 96, 20, 0.82)';
  ctx.fillText(skill.latin, base / 2, base - 36);

  if (bctx) {
    bctx.font = ctx.font;
    bctx.fillStyle = '#383838';
    bctx.fillText(skill.latin, base / 2, base - 36);
  }

  const rivets: [number, number][] = [
    [30, base - 32],
    [base - 30, base - 32],
  ];
  rivets.forEach(([rx, ry]) => {
    ctx.fillStyle = isDark ? '#C8A446' : '#96721B';
    ctx.beginPath();
    ctx.arc(rx, ry, 2.3, 0, Math.PI * 2);
    ctx.fill();

    if (bctx) {
      bctx.fillStyle = '#D6D6D6';
      bctx.beginPath();
      bctx.arc(rx, ry, 2.3, 0, Math.PI * 2);
      bctx.fill();
    }

    rctx.fillStyle = '#383838';
    rctx.beginPath();
    rctx.arc(rx, ry, 2.3, 0, Math.PI * 2);
    rctx.fill();
  });

  const [map, rough] = await Promise.all([
    canvasToTransferredMap(`${prefix}/map`, colorCanvas),
    canvasToTransferredMap(`${prefix}/rough`, roughCanvas),
  ]);

  const out: Record<string, TransferredMap> = {
    [`${skill.id}:map`]: map,
    [`${skill.id}:rough`]: rough,
  };

  if (includeNormal && bctx) {
    const hData = bctx.getImageData(0, 0, size, size).data;
    const normalRgba = heightRgbaToNormalRgba(hData, size, size, 3.0, false);
    out[`${skill.id}:normal`] = await rgbaToTransferredMap(
      `${prefix}/normal`,
      normalRgba,
      size,
      size
    );
  }

  return out;
}

async function generateTesseraBatch(
  theme: 'dark' | 'light',
  size: number,
  includeNormal: boolean,
  skills: TesseraGlyphSpec[]
): Promise<Record<string, TransferredMap>> {
  if (!hasOffscreenCanvas() || !fontsLoaded) {
    throw new Error('OffscreenCanvas or worker fonts unavailable for tessera batch');
  }

  const payload: Record<string, TransferredMap> = {};
  for (const skill of skills) {
    const single = await generateSingleTessera(skill, theme, size, includeNormal);
    Object.assign(payload, single);
  }
  return payload;
}

async function generateArchitrave(
  theme: 'dark' | 'light',
  width: number,
  height: number
): Promise<Record<string, TransferredMap>> {
  if (!hasOffscreenCanvas() || !fontsLoaded) {
    throw new Error('OffscreenCanvas or worker fonts unavailable for architrave');
  }

  const prefix = `architrave/${theme}/${width}x${height}`;
  const [cachedMap, cachedBump] = await Promise.all([
    readCachedBitmap(`${prefix}/map`),
    readCachedBitmap(`${prefix}/bump`),
  ]);

  if (cachedMap && cachedBump) {
    return {
      map: { kind: 'bitmap', bitmap: cachedMap },
      bumpMap: { kind: 'bitmap', bitmap: cachedBump },
    };
  }
  cachedMap?.close();
  cachedBump?.close();

  const sx = width / 512;
  const sy = height / 64;
  const { canvas: colorCanvas, ctx } = getOffscreen2D(width, height);
  const { canvas: bumpCanvas, ctx: bctx } = getOffscreen2D(width, height);
  ctx.scale(sx, sy);
  bctx.scale(sx, sy);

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

  const [map, bumpMap] = await Promise.all([
    canvasToTransferredMap(`${prefix}/map`, colorCanvas),
    canvasToTransferredMap(`${prefix}/bump`, bumpCanvas),
  ]);

  return { map, bumpMap };
}

async function generateBackdrop(
  theme: 'dark' | 'light',
  size: number
): Promise<Record<string, TransferredMap>> {
  if (!hasOffscreenCanvas()) {
    throw new Error('OffscreenCanvas unavailable for backdrop');
  }

  const prefix = `backdrop/${theme}/${size}`;
  const [cachedFloor, cachedRose] = await Promise.all([
    readCachedBitmap(`${prefix}/floor`),
    readCachedBitmap(`${prefix}/rose`),
  ]);

  if (cachedFloor && cachedRose) {
    return {
      floor: { kind: 'bitmap', bitmap: cachedFloor },
      rose: { kind: 'bitmap', bitmap: cachedRose },
    };
  }
  cachedFloor?.close();
  cachedRose?.close();

  const scale = size / 512;
  const c = 256;
  const isDark = theme === 'dark';

  // 1. Basilica Opus Sectile Floor
  const { canvas: floorCanvas, ctx: fctx } = getOffscreen2D(size, size);
  fctx.scale(scale, scale);
  fctx.clearRect(0, 0, 512, 512);

  const bands = [
    { r0: 14, r1: 68, col: isDark ? '#1A2442' : '#E7DBBE' },
    { r0: 68, r1: 138, col: isDark ? '#151E37' : '#EFE5CC' },
    { r0: 138, r1: 214, col: isDark ? '#18223C' : '#E8DCBF' },
  ];

  bands.forEach((b, bIdx) => {
    const sectors = bIdx === 0 ? 8 : 16;
    const step = (Math.PI * 2) / sectors;
    for (let i = 0; i < sectors; i++) {
      const a0 = i * step;
      const a1 = (i + 1) * step;
      fctx.beginPath();
      fctx.arc(c, c, b.r1, a0, a1);
      fctx.arc(c, c, b.r0, a1, a0, true);
      fctx.closePath();
      fctx.fillStyle = i % 2 === 0 ? b.col : isDark ? '#131B30' : '#F3EAD5';
      fctx.fill();
      fctx.strokeStyle = isDark ? 'rgba(200, 164, 70, 0.06)' : 'rgba(150, 114, 27, 0.07)';
      fctx.lineWidth = 1;
      fctx.stroke();
    }
  });

  const brass = isDark ? 'rgba(216, 184, 90, 0.18)' : 'rgba(150, 114, 27, 0.16)';
  [68, 138, 214].forEach((r) => {
    fctx.strokeStyle = brass;
    fctx.lineWidth = 2;
    fctx.beginPath();
    fctx.arc(c, c, r, 0, Math.PI * 2);
    fctx.stroke();
  });

  fctx.save();
  fctx.globalCompositeOperation = 'destination-in';
  const fade = fctx.createRadialGradient(c, c, 512 * 0.24, c, c, c - 4);
  fade.addColorStop(0, 'rgba(255, 255, 255, 0.94)');
  fade.addColorStop(0.65, 'rgba(255, 255, 255, 0.65)');
  fade.addColorStop(1, 'rgba(255, 255, 255, 0)');
  fctx.fillStyle = fade;
  fctx.fillRect(0, 0, 512, 512);
  fctx.restore();

  // 2. Soft Stained-Glass Rose Window
  const { canvas: roseCanvas, ctx: rctx } = getOffscreen2D(size, size);
  rctx.scale(scale, scale);
  rctx.clearRect(0, 0, 512, 512);

  const bloom = rctx.createRadialGradient(c, c, 24, c, c, 252);
  if (isDark) {
    bloom.addColorStop(0, 'rgba(228, 199, 116, 0.36)');
    bloom.addColorStop(0.5, 'rgba(90, 134, 178, 0.24)');
    bloom.addColorStop(0.84, 'rgba(154, 61, 67, 0.14)');
    bloom.addColorStop(1, 'rgba(17, 23, 39, 0)');
  } else {
    bloom.addColorStop(0, 'rgba(200, 164, 70, 0.28)');
    bloom.addColorStop(0.5, 'rgba(59, 111, 153, 0.18)');
    bloom.addColorStop(0.84, 'rgba(154, 61, 67, 0.12)');
    bloom.addColorStop(1, 'rgba(246, 240, 226, 0)');
  }
  rctx.fillStyle = bloom;
  rctx.beginPath();
  rctx.arc(c, c, 252, 0, Math.PI * 2);
  rctx.fill();

  const petalTones: [string, string][] = [
    ['#4E88B8', '#2C567A'],
    ['#DFBB62', '#A6832C'],
    ['#B65056', '#7A2C32'],
  ];
  const petalAlpha = isDark ? 0.42 : 0.32;
  const count = 12;
  const slice = (Math.PI * 2) / count;

  for (let i = 0; i < count; i++) {
    const a0 = i * slice - slice * 0.44;
    const a1 = i * slice + slice * 0.44;
    const am = i * slice;
    const tonePair = petalTones[i % petalTones.length] ?? ['#4E88B8', '#2C567A'];
    const [lightHex, deepHex] = tonePair;

    const gx0 = c + Math.cos(am) * 76;
    const gy0 = c + Math.sin(am) * 76;
    const gx1 = c + Math.cos(am) * 204;
    const gy1 = c + Math.sin(am) * 204;
    const cellGrad = rctx.createLinearGradient(gx0, gy0, gx1, gy1);
    cellGrad.addColorStop(0, lightHex);
    cellGrad.addColorStop(1, deepHex);

    rctx.save();
    rctx.globalAlpha = petalAlpha;
    rctx.fillStyle = cellGrad;
    rctx.beginPath();
    rctx.moveTo(c + Math.cos(a0) * 68, c + Math.sin(a0) * 68);
    rctx.arc(c, c, 206, a0, a1);
    rctx.arc(c, c, 68, a1, a0, true);
    rctx.closePath();
    rctx.fill();
    rctx.restore();
  }

  const lead = isDark ? 'rgba(14, 20, 36, 0.90)' : 'rgba(84, 72, 54, 0.68)';
  const silverEdge = isDark ? 'rgba(228, 199, 116, 0.24)' : 'rgba(255, 250, 236, 0.35)';
  const goldLead = isDark ? 'rgba(228, 199, 116, 0.45)' : 'rgba(150, 114, 27, 0.45)';

  for (let i = 0; i < count; i++) {
    const a = i * slice;
    const am = (i + 0.5) * slice;
    const px = c + Math.cos(a) * 198;
    const py = c + Math.sin(a) * 198;

    rctx.beginPath();
    rctx.arc(px, py, 22, a - Math.PI * 0.55, a + Math.PI * 0.55);
    rctx.strokeStyle = goldLead;
    rctx.lineWidth = 2;
    rctx.stroke();

    const ex = c + Math.cos(am) * 170;
    const ey = c + Math.sin(am) * 170;
    rctx.beginPath();
    rctx.arc(ex, ey, 10, 0, Math.PI * 2);
    rctx.fillStyle = 'rgba(228, 199, 116, 0.24)';
    rctx.fill();
    rctx.strokeStyle = lead;
    rctx.lineWidth = 2.2;
    rctx.stroke();

    rctx.beginPath();
    rctx.moveTo(c + Math.cos(a) * 46, c + Math.sin(a) * 46);
    rctx.lineTo(c + Math.cos(a) * 222, c + Math.sin(a) * 222);
    rctx.strokeStyle = lead;
    rctx.lineWidth = 4.4;
    rctx.stroke();

    rctx.beginPath();
    rctx.moveTo(c + Math.cos(a) * 48, c + Math.sin(a) * 48);
    rctx.lineTo(c + Math.cos(a) * 220, c + Math.sin(a) * 220);
    rctx.strokeStyle = silverEdge;
    rctx.lineWidth = 1;
    rctx.stroke();
  }

  [72, 136, 198, 224].forEach((r, idx) => {
    rctx.beginPath();
    rctx.arc(c, c, r, 0, Math.PI * 2);
    rctx.strokeStyle = idx % 2 === 0 ? goldLead : lead;
    rctx.lineWidth = idx === 3 ? 6 : 3;
    rctx.stroke();
  });

  rctx.fillStyle = isDark ? 'rgba(228, 199, 116, 0.36)' : 'rgba(200, 164, 70, 0.28)';
  rctx.beginPath();
  rctx.arc(c, c, 44, 0, Math.PI * 2);
  rctx.fill();

  rctx.font = '600 42px "Fraunces", Georgia, serif';
  rctx.fillStyle = isDark ? 'rgba(241, 233, 216, 0.88)' : 'rgba(50, 43, 32, 0.72)';
  rctx.textAlign = 'center';
  rctx.textBaseline = 'middle';
  rctx.fillText('☧', c, c + 3);

  const [floor, rose] = await Promise.all([
    canvasToTransferredMap(`${prefix}/floor`, floorCanvas),
    canvasToTransferredMap(`${prefix}/rose`, roseCanvas),
  ]);

  return { floor, rose };
}

async function handleMessage(msg: WorkerRequest): Promise<void> {
  try {
    switch (msg.type) {
      case 'INIT_FONTS': {
        const fontsOk = await loadWorkerFonts(msg.fontUrls);
        workerSelf.postMessage({
          id: msg.id,
          ok: true,
          payload: {},
          offscreenSupported: hasOffscreenCanvas(),
          fontsSupported: fontsOk,
        });
        return;
      }
      case 'GEN_MARBLE': {
        const payload = await generateMarble(msg.theme, msg.size, msg.octaves);
        workerSelf.postMessage({ id: msg.id, ok: true, payload }, collectTransferables(payload));
        return;
      }
      case 'GEN_BRONZE': {
        const payload = await generateBronze(msg.size, msg.octaves);
        workerSelf.postMessage({ id: msg.id, ok: true, payload }, collectTransferables(payload));
        return;
      }
      case 'GEN_WAX_SEAL': {
        const payload = await generateWaxSeal(msg.size);
        workerSelf.postMessage({ id: msg.id, ok: true, payload }, collectTransferables(payload));
        return;
      }
      case 'GEN_TESSERA_BATCH': {
        const payload = await generateTesseraBatch(
          msg.theme,
          msg.size,
          msg.includeNormal,
          msg.skills
        );
        workerSelf.postMessage({ id: msg.id, ok: true, payload }, collectTransferables(payload));
        return;
      }
      case 'GEN_ARCHITRAVE': {
        const payload = await generateArchitrave(msg.theme, msg.width, msg.height);
        workerSelf.postMessage({ id: msg.id, ok: true, payload }, collectTransferables(payload));
        return;
      }
      case 'GEN_BACKDROP': {
        const payload = await generateBackdrop(msg.theme, msg.size);
        workerSelf.postMessage({ id: msg.id, ok: true, payload }, collectTransferables(payload));
        return;
      }
    }
  } catch (err) {
    workerSelf.postMessage({
      id: msg.id,
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

workerSelf.onmessage = (ev: MessageEvent<WorkerRequest>) => {
  void handleMessage(ev.data);
};
