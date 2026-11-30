/* --------------------------------------------------------------------------
   2D / OffscreenCanvas Rounded Path Helpers
   -------------------------------------------------------------------------- */

export type Canvas2DPathContext = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export function traceRoundedRect(
  ctx: Canvas2DPathContext,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

export function strokeRoundedRect(
  ctx: Canvas2DPathContext,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  traceRoundedRect(ctx, x, y, w, h, r);
  ctx.stroke();
}
