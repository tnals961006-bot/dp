import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_ANIMAL_CARD_IDS,
  createInitialPieces,
  executeMove,
  generateRandomQueue,
  getFirstPlayerForRound,
  getGoalCoordForPlayer,
  getMovablePieceIds,
  getValidMovesForPiece,
} from './logic';
import type { JanggiPiece } from './types';

function toSet(coords: readonly { r: number; c: number }[]): Set<string> {
  return new Set(coords.map((c) => `${c.r},${c.c}`));
}

test('initial symmetric 6x5 setup places 4 pieces per player and alternates round starter', () => {
  const pieces = createInitialPieces();
  assert.equal(pieces.length, 8);
  assert.deepEqual(getGoalCoordForPlayer('player1'), { r: 0, c: 2 });
  assert.deepEqual(getGoalCoordForPlayer('player2'), { r: 5, c: 2 });
  assert.equal(getFirstPlayerForRound(1), 'player1');
  assert.equal(getFirstPlayerForRound(2), 'player2');
  assert.equal(getFirstPlayerForRound(3), 'player1');

  const p1King = pieces.find((p) => p.owner === 'player1' && p.role === 'king');
  const p2King = pieces.find((p) => p.owner === 'player2' && p.role === 'king');
  assert.deepEqual([p1King?.r, p1King?.c], [5, 2]);
  assert.deepEqual([p2King?.r, p2King?.c], [0, 2]);
});

test('elephant moves 1 or 2 diagonal steps and is blocked by both friendly and enemy pieces on step 1', () => {
  const king: JanggiPiece = { id: 'k', owner: 'player1', role: 'king', r: 3, c: 2 };
  const friendlyBlocker: JanggiPiece = { id: 'f', owner: 'player1', role: 'pawn', r: 2, c: 1 };
  const enemyBlocker: JanggiPiece = { id: 'e', owner: 'player2', role: 'pawn', r: 2, c: 3 };
  const pieces = [king, friendlyBlocker, enemyBlocker];

  const moves = toSet(getValidMovesForPiece(king, 'elephant', pieces));
  // NW blocked by friendly at (2,1) -> neither (2,1) nor (1,0)
  assert.equal(moves.has('2,1'), false);
  assert.equal(moves.has('1,0'), false);
  // NE enemy at (2,3) -> can capture (2,3), CANNOT jump past to (1,4)
  assert.equal(moves.has('2,3'), true);
  assert.equal(moves.has('1,4'), false);
  // SW & SE completely clear -> both 1 and 2 steps allowed
  assert.equal(moves.has('4,1'), true);
  assert.equal(moves.has('5,0'), true);
  assert.equal(moves.has('4,3'), true);
  assert.equal(moves.has('5,4'), true);
});

test('giraffe moves strictly 2 orthogonal steps and is blocked by any piece on step 1', () => {
  const pieces = createInitialPieces();
  const p1King = pieces.find((p) => p.id === 'p1-king')!;
  // p1-king at (5,2) has friendly pawns at (4,2), (5,1), (5,3) -> ALL directions blocked!
  assert.equal(getValidMovesForPiece(p1King, 'giraffe', pieces).length, 0);

  // Enemy piece on step 1 also blocks giraffe
  const solo: JanggiPiece = { id: 's', owner: 'player1', role: 'king', r: 3, c: 2 };
  const enemyMid: JanggiPiece = { id: 'em', owner: 'player2', role: 'pawn', r: 2, c: 2 };
  const moves = toSet(getValidMovesForPiece(solo, 'giraffe', [solo, enemyMid]));
  assert.equal(moves.has('1,2'), false);
  assert.equal(moves.has('2,2'), false);
  assert.equal(moves.has('5,2'), true);
  assert.equal(moves.has('3,0'), true);
  assert.equal(moves.has('3,4'), true);
});

test('zebra jumps over intervening pieces, mouse moves 4-way, baboon moves 8-way', () => {
  const pieces = createInitialPieces();
  const p1King = pieces.find((p) => p.id === 'p1-king')!;

  // Even surrounded on (4,2), (5,1), (5,3), zebra jumps cleanly to (3,1), (3,3), (4,0), (4,4)
  const zebraMoves = toSet(getValidMovesForPiece(p1King, 'zebra', pieces));
  assert.deepEqual(
    [...zebraMoves].sort(),
    ['3,1', '3,3', '4,0', '4,4']
  );

  // Mouse from (5,2) is completely surrounded by own pieces
  assert.equal(getValidMovesForPiece(p1King, 'mouse', pieces).length, 0);

  // Baboon from (5,2) can slip diagonally to (4,1) and (4,3)
  const baboonMoves = toSet(getValidMovesForPiece(p1King, 'baboon', pieces));
  assert.deepEqual([...baboonMoves].sort(), ['4,1', '4,3']);
});

test('executeMove detects King capture and Goal Throne entry victory immediately', () => {
  // Capture King
  const p1Pawn: JanggiPiece = { id: 'p1-p', owner: 'player1', role: 'pawn', r: 1, c: 2 };
  const p2King: JanggiPiece = { id: 'p2-k', owner: 'player2', role: 'king', r: 0, c: 2 };
  const capRes = executeMove([p1Pawn, p2King], 'p1-p', 0, 2);
  assert.equal(capRes.roundWinner, 'player1');
  assert.equal(capRes.winReason, 'capture-king');
  assert.equal(capRes.nextPieces.length, 1);

  // Pawn reaching goal does NOT win; King reaching goal DOES win
  const p1PawnAlone: JanggiPiece = { id: 'p1-p', owner: 'player1', role: 'pawn', r: 1, c: 2 };
  const p2KingFar: JanggiPiece = { id: 'p2-k', owner: 'player2', role: 'king', r: 0, c: 4 };
  const pawnGoalRes = executeMove([p1PawnAlone, p2KingFar], 'p1-p', 0, 2);
  assert.equal(pawnGoalRes.roundWinner, null);

  const p1KingNear: JanggiPiece = { id: 'p1-k', owner: 'player1', role: 'king', r: 1, c: 2 };
  const kingGoalRes = executeMove([p1KingNear, p2KingFar], 'p1-k', 0, 2);
  assert.equal(kingGoalRes.roundWinner, 'player1');
  assert.equal(kingGoalRes.winReason, 'reach-goal');
});

test('no-legal-moves detection and random queue generator produce valid distinct cards', () => {
  // Single piece trapped in corner (0,0) with blockers on (0,1) and (1,0) cannot move with giraffe
  const corner: JanggiPiece = { id: 'c', owner: 'player1', role: 'king', r: 0, c: 0 };
  const b1: JanggiPiece = { id: 'b1', owner: 'player2', role: 'pawn', r: 0, c: 1 };
  const b2: JanggiPiece = { id: 'b2', owner: 'player2', role: 'pawn', r: 1, c: 0 };
  assert.equal(getMovablePieceIds('player1', 'giraffe', [corner, b1, b2]).length, 0);

  const q4 = generateRandomQueue(4);
  const q5 = generateRandomQueue(5);
  assert.equal(q4.length, 4);
  assert.equal(new Set(q4).size, 4);
  assert.equal(q5.length, 5);
  assert.equal(new Set(q5).size, 5);
  for (const id of q5) {
    assert.equal(ALL_ANIMAL_CARD_IDS.includes(id), true);
  }
});
