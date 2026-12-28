/**
 * Interactive 5-step tutorial definitions (GDD §3.7, §5, Beta AC).
 *
 * Pure TypeScript (no Phaser import) so every board setup and expected rule outcome is
 * verified against the real rules engine in `tests/tutorial.test.ts`.
 *
 * Board layout reminder (player is always P1, bottom row):
 *          [14] [13] [12] [11] [10]  [9]  [8]     <- top row (P2)
 *   [15]                                         [7]
 *  P2 store                                    P1 store (right)
 *          [0]  [1]  [2]  [3]  [4]  [5]  [6]      <- bottom row (P1)
 */
import { BOARD_SIZE } from './board';
import { createCustomState } from './rules';
import type { GameState, PitIndex, Step } from './types';

export type TutorialLessonId = 'sow' | 'extraTurn' | 'relay' | 'capture' | 'passAndEnd';

/** One required player move inside a tutorial lesson. */
export interface TutorialStage {
  /** Which pit(s) advance this stage. Any other pit is rejected gently. */
  readonly targetPits: readonly PitIndex[];
  /** What ยายขุม says while waiting for this move. */
  readonly prompt: string;
  /** Gentle hint shown if the player picks a different pit. */
  readonly wrongHint: string;
  /** Step kinds that MUST occur when playing any target pit (checked by unit tests). */
  readonly expectedSteps: readonly Step['kind'][];
}

export interface TutorialLesson {
  readonly id: TutorialLessonId;
  /** 1..5 */
  readonly stepNumber: number;
  /** Short Thai title shown in the top bar. */
  readonly title: string;
  /** Builds the fresh starting board for this lesson (always P1 to play). */
  readonly createBoard: () => GameState;
  /** Ordered moves required to finish the lesson (1 move for steps 1–4, 2 moves for step 5). */
  readonly stages: readonly TutorialStage[];
  /** What ยายขุม says after the final stage of this lesson finishes. */
  readonly success: string;
}

function sparsePits(entries: Readonly<Record<number, number>>): number[] {
  const pits = new Array<number>(BOARD_SIZE).fill(0);
  for (const [key, value] of Object.entries(entries)) {
    pits[Number(key)] = value;
  }
  return pits;
}

const DEFAULT_WRONG_HINT = 'ลองเลือกหลุมที่ล้อมกรอบทองดูนะหลาน';

