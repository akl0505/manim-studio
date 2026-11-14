export const DEFAULT_MANIM_FRAME_WIDTH = 14.222222;
export const DEFAULT_MANIM_FRAME_HEIGHT = 8.0;

export interface ViewportTransform {
  canvasWidthPx: number;
  canvasHeightPx: number;
  frameWidth: number;
  frameHeight: number;
  zoom: number;
  panX: number; // Offset in pixels
  panY: number; // Offset in pixels
}

/**
 * Converts Manim coordinates (x in [-7.11, 7.11], y in [-4, 4], +Y up)
 * to canvas pixel coordinates (origin top-left, +Y down).
 */
export function manimToScreen(
  manimX: number,
  manimY: number,
  viewport: ViewportTransform
): { x: number; y: number; pixelsPerUnit: number } {
  const baseScaleX = viewport.canvasWidthPx / viewport.frameWidth;
  const baseScaleY = viewport.canvasHeightPx / viewport.frameHeight;
  const pixelsPerUnit = Math.min(baseScaleX, baseScaleY) * viewport.zoom;

  const centerX = viewport.canvasWidthPx / 2 + viewport.panX;
  const centerY = viewport.canvasHeightPx / 2 + viewport.panY;

  return {
    x: centerX + manimX * pixelsPerUnit,
    y: centerY - manimY * pixelsPerUnit,
    pixelsPerUnit,
  };
}

/**
 * Converts canvas pixel coordinates (origin top-left, +Y down)
 * to Manim coordinates (origin center, +Y up).
 */
export function screenToManim(
  screenX: number,
  screenY: number,
  viewport: ViewportTransform
): { x: number; y: number } {
  const baseScaleX = viewport.canvasWidthPx / viewport.frameWidth;
  const baseScaleY = viewport.canvasHeightPx / viewport.frameHeight;
  const pixelsPerUnit = Math.min(baseScaleX, baseScaleY) * viewport.zoom;

  if (pixelsPerUnit <= 0) {
    return { x: 0, y: 0 };
  }

  const centerX = viewport.canvasWidthPx / 2 + viewport.panX;
  const centerY = viewport.canvasHeightPx / 2 + viewport.panY;

  const rawX = (screenX - centerX) / pixelsPerUnit;
  const rawY = -(screenY - centerY) / pixelsPerUnit;

  return {
    x: Number(rawX.toFixed(3)),
    y: Number(rawY.toFixed(3)),
  };
}

export function snapValue(value: number, step: number, enabled: boolean): number {
  if (!enabled || step <= 0) {
    return Number(value.toFixed(3));
  }
  return Number((Math.round(value / step) * step).toFixed(3));
}
