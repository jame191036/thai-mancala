/**
 * Viewport scaling for the 480×270 pixel-art canvas (GDD §10).
 *
 * The canvas backing store stays at the base resolution (480×270). `computeFitScale` fills
 * the available viewport as tightly as possible while preserving the exact 16:9 aspect ratio
 * (no stretching or cropping), and CSS `image-rendering: pixelated` keeps pixel edges crisp
 * across both desktop and mobile screens.
 *
 * Pure functions: no DOM or Phaser access, so they are unit-testable.
 */

export const BASE_WIDTH = 480;
export const BASE_HEIGHT = 270;

export interface FitScale {
  /** CSS pixels per game pixel, for `game.scale.setZoom()`. */
  zoom: number;
  /** Displayed width in CSS pixels. */
  width: number;
  /** Displayed height in CSS pixels. */
  height: number;
}

export interface IntegerScale {
  /** Whole-number device pixels per game pixel (always ≥ 1). */
  k: number;
  /** CSS pixels per game pixel. */
  zoom: number;
}

// Guards against float error such as 3.9999999 for a viewport that is exactly 4× the base.
const EPSILON = 1e-6;

/**
 * Largest zoom that fits `baseWidth × baseHeight` inside `viewWidthCss × viewHeightCss`
 * while keeping the exact aspect ratio. Never returns <= 0.
 */
export function computeFitScale(
  viewWidthCss: number,
  viewHeightCss: number,
  baseWidth = BASE_WIDTH,
  baseHeight = BASE_HEIGHT,
): FitScale {
  const w = Number.isFinite(viewWidthCss) && viewWidthCss > 0 ? viewWidthCss : baseWidth;
  const h = Number.isFinite(viewHeightCss) && viewHeightCss > 0 ? viewHeightCss : baseHeight;
  const zoom = Math.min(w / baseWidth, h / baseHeight);
  return { zoom, width: baseWidth * zoom, height: baseHeight * zoom };
}

/** Legacy integer-scale calculation in device pixels (kept for reference). */
export function computeIntegerScale(
  viewWidthCss: number,
  viewHeightCss: number,
  devicePixelRatio: number,
  baseWidth = BASE_WIDTH,
  baseHeight = BASE_HEIGHT,
): IntegerScale {
  const dpr = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1;
  const fitX = (viewWidthCss * dpr) / baseWidth;
  const fitY = (viewHeightCss * dpr) / baseHeight;
  const fit = Math.min(fitX, fitY);
  const k = Number.isFinite(fit) ? Math.max(1, Math.floor(fit + EPSILON)) : 1;
  return { k, zoom: k / dpr };
}

/** True when the viewport is taller than it is wide (portrait orientation; AC-UI5). */
export function isPortraitViewport(viewWidthCss: number, viewHeightCss: number): boolean {
  return Number.isFinite(viewWidthCss) && Number.isFinite(viewHeightCss) && viewHeightCss > viewWidthCss;
}
