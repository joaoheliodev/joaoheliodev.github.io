/* --------------------------------------------------------------------------
   Pure 3x3 Sobel Height-to-Tangent-Space Normal Map Core (Zero Three / Zero DOM)
   -------------------------------------------------------------------------- */

export function heightRgbaToNormalRgba(
  src: Uint8ClampedArray | Uint8Array,
  w: number,
  h: number,
  strength: number,
  repeat = false
): Uint8ClampedArray {
  const dst = new Uint8ClampedArray(w * h * 4);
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

  return dst;
}
