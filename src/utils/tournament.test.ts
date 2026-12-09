import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_PLAYERS,
  MATCH_WIN_PIECES,
  TOURNAMENT_BONUS_PIECES,
  advanceTournamentRound,
  awardPieces,
  createTournament,
  getOpponentId,
  recordTournamentMatchResult,
  resetAllPieces,
  sanitizeNickname,
  toggleTournamentSelection,
} from './tournament';
import type { GameId } from '../games/types';

test('single match awards +1 piece only to winner and reset clears both', () => {
  const afterP1Win = awardPieces(DEFAULT_PLAYERS, 'player1', MATCH_WIN_PIECES);
  assert.equal(afterP1Win.player1.pieces, 1);
  assert.equal(afterP1Win.player2.pieces, 0);

  const afterReset = resetAllPieces(afterP1Win);
  assert.equal(afterReset.player1.pieces, 0);
  assert.equal(afterReset.player2.pieces, 0);
});

test('nickname sanitization trims, caps length, and falls back to default when blank', () => {
  assert.equal(sanitizeNickname('  지석  ', 'player1'), '지석');
  assert.equal(sanitizeNickname('   ', 'player1'), DEFAULT_PLAYERS.player1.name);
  assert.equal(sanitizeNickname('123456789012345', 'player2'), '123456789012');
});

test('tournament selection caps at 3 distinct games and toggles off cleanly', () => {
  let selection: GameId[] = [];
  selection = toggleTournamentSelection(selection, 'gradation');
  selection = toggleTournamentSelection(selection, 'hit-stay');
  selection = toggleTournamentSelection(selection, 'formula-light');
  assert.deepEqual(selection, ['gradation', 'hit-stay', 'formula-light']);

  // Fourth game should be ignored while 3 are selected
  selection = toggleTournamentSelection(selection, 'wall-baduk');
  assert.deepEqual(selection, ['gradation', 'hit-stay', 'formula-light']);

  // Toggling existing game removes it and preserves order
  selection = toggleTournamentSelection(selection, 'hit-stay');
  assert.deepEqual(selection, ['gradation', 'formula-light']);
});

test('Bo3 Finals 2-0 sweep clinches early and grants +3 champion bonus', () => {
  let tournament = createTournament(['gradation', 'hit-stay', 'formula-light']);
  let players = DEFAULT_PLAYERS;

  const round1 = recordTournamentMatchResult(tournament, {
    winnerId: 'player1',
    loserId: 'player2',
  });
  assert.equal(round1.isSeriesOver, false);
  assert.equal(round1.matchPieces, 1);
  assert.equal(round1.bonusPieces, 0);
  assert.equal(round1.nextTournament.wins.player1, 1);
  assert.equal(round1.nextTournament.championId, null);

  players = awardPieces(players, 'player1', round1.totalAwarded);
  tournament = advanceTournamentRound(round1.nextTournament);
  assert.equal(tournament.currentRoundIndex, 1);

  const round2 = recordTournamentMatchResult(tournament, {
    winnerId: 'player1',
    loserId: 'player2',
  });
  assert.equal(round2.isSeriesOver, true);
  assert.equal(round2.matchPieces, 1);
  assert.equal(round2.bonusPieces, TOURNAMENT_BONUS_PIECES);
  assert.equal(round2.totalAwarded, 4);
  assert.equal(round2.nextTournament.championId, 'player1');

  players = awardPieces(players, 'player1', round2.totalAwarded);
  assert.equal(players.player1.pieces, 5);
  assert.equal(players.player2.pieces, 0);
});

test('Bo3 Finals 2-1 comeback awards champion bonus to final winner', () => {
  let tournament = createTournament(['wall-baduk', 'card-janggi', 'point-omok']);

  const r1 = recordTournamentMatchResult(tournament, {
    winnerId: 'player1',
    loserId: getOpponentId('player1'),
  });
  assert.equal(r1.isSeriesOver, false);
  tournament = advanceTournamentRound(r1.nextTournament);

  const r2 = recordTournamentMatchResult(tournament, {
    winnerId: 'player2',
    loserId: getOpponentId('player2'),
  });
  assert.equal(r2.isSeriesOver, false);
  assert.equal(r2.nextTournament.wins.player1, 1);
  assert.equal(r2.nextTournament.wins.player2, 1);
  tournament = advanceTournamentRound(r2.nextTournament);
  assert.equal(tournament.currentRoundIndex, 2);

  const r3 = recordTournamentMatchResult(tournament, {
    winnerId: 'player2',
    loserId: getOpponentId('player2'),
  });
  assert.equal(r3.isSeriesOver, true);
  assert.equal(r3.nextTournament.championId, 'player2');
  assert.equal(r3.bonusPieces, 3);
  assert.equal(r3.nextTournament.history.length, 3);
});
