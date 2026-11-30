import { CanvasTexture, RepeatWrapping } from 'three';

/* --------------------------------------------------------------------------
   3x3 Sobel Height-to-Tangent-Space Normal Map Converter
   -------------------------------------------------------------------------- */

export function heightCanvasToNormalTexture(
  heightCanvas: HTMLCanvasElement,
  strength: number,
  repeat = false
): CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const hctx = heightCanvas.getContext('2d');
  if (!hctx) {
    throw new Error('2D context unavailable for height canvas');
  }
  const src = hctx.getImageData(0, 0, w, h).data;

  const normalCanvas = document.createElement('canvas');
  normalCanvas.width = w;
  normalCanvas.height = h;
  const nctx = normalCanvas.getContext('2d');
  if (!nctx) {
    throw new Error('2D context unavailable for normal canvas');
  }
  const out = nctx.createImageData(w, h);
  const dst = out.data;

  // Extract 1-channel normalized float array once to eliminate 8x redundant modulo/index math per pixel
  const heights = new Float32Array(w * h);
  const inv255 = 1 / 255;
  for (let i = 0, p = 0; i < heights.length; i++, p += 4) {
    heights[i] = (src[p] ?? 0) * inv255;
  }

  for (let y = 0; y < h; y++) {
    const ym1 = repeat ? (y === 0 ? h - 1 : y - 1) : y === 0 ? 0 : y - 1;
    const yp1 = repeat ? (y === h - 1 ? 0 : y + 1) : y === h - 1 ? h - 1 : y + 1;
    const rowTop = ym1 * w;
    const rowMid = y * w;
    const rowBot = yp1 * w;

    for (let x = 0; x < w; x++) {
      const xm1 = repeat ? (x === 0 ? w - 1 : x - 1) : x === 0 ? 0 : x - 1;
      const xp1 = repeat ? (x === w - 1 ? 0 : x + 1) : x === w - 1 ? w - 1 : x + 1;

      const tl = heights[rowTop + xm1] ?? 0;
      const t = heights[rowTop + x] ?? 0;
      const tr = heights[rowTop + xp1] ?? 0;
      const l = heights[rowMid + xm1] ?? 0;
      const r = heights[rowMid + xp1] ?? 0;
      const bl = heights[rowBot + xm1] ?? 0;
      const b = heights[rowBot + x] ?? 0;
      const br = heights[rowBot + xp1] ?? 0;

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * 0.25;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * 0.25;

      const nx = -dx * strength;
      const ny = dy * strength;
      const invLen = 1 / Math.sqrt(nx * nx + ny * ny + 1);

      const idx = (rowMid + x) << 2;
      dst[idx] = ((nx * invLen * 0.5 + 0.5) * 255 + 0.5) | 0;
      dst[idx + 1] = ((ny * invLen * 0.5 + 0.5) * 255 + 0.5) | 0;
      dst[idx + 2] = ((invLen * 0.5 + 0.5) * 255 + 0.5) | 0;
      dst[idx + 3] = 255;
    }
  }

  nctx.putImageData(out, 0, 0);

  const tex = new CanvasTexture(normalCanvas);
  if (repeat) {
    tex.wrapS = RepeatWrapping;
    tex.wrapT = RepeatWrapping;
  }
  tex.anisotropy = 4;
  return tex;
}
