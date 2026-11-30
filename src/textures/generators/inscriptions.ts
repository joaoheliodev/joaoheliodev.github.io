import { CanvasTexture, SRGBColorSpace } from 'three';
import type { ThemeMode } from '../../data/codexData';
import { TESSERAE, type TesseraSkill } from '../../data/tesseraeData';
import { strokeRoundedRect } from '../math/canvasShapes';
import { heightCanvasToNormalTexture } from '../math/normalMap';
import { LAYER_COLORS } from '../palette';
import { sanctuaryTextureStore } from '../textureCache';
import {
  closeTransferredPayload,
  configureSurfaceTexture,
  createSolidPlaceholderTexture,
  transferredMapToTexture,
} from '../textureConfig';
import type {
  KeyTesseraTextureSet,
  PersistentCounterPlateEntry,
  PlateTextureSet,
} from '../types';
import { requestWorkerTextures, type JobPriority } from '../workerClient';

function get2DContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('2D context unavailable');
  }
  return ctx;
}

/* --------------------------------------------------------------------------
   Main-Thread Fallbacks (Used Only When Worker OffscreenCanvas/Fonts Fail)
   -------------------------------------------------------------------------- */

function buildTesseraFallbackOnMainThread(
  skill: TesseraSkill,
  theme: ThemeMode
): KeyTesseraTextureSet {
  const quality = sanctuaryTextureStore.getQuality();
  const size = quality.tesseraSize;
  const includeNormal = quality.tesseraNormalMap;
  const base = 256;
  const scale = size / base;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = get2DContext(colorCanvas);
  ctx.scale(scale, scale);

  const heightCanvas = includeNormal ? document.createElement('canvas') : null;
  let bctx: CanvasRenderingContext2D | null = null;
  if (heightCanvas) {
    heightCanvas.width = size;
    heightCanvas.height = size;
    bctx = get2DContext(heightCanvas);
    bctx.scale(scale, scale);
  }

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rctx = get2DContext(roughCanvas);
  rctx.scale(scale, scale);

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

  const map = new CanvasTexture(colorCanvas);
  map.colorSpace = SRGBColorSpace;
  configureSurfaceTexture(map);

  let normalMap: CanvasTexture | null = null;
  if (heightCanvas) {
    normalMap = heightCanvasToNormalTexture(heightCanvas, 3.0, false);
    heightCanvas.width = 0;
    heightCanvas.height = 0;
  }

  const roughnessMap = new CanvasTexture(roughCanvas);
  configureSurfaceTexture(roughnessMap);

  return { map, normalMap, roughnessMap };
}

function buildArchitraveFallbackOnMainThread(theme: ThemeMode): PlateTextureSet {
  const quality = sanctuaryTextureStore.getQuality();
  const width = quality.architraveWidth;
  const height = quality.architraveHeight;
  const sx = width / 512;
  const sy = height / 64;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = get2DContext(canvas);
  ctx.scale(sx, sy);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = width;
  bumpCanvas.height = height;
  const bctx = get2DContext(bumpCanvas);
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

  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  configureSurfaceTexture(map);

  const bumpMap = new CanvasTexture(bumpCanvas);
  configureSurfaceTexture(bumpMap);

  return { map, bumpMap };
}

/* --------------------------------------------------------------------------
   4. Carved Stone Key-Tessera PBR Maps (Batched Worker + Zero :f0 Leak)
   -------------------------------------------------------------------------- */

