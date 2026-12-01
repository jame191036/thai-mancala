/** Beta audio AC: every sound has both MP3 and OGG files, and drop voice limit is 6 (GDD §9). */
import { describe, expect, it } from 'vitest';
import { ALL_AUDIO_KEYS, AUDIO_VOLUMES, MAX_DROP_VOICES } from '../src/audio/sound';
import { MUSIC, SFX, parseFlag } from '../src/settings';

const mp3Files = import.meta.glob('../public/assets/audio/*.mp3', { query: '?url', import: 'default', eager: true });
const oggFiles = import.meta.glob('../public/assets/audio/*.ogg', { query: '?url', import: 'default', eager: true });

describe('audio manifest and settings (GDD §9)', () => {
  it.each([...ALL_AUDIO_KEYS])('%s has both .mp3 and .ogg files', (key) => {
    expect(Object.keys(mp3Files).some((f) => f.endsWith(`/${key}.mp3`))).toBe(true);
    expect(Object.keys(oggFiles).some((f) => f.endsWith(`/${key}.ogg`))).toBe(true);
  });

  it('follows the GDD §9 volume hierarchy and 6-voice drop cap', () => {
    expect(AUDIO_VOLUMES.music).toBe(0.4);
    expect(AUDIO_VOLUMES.duck).toBe(0.2);
    expect(AUDIO_VOLUMES.sfx).toBe(0.7);
    expect(AUDIO_VOLUMES.ui).toBe(0.5);
    expect(MAX_DROP_VOICES).toBe(6);
  });

  it('music and sfx settings default to on', () => {
    expect(parseFlag(undefined, MUSIC.fallback())).toBe(true);
    expect(parseFlag(undefined, SFX.fallback())).toBe(true);
  });
});
