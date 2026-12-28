import Phaser from 'phaser';
import './style.css';
import { BootScene } from './scenes/BootScene';
import { PreloaderScene } from './scenes/PreloaderScene';
import { MainMenuScene } from './scenes/MainMenuScene';
import { GameScene } from './scenes/GameScene';
import { GameOverScene } from './scenes/GameOverScene';
import { PauseScene } from './scenes/PauseScene';
import { TitleScene } from './scenes/TitleScene';
import { SettingsScene } from './scenes/SettingsScene';
import { StatsScene } from './scenes/StatsScene';
import { CreditsScene } from './scenes/CreditsScene';
import { TutorialScene } from './scenes/TutorialScene';
import { BASE_HEIGHT, BASE_WIDTH, computeFitScale } from './display/integerScale';
import { attachOrientationGuard, syncBoardBackdrop } from './display/mobileOverlay';

const CONTAINER_ID = 'game-container';

function viewportSize(): { width: number; height: number } {
  const el = document.getElementById(CONTAINER_ID);
  return {
    width: el?.clientWidth || window.innerWidth,
    height: el?.clientHeight || window.innerHeight,
  };
}

/** Fit 16:9 zoom for the current safe container size (GDD §10). */
function currentZoom(): number {
  const { width, height } = viewportSize();
  return computeFitScale(width, height, BASE_WIDTH, BASE_HEIGHT).zoom;
}

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: CONTAINER_ID,
  width: BASE_WIDTH,
  height: BASE_HEIGHT,
  // The colour outside the game (style.css), so no frame shows while it loads.
  backgroundColor: '#100D18',
  pixelArt: true,
  roundPixels: true,
  // Gamepad support (GDD §3.8.1): see src/input/gamepad.ts.
  input: { gamepad: true },
  scale: {
    // NONE + explicit zoom keeps the backing store at 480×270 while scaling to fit 16:9.
    // Centering is done by the flex container in style.css.
    mode: Phaser.Scale.NONE,
    autoCenter: Phaser.Scale.NO_CENTER,
    zoom: currentZoom(),
  },
  scene: [
    BootScene,
    PreloaderScene,
    TitleScene,
    MainMenuScene,
    SettingsScene,
    StatsScene,
    CreditsScene,
    TutorialScene,
    GameScene,
    GameOverScene,
    PauseScene,
  ],
};

const game = new Phaser.Game(config);
const orientation = attachOrientationGuard(game, viewportSize);

function applyViewport(): void {
  const zoom = currentZoom();
  if (Math.abs(game.scale.zoom - zoom) > 1e-6) game.scale.setZoom(zoom);
  orientation.sync();
  syncBoardBackdrop(game);
}
window.addEventListener('resize', applyViewport);
window.addEventListener('orientationchange', applyViewport);
window.visualViewport?.addEventListener('resize', applyViewport);
document.addEventListener('fullscreenchange', applyViewport);

// Exposes the game to the playtest harness. Present in dev and in playtest builds
// (VITE_PLAYTEST is set only by the harness); absent from the bundle you ship.
if (import.meta.env.DEV || import.meta.env.VITE_PLAYTEST === 'true') {
  (window as unknown as { __PHASER_GAME__: Phaser.Game }).__PHASER_GAME__ = game;
}
