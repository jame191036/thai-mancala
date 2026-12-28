import Phaser from 'phaser';
import { preloadAllAudio } from '../audio/sound';
import { loadGameFont } from '../display/fonts';
import { BASE_HEIGHT, BASE_WIDTH } from '../display/integerScale';
import { setupViewport } from '../display/viewport';
import { LID_FRAME, LID_TEXTURE } from '../display/deadLids';
import { FACES_TEXTURE, FACE_FRAME } from '../display/portrait';
import { HAND_FRAME, HAND_TEXTURE } from '../display/sowingHand';
import { TITLE_BOARD_TEXTURE, TITLE_SEEDS_TEXTURE, TITLE_SEED_FRAME } from '../display/titleDemo';
import { UI_ICONS_TEXTURE, UI_ICON_FRAME, UI_PROMPTS_TEXTURE, UI_PROMPT_FRAME } from '../display/uiIcons';
import { UI_PANEL_FRAME, UI_PANEL_MARGIN, UI_PANEL_SPACING, UI_PANEL_TEXTURE } from '../display/uiPanel';
import { SceneKeys } from '../types/scenes';

/** Loads every asset with a progress bar (and the game font), then shows the title screen. */
export class PreloaderScene extends Phaser.Scene {
  constructor() {
    super(SceneKeys.Preloader);
  }

  preload(): void {
    setupViewport(this);
    const width = BASE_WIDTH;
    const height = BASE_HEIGHT;
    const barWidth = width * 0.5;
    this.add.rectangle(width / 2, height / 2, barWidth + 4, 12).setStrokeStyle(1, 0xffffff);
    const bar = this.add.rectangle(width / 2 - barWidth / 2, height / 2, 0, 8, 0xffffff).setOrigin(0, 0.5);
    this.load.on('progress', (p: number) => {
      bar.width = barWidth * p;
    });

    // Pixel art, drawn by tools/art/ (GDD §8).
    this.load.image('bamboo', 'assets/bamboo-wide.png');
    this.load.image('board', 'assets/board.png');
    this.load.image('bg-night', 'assets/bg-night.png');
    this.load.image('bg-yard', 'assets/bg-yard.png');
    this.load.image(TITLE_BOARD_TEXTURE, 'assets/title-board.png');
    this.load.spritesheet(TITLE_SEEDS_TEXTURE, 'assets/title-seeds.png', { frameWidth: TITLE_SEED_FRAME, frameHeight: TITLE_SEED_FRAME });
    this.load.image('logo', 'assets/logo.png');
    this.load.image('logo-small', 'assets/logo-small.png');
    this.load.spritesheet('seeds', 'assets/seeds.png', { frameWidth: 8, frameHeight: 8 });
    this.load.spritesheet(LID_TEXTURE, 'assets/lid.png', { frameWidth: LID_FRAME, frameHeight: LID_FRAME });
    this.load.spritesheet(FACES_TEXTURE, 'assets/faces.png', { frameWidth: FACE_FRAME.width, frameHeight: FACE_FRAME.height });
    this.load.spritesheet(HAND_TEXTURE, 'assets/hand.png', { frameWidth: HAND_FRAME.width, frameHeight: HAND_FRAME.height });
    this.load.spritesheet(UI_ICONS_TEXTURE, 'assets/ui-icons.png', { frameWidth: UI_ICON_FRAME, frameHeight: UI_ICON_FRAME });
    this.load.spritesheet(UI_PROMPTS_TEXTURE, 'assets/ui-prompts.png', { frameWidth: UI_PROMPT_FRAME, frameHeight: UI_PROMPT_FRAME });
    this.load.spritesheet(UI_PANEL_TEXTURE, 'assets/ui-panel.png', {
      frameWidth: UI_PANEL_FRAME,
      frameHeight: UI_PANEL_FRAME,
      margin: UI_PANEL_MARGIN,
      spacing: UI_PANEL_SPACING,
    });

    // Thai music & SFX (MP3 + OGG pairs, drawn by tools/audio/synth.cjs, GDD §9).
    preloadAllAudio(this.load);
  }

  create(): void {
    // Every text is drawn with the bundled font (GDD §10), so it must be ready first.
    // If it cannot load, text falls back to the system sans-serif rather than blocking.
    const next = () => this.scene.start(SceneKeys.Title);
    loadGameFont().then(next, (err: unknown) => {
      console.warn('Game font did not load; using the system font.', err);
      next();
    });
  }
}
