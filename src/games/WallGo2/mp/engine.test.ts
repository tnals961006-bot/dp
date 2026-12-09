import test from 'node:test';
import assert from 'node:assert/strict';
import { wallGoEngine as E, type WGState, pidOf } from './engine';
import { getAvailableWallsAt, getValidMovesForPiece } from '../logic';

function ok(r: ReturnType<typeof E.apply>): WGState {
  if ('error' in r) throw new Error(r.error);
  return r.state;
}

test('placement order, move+wall turns, territory finish', () => {
  let s = E.init({ p1: 'a', p2: 'b' });
  assert.ok('error' in E.apply(s, 'p2', { type: 'PLACE', r: 0, c: 0 }));
  s = ok(E.apply(s, 'p1', { type: 'PLACE', r: 0, c: 0 }));
  s = ok(E.apply(s, 'p2', { type: 'PLACE', r: 0, c: 6 }));
  s = ok(E.apply(s, 'p2', { type: 'PLACE', r: 6, c: 0 }));
  s = ok(E.apply(s, 'p1', { type: 'PLACE', r: 6, c: 6 }));
  assert.equal(s.phase, 'move');
  let guard = 0;
  while (!E.outcome(s) && s.phase !== 'draw' && guard++ < 300) {
    const mine = s.pieces.filter((p) => p.owner === pidOf(s.turn));
    let moved = false;
    for (const p of mine) {
      const moves = getValidMovesForPiece(p, s.pieces, s.hWalls, s.vWalls);
      if (!moves.length) continue;
      const mv = moves[guard % moves.length];
      s = ok(E.apply(s, s.turn, { type: 'MOVE', pieceId: p.id, r: mv.r, c: mv.c }));
      const piece = s.pieces.find((x) => x.id === p.id)!;
      const w = getAvailableWallsAt(piece.r, piece.c, s.hWalls, s.vWalls)[0];
      s = ok(E.apply(s, s.turn, { type: 'WALL', orientation: w.orientation, r: w.r, c: w.c }));
      moved = true;
      break;
    }
    assert.ok(moved);
  }
  assert.ok(E.outcome(s) || s.phase === 'draw');
});
