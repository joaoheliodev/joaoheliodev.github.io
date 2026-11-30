import { CanvasTexture, SRGBColorSpace, type Texture } from 'three';
import type { ThemeMode } from '../../data/codexData';
import { sanctuaryTextureStore } from '../textureCache';
import {
  closeTransferredPayload,
  configureSoftAtmosphericTexture,
  configureSurfaceTexture,
  createSolidPlaceholderTexture,
  transferredMapToTexture,
} from '../textureConfig';
import { requestWorkerTextures, type JobPriority } from '../workerClient';

function get2DContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('2D context unavailable');
  }
  return ctx;
}

/* --------------------------------------------------------------------------
   Soft Atmospheric Gradients (generateMipmaps = false, LinearFilter — O2-09)
   -------------------------------------------------------------------------- */

export function createCathedralGlowTexture(theme: ThemeMode): Texture {
  const cached = sanctuaryTextureStore.getSingleTexture(theme, 'glow');
  if (cached) return cached;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = get2DContext(canvas);
  const half = size / 2;

  const grad = ctx.createRadialGradient(half, half, 8, half, half, half);
  if (theme === 'dark') {
    grad.addColorStop(0, 'rgba(228, 199, 116, 0.24)');
    grad.addColorStop(0.45, 'rgba(200, 164, 70, 0.09)');
    grad.addColorStop(1, 'rgba(17, 23, 39, 0)');
  } else {
    grad.addColorStop(0, 'rgba(150, 114, 27, 0.16)');
    grad.addColorStop(0.45, 'rgba(200, 164, 70, 0.07)');
    grad.addColorStop(1, 'rgba(246, 240, 226, 0)');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  configureSoftAtmosphericTexture(tex);
  sanctuaryTextureStore.setSingleTexture(theme, 'glow', tex);
  return tex;
}

export function createCandleWaxTexture(theme: ThemeMode): Texture {
  const cached = sanctuaryTextureStore.getSingleTexture(theme, 'candleWax');
  if (cached) return cached;

  const w = 128;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = get2DContext(canvas);

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#FFD488');
  grad.addColorStop(0.24, '#F5BD6A');
  grad.addColorStop(0.5, theme === 'dark' ? '#EFE2C8' : '#FAF2E1');
  grad.addColorStop(1, theme === 'dark' ? '#CFC1A1' : '#DFD2B3');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(255, 245, 224, 0.34)';
  for (let i = 0; i < 6; i++) {
    const x = 14 + i * 20;
    const len = 34 + ((i * 31) % 52);
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, 6);
    ctx.lineTo(x + (i % 2 === 0 ? 1.5 : -1.5), len);
    ctx.stroke();
  }

  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  configureSurfaceTexture(tex);
  sanctuaryTextureStore.setSingleTexture(theme, 'candleWax', tex);
  return tex;
}

