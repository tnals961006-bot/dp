import test from 'node:test';
import assert from 'node:assert/strict';
import { cardJanggiEngine as E, type CJState } from './engine';
import { getMovablePieceIds, getValidMovesForPiece } from '../logic';

function ok(r: ReturnType<typeof E.apply>): CJState {
  if ('error' in r) throw new Error(r.error);
  return r.state;
}
const pid = (r: 'p1' | 'p2') => (r === 'p1' ? 'player1' : 'player2');

test('simultaneous setup, alternating moves, passes and refills until a winner', () => {
  let s = E.init({ p1: 'a', p2: 'b' });
  assert.ok('error' in E.apply(s, 'p2', { type: 'QUEUE', queue: ['mouse', 'zebra', 'baboon', 'elephant', 'giraffe'] }), 'second player needs 4');
  s = ok(E.apply(s, 'p2', { type: 'QUEUE', queue: ['mouse', 'zebra', 'baboon', 'elephant'] }));
  s = ok(E.apply(s, 'p1', { type: 'QUEUE', queue: ['mouse', 'zebra', 'baboon', 'elephant', 'giraffe'] }));
  assert.equal(s.phase, 'playing');
  assert.equal(s.turn, 'p1');
  let guard = 0;
  while (!E.outcome(s) && guard++ < 400) {
    if (s.phase === 'round-over') { s = ok(E.apply(s, 'display', { type: 'NEXT_ROUND' })); continue; }
    if (s.phase === 'setup') {
      for (const r of ['p1', 'p2'] as const) {
        const n = (E.privateView(s, r) as { requiredCount: number | null }).requiredCount;
        if (n) s = ok(E.apply(s, r, { type: 'QUEUE', queue: (['giraffe', 'elephant', 'baboon', 'zebra', 'mouse'] as const).slice(0, n) }));
      }
      continue;
    }
    if (s.phase === 'refill') { s = ok(E.apply(s, s.turn, { type: 'QUEUE', queue: ['giraffe', 'mouse', 'elephant', 'zebra', 'baboon'] })); continue; }
    const movable = getMovablePieceIds(pid(s.turn), s.activeCard!, s.pieces);
    if (movable.length === 0) { s = ok(E.apply(s, s.turn, { type: 'PASS' })); continue; }
    // prefer captures / king moves forward: pick first move
    const piece = s.pieces.find((p) => p.id === movable[0])!;
    const mv = getValidMovesForPiece(piece, s.activeCard!, s.pieces)[0];
    assert.ok('error' in E.apply(s, s.turn === 'p1' ? 'p2' : 'p1', { type: 'MOVE', pieceId: piece.id, r: mv.r, c: mv.c }));
    s = ok(E.apply(s, s.turn, { type: 'MOVE', pieceId: piece.id, r: mv.r, c: mv.c }));
  }
  assert.ok(E.outcome(s), 'match finished');
});
