import Phaser from 'phaser';
import { audioOf } from '../audio/sound';
import { BASE_WIDTH } from '../display/integerScale';
import { CSS } from '../display/palette';
import { setupViewport } from '../display/viewport';
import { onKeyDown } from '../input/keys';
import { onPadAction } from '../input/gamepad';
import { SceneKeys, menuPageIndex, type MainMenuData } from '../types/scenes';
import { PromptBar, pPrompt, pText } from '../ui/promptBar';
import { TEXT_SIZE, addBackground, addButton, addText, createFocusFrame, frameAround, paintButton } from '../ui/widgets';

/** "กลับ" button centre (base px), for playtests. */
export const CREDITS_LAYOUT = { backY: 234 } as const;

/**
 * Credits (GDD §7): tools, the font (its OFL licence asks for it) and the rule sources of
 * GDD Appendix B. No developer name (owner's choice, 2026-11-24). Art and sound credits are
 * added with the art and audio passes.
 */
export class CreditsScene extends Phaser.Scene {
  constructor() {
    super(SceneKeys.Credits);
  }

  create(): void {
    setupViewport(this);
    const width = BASE_WIDTH;
    const line = (y: number, s: string, color: string = CSS.cream, size = TEXT_SIZE, bold = false) => addText(this, width / 2, y, s, size, color, bold);

    addBackground(this, 'bg-night');
    line(14, 'เครดิต', CSS.gold, 18, true);
    line(40, 'หมากขุม: การละเล่นพื้นบ้านไทย', CSS.cream, 14, true);
    line(64, 'สร้างด้วย Phaser 4 · TypeScript · Vite');
    line(83, 'ฟอนต์ Mali (Cadson Demak) · SIL Open Font License 1.1');

    line(104, 'แหล่งอ้างอิงกติกา', CSS.gold, TEXT_SIZE, true);
    line(122, 'บันทึกหมากขุมไทย ค.ศ. 1836 · Ludii Portal (ludii.games)');
    line(140, 'THAILEX: mahk khum (หมากขุม) · thailex.info');
    line(161, 'แบบตามวิดีโอ: youtube.com/watch?v=ZwP1hlU_m_c');

    line(184, 'งานภาพ: วาดขึ้นใหม่สำหรับเกมนี้ · เสียงและเพลง: สังเคราะห์ด้วยโค้ด', CSS.dim);
    line(210, 'ไม่ได้ลอกลายหรือภาพจากงานที่มีลิขสิทธิ์', CSS.dim);

    const back = addButton(this, width / 2, CREDITS_LAYOUT.backY, 'กลับ', { width: 90, icon: 'back', onClick: () => this.leave() });
    paintButton(back, true);
    frameAround(createFocusFrame(this), back);
    new PromptBar(this, width / 2, 257).bindInputMode((mode) => {
      if (mode === 'gamepad') return [pPrompt('padSouth'), pPrompt('padEast'), pText('กลับ')];
      if (mode === 'keyboard') return [pPrompt('keyEnter'), pPrompt('keyEsc'), pText('กลับ')];
      if (mode === 'touch') return [pPrompt('touchTap'), pText('แตะปุ่มกลับ')];
      return [pPrompt('mouseClick'), pText('คลิกปุ่มกลับ')];
    });

    onKeyDown(this, 'ENTER', () => this.leave());
    onKeyDown(this, 'SPACE', () => this.leave());
    onKeyDown(this, 'ESC', () => this.leave());
    onPadAction(this, (action) => {
      if (action === 'confirm' || action === 'cancel') this.leave();
    });
  }

  private leave(): void {
    audioOf(this).playUi('sfx_ui_back');
    const data: MainMenuData = { fromPage: menuPageIndex(SceneKeys.Credits) };
    this.scene.start(SceneKeys.MainMenu, data);
  }
}
