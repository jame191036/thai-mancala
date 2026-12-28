/**
 * Dynamic-width camera helper for Phaser scenes.
 *
 * Every scene authors its core layout in the classic 480×270 coordinate space (`x = 0..480`).
 * When the canvas widens on ultrawide phones (up to 720×270), `setupViewport` centres that
 * 480-wide core by scrolling the main camera left by `extraX = (width - 480) / 2`, so the
 * visible world spans `x = left .. right` (`-extraX .. 480 + extraX`).
 *
 * Corner HUD elements anchor to `edges.left` and `edges.right` and update live on resize.
 */
import type Phaser from 'phaser';
import { BASE_HEIGHT, BASE_WIDTH } from './integerScale';

export interface ViewportEdges {
  /** World X of the left edge of the visible canvas (`-extraX`, <= 0). */
  readonly left: number;
  /** World X of the right edge of the visible canvas (`480 + extraX`, >= 480). */
  readonly right: number;
  /** Extra game pixels visible on each side of the 480-wide core (`>= 0`). */
  readonly extraX: number;
  /** Total visible canvas width (`480..720`). */
  readonly width: number;
  /** Total visible canvas height (`270`). */
  readonly height: number;
}

export function viewportEdges(scene: Phaser.Scene): ViewportEdges {
  const width = scene.scale.width;
  const height = scene.scale.height || BASE_HEIGHT;
  const extraX = Math.floor((width - BASE_WIDTH) / 2);
  return {
    left: -extraX,
    right: BASE_WIDTH + extraX,
    extraX,
    width,
    height,
  };
}

/**
 * Centre the 480×270 world inside the current dynamic canvas width and keep it synced on resize.
 * Calls `onResize` immediately on resize (not on initial setup; use the returned edges for that).
 */
export function setupViewport(scene: Phaser.Scene, onResize?: (edges: ViewportEdges) => void): ViewportEdges {
  const apply = (): ViewportEdges => {
    const edges = viewportEdges(scene);
    const cam = scene.cameras?.main;
    if (cam) {
      cam.setViewport(0, 0, edges.width, edges.height);
      cam.setScroll(edges.left, 0);
    }
    return edges;
  };

  const initial = apply();
  const handleResize = () => {
    if (!scene.sys.isActive() && !scene.sys.isPaused()) return;
    const edges = apply();
    onResize?.(edges);
  };
  scene.scale.on('resize', handleResize);
  scene.events.once('shutdown', () => scene.scale.off('resize', handleResize));
  return initial;
}
