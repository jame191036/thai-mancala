/** UI icon, button prompt and 9-slice panel frame tables stay contiguous (GDD §8). */
import { describe, expect, it } from 'vitest';
import { PROMPT_INDEX, UI_ICON_FRAME, UI_ICON_INDEX, UI_PROMPT_FRAME } from '../src/display/uiIcons';
import { UI_PANEL_FRAME, UI_PANEL_INDEX, UI_PANEL_SLICE } from '../src/display/uiPanel';

describe('uiIcons, uiPrompts and uiPanel tables', () => {
  it('UI_ICON_INDEX is contiguous 0..N-1 with 16×16 frames', () => {
    const indices = Object.values(UI_ICON_INDEX).sort((a, b) => a - b);
    expect(indices).toEqual(indices.map((_, i) => i));
    expect(indices.length).toBe(12);
    expect(UI_ICON_FRAME).toBe(16);
  });

  it('PROMPT_INDEX is contiguous 0..N-1 with 12×12 frames', () => {
    const indices = Object.values(PROMPT_INDEX).sort((a, b) => a - b);
    expect(indices).toEqual(indices.map((_, i) => i));
    expect(indices.length).toBe(18);
    expect(UI_PROMPT_FRAME).toBe(12);
  });

  it('UI_PANEL_INDEX is contiguous 0..3 with 24×24 frames and 6 px slice', () => {
    const indices = Object.values(UI_PANEL_INDEX).sort((a, b) => a - b);
    expect(indices).toEqual([0, 1, 2, 3]);
    expect(UI_PANEL_FRAME).toBe(24);
    expect(UI_PANEL_SLICE).toBe(6);
  });
});
