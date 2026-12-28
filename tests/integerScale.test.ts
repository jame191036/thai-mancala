import { describe, expect, it } from 'vitest';
import {
  BASE_HEIGHT,
  BASE_WIDTH,
  MAX_WIDTH,
  computeDynamicViewport,
  computeFitScale,
  computeIntegerScale,
  isPortraitViewport,
} from '../src/display/integerScale';

describe('dynamic-width viewport (480..720 × 270)', () => {
  it.each([
    // [viewport CSS w, h, expected canvas width, expected extraX]
    [1280, 720, 480, 0], // standard 16:9 desktop (exact classic 480×270)
    [1920, 1080, 480, 0], // FHD 16:9 desktop
    [844, 390, 584, 52], // iPhone landscape PWA (fills 844×390 edge-to-edge)
    [844, 340, 670, 95], // iPhone Safari with URL bar (fills 844×340 edge-to-edge)
    [915, 412, 598, 59], // Android landscape full screen
    [1366, 657, 560, 40], // 1366×768 laptop with browser chrome
    [1024, 768, 480, 0], // 4:3 tablet (never narrower than 480)
    [2560, 800, MAX_WIDTH, 120], // super-ultrawide clamps cleanly to 720×270
  ])('%i×%i → canvas %i×270 (extraX %i)', (vw, vh, expectedW, expectedExtra) => {
    const vp = computeDynamicViewport(vw, vh);
    expect(vp.width).toBe(expectedW);
    expect(vp.height).toBe(BASE_HEIGHT);
    expect(vp.extraX).toBe(expectedExtra);
    expect(Number.isInteger(vp.extraX)).toBe(true);
    expect(vp.displayWidth).toBeLessThanOrEqual(vw + 1e-6);
    expect(vp.displayHeight).toBeLessThanOrEqual(vh + 1e-6);
  });

  it('fills full height on ultrawide phones up to 2.67:1', () => {
    for (const [vw, vh] of [
      [844, 390],
      [844, 340],
      [915, 412],
    ]) {
      const vp = computeDynamicViewport(vw, vh);
      expect(vp.displayHeight).toBeCloseTo(vh, 5);
      expect(vp.displayWidth).toBeGreaterThan(vw - 4);
    }
  });

  it('falls back safely for invalid dimensions', () => {
    const vp = computeDynamicViewport(0, -10);
    expect(vp.width).toBe(BASE_WIDTH);
    expect(vp.height).toBe(BASE_HEIGHT);
    expect(vp.zoom).toBe(1);
  });
});

describe('fit 16:9 scale (CSS pixels)', () => {
  it.each([
    [844, 390, (480 * 390) / 270, 390],
    [1920, 1080, 1920, 1080],
    [1280, 720, 1280, 720],
    [1024, 768, 1024, (270 * 1024) / 480],
  ])('%i×%i fits cleanly while preserving 16:9', (vw, vh, ew, eh) => {
    const s = computeFitScale(vw, vh);
    expect(s.width).toBeCloseTo(ew, 6);
    expect(s.height).toBeCloseTo(eh, 6);
    expect(s.width / s.height).toBeCloseTo(BASE_WIDTH / BASE_HEIGHT, 9);
  });
});

describe('portrait viewport detection (AC-UI5)', () => {
  it('returns true when height exceeds width', () => {
    expect(isPortraitViewport(390, 844)).toBe(true);
    expect(isPortraitViewport(412, 915)).toBe(true);
  });

  it('returns false in landscape or square viewports', () => {
    expect(isPortraitViewport(844, 390)).toBe(false);
    expect(isPortraitViewport(1280, 720)).toBe(false);
    expect(isPortraitViewport(500, 500)).toBe(false);
  });
});

describe('legacy integer scale (device pixels)', () => {
  it.each([
    [844, 390, 3, 4],
    [1920, 1080, 1, 4],
    [1366, 657, 1, 2],
    [1920, 969, 1, 3],
    [915, 412, 2.625, 4],
    [844, 340, 3, 3],
  ])('%i×%i @ dpr %s → k = %i', (w, h, dpr, k) => {
    expect(computeIntegerScale(w, h, dpr).k).toBe(k);
  });
});