export function requestTesseraBatchFromWorker(
  theme: ThemeMode,
  skills: TesseraSkill[] = TESSERAE,
  fontsReady = true,
  priority: JobPriority = 'high'
): void {
  const jobKey = `${theme}:tesseraBatch`;
  if (!sanctuaryTextureStore.markInFlight(jobKey)) return;

  const quality = sanctuaryTextureStore.getQuality();
  const epoch = sanctuaryTextureStore.getBucketEpoch(theme);

  const { promise } = requestWorkerTextures(
    {
      type: 'GEN_TESSERA_BATCH',
      theme,
      size: quality.tesseraSize,
      includeNormal: quality.tesseraNormalMap,
      skills: skills.map((s) => ({
        id: s.id,
        roman: s.roman,
        keyHint: s.keyHint,
        code: s.code,
        layer: s.layer,
        latin: s.latin,
      })),
    },
    priority
  );

  void promise
    .then((payload) => {
      if (!sanctuaryTextureStore.isEpochValid(theme, epoch)) {
        closeTransferredPayload(payload);
        sanctuaryTextureStore.clearInFlight(jobKey);
        return;
      }

      for (const skill of skills) {
        const mapItem = payload[`${skill.id}:map`];
        const roughItem = payload[`${skill.id}:rough`];
        const normalItem = payload[`${skill.id}:normal`];
        if (!mapItem || !roughItem) continue;

        sanctuaryTextureStore.setKeyTessera(theme, skill.id, {
          map: transferredMapToTexture(mapItem, { srgb: true }),
          normalMap: normalItem ? transferredMapToTexture(normalItem) : null,
          roughnessMap: transferredMapToTexture(roughItem),
        });
      }
      sanctuaryTextureStore.markJobReady(jobKey);
    })
    .catch((err: unknown) => {
      sanctuaryTextureStore.clearInFlight(jobKey);
      if (err instanceof Error && err.message === 'Cancelled') return;
      if (!sanctuaryTextureStore.isEpochValid(theme, epoch)) return;
      if (!fontsReady) return;
      for (const skill of skills) {
        sanctuaryTextureStore.setKeyTessera(
          theme,
          skill.id,
          buildTesseraFallbackOnMainThread(skill, theme)
        );
      }
      sanctuaryTextureStore.markJobReady(jobKey);
    });
}

export function createKeyTesseraPbrTextures(
  skill: TesseraSkill,
  theme: ThemeMode,
  fontsReady = true
): KeyTesseraTextureSet {
  const existing = sanctuaryTextureStore.getKeyTessera(theme, skill.id);
  if (existing) {
    if (!sanctuaryTextureStore.isJobReady(`${theme}:tesseraBatch`)) {
      requestTesseraBatchFromWorker(theme, TESSERAE, fontsReady, 'high');
    }
    return existing;
  }

  const isDark = theme === 'dark';
  const quality = sanctuaryTextureStore.getQuality();
  const placeholder: KeyTesseraTextureSet = {
    map: createSolidPlaceholderTexture(isDark ? 26 : 239, isDark ? 36 : 228, isDark ? 64 : 202, {
      srgb: true,
    }),
    normalMap: quality.tesseraNormalMap ? createSolidPlaceholderTexture(128, 128, 255) : null,
    roughnessMap: createSolidPlaceholderTexture(106, 106, 106),
  };
  sanctuaryTextureStore.setKeyTessera(theme, skill.id, placeholder);
  requestTesseraBatchFromWorker(theme, TESSERAE, fontsReady, 'high');
  return placeholder;
}

/* --------------------------------------------------------------------------
   5. Persistent Single-Pair CVSTOS Counter Plate & Worker Architrave Plaque
      (O2-06: Redraws in-place with needsUpdate=true — 0 extra textures on click!)
   -------------------------------------------------------------------------- */

function drawCounterPlateCanvases(
  ctx: CanvasRenderingContext2D,
  bctx: CanvasRenderingContext2D,
  clamped: number,
  theme: ThemeMode
): void {
  const w = 256;
  const h = 128;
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
}

