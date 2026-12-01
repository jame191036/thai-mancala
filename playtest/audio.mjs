// Beta audio check (GDD §9): every clip loads into Phaser's audio cache, the HUD speaker
// button toggles sound on/off cleanly without disturbing the board, and fast sowing never
// exceeds the 6 overlapping drop-voice cap.
import { reachMenu } from './lib/common.mjs';

const GS = `scene('GameScene')`;

export default [
  reachMenu,
  {
    name: 'all 20 audio clips loaded in Phaser cache',
    action: 'expect',
    expect: { expression: `game.cache.audio.getKeys().length`, equals: 20 },
  },
  // Quick mute icon on TitleScene (20, 18): toggles sound without leaving TitleScene.
  { name: 'open TitleScene', action: 'eval', code: `scene('MainMenuScene').scene.start('TitleScene');` },
  { name: 'title active', action: 'waitFor', expression: `game.scene.isActive('TitleScene')`, timeout: 3000 },
  { name: 'click speaker icon on TitleScene mutes sound', action: 'click', x: 2 * 20, y: 2 * 18 },
  { name: 'stays on TitleScene and muted', action: 'expect', expect: { expression: `[game.scene.isActive('TitleScene'), game.registry.get('music'), game.registry.get('sfx')]`, equals: [true, false, false] } },
  { name: 'click speaker icon on TitleScene restores sound', action: 'click', x: 2 * 20, y: 2 * 18 },
  { name: 'sound restored on TitleScene', action: 'expect', expect: { expression: `[game.scene.isActive('TitleScene'), game.registry.get('music'), game.registry.get('sfx')]`, equals: [true, true, true] } },
  { name: 'click elsewhere leaves TitleScene to MainMenuScene', action: 'click', x: 2 * 240, y: 2 * 152 },
  { name: 'main menu active', action: 'waitFor', expression: `game.scene.isActive('MainMenuScene')`, timeout: 3000 },
  // Quick mute icon on MainMenuScene (20, 18).
  { name: 'click speaker icon on MainMenuScene mutes sound', action: 'click', x: 2 * 20, y: 2 * 18 },
  { name: 'sound muted on MainMenuScene', action: 'expect', expect: { expression: `[game.registry.get('music'), game.registry.get('sfx')]`, equals: [false, false] } },
  { name: 'click speaker icon on MainMenuScene restores sound', action: 'click', x: 2 * 20, y: 2 * 18 },
  { name: 'sound restored on MainMenuScene', action: 'expect', expect: { expression: `[game.registry.get('music'), game.registry.get('sfx')]`, equals: [true, true] } },
  { name: 'start a short game with key 1', action: 'press', key: '1' },
  { name: 'game active', action: 'waitFor', expression: `game.scene.isActive('GameScene') && !game.scene.isActive('MainMenuScene')`, timeout: 5000 },
  { name: 'restart with P1 first at ×4 speed', action: 'scene', key: 'GameScene', data: { mode: 'short', firstPlayer: 0 } },
  { name: 'sound starts enabled', action: 'expect', expect: { expression: `${GS}.soundOn`, equals: true } },
  // Click the 16×16 speaker icon at top-right (460, 14) × 2 = (920, 28).
  { name: 'click HUD speaker button mutes sound', action: 'click', x: 2 * 460, y: 2 * 14 },
  { name: 'sound is now muted', action: 'expect', expect: { expression: `${GS}.soundOn`, equals: false } },
  { name: 'click HUD speaker button again restores sound', action: 'click', x: 2 * 460, y: 2 * 14 },
  { name: 'sound is back on', action: 'expect', expect: { expression: `${GS}.soundOn`, equals: true } },
  // Sow pit 0 at ×4 speed and verify drop voices never exceed 6.
  { name: 'set speed to ×4', action: 'eval', code: `${GS}.speed = 4;` },
  { name: 'click pit 0 to sow', action: 'click', x: 2 * 108, y: 2 * 158 },
  { name: 'move completes cleanly', action: 'waitFor', expression: `!${GS}.busy`, timeout: 8000, poll: 50 },
  {
    name: 'no more than 6 overlapping drop sounds',
    action: 'expect',
    expect: {
      expression: `game.sound.sounds.filter((s) => s.key.startsWith('sfx_drop_') && s.isPlaying).length <= 6`,
      equals: true,
    },
  },
];
