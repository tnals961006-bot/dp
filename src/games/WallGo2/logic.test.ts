import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BOARD_SIZE,
  SQUARE_PLACEMENT_ORDER,
  analyzeTerritories,
  applyWallPlacement,
  createEmptyHWalls,
  createEmptyVWalls,
  createInitialCirclePieces,
  getAvailableWallsAt,
  getValidMovesForPiece,
} from './logic';
import type { Piece } from './types';

function coordSet(coords: readonly { r: number; c: number }[]): Set<string> {
  return new Set(coords.map((c) => `${c.r},${c.c}`));
}

test('initial board setup has 4 diagonal circle pieces and balanced P1-P2-P2-P1 square order', () => {
  const circles = createInitialCirclePieces();
  assert.equal(circles.length, 4);
  assert.deepEqual(
    circles.map((p) => [p.owner, p.shape, p.r, p.c]),
    [
      ['player1', 'circle', 1, 1],
      ['player1', 'circle', 5, 5],
      ['player2', 'circle', 1, 5],
      ['player2', 'circle', 5, 1],
    ]
  );
  assert.deepEqual(SQUARE_PLACEMENT_ORDER, [
    'player1',
    'player2',
    'player2',
    'player1',
  ]);

  const h = createEmptyHWalls();
  const v = createEmptyVWalls();
  assert.equal(h.length, BOARD_SIZE - 1);
  assert.equal(h[0].length, BOARD_SIZE);
  assert.equal(v.length, BOARD_SIZE);
  assert.equal(v[0].length, BOARD_SIZE - 1);
});

test('square piece moves 0 or 1-2 straight orthogonal cells and never turns 90 degrees or passes blockers', () => {
  const h = createEmptyHWalls();
  const v = createEmptyVWalls();
  const sq: Piece = { id: 'sq', owner: 'player1', shape: 'square', r: 3, c: 3 };
  const blocker: Piece = { id: 'blk', owner: 'player2', shape: 'circle', r: 3, c: 4 };
  // Wall north of (3,3) -> hWalls[2][3]
  h[2][3] = 'P2';

  const moves = coordSet(getValidMovesForPiece(sq, [sq, blocker], h, v));

  // Stay
  assert.equal(moves.has('3,3'), true);
  // North blocked by wall -> neither (2,3) nor (1,3)
  assert.equal(moves.has('2,3'), false);
  assert.equal(moves.has('1,3'), false);
  // East blocked by piece at (3,4) -> neither (3,4) nor (3,5)
  assert.equal(moves.has('3,4'), false);
  assert.equal(moves.has('3,5'), false);
  // South & West open for 1 and 2 steps
  assert.equal(moves.has('4,3'), true);
  assert.equal(moves.has('5,3'), true);
  assert.equal(moves.has('3,2'), true);
  assert.equal(moves.has('3,1'), true);
  // No diagonal / 90-degree turns
  assert.equal(moves.has('4,2'), false);
  assert.equal(moves.has('2,2'), false);
});

test('circle piece moves 0, 1 orthogonal, or 1+90-degree turn (never straight 2 cells)', () => {
  const h = createEmptyHWalls();
  const v = createEmptyVWalls();
  const circ: Piece = { id: 'c1', owner: 'player1', shape: 'circle', r: 3, c: 3 };
  // Block both ways to reach (2,2): wall north of (3,3) and wall west of (3,3)
  h[2][3] = 'P1';
  v[3][2] = 'P1';

  const moves = coordSet(getValidMovesForPiece(circ, [circ], h, v));

  // Stay
  assert.equal(moves.has('3,3'), true);
  // South (4,3) and East (3,4) reachable
  assert.equal(moves.has('4,3'), true);
  assert.equal(moves.has('3,4'), true);
  // Straight 2 steps forbidden for circle!
  assert.equal(moves.has('5,3'), false);
  assert.equal(moves.has('3,5'), false);
  // 90-degree turns from (4,3) -> (4,2) and (4,4)
  assert.equal(moves.has('4,2'), true);
  assert.equal(moves.has('4,4'), true);
  // 90-degree turns from (3,4) -> (2,4) and (4,4)
  assert.equal(moves.has('2,4'), true);
  // (2,2) unreachable because both (2,3) and (3,2) were blocked by walls
  assert.equal(moves.has('2,2'), false);
});

