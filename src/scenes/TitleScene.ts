import Phaser from 'phaser';
import { audioOf, isAnySoundOn, toggleAllSound } from '../audio/sound';
import { BASE_WIDTH } from '../display/integerScale';
import { requestMobileFullscreen } from '../display/mobileOverlay';
import { CSS } from '../display/palette';
import { TitleDemo } from '../display/titleDemo';
import { UI_ICONS_TEXTURE, UI_ICON_INDEX, addUiIcon } from '../display/uiIcons';
import { setupViewport } from '../display/viewport';
import { setInputMode } from '../input/inputMode';
import { REDUCED_MOTION, loadFlag } from '../settings';
import { SceneKeys } from '../types/scenes';
import { TEXT_SIZE, addBackground, addLogo, addText } from '../ui/widgets';

/**
 * Title (GDD §7): logo, a board playing by itself, and "press anything".
 * The first input also matters technically: browsers only report a gamepad after one of
 * its buttons is pressed, mobile browsers only allow sound after a tap, and Android Chrome
 * allows entering fullscreen from that gesture.
 */
export class TitleScene extends Phaser.Scene {
  /** The board that plays by itself (read by playtests). */
  demo!: TitleDemo;
  private leaving = false;

  constructor() {
    super(SceneKeys.Title);
  }

  create(): void {
    this.leaving = false;
    const width = BASE_WIDTH;
    const still = loadFlag(this.registry, REDUCED_MOTION);

    addBackground(this, 'bg-yard');
    addLogo(this, 'logo', 26);
    addText(this, width / 2, 108, 'การละเล่นพื้นบ้านไทย · 2 คน หรือเล่นกับ AI', TEXT_SIZE, CSS.cream, false);
    audioOf(this).ensureMusic('bgm_menu');

    this.demo = new TitleDemo(this, still);

    const prompt = addText(this, width / 2, 152, 'แตะ / คลิก / กดปุ่มใดก็ได้เพื่อเริ่ม', TEXT_SIZE, CSS.cream);
    if (!still) this.tweens.add({ targets: prompt, alpha: 0.35, duration: 700, yoyo: true, repeat: -1 });

    const soundBtn = addUiIcon(this, 20, 18, isAnySoundOn(this) ? 'soundOn' : 'soundOff')
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => {
        const on = toggleAllSound(this);
        soundBtn.setTexture(UI_ICONS_TEXTURE, UI_ICON_INDEX[on ? 'soundOn' : 'soundOff']);
      });
    const edges = setupViewport(this, (e) => soundBtn.setX(e.left + 20));
    soundBtn.setX(edges.left + 20);

    // Any pointer (except the mute icon), key or gamepad button starts the menu.
    // A pad that only now becomes visible reports "connected", so that counts too.
    this.input.on('pointerdown', (p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      if (over.includes(soundBtn)) return;
      setInputMode(this, p.wasTouch ? 'touch' : 'mouse');
      if (p.wasTouch) requestMobileFullscreen();
      this.start();
    });
    this.input.keyboard?.once('keydown', () => {
      setInputMode(this, 'keyboard');
      this.start();
    });
    this.input.gamepad?.once('down', () => {
      setInputMode(this, 'gamepad');
      this.start();
    });
    this.input.gamepad?.once('connected', () => {
      setInputMode(this, 'gamepad');
      this.start();
    });
  }

  /** Go to the main menu (also called by playtests). */
  start(): void {
    if (this.leaving) return;
    this.leaving = true;
    audioOf(this).playUi('sfx_ui_click');
    this.scene.start(SceneKeys.MainMenu, {});
  }
}
