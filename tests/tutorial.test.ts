import { describe, expect, it } from 'vitest';
import { isLegalMove, playMove } from '../src/logic/rules';
import { TUTORIAL_LESSONS, isTutorialTarget } from '../src/logic/tutorial';

describe('tutorial lessons', () => {
  it('defines exactly 5 lessons numbered 1..5', () => {
    expect(TUTORIAL_LESSONS).toHaveLength(5);
    expect(TUTORIAL_LESSONS.map((l) => l.stepNumber)).toEqual([1, 2, 3, 4, 5]);
  });

  it('every lesson starts on P1 turn and every stage target pit triggers its expected mechanics', () => {
    for (const lesson of TUTORIAL_LESSONS) {
      let state = lesson.createBoard();
      expect(state.current).toBe(0);
      expect(state.phase).toBe('playing');

      lesson.stages.forEach((stage, stageIndex) => {
        expect(stage.targetPits.length).toBeGreaterThan(0);
        const pit = stage.targetPits[0];
        expect(isTutorialTarget(lesson, stageIndex, pit)).toBe(true);
        expect(isLegalMove(state, pit)).toBe(true);

        const result = playMove(state, pit);
        const kinds = new Set(result.steps.map((s) => s.kind));
        for (const expected of stage.expectedSteps) {
          expect(kinds.has(expected), `${lesson.id} stage ${stageIndex} should emit ${expected}`).toBe(true);
        }
        state = result.state;
      });
    }
  });

  it('lessons 1–4 include a legal non-target distractor pit that is rejected by isTutorialTarget', () => {
    for (const lesson of TUTORIAL_LESSONS.slice(0, 4)) {
      const state = lesson.createBoard();
      const nonTargets = [0, 1, 2, 3, 4, 5, 6].filter(
        (pit) => isLegalMove(state, pit) && !isTutorialTarget(lesson, 0, pit),
      );
      expect(nonTargets.length, `${lesson.id} should have at least one legal non-target pit`).toBeGreaterThan(0);
    }
  });

  it('lesson 1 sows counterclockwise into P1 store and onto P2 pit 8', () => {
    const lesson = TUTORIAL_LESSONS[0];
    const { state } = playMove(lesson.createBoard(), 4);
    expect(state.pits[5]).toBe(1);
    expect(state.pits[6]).toBe(1);
    expect(state.pits[7]).toBe(1);
    expect(state.pits[8]).toBe(1);
    expect(state.current).toBe(1);
  });

  it('lesson 2 keeps turn on P1 after extra turn', () => {
    const lesson = TUTORIAL_LESSONS[1];
    const { state } = playMove(lesson.createBoard(), 4);
    expect(state.pits[7]).toBe(1);
    expect(state.current).toBe(0);
    expect(state.phase).toBe('playing');
  });

  it('lesson 3 relays from pit 4 and banks a seed in P1 store', () => {
    const lesson = TUTORIAL_LESSONS[2];
    const { state, steps } = playMove(lesson.createBoard(), 2);
    expect(steps.some((s) => s.kind === 'relay' && s.pit === 4 && s.seeds === 4)).toBe(true);
    expect(state.pits[4]).toBe(0);
    expect(state.pits[7]).toBe(1);
    expect(state.pits[8]).toBe(1);
  });

  it('lesson 4 captures 5 opposite seeds plus last seed (+6) into P1 store', () => {
    const lesson = TUTORIAL_LESSONS[3];
    const { state, steps } = playMove(lesson.createBoard(), 1);
    expect(steps.some((s) => s.kind === 'capture' && s.pit === 3 && s.opposite === 11 && s.toStore === 6)).toBe(true);
    expect(state.pits[3]).toBe(0);
    expect(state.pits[11]).toBe(0);
    expect(state.pits[7]).toBe(6);
  });

  it('lesson 5 passes P2 then ends the round 52 : 46 on stage 2', () => {
    const lesson = TUTORIAL_LESSONS[4];
    const first = playMove(lesson.createBoard(), 5);
    expect(first.steps.some((s) => s.kind === 'pass' && s.player === 1)).toBe(true);
    expect(first.state.current).toBe(0);
    expect(first.state.phase).toBe('playing');

    const second = playMove(first.state, 6);
    expect(second.steps.some((s) => s.kind === 'roundEnd' && s.stores[0] === 52 && s.stores[1] === 46)).toBe(true);
    expect(second.state.phase).toBe('gameOver');
    expect(second.state.winner).toBe(0);
  });
});