export const TUTORIAL_LESSONS: readonly TutorialLesson[] = [
  {
    id: 'sow',
    stepNumber: 1,
    title: 'หว่านทวนเข็มนาฬิกา',
    createBoard: () =>
      createCustomState({
        // Pit 4 (4 seeds) sows -> 5, 6, 7 (P1 store), 8 (empty P2 pit) -> turnEnd.
        // Pit 1 (2 seeds) is a distractor to verify only the target pit advances.
        pits: sparsePits({ 1: 2, 4: 4, 10: 3 }),
        current: 0,
      }),
    stages: [
      {
        targetPits: [4],
        prompt: 'หยิบหลุมกรอบทอง หว่านทวนเข็มไปทางขวาผ่านเรือนเรา',
        wrongHint: DEFAULT_WRONG_HINT,
        expectedSteps: ['pickup', 'drop', 'turnEnd'],
      },
    ],
    success: 'ดีมาก! หยอดทีละเม็ดไปทางขวา ผ่านเรือนเราแล้วข้ามไปแถวบน',
  },
  {
    id: 'extraTurn',
    stepNumber: 2,
    title: 'ได้เดินอีกตา',
    createBoard: () =>
      createCustomState({
        // Pit 4 (3 seeds) sows -> 5, 6, 7 (P1 store) -> extraTurn!
        // Pit 2 (2 seeds) is a distractor.
        pits: sparsePits({ 2: 2, 4: 3, 9: 3 }),
        current: 0,
      }),
    stages: [
      {
        targetPits: [4],
        prompt: 'เลือกหลุมที่หยอดแล้วเม็ดสุดท้ายลงเรือนเราพอดี',
        wrongHint: 'นับดูให้ดี หลุมกรอบทองมี 3 เม็ด ลงเรือนเราพอดีนะหลาน',
        expectedSteps: ['pickup', 'drop', 'extraTurn'],
      },
    ],
    success: 'ลงเรือนพอดีเลย! แบบนี้จะได้เดินต่ออีกตาทันทีนะหลาน',
  },
  {
    id: 'relay',
    stepNumber: 3,
    title: 'หว่านต่อ',
    createBoard: () =>
      createCustomState({
        // Pit 2 (2 seeds) -> 3, 4 (was 3 -> now 4) -> RELAY 4 seeds -> 5, 6, 7 (store), 8 -> turnEnd.
        // Pit 0 (1 seed) is a distractor.
        pits: sparsePits({ 0: 1, 2: 2, 4: 3, 11: 3 }),
        current: 0,
      }),
    stages: [
      {
        targetPits: [2],
        prompt: 'ลองหยิบหลุมกรอบทอง ให้เม็ดสุดท้ายตกหลุมที่มีเม็ดอยู่',
        wrongHint: DEFAULT_WRONG_HINT,
        expectedSteps: ['pickup', 'drop', 'relay', 'turnEnd'],
      },
    ],
    success: 'ตกหลุมที่มีเม็ด จะหยิบทั้งหมดในหลุมนั้นหว่านต่อเป็นทอด ๆ!',
  },
  {
    id: 'capture',
    stepNumber: 4,
    title: 'กินหลุมตรงข้าม',
    createBoard: () =>
      createCustomState({
        // Pit 1 (2 seeds) -> 2, 3 (empty own pit, opposite 11 has 5) -> CAPTURE +6 into store [7]!
        // Pit 5 (1 seed) is a distractor.
        pits: sparsePits({ 1: 2, 5: 1, 9: 2, 11: 5 }),
        current: 0,
      }),
    stages: [
      {
        targetPits: [1],
        prompt: 'หยอดเม็ดสุดท้ายลงหลุมว่างฝั่งเรา ตรงข้ามหลุมที่มีเม็ด',
        wrongHint: 'เลือกหลุมกรอบทอง เพื่อให้ตกหลุมว่างตรงข้ามกอง 5 เม็ดนะ',
        expectedSteps: ['pickup', 'drop', 'capture', 'turnEnd'],
      },
    ],
    success: 'กินเรียบ +6 เม็ด! กวาดหลุมตรงข้ามกับเม็ดสุดท้ายเข้าเรือน',
  },
  {
    id: 'passAndEnd',
    stepNumber: 5,
    title: 'ข้ามตาและจบรอบ',
    createBoard: () =>
      createCustomState({
        // Total = 98 (1 + 51 + 46). Top row is completely empty.
        // Stage 1: pit 5 (1) -> 6 -> turnEnd -> PASS(P2) -> still P1's turn!
        // Stage 2: pit 6 (1) -> 7 (store = 52) -> ROUND_END (52 : 46).
        pits: sparsePits({ 5: 1, 7: 51, 15: 46 }),
        current: 0,
      }),
    stages: [
      {
        targetPits: [5],
        prompt: 'แถวบนไม่มีเม็ดแล้ว ลองเดินหลุมกรอบทองดูว่าเกิดอะไรขึ้น',
        wrongHint: DEFAULT_WRONG_HINT,
        expectedSteps: ['pickup', 'drop', 'turnEnd', 'pass'],
      },
      {
        targetPits: [6],
        prompt: 'ฝั่งบนไม่มีเม็ดจึงข้ามตา! หยอดเม็ดสุดท้ายลงเรือนจบรอบ',
        wrongHint: 'หยิบเม็ดสุดท้ายในหลุมกรอบทองลงเรือนได้เลยหลาน',
        expectedSteps: ['pickup', 'drop', 'extraTurn', 'roundEnd', 'gameOver'],
      },
    ],
    success: 'จบรอบแล้ว! นับเม็ดในเรือน (เกมเต็มเติมหลุมละ 7 เม็ดต่อ)',
  },
];

/** True when `pit` is an accepted move for the given lesson and stage. */
export function isTutorialTarget(lesson: TutorialLesson, stageIndex: number, pit: PitIndex): boolean {
  const stage = lesson.stages[stageIndex];
  return stage !== undefined && stage.targetPits.includes(pit);
}
