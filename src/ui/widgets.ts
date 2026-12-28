/**
 * Placeholder UI pieces shared by the menu screens (Settings, Stats, Credits, Title).
 * Real pixel-art panels replace these in the art pass; keeping them in one place means
 * the screens only need re-skinning, not rewriting. All text is PixelText (GDD §10).
 */
import type Phaser from 'phaser';
import { BASE_WIDTH, MAX_WIDTH } from '../display/integerScale';
import { CSS } from '../display/palette';
import { TEXT_SIZE, addPixelText, type PixelText } from '../display/pixelText';
import { attachButtonIcon, type UiIcon } from '../display/uiIcons';
import { addPanel, attachPanel, syncPanel } from '../display/uiPanel';

export { TEXT_SIZE };

export function addText(scene: Phaser.Scene, x: number, y: number, text: string, size: number, color: string, bold = true): PixelText {
  return addPixelText(scene, x, y, text, { size, color, bold });
}

/** The picture behind a menu screen: `bg-yard` or `bg-night` (720×270, centred on the 480-wide core). */
export function addBackground(scene: Phaser.Scene, key: 'bg-yard' | 'bg-night'): void {
  scene.add.image((BASE_WIDTH - MAX_WIDTH) / 2, 0, key).setOrigin(0);
}

/** The logo with its top edge at `y`, centred on whole pixels in the 480-wide core (its width is odd). */
export function addLogo(scene: Phaser.Scene, key: 'logo' | 'logo-small', y: number): Phaser.GameObjects.Image {
  const logo = scene.add.image(0, y, key).setOrigin(0);
  return logo.setX(Math.round((BASE_WIDTH - logo.width) / 2));
}

export interface ButtonOptions {
  width?: number;
  size?: number;
  icon?: UiIcon;
  onClick?: () => void;
  onHover?: () => void;
}

export function addButton(scene: Phaser.Scene, x: number, y: number, label: string, opts: ButtonOptions = {}): PixelText {
  const b = addPixelText(scene, x, y, label, {
    size: opts.size ?? TEXT_SIZE,
    color: CSS.cream,
    bold: true,
    padding: { x: 6, y: 0 },
    padLeft: opts.icon ? 23 : undefined,
    fixedWidth: opts.width,
  }).setInteractive({ useHandCursor: true });
  attachPanel(scene, b, 'normal');
  if (opts.icon) attachButtonIcon(scene, b, opts.icon);
  if (opts.onClick) b.on('pointerdown', opts.onClick);
  if (opts.onHover) b.on('pointerover', opts.onHover);
  return b;
}

/** `on` = the chosen value / highlighted button (gold plaque); otherwise dark wood plaque. */
export function paintButton(b: PixelText, on: boolean): void {
  b.restyle({ color: on ? CSS.pitShadow : CSS.cream });
  syncPanel(b, on ? 'active' : 'normal');
}

/** The chamfered cream 9-slice frame that shows where keyboard / gamepad focus is. */
export function createFocusFrame(scene: Phaser.Scene): Phaser.GameObjects.NineSlice {
  return addPanel(scene, 0, 0, 24, 24, 'focus').setDepth(5).setVisible(false);
}

export function frameAround(frame: Phaser.GameObjects.NineSlice, target: PixelText | undefined): void {
  if (!target) {
    frame.setVisible(false);
    return;
  }
  const b = target.getBounds();
  frame.setPosition(Math.round(b.centerX), Math.round(b.centerY)).setSize(Math.round(b.width + 4), Math.round(b.height + 4)).setVisible(true);
}
