/**
 * 9-slice wooden UI buttons, dialogs and focus frame drawn by tools/art/ui-panel.cjs (Style B, GDD §8).
 * Keep frame numbers, size, margin and spacing in sync with tools/art/ui-panel.cjs.
 */
import type Phaser from 'phaser';
import type { PixelText } from './pixelText';

export const UI_PANEL_TEXTURE = 'ui-panel';
export const UI_PANEL_FRAME = 24;
export const UI_PANEL_MARGIN = 1;
export const UI_PANEL_SPACING = 2;
export const UI_PANEL_SLICE = 6;

export type UiPanelKind = 'normal' | 'active' | 'panel' | 'focus';

export const UI_PANEL_INDEX: Readonly<Record<UiPanelKind, number>> = {
  normal: 0,
  active: 1,
  panel: 2,
  focus: 3,
};

/** Add a 9-slice wooden panel or focus frame centred at `(x, y)` on whole pixels. */
export function addPanel(
  scene: Phaser.Scene,
  x: number,
  y: number,
  width: number,
  height: number,
  kind: UiPanelKind = 'panel',
): Phaser.GameObjects.NineSlice {
  const s = UI_PANEL_SLICE;
  return scene.add.nineslice(
    Math.round(x),
    Math.round(y),
    UI_PANEL_TEXTURE,
    UI_PANEL_INDEX[kind],
    Math.round(width),
    Math.round(height),
    s,
    s,
    s,
    s,
  );
}

/**
 * Place a 9-slice plaque directly behind a transparent PixelText button or notice bar.
 * Keeps `button`'s exact size, origin and hit area, and destroys the plaque with `button`.
 */
export function attachPanel(
  scene: Phaser.Scene,
  target: PixelText,
  kind: 'normal' | 'active' | 'panel' = 'normal',
): Phaser.GameObjects.NineSlice {
  const cx = Math.round(target.x + (0.5 - target.originX) * target.width);
  const cy = Math.round(target.y + (0.5 - target.originY) * target.height);
  const panel = addPanel(scene, cx, cy, target.width, target.height, kind);
  panel.setDepth(target.depth);
  scene.children.moveBelow(panel, target);
  target.setData('panel', panel);
  target.once('destroy', () => panel.destroy());
  return panel;
}

/** Sync a button's 9-slice plaque after its text or selected state changes. */
export function syncPanel(target: PixelText, kind?: 'normal' | 'active' | 'panel'): void {
  const panel = target.getData('panel') as Phaser.GameObjects.NineSlice | undefined;
  if (!panel) return;
  const cx = Math.round(target.x + (0.5 - target.originX) * target.width);
  const cy = Math.round(target.y + (0.5 - target.originY) * target.height);
  panel.setPosition(cx, cy).setSize(Math.round(target.width), Math.round(target.height));
  if (kind !== undefined) panel.setFrame(UI_PANEL_INDEX[kind]);
}

/** Show or hide a target's attached 9-slice plaque together with it. */
export function setPanelVisible(target: PixelText, visible: boolean): void {
  const panel = target.getData('panel') as Phaser.GameObjects.NineSlice | undefined;
  panel?.setVisible(visible);
}
