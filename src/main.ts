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
import { BASE_HEIGHT, BASE_WIDTH, MAX_WIDTH, computeDynamicViewport } from './display/integerScale';
import { attachOrientationGuard, syncBoardBackdrop } from './display/mobileOverlay';

const CONTAINER_ID = 'game-container';

function viewportSize(): { width: number; height: number } {
  const el = document.getElementById(CONTAINER_ID);
  return {
    width: el?.clientWidth || window.innerWidth,
    height: el?.clientHeight || window.innerHeight,
  };
}

/** Dynamic-width Fit viewport (480..720 × 270) for the current safe container size (GDD §10). */
function currentViewport() {
  const { width, height } = viewportSize();
  return computeDynamicViewport(width, height, BASE_WIDTH, BASE_HEIGHT, MAX_WIDTH);
}

const initial = currentViewport();

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: CONTAINER_ID,
  width: initial.width,
  height: initial.height,
  // The colour outside the game (style.css), so no frame shows while it loads.
  backgroundColor: '#100D18',
  pixelArt: true,
  roundPixels: true,
  // Gamepad support (GDD §3.8.1): see src/input/gamepad.ts.
  input: { gamepad: true },
  scale: {
    // NONE + explicit resize/zoom keeps height at 270 game px while expanding width up to 720.
    // Centering is done by the flex container in style.css.
    mode: Phaser.Scale.NONE,
    autoCenter: Phaser.Scale.NO_CENTER,
    zoom: initial.zoom,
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
  const vp = currentViewport();
  if (game.scale.width !== vp.width || game.scale.height !== vp.height) {
    game.scale.resize(vp.width, vp.height);
  }
  if (Math.abs(game.scale.zoom - vp.zoom) > 1e-6) {
    game.scale.setZoom(vp.zoom);
  }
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
