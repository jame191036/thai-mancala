/**
 * Dynamic-width Fit viewport scaling for the pixel-art canvas (GDD §10).
 *
 * The canvas backing height stays fixed at 270 game pixels, while its width expands cleanly
 * from 480 (16:9) up to 720 (2.67:1) to fill ultrawide phones edge-to-edge (including
 * iPhone Safari with its URL bar). Every scene keeps its 480×270 core centred via camera
 * scroll (`-extraX`), while backgrounds fill the full width and corner HUD controls anchor
 * to the dynamic edges.
 *
 * Pure functions: no DOM or Phaser access, so they are unit-testable.
 */

export const BASE_WIDTH = 480;
export const BASE_HEIGHT = 270;
export const MAX_WIDTH = 720;

export interface DynamicViewport {
  /** Backing canvas width in game pixels (even integer in [baseWidth, maxWidth]). */
  width: number;
  /** Backing canvas height in game pixels (always baseHeight = 270). */
  height: number;
  /** Extra game pixels revealed on each side of the 480-wide core (`(width - baseWidth) / 2`). */
  extraX: number;
  /** CSS pixels per game pixel, for `game.scale.setZoom()`. */
  zoom: number;
  /** Displayed CSS width (`width * zoom`). */
  displayWidth: number;
  /** Displayed CSS height (`height * zoom`). */
  displayHeight: number;
}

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
 * Compute the dynamic game canvas size (480..720 × 270) and zoom that fill the available
 * viewport as tightly as possible without stretching pixels or clipping the 480×270 core.
 * Standard 16:9 screens produce the exact classic 480×270 size (`extraX = 0`).
 */
export function computeDynamicViewport(
  viewWidthCss: number,
  viewHeightCss: number,
  baseWidth = BASE_WIDTH,
  baseHeight = BASE_HEIGHT,
  maxWidth = MAX_WIDTH,
): DynamicViewport {
  const w = Number.isFinite(viewWidthCss) && viewWidthCss > 0 ? viewWidthCss : baseWidth;
  const h = Number.isFinite(viewHeightCss) && viewHeightCss > 0 ? viewHeightCss : baseHeight;
  const rawWidth = baseHeight * (w / h);
  // Even integer so `extraX = (width - baseWidth) / 2` is always a whole pixel (crisp scroll).
  const even = Math.floor((rawWidth + EPSILON) / 2) * 2;
  const width = Math.max(baseWidth, Math.min(maxWidth, even));
  const zoom = Math.min(w / width, h / baseHeight);
  return {
    width,
    height: baseHeight,
    extraX: (width - baseWidth) / 2,
    zoom,
    displayWidth: width * zoom,
    displayHeight: baseHeight * zoom,
  };
}

/** Fixed-aspect Fit scale (kept for unit tests and reference). */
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