test('softlock prevention excludes destination cells with zero available internal wall edges', () => {
  const h = createEmptyHWalls();
  const v = createEmptyVWalls();
  // Corner (0,0) only has two internal edges: hWalls[0][0] (down) and vWalls[0][0] (right).
  // Place hWalls[0][0], leave vWalls[0][0] open so (0,1) can reach (0,0)... wait:
  // If piece moves from (0,1) to (0,0) across open vWalls[0][0], (0,0) still has vWalls[0][0] open!
  // Instead, enclose (0,1) on right & bottom & left except wait: if a cell is reachable, the entry edge is open,
  // EXCEPT for 0-step stay when a piece is completely boxed in on all internal edges!
  h[0][0] = 'P1';
  v[0][0] = 'P2';
  const trapped: Piece = { id: 't1', owner: 'player1', shape: 'square', r: 0, c: 0 };

  assert.equal(getAvailableWallsAt(0, 0, h, v).length, 0);
  assert.equal(getValidMovesForPiece(trapped, [trapped], h, v).length, 0);

  // Outer borders are never returned as wall slots for (0,0) when open
  const openH = createEmptyHWalls();
  const openV = createEmptyVWalls();
  const cornerSlots = getAvailableWallsAt(0, 0, openH, openV);
  assert.equal(cornerSlots.length, 2);
});

test('BFS territory analysis separates regions accurately, avoids double-counting multiple own pieces, and scores neutral 0', () => {
  let h = createEmptyHWalls();
  let v = createEmptyVWalls();

  // Build full vertical wall dividing columns 0..2 (21 cells) from columns 3..6 (28 cells)
  for (let r = 0; r < BOARD_SIZE; r++) {
    const res = applyWallPlacement({ orientation: 'v', r, c: 2 }, 'player1', h, v);
    h = res.hWalls;
    v = res.vWalls;
  }

  // Also seal off bottom-right 2x2 corner (r=5..6, c=5..6 -> 4 neutral empty cells)
  // hWalls[4][5], hWalls[4][6], vWalls[5][4], vWalls[6][4]
  h[4][5] = 'P2';
  h[4][6] = 'P2';
  v[5][4] = 'P2';
  v[6][4] = 'P2';

  const pieces: Piece[] = [
    // Two P1 pieces inside the SAME left region (21 cells) -> must count 21 ONCE, not 42!
    { id: 'p1-a', owner: 'player1', shape: 'circle', r: 1, c: 1 },
    { id: 'p1-b', owner: 'player1', shape: 'square', r: 4, c: 0 },
    // P2 pieces inside the right non-corner region (28 - 4 = 24 cells)
    { id: 'p2-a', owner: 'player2', shape: 'circle', r: 1, c: 5 },
    { id: 'p2-b', owner: 'player2', shape: 'square', r: 2, c: 4 },
  ];

  const analysis = analyzeTerritories(pieces, h, v);
  assert.equal(analysis.isSeparated, true);
  assert.equal(analysis.p1Score, 21);
  assert.equal(analysis.p2Score, 24);
  assert.equal(analysis.neutralScore, 4);
  assert.equal(analysis.p1Score + analysis.p2Score + analysis.neutralScore, 49);

  // Removing 1 wall between col 2 and col 3 reconnects P1 and P2 -> NOT separated
  v[3][2] = null;
  const connected = analyzeTerritories(pieces, h, v);
  assert.equal(connected.isSeparated, false);
});