export function createCandleHaloTexture(): Texture {
  const existing = sanctuaryTextureStore.getSingleTexture('shared', 'candleHalo');
  if (existing) return existing;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = get2DContext(canvas);
  const half = size / 2;

  const grad = ctx.createRadialGradient(half, half, 2, half, half, half - 2);
  grad.addColorStop(0, 'rgba(255, 238, 186, 0.92)');
  grad.addColorStop(0.28, 'rgba(255, 192, 98, 0.45)');
  grad.addColorStop(0.62, 'rgba(255, 152, 62, 0.12)');
  grad.addColorStop(1, 'rgba(255, 140, 48, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  configureSoftAtmosphericTexture(tex);
  sanctuaryTextureStore.setSingleTexture('shared', 'candleHalo', tex);
  return tex;
}

export function createIncenseWispTexture(): Texture {
  const existing = sanctuaryTextureStore.getSingleTexture('shared', 'incenseWisp');
  if (existing) return existing;

  const w = 64;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = get2DContext(canvas);

  ctx.clearRect(0, 0, w, h);

  const grad = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w * 0.48);
  grad.addColorStop(0, 'rgba(244, 226, 186, 0.55)');
  grad.addColorStop(0.45, 'rgba(218, 196, 152, 0.22)');
  grad.addColorStop(1, 'rgba(218, 196, 152, 0)');

  ctx.save();
  ctx.scale(0.62, 1.35);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(w / (2 * 0.62), h / (2 * 1.35), w * 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  configureSoftAtmosphericTexture(tex);
  sanctuaryTextureStore.setSingleTexture('shared', 'incenseWisp', tex);
  return tex;
}

export function createScrollParchmentTexture(theme: ThemeMode): Texture {
  const cached = sanctuaryTextureStore.getSingleTexture(theme, 'scrollParchment');
  if (cached) return cached;

  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = get2DContext(canvas);

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  if (theme === 'dark') {
    grad.addColorStop(0, '#CAB894');
    grad.addColorStop(0.45, '#E4D6B8');
    grad.addColorStop(1, '#B4A17D');
  } else {
    grad.addColorStop(0, '#DFCFAF');
    grad.addColorStop(0.45, '#F5EBDA');
    grad.addColorStop(1, '#CBB996');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(92, 68, 36, 0.24)';
  ctx.lineWidth = 1;
  for (let x = 24; x < w - 24; x += 14) {
    if (Math.abs(x - w / 2) < 18) continue;
    ctx.beginPath();
    ctx.moveTo(x, 16);
    ctx.lineTo(x, h - 16);
    ctx.stroke();
  }

  ctx.fillStyle = '#8F2627';
  ctx.fillRect(w / 2 - 9, 0, 18, h);
  ctx.fillStyle = '#C8A446';
  ctx.fillRect(w / 2 - 11, 0, 2, h);
  ctx.fillRect(w / 2 + 9, 0, 2, h);

  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  configureSurfaceTexture(tex);
  sanctuaryTextureStore.setSingleTexture(theme, 'scrollParchment', tex);
  return tex;
}

export function createContactShadowTexture(): Texture {
  const existing = sanctuaryTextureStore.getSingleTexture('shared', 'contactShadow');
  if (existing) return existing;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = get2DContext(canvas);
  const half = size / 2;

  const grad = ctx.createRadialGradient(half, half, size * 0.14, half, half, half - 4);
  grad.addColorStop(0, 'rgba(5, 8, 16, 0.56)');
  grad.addColorStop(0.55, 'rgba(5, 8, 16, 0.28)');
  grad.addColorStop(1, 'rgba(5, 8, 16, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  configureSoftAtmosphericTexture(tex);
  sanctuaryTextureStore.setSingleTexture('shared', 'contactShadow', tex);
  return tex;
}

export function createLightShaftTexture(theme: ThemeMode): Texture {
  const cached = sanctuaryTextureStore.getSingleTexture(theme, 'lightShaft');
  if (cached) return cached;

  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = get2DContext(canvas);

  const vert = ctx.createLinearGradient(0, 0, 0, h);
  if (theme === 'dark') {
    vert.addColorStop(0, 'rgba(255, 222, 160, 0)');
    vert.addColorStop(0.18, 'rgba(255, 222, 160, 0.52)');
    vert.addColorStop(0.7, 'rgba(228, 199, 116, 0.18)');
    vert.addColorStop(1, 'rgba(228, 199, 116, 0)');
  } else {
    vert.addColorStop(0, 'rgba(255, 238, 192, 0)');
    vert.addColorStop(0.2, 'rgba(255, 238, 192, 0.42)');
    vert.addColorStop(0.75, 'rgba(240, 212, 146, 0.14)');
    vert.addColorStop(1, 'rgba(240, 212, 146, 0)');
  }
  ctx.fillStyle = vert;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.globalCompositeOperation = 'destination-in';
  const horiz = ctx.createLinearGradient(0, 0, w, 0);
  horiz.addColorStop(0, 'rgba(255, 255, 255, 0)');
  horiz.addColorStop(0.28, 'rgba(255, 255, 255, 0.85)');
  horiz.addColorStop(0.5, 'rgba(255, 255, 255, 1)');
  horiz.addColorStop(0.72, 'rgba(255, 255, 255, 0.85)');
  horiz.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = horiz;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();

  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  configureSoftAtmosphericTexture(tex);
  sanctuaryTextureStore.setSingleTexture(theme, 'lightShaft', tex);
  return tex;
}

/* --------------------------------------------------------------------------
   Worker-Backed Opus Sectile Floor & Stained-Glass Rose Window (with Fallback)
   -------------------------------------------------------------------------- */

function buildFloorFallbackOnMainThread(theme: ThemeMode): Texture {
  const size = sanctuaryTextureStore.getQuality().backdropSize;
  const scale = size / 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = get2DContext(canvas);
  ctx.scale(scale, scale);

  const c = 256;
  const isDark = theme === 'dark';
  ctx.clearRect(0, 0, 512, 512);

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
      ctx.beginPath();
      ctx.arc(c, c, b.r1, a0, a1);
      ctx.arc(c, c, b.r0, a1, a0, true);
      ctx.closePath();
      ctx.fillStyle = i % 2 === 0 ? b.col : isDark ? '#131B30' : '#F3EAD5';
      ctx.fill();
      ctx.strokeStyle = isDark ? 'rgba(200, 164, 70, 0.06)' : 'rgba(150, 114, 27, 0.07)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  });

  const brass = isDark ? 'rgba(216, 184, 90, 0.18)' : 'rgba(150, 114, 27, 0.16)';
  [68, 138, 214].forEach((r) => {
    ctx.strokeStyle = brass;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(c, c, r, 0, Math.PI * 2);
    ctx.stroke();
  });

  ctx.save();
  ctx.globalCompositeOperation = 'destination-in';
  const fade = ctx.createRadialGradient(c, c, 512 * 0.24, c, c, c - 4);
  fade.addColorStop(0, 'rgba(255, 255, 255, 0.94)');
  fade.addColorStop(0.65, 'rgba(255, 255, 255, 0.65)');
  fade.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 512, 512);
  ctx.restore();

  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  configureSurfaceTexture(tex);
  return tex;
}

function buildRoseFallbackOnMainThread(theme: ThemeMode): Texture {
  const size = sanctuaryTextureStore.getQuality().backdropSize;
  const scale = size / 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = get2DContext(canvas);
  ctx.scale(scale, scale);

  const c = 256;
  ctx.clearRect(0, 0, 512, 512);

  const bloom = ctx.createRadialGradient(c, c, 24, c, c, 252);
  if (theme === 'dark') {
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
  ctx.fillStyle = bloom;
  ctx.beginPath();
  ctx.arc(c, c, 252, 0, Math.PI * 2);
  ctx.fill();

  const petalTones: [string, string][] = [
    ['#4E88B8', '#2C567A'],
    ['#DFBB62', '#A6832C'],
    ['#B65056', '#7A2C32'],
  ];
  const petalAlpha = theme === 'dark' ? 0.42 : 0.32;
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
    const cellGrad = ctx.createLinearGradient(gx0, gy0, gx1, gy1);
    cellGrad.addColorStop(0, lightHex);
    cellGrad.addColorStop(1, deepHex);

    ctx.save();
    ctx.globalAlpha = petalAlpha;
    ctx.fillStyle = cellGrad;
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(a0) * 68, c + Math.sin(a0) * 68);
    ctx.arc(c, c, 206, a0, a1);
    ctx.arc(c, c, 68, a1, a0, true);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  const lead = theme === 'dark' ? 'rgba(14, 20, 36, 0.90)' : 'rgba(84, 72, 54, 0.68)';
  const silverEdge = theme === 'dark' ? 'rgba(228, 199, 116, 0.24)' : 'rgba(255, 250, 236, 0.35)';
  const goldLead = theme === 'dark' ? 'rgba(228, 199, 116, 0.45)' : 'rgba(150, 114, 27, 0.45)';

  for (let i = 0; i < count; i++) {
    const a = i * slice;
    const am = (i + 0.5) * slice;
    const px = c + Math.cos(a) * 198;
    const py = c + Math.sin(a) * 198;

    ctx.beginPath();
    ctx.arc(px, py, 22, a - Math.PI * 0.55, a + Math.PI * 0.55);
    ctx.strokeStyle = goldLead;
    ctx.lineWidth = 2;
    ctx.stroke();

    const ex = c + Math.cos(am) * 170;
    const ey = c + Math.sin(am) * 170;
    ctx.beginPath();
    ctx.arc(ex, ey, 10, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(228, 199, 116, 0.24)';
    ctx.fill();
    ctx.strokeStyle = lead;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(c + Math.cos(a) * 46, c + Math.sin(a) * 46);
    ctx.lineTo(c + Math.cos(a) * 222, c + Math.sin(a) * 222);
    ctx.strokeStyle = lead;
    ctx.lineWidth = 4.4;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(c + Math.cos(a) * 48, c + Math.sin(a) * 48);
    ctx.lineTo(c + Math.cos(a) * 220, c + Math.sin(a) * 220);
    ctx.strokeStyle = silverEdge;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  [72, 136, 198, 224].forEach((r, idx) => {
    ctx.beginPath();
    ctx.arc(c, c, r, 0, Math.PI * 2);
    ctx.strokeStyle = idx % 2 === 0 ? goldLead : lead;
    ctx.lineWidth = idx === 3 ? 6 : 3;
    ctx.stroke();
  });

  ctx.fillStyle = theme === 'dark' ? 'rgba(228, 199, 116, 0.36)' : 'rgba(200, 164, 70, 0.28)';
  ctx.beginPath();
  ctx.arc(c, c, 44, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = '600 42px "Fraunces", Georgia, serif';
  ctx.fillStyle = theme === 'dark' ? 'rgba(241, 233, 216, 0.88)' : 'rgba(50, 43, 32, 0.72)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('☧', c, c + 3);

  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  configureSurfaceTexture(tex);
  return tex;
}

export function requestBackdropFromWorker(
  theme: ThemeMode,
  priority: JobPriority = 'high'
): void {
  const jobKey = `${theme}:backdrop`;
  if (!sanctuaryTextureStore.markInFlight(jobKey)) return;

  const quality = sanctuaryTextureStore.getQuality();
  const epoch = sanctuaryTextureStore.getBucketEpoch(theme);

  const { promise } = requestWorkerTextures(
    {
      type: 'GEN_BACKDROP',
      theme,
      size: quality.backdropSize,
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
      const floorItem = payload.floor;
      const roseItem = payload.rose;
      if (!floorItem || !roseItem) {
        closeTransferredPayload(payload);
        throw new Error('Incomplete backdrop payload');
      }
      sanctuaryTextureStore.setSingleTexture(
        theme,
        'basilicaFloor',
        transferredMapToTexture(floorItem, { srgb: true })
      );
      sanctuaryTextureStore.setSingleTexture(
        theme,
        'softRoseWindow',
        transferredMapToTexture(roseItem, { srgb: true })
      );
      sanctuaryTextureStore.markJobReady(jobKey);
    })
    .catch((err: unknown) => {
      sanctuaryTextureStore.clearInFlight(jobKey);
      if (err instanceof Error && err.message === 'Cancelled') return;
      if (!sanctuaryTextureStore.isEpochValid(theme, epoch)) return;
      sanctuaryTextureStore.setSingleTexture(
        theme,
        'basilicaFloor',
        buildFloorFallbackOnMainThread(theme)
      );
      sanctuaryTextureStore.setSingleTexture(
        theme,
        'softRoseWindow',
        buildRoseFallbackOnMainThread(theme)
      );
      sanctuaryTextureStore.markJobReady(jobKey);
    });
}

export function createBasilicaFloorTexture(theme: ThemeMode): Texture {
  const cached = sanctuaryTextureStore.getSingleTexture(theme, 'basilicaFloor');
  if (cached) {
    if (!sanctuaryTextureStore.isJobReady(`${theme}:backdrop`)) {
      requestBackdropFromWorker(theme, 'high');
    }
    return cached;
  }

  const isDark = theme === 'dark';
  const placeholder = createSolidPlaceholderTexture(
    isDark ? 21 : 239,
    isDark ? 30 : 229,
    isDark ? 55 : 204,
    { srgb: true }
  );
  sanctuaryTextureStore.setSingleTexture(theme, 'basilicaFloor', placeholder);
  requestBackdropFromWorker(theme, 'high');
  return placeholder;
}

export function createSoftRoseWindowTexture(theme: ThemeMode): Texture {
  const cached = sanctuaryTextureStore.getSingleTexture(theme, 'softRoseWindow');
  if (cached) {
    if (!sanctuaryTextureStore.isJobReady(`${theme}:backdrop`)) {
      requestBackdropFromWorker(theme, 'high');
    }
    return cached;
  }

  const isDark = theme === 'dark';
  const placeholder = createSolidPlaceholderTexture(
    isDark ? 38 : 232,
    isDark ? 52 : 220,
    isDark ? 82 : 192,
    { srgb: true }
  );
  sanctuaryTextureStore.setSingleTexture(theme, 'softRoseWindow', placeholder);
  requestBackdropFromWorker(theme, 'high');
  return placeholder;
}
