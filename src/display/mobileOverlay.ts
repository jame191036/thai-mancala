/**
 * Mobile viewport UX (Beta ข้อ 5 / AC-UI5):
 * - Shows the "หมุนเครื่องเป็นแนวนอน" overlay whenever the viewport is portrait (`height > width`).
 * - Auto-pauses an active GameScene (via its PauseScene) or TutorialScene when entering portrait
 *   so animations and AI stop cleanly; rotating back lets the player continue right away.
 * - Aligns `#board-backdrop` (seamless wide bamboo mat) directly behind the 16:9 canvas on
 *   ultrawide phones while GameScene or TutorialScene is on screen.
 * - Requests browser Fullscreen + landscape lock on touch (Android Chrome; safely no-ops on iOS).
 */
import type Phaser from 'phaser';
import { SceneKeys } from '../types/scenes';
import { isPortraitViewport } from './integerScale';

interface PausableGameScene extends Phaser.Scene {
  openPause?: (padLost?: boolean) => void;
}

export interface OrientationController {
  /** Re-check viewport orientation and update overlay / pause state. */
  sync: () => boolean;
  /** True while the portrait rotate-device overlay is shown. */
  isPortrait: () => boolean;
}

/**
 * Show and pixel-align the seamless wide bamboo backdrop behind the canvas whenever a board
 * scene (`GameScene` or `TutorialScene`) is active or paused (e.g. under `PauseScene`).
 */
export function syncBoardBackdrop(game: Phaser.Game, forceShow?: boolean): void {
  if (typeof document === 'undefined') return;
  const backdrop = document.getElementById('board-backdrop');
  if (!backdrop) return;

  const show =
    forceShow ??
    (game.scene.isActive(SceneKeys.Game) ||
      game.scene.isPaused(SceneKeys.Game) ||
      game.scene.isActive(SceneKeys.Tutorial) ||
      game.scene.isPaused(SceneKeys.Tutorial));

  backdrop.hidden = !show;
  if (!show) return;

  if (!backdrop.style.backgroundImage) {
    backdrop.style.backgroundImage = `url("${import.meta.env.BASE_URL}assets/bamboo-wide.png")`;
  }
  const rect = game.canvas?.getBoundingClientRect();
  if (!rect || rect.width <= 0 || rect.height <= 0) return;

  // bamboo-wide.png is 960×270 centred on the 480-wide core regardless of canvas width (480..720).
  const scale = rect.height / 270;
  const bgW = 960 * scale;
  backdrop.style.backgroundSize = `${bgW}px ${rect.height}px`;
  backdrop.style.backgroundPosition = `${rect.left + (rect.width - bgW) / 2}px ${rect.top}px`;
}

/**
 * Attach portrait-detection and auto-pause to `game` and `#rotate-overlay`.
 * Safe to call even if `#rotate-overlay` is absent (returns a working no-op controller).
 */
export function attachOrientationGuard(
  game: Phaser.Game,
  getSize: () => { width: number; height: number },
): OrientationController {
  const overlay = document.getElementById('rotate-overlay');
  let portrait = false;
  let pausedTutorial = false;

  const apply = (): boolean => {
    const { width, height } = getSize();
    const nowPortrait = isPortraitViewport(width, height);
    const changed = nowPortrait !== portrait;
    portrait = nowPortrait;

    if (overlay) {
      overlay.hidden = !portrait;
      overlay.setAttribute('aria-hidden', String(!portrait));
    }

    if (changed) {
      if (portrait) {
        if (game.scene.isActive(SceneKeys.Game)) {
          const gs = game.scene.getScene(SceneKeys.Game) as PausableGameScene | undefined;
          gs?.openPause?.(false);
        } else if (game.scene.isActive(SceneKeys.Tutorial)) {
          game.scene.pause(SceneKeys.Tutorial);
          pausedTutorial = true;
        }
      } else if (pausedTutorial) {
        pausedTutorial = false;
        if (game.scene.isPaused(SceneKeys.Tutorial)) {
          game.scene.resume(SceneKeys.Tutorial);
        }
      }
    }

    return portrait;
  };

  apply();
  return { sync: apply, isPortrait: () => portrait };
}

/**
 * Ask the browser for fullscreen (and landscape orientation lock when supported).
 * Must be called from a user gesture (e.g. tapping TitleScene on Android).
 * Safely ignored on iOS Safari or when denied by the browser.
 */
export function requestMobileFullscreen(): void {
  const el = document.documentElement;
  if (typeof el.requestFullscreen !== 'function') return;
  if (document.fullscreenElement) return;
  try {
    const maybePromise = el.requestFullscreen();
    if (maybePromise && typeof maybePromise.then === 'function') {
      void maybePromise
        .then(() => {
          const orientation = screen.orientation as ScreenOrientation & { lock?: (mode: string) => Promise<void> };
          if (typeof orientation?.lock === 'function') {
            void orientation.lock('landscape').catch(() => {});
          }
        })
        .catch(() => {});
    }
  } catch {
    /* fullscreen not supported or blocked */
  }
}
