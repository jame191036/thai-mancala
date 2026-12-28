// Live input-mode prompt switching (GDD §3.8.1): prompts swap automatically between
// mouse, keyboard and gamepad on MainMenuScene and GameScene, and HUD shortcut badges
// appear for keyboard/gamepad and hide for mouse.
import { px, reachMenu } from './lib/common.mjs';

const promptsIn = (sceneKey) =>
  `scene('${sceneKey}').children.list.filter((o) => o.texture?.key === 'ui-prompts' && o.visible).map((o) => Number(o.frame.name)).sort((a, b) => a - b)`;

const INSTALL_FAKE_PAD = `
  const mk = (index) => ({
    id: 'Playtest Pad ' + index, index, connected: true, mapping: 'standard',
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })),
    get timestamp() { return performance.now(); },
  });
  window.__pads = [mk(0)];
  Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => window.__pads.slice() });
  window.__pressPad = (btn) => { const b = window.__pads[0].buttons[btn]; b.pressed = true; b.value = 1; };
  window.__releasePad = (btn) => { const b = window.__pads[0].buttons[btn]; b.pressed = false; b.value = 0; };
`;

export default [
  reachMenu,
  // The harness clicked the canvas to pass TitleScene → mouse mode.
  { name: 'menu starts in mouse mode (prompt frame 16 = mouseClick)', action: 'expect', expect: { expression: promptsIn('MainMenuScene'), equals: [16] } },
  { name: 'press ArrowDown switches menu prompts to keyboard', action: 'press', key: 'ArrowDown' },
  { name: 'keyboard prompts shown on menu (up/down/left/right/enter)', action: 'expect', expect: { expression: promptsIn('MainMenuScene'), equals: [7, 8, 9, 10, 11] } },
  { name: 'install fake gamepad', action: 'eval', code: INSTALL_FAKE_PAD },
  { name: 'wait past 250 ms gamepad settle guard', action: 'wait', ms: 300 },
  { name: 'press D-pad up switches menu prompts to gamepad', action: 'eval', code: `window.__pressPad(12);` },
  { name: 'wait for pad poll', action: 'wait', ms: 80 },
  { name: 'release pad', action: 'eval', code: `window.__releasePad(12);` },
  { name: 'wait for release', action: 'wait', ms: 60 },
  { name: 'gamepad prompts shown on menu (padSouth=0, padDpadAll=5)', action: 'expect', expect: { expression: promptsIn('MainMenuScene'), equals: [0, 5] } },
  { name: 'click switches back to mouse prompts', action: 'click', x: px(150), y: px(53) },
  { name: 'mouse prompt restored on menu', action: 'expect', expect: { expression: promptsIn('MainMenuScene'), equals: [16] } },

  // Start GameScene via keyboard shortcut 1 → keyboard mode (HUD shortcuts F=13, P=14 + turn prompts 9,10,11).
  { name: 'start game with key 1', action: 'press', key: '1' },
  { name: 'game active', action: 'waitFor', expression: `game.scene.isActive('GameScene') && !game.scene.isActive('MainMenuScene')`, timeout: 5000 },
  { name: 'restart with P1 first', action: 'scene', key: 'GameScene', data: { mode: 'short', firstPlayer: 0 } },
  { name: 'game in keyboard mode shows HUD F/P + turn keys', action: 'expect', expect: { expression: promptsIn('GameScene'), equals: [9, 10, 11, 13, 14] } },
  { name: 'wait past 250 ms pad settle guard', action: 'wait', ms: 300 },
  { name: 'press D-pad right on gamepad selects pit and swaps to gamepad prompts', action: 'eval', code: `window.__pressPad(15);` },
  { name: 'wait for pad poll', action: 'wait', ms: 80 },
  { name: 'release pad', action: 'eval', code: `window.__releasePad(15);` },
  { name: 'wait for release', action: 'wait', ms: 60 },
  // Selected pit + gamepad HUD: padSouth(0), padEast(1), padNorth(2), padStart(6)
  { name: 'game shows gamepad prompts for selected pit and HUD', action: 'expect', expect: { expression: promptsIn('GameScene'), equals: [0, 1, 2, 6] } },
  { name: 'click empty area switches back to mouse (hides HUD shortcut badges)', action: 'click', x: px(240), y: px(50) },
  { name: 'mouse prompt only in GameScene', action: 'expect', expect: { expression: promptsIn('GameScene'), equals: [16] } },
];
