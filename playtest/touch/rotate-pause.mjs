// AC-UI5: rotating to portrait shows the "หมุนเครื่องเป็นแนวนอน" overlay and pauses an
// active game; rotating back to landscape hides the overlay, restores Dynamic Width 584×270
// filling 844×390 edge-to-edge, and lets the player resume.
import { reachMenu } from '../lib/common.mjs';

const GS = `scene('GameScene')`;
const EXTRA_X = 52;
const Z = 390 / 270;
const tap = (name, x, y) => ({ name, action: 'tap', x: Math.round((x + EXTRA_X) * Z), y: Math.round(y * Z) });

export default [
  reachMenu,
  { name: 'overlay hidden in landscape', action: 'expect', expect: { expression: `document.getElementById('rotate-overlay').hidden`, equals: true } },
  { name: 'start a game', action: 'scene', key: 'GameScene', data: { mode: 'short', firstPlayer: 0 } },
  { name: 'game active', action: 'waitFor', expression: `game.scene.isActive('GameScene') && ${GS}.state.current === 0`, timeout: 3000 },

  // Rotate to portrait (390×844).
  { name: 'rotate phone to portrait', action: 'resize', width: 390, height: 844 },
  { name: 'wait for overlay and auto-pause', action: 'waitFor', expression: `!document.getElementById('rotate-overlay').hidden && game.scene.isPaused('GameScene') && game.scene.isActive('PauseScene')`, timeout: 3000 },
  { name: 'phone-portrait-rotate', action: 'screenshot' },

  // Rotate back to landscape (844×390).
  { name: 'rotate phone back to landscape', action: 'resize', width: 844, height: 390 },
  { name: 'overlay hidden again in landscape', action: 'waitFor', expression: `document.getElementById('rotate-overlay').hidden`, timeout: 3000 },
  {
    name: 'canvas restores Dynamic Width 584×270 filling 844×390 edge-to-edge',
    action: 'expect',
    expect: {
      expression: `(() => { const r = game.canvas.getBoundingClientRect(); return [game.canvas.width, Math.round(r.width), Math.round(r.height)]; })()`,
      equals: [584, 844, 390],
    },
  },
  // Resume from PauseScene ("เล่นต่อ" is at centre (240, 104)).
  tap('tap "เล่นต่อ" on PauseScene', 240, 104),
  { name: 'AC-UI5: game resumed cleanly after rotating back', action: 'waitFor', expression: `game.scene.isActive('GameScene') && !game.scene.isActive('PauseScene')`, timeout: 3000 },
];
