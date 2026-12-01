/**
 * UI icons (16×16) and input button prompts (12×12) drawn by tools/art/ui-icons.cjs (GDD §8).
 * Frame numbers must stay in sync with tools/art/ui-icons.cjs.
 */
import type Phaser from 'phaser';
import type { PixelText } from './pixelText';

export const UI_ICONS_TEXTURE = 'ui-icons';
export const UI_ICON_FRAME = 16;

export const UI_PROMPTS_TEXTURE = 'ui-prompts';
export const UI_PROMPT_FRAME = 12;

/** Optical Y offset (base px) to align icons with the body of 13 px Mali Thai text. */
export const ICON_TEXT_DY = 1;

export type UiIcon =
  | 'pause'
  | 'play'
  | 'speed'
  | 'settings'
  | 'stats'
  | 'credits'
  | 'restart'
  | 'back'
  | 'soundOn'
  | 'soundOff'
  | 'tutorial'
  | 'gamepad';

export const UI_ICON_INDEX: Readonly<Record<UiIcon, number>> = {
  pause: 0,
  play: 1,
  speed: 2,
  settings: 3,
  stats: 4,
  credits: 5,
  restart: 6,
  back: 7,
  soundOn: 8,
  soundOff: 9,
  tutorial: 10,
  gamepad: 11,
};

export type PromptIcon =
  | 'padSouth'
  | 'padEast'
  | 'padNorth'
  | 'padDpadLR'
  | 'padDpadUD'
  | 'padDpadAll'
  | 'padStart'
  | 'keyUp'
  | 'keyDown'
  | 'keyLeft'
  | 'keyRight'
  | 'keyEnter'
  | 'keyEsc'
  | 'keyF'
  | 'keyP'
  | 'keyC'
  | 'mouseClick'
  | 'touchTap';

export const PROMPT_INDEX: Readonly<Record<PromptIcon, number>> = {
  padSouth: 0,
  padEast: 1,
  padNorth: 2,
  padDpadLR: 3,
  padDpadUD: 4,
  padDpadAll: 5,
  padStart: 6,
  keyUp: 7,
  keyDown: 8,
  keyLeft: 9,
  keyRight: 10,
  keyEnter: 11,
  keyEsc: 12,
  keyF: 13,
  keyP: 14,
  keyC: 15,
  mouseClick: 16,
  touchTap: 17,
};

export function addUiIcon(scene: Phaser.Scene, x: number, y: number, icon: UiIcon): Phaser.GameObjects.Image {
  return scene.add.image(Math.round(x), Math.round(y), UI_ICONS_TEXTURE, UI_ICON_INDEX[icon]);
}

export function addPromptIcon(scene: Phaser.Scene, x: number, y: number, prompt: PromptIcon): Phaser.GameObjects.Image {
  return scene.add.image(Math.round(x), Math.round(y), UI_PROMPTS_TEXTURE, PROMPT_INDEX[prompt]);
}

/**
 * Place a 16×16 UI icon inside the left padding of a solid-background PixelText button
 * (created with `padLeft >= 22`). Tagged with `inButton` so layout checks know it belongs inside `button`.
 */
export function attachButtonIcon(scene: Phaser.Scene, button: PixelText, icon: UiIcon, leftInset = 4): Phaser.GameObjects.Image {
  const left = button.x - button.originX * button.width;
  const img = addUiIcon(scene, left + leftInset + UI_ICON_FRAME / 2, button.y + ICON_TEXT_DY, icon);
  img.setDepth(button.depth + 1);
  img.setData('inButton', button);
  return img;
}
