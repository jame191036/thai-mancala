/**
 * A centred horizontal row of mixed button prompts (12×12), UI icons (16×16) and PixelText.
 * Used for the bottom hint rows on every menu screen and for dynamic prompts in GameScene
 * (GDD §3.8.1: prompts change live with the last-used input device).
 */
import type Phaser from 'phaser';
import { CSS } from '../display/palette';
import { TEXT_SIZE, addPixelText, type PixelText } from '../display/pixelText';
import {
  ICON_TEXT_DY,
  PROMPT_INDEX,
  UI_ICONS_TEXTURE,
  UI_ICON_FRAME,
  UI_ICON_INDEX,
  UI_PROMPTS_TEXTURE,
  UI_PROMPT_FRAME,
  type PromptIcon,
  type UiIcon,
} from '../display/uiIcons';
import { getInputMode, watchInputMode, type InputMode } from '../input/inputMode';

export type PromptPart =
  | { kind: 'prompt'; icon: PromptIcon }
  | { kind: 'icon'; icon: UiIcon }
  | { kind: 'text'; text: string; color?: string; outline?: string; size?: number; bold?: boolean }
  | { kind: 'gap'; width?: number };

export interface PromptBarOptions {
  color?: string;
  outline?: string;
  size?: number;
  depth?: number;
}

const DEFAULT_GAP = 3;
const GROUP_GAP = 8;

export const pPrompt = (icon: PromptIcon): PromptPart => ({ kind: 'prompt', icon });
export const pIcon = (icon: UiIcon): PromptPart => ({ kind: 'icon', icon });
export const pText = (text: string, color?: string): PromptPart => ({ kind: 'text', text, color });
export const pGap = (width = GROUP_GAP): PromptPart => ({ kind: 'gap', width });

/**
 * Displays a centred row of prompt sprites and PixelText labels at `(x, y)`.
 * Call `setParts(parts)` directly, or bind it to `InputMode` with `bindInputMode(fn)`.
 */
export class PromptBar {
  private items: (Phaser.GameObjects.Image | PixelText)[] = [];
  private visible = true;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly x: number,
    private readonly y: number,
    private readonly opts: PromptBarOptions = {},
  ) {
    scene.events.once('shutdown', () => this.clear());
  }

  /** Replace the row with `parts`, centred on whole pixels around `this.x`. */
  setParts(parts: readonly PromptPart[]): void {
    this.clear();
    if (parts.length === 0) return;

    const built: { obj?: Phaser.GameObjects.Image | PixelText; w: number; dy: number }[] = [];
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      if (part.kind === 'gap') {
        built.push({ w: part.width ?? GROUP_GAP, dy: 0 });
        continue;
      }
      // Small breathing gap between two adjacent visible elements (passes SLACK = 2 in layout.mjs).
      if (i > 0 && parts[i - 1].kind !== 'gap') {
        built.push({ w: DEFAULT_GAP, dy: 0 });
      }
      if (part.kind === 'prompt') {
        const img = this.scene.add.image(0, 0, UI_PROMPTS_TEXTURE, PROMPT_INDEX[part.icon]);
        if (this.opts.depth !== undefined) img.setDepth(this.opts.depth);
        built.push({ obj: img, w: UI_PROMPT_FRAME, dy: ICON_TEXT_DY });
      } else if (part.kind === 'icon') {
        const img = this.scene.add.image(0, 0, UI_ICONS_TEXTURE, UI_ICON_INDEX[part.icon]);
        if (this.opts.depth !== undefined) img.setDepth(this.opts.depth);
        built.push({ obj: img, w: UI_ICON_FRAME, dy: ICON_TEXT_DY });
      } else {
        const label = addPixelText(this.scene, 0, 0, part.text, {
          size: part.size ?? this.opts.size ?? TEXT_SIZE,
          color: part.color ?? this.opts.color ?? CSS.dim,
          bold: part.bold ?? false,
          outline: part.outline ?? this.opts.outline,
        });
        if (this.opts.depth !== undefined) label.setDepth(this.opts.depth);
        built.push({ obj: label, w: label.width, dy: 0 });
      }
    }

    const totalW = built.reduce((sum, item) => sum + item.w, 0);
    let cursor = Math.round(this.x - totalW / 2);
    for (const item of built) {
      if (item.obj) {
        item.obj.setPosition(Math.round(cursor + item.w / 2), Math.round(this.y + item.dy));
        item.obj.setVisible(this.visible);
        this.items.push(item.obj);
      }
      cursor += item.w;
    }
  }

  /** Render for the current InputMode now, and re-render whenever the input device changes. */
  bindInputMode(partsFor: (mode: InputMode) => readonly PromptPart[]): this {
    this.setParts(partsFor(getInputMode(this.scene)));
    watchInputMode(this.scene, (mode) => this.setParts(partsFor(mode)));
    return this;
  }

  setVisible(visible: boolean): this {
    this.visible = visible;
    for (const item of this.items) item.setVisible(visible);
    return this;
  }

  clear(): void {
    for (const item of this.items) item.destroy();
    this.items = [];
  }
}