export function createCounterPlateTexture(
  count: number,
  theme: ThemeMode,
  fontsReady = true
): PlateTextureSet {
  const clamped = Math.min(999, Math.max(0, count));
  const existing = sanctuaryTextureStore.getCounterPlate(theme);

  if (existing) {
    if (existing.lastCount !== clamped || (!existing.lastFontsReady && fontsReady)) {
      const ctx = get2DContext(existing.colorCanvas);
      const bctx = get2DContext(existing.bumpCanvas);
      drawCounterPlateCanvases(ctx, bctx, clamped, theme);
      existing.lastCount = clamped;
      existing.lastFontsReady = existing.lastFontsReady || fontsReady;
      existing.mapTex.needsUpdate = true;
      existing.bumpTex.needsUpdate = true;
    }
    return existing.set;
  }

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = 256;
  colorCanvas.height = 128;
  const ctx = get2DContext(colorCanvas);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 256;
  bumpCanvas.height = 128;
  const bctx = get2DContext(bumpCanvas);

  drawCounterPlateCanvases(ctx, bctx, clamped, theme);

  const mapTex = new CanvasTexture(colorCanvas);
  mapTex.colorSpace = SRGBColorSpace;
  configureSurfaceTexture(mapTex);

  const bumpTex = new CanvasTexture(bumpCanvas);
  configureSurfaceTexture(bumpTex);

  const set: PlateTextureSet = { map: mapTex, bumpMap: bumpTex };
  const entry: PersistentCounterPlateEntry = {
    set,
    colorCanvas,
    bumpCanvas,
    lastCount: clamped,
    lastFontsReady: fontsReady,
    mapTex,
    bumpTex,
  };
  sanctuaryTextureStore.setCounterPlate(theme, entry);
  return set;
}

export function requestArchitraveFromWorker(
  theme: ThemeMode,
  fontsReady = true,
  priority: JobPriority = 'high'
): void {
  const jobKey = `${theme}:architrave`;
  if (!sanctuaryTextureStore.markInFlight(jobKey)) return;

  const quality = sanctuaryTextureStore.getQuality();
  const epoch = sanctuaryTextureStore.getBucketEpoch(theme);

  const { promise } = requestWorkerTextures(
    {
      type: 'GEN_ARCHITRAVE',
      theme,
      width: quality.architraveWidth,
      height: quality.architraveHeight,
    },
    priority
  );

  void promise
    .then((payload) => {
      if (!sanctuaryTextureStore.isEpochValid(theme, epoch)) {
        closeTransferredPayload(payload);
        sanctuaryTextureStore.clearInFlight(jobKey);
        return;
      }
      const mapItem = payload.map;
      const bumpItem = payload.bumpMap;
      if (!mapItem || !bumpItem) {
        closeTransferredPayload(payload);
        throw new Error('Incomplete architrave payload');
      }
      sanctuaryTextureStore.setArchitrave(theme, {
        map: transferredMapToTexture(mapItem, { srgb: true }),
        bumpMap: transferredMapToTexture(bumpItem),
      });
      sanctuaryTextureStore.markJobReady(jobKey);
    })
    .catch((err: unknown) => {
      sanctuaryTextureStore.clearInFlight(jobKey);
      if (err instanceof Error && err.message === 'Cancelled') return;
      if (!sanctuaryTextureStore.isEpochValid(theme, epoch)) return;
      if (!fontsReady) return;
      sanctuaryTextureStore.setArchitrave(theme, buildArchitraveFallbackOnMainThread(theme));
      sanctuaryTextureStore.markJobReady(jobKey);
    });
}

export function createArchitraveTexture(theme: ThemeMode, fontsReady = true): PlateTextureSet {
  const existing = sanctuaryTextureStore.getArchitrave(theme);
  if (existing) {
    if (!sanctuaryTextureStore.isJobReady(`${theme}:architrave`)) {
      requestArchitraveFromWorker(theme, fontsReady, 'high');
    }
    return existing;
  }

  const isDark = theme === 'dark';
  const placeholder: PlateTextureSet = {
    map: createSolidPlaceholderTexture(isDark ? 18 : 237, isDark ? 26 : 226, isDark ? 46 : 199, {
      srgb: true,
    }),
    bumpMap: createSolidPlaceholderTexture(150, 150, 150),
  };
  sanctuaryTextureStore.setArchitrave(theme, placeholder);
  requestArchitraveFromWorker(theme, fontsReady, 'high');
  return placeholder;
}
