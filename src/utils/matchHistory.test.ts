import test from 'node:test';
import assert from 'node:assert/strict';
import { appendMatchHistory, MATCH_HISTORY_LIMIT, summarizeHistory } from './matchHistory';

test('appendMatchHistory puts newest first and caps length', () => {
  let h = appendMatchHistory([], {
    gameId: 'gradation',
    winnerId: 'player1',
    winnerName: 'A',
    isFinals: false,
    playedAt: 1,
  });
  for (let i = 0; i < MATCH_HISTORY_LIMIT + 5; i++) {
    h = appendMatchHistory(h, {
      gameId: 'hit-stay',
      winnerId: 'player2',
      winnerName: 'B',
      isFinals: false,
      playedAt: i + 2,
    });
  }
  assert.equal(h.length, MATCH_HISTORY_LIMIT);
  assert.equal(h[0].winnerId, 'player2');
});

test('summarizeHistory counts wins, per-game records and current streak', () => {
  const base = { winnerName: 'x', isFinals: false };
  const h = [
    { ...base, id: '3', gameId: 'gradation', winnerId: 'player2', playedAt: 3 },
    { ...base, id: '2', gameId: 'gradation', winnerId: 'player2', playedAt: 2 },
    { ...base, id: '1', gameId: 'hit-stay', winnerId: 'player1', playedAt: 1 },
  ] as const;
  const s = summarizeHistory(h as never);
  assert.deepEqual(s.wins, { player1: 1, player2: 2 });
  assert.deepEqual(s.byGame.gradation, { player1: 0, player2: 2 });
  assert.deepEqual(s.streak, { playerId: 'player2', count: 2 });
});
