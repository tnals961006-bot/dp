import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceToNextTurn,
  computeCarryover,
  computeNextTurnPoints,
  createEmptyBoard,
  createInitialPointGomokuState,
  evaluateBoardVictory,
  findExactFiveLines,
  getBoardCell,
  getSecondCellCandidates,
  getThirdCellCandidates,
  hasAnyValidThreeLine,
  project,
  reducer,
  setBoardCell,
  startFirstTurnAfterCoinToss,
  validateBid,
  validateThreeCells,
} from './engine';

describe('PointGomoku pure engine', () => {
  it('coin toss picks starter, grants 10P each, and carryover uses floor(remaining / 2)', () => {
    const hostP1 = createInitialPointGomokuState({ boardSize: 19, minBid: 0 }, () => 0.1);
    assert.equal(hostP1.phase, 'coin-toss');
    assert.equal(hostP1.firstPlayer, 'p1');
    assert.equal(hostP1.secondPlayer, 'p2');
    assert.deepEqual(hostP1.points, { p1: 10, p2: 10 });

    const hostP2 = createInitialPointGomokuState({ boardSize: 15, minBid: 1 }, () => 0.9);
    assert.equal(hostP2.firstPlayer, 'p2');
    assert.equal(hostP2.secondPlayer, 'p1');
    assert.equal(hostP2.options.boardSize, 15);
    assert.equal(hostP2.options.minBid, 1);

    assert.equal(computeCarryover(0), 0);
    assert.equal(computeCarryover(1), 0);
    assert.equal(computeCarryover(5), 2);
    assert.equal(computeCarryover(9), 4);
    assert.equal(computeNextTurnPoints(5), 12);
    assert.equal(computeNextTurnPoints(9), 14);
  });

  it('supports 3-cell collinear selection where the 1st cell can become the middle cell', () => {
    const board = createEmptyBoard(15);
    const first = { r: 7, c: 7 };
    const seconds = getSecondCellCandidates(board, 15, first);
    assert.equal(seconds.length, 8);

    // Pick diagonal neighbor (8, 8) -> BOTH (6,6) [making (7,7) middle] and (9,9) [making (8,8) middle] must be offered!
    const thirds = getThirdCellCandidates(board, 15, first, { r: 8, c: 8 });
    assert.equal(thirds.length, 2);
    assert.ok(thirds.some((c) => c.r === 6 && c.c === 6));
    assert.ok(thirds.some((c) => c.r === 9 && c.c === 9));

    const validMiddle = validateThreeCells(board, 15, [
      { r: 7, c: 7 },
      { r: 8, c: 8 },
      { r: 6, c: 6 },
    ]);
    assert.equal(validMiddle.valid, true);
    if (validMiddle.valid) {
      // Sorted canonically as A, B, C along diagonal
      assert.deepEqual(validMiddle.cells, [
        { r: 6, c: 6 },
        { r: 7, c: 7 },
        { r: 8, c: 8 },
      ]);
    }

    // Reject bent/non-collinear 3 cells
    const invalidBent = validateThreeCells(board, 15, [
      { r: 7, c: 7 },
      { r: 7, c: 8 },
      { r: 8, c: 8 },
    ]);
    assert.equal(invalidBent.valid, false);
  });

  it('enforces dual bid validation (sum <= points, non-negative integers, 0P or 1P minBid)', () => {
    assert.equal(validateBid([5, 5, 0], 10, 0).valid, true);
    assert.equal(validateBid([5, 5, 0], 10, 1).valid, false); // violates minBid=1
    assert.equal(validateBid([4, 4, 3], 10, 1).valid, false); // sum 11 > 10
    assert.equal(validateBid([3.5, 3, 3], 10, 0).valid, false); // non-integer
    assert.equal(validateBid([-1, 5, 5], 10, 0).valid, false); // negative
    assert.equal(validateBid([4, 3, 3], 10, 1).valid, true);
  });

  it('hides bids and carryover during bidding, resolves ties to secondPlayer, deduplicates inputId, and alternates starter', () => {
    let state = startFirstTurnAfterCoinToss(
      createInitialPointGomokuState({ boardSize: 15, minBid: 0 }, () => 0.1)
    );
    // p1 is firstPlayer, p2 is secondPlayer

    // Reject secondPlayer trying to confirm cells
    const wrongTurn = reducer(state, 'p2', {
      inputId: 'p2-1',
      type: 'PG_CONFIRM_CELLS',
      payload: {
        cells: [
          { r: 7, c: 6 },
          { r: 7, c: 7 },
          { r: 7, c: 8 },
        ],
      },
      round: 1,
    });
    assert.ok(wrongTurn.error);

    // First player confirms A=(7,6), B=(7,7), C=(7,8)
    const afterSelect = reducer(state, 'p1', {
      inputId: 'p1-sel-1',
      type: 'PG_CONFIRM_CELLS',
      payload: {
        cells: [
          { r: 7, c: 6 },
          { r: 7, c: 7 },
          { r: 7, c: 8 },
        ],
      },
      round: 1,
    });
    assert.equal(afterSelect.error, undefined);
    state = afterSelect.nextState;
    assert.equal(state.phase, 'bidding');

    // Duplicate inputId is ignored cleanly
    const dupCheck = reducer(state, 'p1', {
      inputId: 'p1-sel-1',
      type: 'PG_CONFIRM_CELLS',
      payload: {},
      round: 1,
    });
    assert.equal(dupCheck.duplicate, true);

    // P1 submits secret bid [4, 2, 1] (spent 7, rem 3 -> carryover 1)
    const afterP1Bid = reducer(state, 'p1', {
      inputId: 'p1-bid-1',
      type: 'PG_SUBMIT_BID',
      payload: { bids: [4, 2, 1] },
      round: 1,
    });
    assert.equal(afterP1Bid.error, undefined);
    state = afterP1Bid.nextState;

    // Projection during bidding MUST NOT leak secret bids or carryover!
    const midProj = project(state);
    assert.equal(midProj.publicState.bidSubmitted.p1, true);
    assert.equal(midProj.publicState.bidSubmitted.p2, false);
    assert.equal(midProj.publicState.currentReveal, null);
    assert.deepEqual(midProj.private.p1.mySubmittedBid, [4, 2, 1]);
    assert.equal(midProj.private.p1.canAct, false);
    assert.equal(midProj.private.p2.mySubmittedBid, null);
    assert.equal(midProj.private.p2.canAct, true);

    // P1 cannot modify bid once locked
    const modifyAttempt = reducer(state, 'p1', {
      inputId: 'p1-bid-2',
      type: 'PG_SUBMIT_BID',
      payload: { bids: [1, 1, 1] },
      round: 1,
    });
    assert.ok(modifyAttempt.error);

    // P2 submits secret bid [2, 2, 5] (spent 9, rem 1 -> carryover 0)
    // Outcomes: A(4>2 -> p1), B(2==2 -> tie -> secondPlayer p2!), C(1<5 -> p2)
    const afterP2Bid = reducer(state, 'p2', {
      inputId: 'p2-bid-1',
      type: 'PG_SUBMIT_BID',
      payload: { bids: [2, 2, 5] },
      round: 1,
    });
    assert.equal(afterP2Bid.error, undefined);
    state = afterP2Bid.nextState;
    assert.equal(state.phase, 'reveal');
    assert.equal(getBoardCell(state.board, 15, 7, 6), 'p1');
    assert.equal(getBoardCell(state.board, 15, 7, 7), 'p2'); // tie -> secondPlayer
    assert.equal(getBoardCell(state.board, 15, 7, 8), 'p2');

    const revealProj = project(state);
    assert.ok(revealProj.publicState.currentReveal);
    assert.deepEqual(revealProj.publicState.currentReveal?.remaining, { p1: 3, p2: 1 });
    assert.deepEqual(revealProj.publicState.currentReveal?.carryover, { p1: 1, p2: 0 });
    assert.deepEqual(revealProj.publicState.currentReveal?.nextTurnPoints, {
      p1: 11,
      p2: 10,
    });

    // Advance to turn 2: firstPlayer alternates to p2, points become { p1: 11, p2: 10 }
    const turn2 = advanceToNextTurn(state);
    assert.equal(turn2.phase, 'select-cells');
    assert.equal(turn2.turnNumber, 2);
    assert.equal(turn2.firstPlayer, 'p2');
    assert.equal(turn2.secondPlayer, 'p1');
    assert.deepEqual(turn2.points, { p1: 11, p2: 10 });
  });

  it('recognizes exact-5 wins, strictly rejects 6+ overlines (장목), and awards simultaneous dual-5 to secondPlayer', () => {
    let board = createEmptyBoard(15);
    // Build a 6-in-a-row for p1 on row 2 -> MUST NOT win!
    for (let c = 1; c <= 6; c++) {
      board = setBoardCell(board, 15, 2, c, 'p1');
    }
    assert.equal(findExactFiveLines(board, 15, 'p1').length, 0);
    assert.equal(evaluateBoardVictory(board, 15, 'p2').winner, null);

    // Build an exact 5-in-a-row for p1 on row 5 and exact 5-in-a-row for p2 on row 8
    for (let c = 3; c <= 7; c++) {
      board = setBoardCell(board, 15, 5, c, 'p1');
      board = setBoardCell(board, 15, 8, c, 'p2');
    }
    assert.equal(findExactFiveLines(board, 15, 'p1').length, 1);
    assert.equal(findExactFiveLines(board, 15, 'p2').length, 1);

    // Simultaneous exact-5 -> secondPlayer wins
    const simP2 = evaluateBoardVictory(board, 15, 'p2');
    assert.equal(simP2.winner, 'p2');
    assert.equal(simP2.simultaneous, true);

    const simP1 = evaluateBoardVictory(board, 15, 'p1');
    assert.equal(simP1.winner, 'p1');
    assert.equal(simP1.simultaneous, true);
  });

  it('immediately detects draw when no consecutive 3 empty cells remain on the board', () => {
    // Fill a 15x15 board in a checkerboard-like pattern where every 3rd cell is occupied so no 3 consecutive empties exist
    let board = createEmptyBoard(15);
    for (let r = 0; r < 15; r++) {
      for (let c = 0; c < 15; c++) {
        // Fill almost all cells leaving only isolated single empties
        if ((r + c) % 3 !== 0 || r % 2 === 1) {
          board = setBoardCell(board, 15, r, c, (r + c) % 2 === 0 ? 'p1' : 'p2');
        }
      }
    }
    assert.equal(hasAnyValidThreeLine(board, 15), false);

    // Advancing turn on such a board immediately finishes as a draw
    const mockRevealState = {
      ...startFirstTurnAfterCoinToss(
        createInitialPointGomokuState({ boardSize: 15, minBid: 0 }, () => 0.1)
      ),
      board,
      phase: 'reveal' as const,
      currentReveal: {
        turnNumber: 1,
        firstPlayer: 'p1' as const,
        secondPlayer: 'p2' as const,
        cells: [],
        spent: { p1: 0, p2: 0 },
        remaining: { p1: 10, p2: 10 },
        carryover: { p1: 5, p2: 5 },
        nextTurnPoints: { p1: 15, p2: 15 },
      },
    };
    const afterAdvance = advanceToNextTurn(mockRevealState);
    assert.equal(afterAdvance.phase, 'finished');
    assert.equal(afterAdvance.winner, 'draw');
  });
});
