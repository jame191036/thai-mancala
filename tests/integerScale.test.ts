import { describe, expect, it } from 'vitest';
import { BASE_HEIGHT, BASE_WIDTH, computeFitScale, computeIntegerScale, isPortraitViewport } from '../src/display/integerScale';

describe('fit 16:9 scale (CSS pixels)', () => {
  it.each([
    // [viewport CSS w, h, expected displayed w, h]
    [844, 390, (480 * 390) / 270, 390], // iPhone landscape, PWA full screen (fills height)
    [844, 340, (480 * 340) / 270, 340], // iPhone Safari with toolbar (fills height)
    [915, 412, (480 * 412) / 270, 412], // Android landscape full screen (fills height)
    [1920, 1080, 1920, 1080], // desktop FHD full screen (exact edge-to-edge)
    [1280, 720, 1280, 720], // default playtest viewport (exact edge-to-edge)
    [1366, 657, (480 * 657) / 270, 657], // laptop with browser chrome (fills height)
    [1024, 768, 1024, (270 * 1024) / 480], // 4:3 tablet (fills width)
  ])('%i×%i fits cleanly while preserving 16:9', (vw, vh, ew, eh) => {
    const s = computeFitScale(vw, vh);
    expect(s.width).toBeCloseTo(ew, 6);
    expect(s.height).toBeCloseTo(eh, 6);
    expect(s.width / s.height).toBeCloseTo(BASE_WIDTH / BASE_HEIGHT, 9);
    expect(s.width).toBeLessThanOrEqual(vw + 1e-6);
    expect(s.height).toBeLessThanOrEqual(vh + 1e-6);
  });

  it('falls back to 1× for invalid dimensions', () => {
    expect(computeFitScale(0, 0).zoom).toBe(1);
    expect(computeFitScale(Number.NaN, -10).zoom).toBe(1);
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

  it('never goes below 1× even on a tiny viewport', () => {
    expect(computeIntegerScale(300, 200, 1).k).toBe(1);
  });
});
