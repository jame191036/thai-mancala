// Beta AC: Tutorial has 5 interactive steps, each advances ONLY on the correct move,
// and finishes with a prompt to play AI Easy (น้องแก้ว) or return to the menu.
// Coordinates are base px × 2 (k = 2):
//   MainMenu "สอนเล่น": (105, 231)
//   P1 pit i (0..6): x = 108 + 44*i, y = 158
//   "ขั้นถัดไป" / "สรุปบทเรียน": (240, 229)
//   "ข้ามขั้น": (440, 229)   "ออก": (430, 14)
//   Completion: "ลองเล่นกับน้องแก้ว" (182, 182), "กลับเมนู" (334, 182)
import { px, reachMenu } from './lib/common.mjs';

const T = `scene('TutorialScene')`;
const GS = `scene('GameScene')`;
const MM = `scene('MainMenuScene')`;
const pitX = (i) => px(108 + 44 * i);
const pitY = px(158);

export default [
  reachMenu,
  // Use reduced motion so animations settle crisply while still running the real rules engine.
  { name: 'enable reduced motion for crisp tutorial checks', action: 'eval', code: `game.registry.set('reducedMotion', true);` },

  // ── Enter Tutorial from Main Menu ──
  { name: 'click "สอนเล่น"', action: 'click', x: px(105), y: px(231) },
  { name: 'TutorialScene is active on step 1', action: 'waitFor', expression: `game.scene.isActive('TutorialScene') && ${T}.lessonIndex === 0`, timeout: 4000 },

  // ── Step 1: Sow counterclockwise (target pit 4, distractor pit 1) ──
  { name: 'step 1: click wrong pit 1', action: 'click', x: pitX(1), y: pitY },
  {
    name: 'step 1: wrong pit rejected (does not sow or advance)',
    action: 'expect',
    expect: { expression: `[${T}.lessonIndex, ${T}.stepDone, ${T}.wrongAttempts, ${T}.state.pits[1]]`, equals: [0, false, 1, 2] },
  },
  { name: 'step 1: click target pit 4', action: 'click', x: pitX(4), y: pitY },
  { name: 'step 1: finishes move and unlocks next', action: 'waitFor', expression: `!${T}.busy && ${T}.stepDone`, timeout: 3000 },
  {
    name: 'step 1: seeds landed in 5, 6, store 7, and P2 pit 8',
    action: 'expect',
    expect: { expression: `[${T}.state.pits[5], ${T}.state.pits[6], ${T}.state.pits[7], ${T}.state.pits[8]]`, equals: [1, 1, 1, 1] },
  },
  { name: 'click "ขั้นถัดไป" to step 2', action: 'click', x: px(240), y: px(229) },
  { name: 'step 2 loaded', action: 'waitFor', expression: `${T}.lessonIndex === 1 && !${T}.stepDone`, timeout: 3000 },

  // ── Step 2: Extra turn (target pit 4, distractor pit 2) ──
  { name: 'step 2: click wrong pit 2', action: 'click', x: pitX(2), y: pitY },
  {
    name: 'step 2: wrong pit rejected',
    action: 'expect',
    expect: { expression: `[${T}.stepDone, ${T}.wrongAttempts, ${T}.state.pits[2]]`, equals: [false, 2, 2] },
  },
  { name: 'step 2: click target pit 4', action: 'click', x: pitX(4), y: pitY },
  { name: 'step 2: finishes move', action: 'waitFor', expression: `!${T}.busy && ${T}.stepDone`, timeout: 3000 },
  {
    name: 'step 2: extra turn kept P1 as current player with 1 in store',
    action: 'expect',
    expect: { expression: `[${T}.state.current, ${T}.state.pits[7]]`, equals: [0, 1] },
  },
  { name: 'Enter advances to step 3', action: 'press', key: 'Enter' },
  { name: 'step 3 loaded', action: 'waitFor', expression: `${T}.lessonIndex === 2 && !${T}.stepDone`, timeout: 3000 },

  // ── Step 3: Relay (target pit 2, distractor pit 0) ──
  { name: 'step 3: click wrong pit 0', action: 'click', x: pitX(0), y: pitY },
  {
    name: 'step 3: wrong pit rejected',
    action: 'expect',
    expect: { expression: `[${T}.stepDone, ${T}.wrongAttempts, ${T}.state.pits[0]]`, equals: [false, 3, 1] },
  },
  { name: 'step 3: click target pit 2', action: 'click', x: pitX(2), y: pitY },
  { name: 'step 3: finishes relay move', action: 'waitFor', expression: `!${T}.busy && ${T}.stepDone`, timeout: 3000 },
  {
    name: 'step 3: pit 4 relayed through store 7 onto pit 8',
    action: 'expect',
    expect: { expression: `[${T}.state.pits[4], ${T}.state.pits[7], ${T}.state.pits[8]]`, equals: [0, 1, 1] },
  },
  { name: 'click "ขั้นถัดไป" to step 4', action: 'click', x: px(240), y: px(229) },
  { name: 'step 4 loaded', action: 'waitFor', expression: `${T}.lessonIndex === 3 && !${T}.stepDone`, timeout: 3000 },

  // ── Step 4: Capture (target pit 1, distractor pit 5) ──
  { name: 'step 4: click wrong pit 5', action: 'click', x: pitX(5), y: pitY },
  {
    name: 'step 4: wrong pit rejected',
    action: 'expect',
    expect: { expression: `[${T}.stepDone, ${T}.wrongAttempts, ${T}.state.pits[5]]`, equals: [false, 4, 1] },
  },
  { name: 'step 4: click target pit 1', action: 'click', x: pitX(1), y: pitY },
  { name: 'step 4: finishes capture move', action: 'waitFor', expression: `!${T}.busy && ${T}.stepDone`, timeout: 3000 },
  {
    name: 'step 4: captured opposite pit 11 + pit 3 (+6 into store 7)',
    action: 'expect',
    expect: { expression: `[${T}.state.pits[3], ${T}.state.pits[11], ${T}.state.pits[7]]`, equals: [0, 0, 6] },
  },
  { name: 'click "ขั้นถัดไป" to step 5', action: 'click', x: px(240), y: px(229) },
  { name: 'step 5 loaded', action: 'waitFor', expression: `${T}.lessonIndex === 4 && ${T}.stageIndex === 0 && !${T}.stepDone`, timeout: 3000 },

  // ── Step 5: Pass (stage 0: pit 5) -> Round End (stage 1: pit 6) ──
  { name: 'step 5 stage 1: click empty pit 0 (wrong)', action: 'click', x: pitX(0), y: pitY },
  {
    name: 'step 5 stage 1: wrong pit rejected',
    action: 'expect',
    expect: { expression: `[${T}.stageIndex, ${T}.stepDone, ${T}.wrongAttempts]`, equals: [0, false, 5] },
  },
  { name: 'step 5 stage 1: click target pit 5', action: 'click', x: pitX(5), y: pitY },
  { name: 'step 5: pass returned turn to P1 for stage 2', action: 'waitFor', expression: `!${T}.busy && ${T}.stageIndex === 1 && !${T}.stepDone`, timeout: 3000 },
  {
    name: 'step 5 stage 2: pit 6 holds the last seed and P1 still plays',
    action: 'expect',
    expect: { expression: `[${T}.state.current, ${T}.state.pits[6]]`, equals: [0, 1] },
  },
  { name: 'step 5 stage 2: click target pit 6', action: 'click', x: pitX(6), y: pitY },
  { name: 'step 5: round ends and unlocks summary', action: 'waitFor', expression: `!${T}.busy && ${T}.stepDone`, timeout: 3000 },
  {
    name: 'step 5: round ended 52 : 46 with P1 winning',
    action: 'expect',
    expect: { expression: `[${T}.state.phase, ${T}.state.pits[7], ${T}.state.pits[15], ${T}.state.winner]`, equals: ['gameOver', 52, 46, 0] },
  },

  // ── Completion overlay -> Launch AI Easy game ──
  { name: 'click "สรุปบทเรียน"', action: 'click', x: px(240), y: px(229) },
  { name: 'completion card shown', action: 'waitFor', expression: `${T}.completed`, timeout: 3000 },
  { name: 'tutorial-complete', action: 'screenshot' },
  { name: 'click "ลองเล่นกับน้องแก้ว"', action: 'click', x: px(182), y: px(182) },
  { name: 'GameScene starts vs easy AI (short traditional)', action: 'waitFor', expression: `game.scene.isActive('GameScene') && !game.scene.isActive('TutorialScene')`, timeout: 4000 },
  {
    name: 'launched short traditional game against น้องแก้ว (easy)',
    action: 'expect',
    expect: { expression: `[${GS}.opponent, ${GS}.state.mode, ${GS}.state.ruleset]`, equals: ['easy', 'short', 'traditional'] },
  },

  // ── Skip step & Exit button check ──
  { name: 'return to TutorialScene to test skip and exit', action: 'eval', code: `scene('GameScene').scene.start('TutorialScene');` },
  { name: 'tutorial step 1 active', action: 'waitFor', expression: `game.scene.isActive('TutorialScene') && ${T}.lessonIndex === 0`, timeout: 3000 },
  { name: 'click "ข้ามขั้น"', action: 'click', x: px(440), y: px(229) },
  { name: 'skipped to step 2', action: 'waitFor', expression: `${T}.lessonIndex === 1`, timeout: 3000 },
  { name: 'click "ออก"', action: 'click', x: px(430), y: px(14) },
  { name: 'returned to MainMenu focused on สอนเล่น', action: 'waitFor', expression: `game.scene.isActive('MainMenuScene') && ${MM}.focusRow === 'pages' && ${MM}.focusCol === 0`, timeout: 3000 },
];
