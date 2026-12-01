/** UI icon and button prompt frame tables stay contiguous and match the art script (GDD §8). */
import { describe, expect, it } from 'vitest';
import { PROMPT_INDEX, UI_ICON_FRAME, UI_ICON_INDEX, UI_PROMPT_FRAME } from '../src/display/uiIcons';

describe('uiIcons and uiPrompts tables', () => {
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
});
