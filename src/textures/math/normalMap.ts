import { CanvasTexture, RepeatWrapping } from 'three';
import { configureSurfaceTexture } from '../textureConfig';
import { heightRgbaToNormalRgba } from './sobelCore';

/* --------------------------------------------------------------------------
   Main-Thread Fallback 3x3 Sobel Height-to-Tangent-Space Normal Map Converter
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
  const normalRgba = heightRgbaToNormalRgba(src, w, h, strength, repeat);

  const normalCanvas = document.createElement('canvas');
  normalCanvas.width = w;
  normalCanvas.height = h;
  const nctx = normalCanvas.getContext('2d');
  if (!nctx) {
    throw new Error('2D context unavailable for normal canvas');
  }
  const out = nctx.createImageData(w, h);
  out.data.set(normalRgba);
  nctx.putImageData(out, 0, 0);

  const tex = new CanvasTexture(normalCanvas);
  if (repeat) {
    tex.wrapS = RepeatWrapping;
    tex.wrapT = RepeatWrapping;
  }
  configureSurfaceTexture(tex);
  return tex;
}
