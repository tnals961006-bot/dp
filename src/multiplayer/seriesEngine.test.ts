import test from 'node:test';
import assert from 'node:assert/strict';
import type { GameId } from '../games/types';
import type { HostAuthoritativeState as Host, PlayerRole } from './types';
import {
  advanceSeries, createSeries, finishSet, projectSeriesPublic, SERIES_GAMES, submitChoice,
  type SeriesHostState, type SeriesPublicView,
} from './seriesEngine';
import {
  advanceSeriesClock, applyValidatedInput, createInitialHostState, restoreEngineViews,
  startEngineGame, validatePlayerInput,
} from './protocol';
import { recordFinal } from './seriesSeason';

const names = { p1: '수민', p2: '민수' };
const fresh = (selectedGame: GameId | null = null) => createInitialHostState({
  roomCode: '4812', createdAt: 1234, names, pieces: { p1: 0, p2: 0 }, selectedGame,
});
const view = (h: Host): SeriesPublicView => JSON.parse(h.publicSnapshot.seriesViewJson!);
const raw = (h: Host): SeriesHostState => JSON.parse(h.seriesJson!);
let seq = 0;
function input(h: Host, action: unknown) {
  return {
    sessionId: h.publicSnapshot.sessionId, inputId: 'test-' + ++seq,
    type: 'GAME_ACTION', round: h.round, ts: seq, payload: { actionJson: JSON.stringify(action) },
  };
}
function play(h: Host, r: PlayerRole, a: unknown, now = 1000): Host {
  const m = input(h, a);
  assert.equal(validatePlayerInput(r, m, h).status, 'accepted');
  const next = applyValidatedInput(r, m, h, now);
  assert.ok(!next.privateSnapshots[r].error, next.privateSnapshots[r].error?.message);
  assert.equal(validatePlayerInput(r, m, next).status, 'duplicate');
  return next;
}
const act = (command: string, gameId?: string) => ({ type: 'SERIES', command, gameId });
const rejected = (h: Host, a: unknown) => assert.equal(validatePlayerInput('p1', input(h, a), h).status, 'invalid');

function ready(first: GameId, second: GameId) {
  let h = play(fresh(), 'p1', act('OPEN'));
  const ban = SERIES_GAMES.find(g => g !== first && g !== second);
  h = play(play(h, 'p1', act('SUBMIT_BAN', ban)), 'p2', act('SUBMIT_BAN', ban));
  h = advanceSeriesClock(advanceSeriesClock(h, 4000), 6500);
  h = play(play(h, 'p2', act('SUBMIT_PICK', second), 7000), 'p1', act('SUBMIT_PICK', first), 7000);
  return advanceSeriesClock(advanceSeriesClock(h, 10000), 11800);
}

test('all 630 legal ban/pick combinations exclude bans, avoid repeats, and label shared picks', () => {
  let count = 0;
  for (const a of SERIES_GAMES) for (const b of SERIES_GAMES) {
    const bans = submitChoice(submitChoice(createSeries('test'), 'p1', a, 0), 'p2', b, 0);
    const pick = advanceSeries(advanceSeries(bans, 3000), 5500);
    const games = SERIES_GAMES.filter(g => g !== a && g !== b);
    for (const x of games) for (const y of games) {
      count++;
      const both = submitChoice(submitChoice(pick, 'p1', x, 6000), 'p2', y, 6000);
      const { lineup } = advanceSeries(both, 9000, () => 0.999);
      assert.equal(lineup.length, 3);
      assert.equal(new Set(lineup.map(s => s.gameId)).size, 3);
      assert.ok(lineup.every(s => games.includes(s.gameId)));
      assert.equal(lineup[0].gameId, x);
      if (x !== y) assert.equal(lineup[1].gameId, y);
      assert.deepEqual(lineup.map(s => s.pickedBy), x === y ? ['both', 'random', 'random'] : ['p1', 'p2', 'random']);
    }
  }
  assert.equal(count, 630);
});

test('TV clock is authoritative and neither public nor opponent data reveals choices during countdown', () => {
  let h = play(fresh(), 'p2', act('OPEN'));
  rejected(h, act('SUBMIT_BAN', '__proto__'));
  rejected(h, act('START_SET'));
  rejected(h, act('RESET'));
  h = play(h, 'p1', act('SUBMIT_BAN', 'gradation'));
  rejected(h, act('SUBMIT_BAN', 'wall-baduk'));
  rejected(h, act('LOBBY'));
  assert.equal(h.privateSnapshots.p1.canAct, false);
  assert.equal(h.privateSnapshots.p2.canAct, true);
  assert.match(h.privateSnapshots.p1.seriesViewJson!, /gradation/);
  assert.doesNotMatch(JSON.stringify([h.publicSnapshot, h.privateSnapshots.p2]), /gradation/);
  h = play(h, 'p2', act('SUBMIT_BAN', 'hit-stay'));
  assert.equal(advanceSeriesClock(h, 3999), h);
  assert.doesNotMatch(JSON.stringify([h.publicSnapshot, h.privateSnapshots.p1]), /hit-stay/);
  assert.equal(view(h).revealedBans, null);
  assert.deepEqual(JSON.parse(h.privateSnapshots.p1.seriesViewJson!).availableForPick, []);
  rejected(h, act('COMPLETE_BAN_REVEAL'));
  h = advanceSeriesClock(h, 4000);
  assert.deepEqual(view(h).revealedBans, { p1: 'gradation', p2: 'hit-stay' });
  assert.equal(advanceSeriesClock(h, 6499), h);
  h = advanceSeriesClock(h, 6500);
  assert.deepEqual(JSON.parse(h.privateSnapshots.p1.seriesViewJson!).availableForPick,
    SERIES_GAMES.filter(g => g !== 'gradation' && g !== 'hit-stay'));
  rejected(h, act('SUBMIT_PICK', 'gradation'));
  rejected(h, act('SUBMIT_PICK', 'not-a-game'));
  h = play(h, 'p1', act('SUBMIT_PICK', 'card-janggi'), 7000);
  h = play(h, 'p2', act('SUBMIT_PICK', 'point-omok'), 7000);
  assert.doesNotMatch(JSON.stringify([h.publicSnapshot, h.privateSnapshots.p1]), /point-omok/);
  assert.doesNotMatch(JSON.stringify([h.publicSnapshot, h.privateSnapshots.p2]), /card-janggi/);
  assert.deepEqual(view(h).lineup, []);
  h = advanceSeriesClock(h, 10000);
  assert.equal(view(h).lineup.length, 3);
  rejected(h, act('START_SET'));
  h = advanceSeriesClock(h, 11800);
  assert.deepEqual(view(restoreEngineViews(h)).lineup, view(h).lineup);
  assert.equal(validatePlayerInput('p1', { ...input(h, {}), type: 'READY_TOGGLE' }, h).status, 'invalid');
});

test('all six engines start, survive reload and reject stale starts, result injection and lobby bypasses', () => {
  for (const id of SERIES_GAMES) {
    const lobby = ready(id, id);
    const stale = input(lobby, act('START_SET'));
    const h = play(lobby, 'p2', act('START_SET'));
    assert.equal(h.selectedGame, id);
    assert.equal(validatePlayerInput('p1', stale, h).status, 'duplicate');
    assert.equal(validatePlayerInput('p1', { ...input(h, {}), type: 'RETURN_LOBBY' }, h).status, 'invalid');
    for (const cmd of ['START_SET', 'OPEN', 'RESET', 'RECORD_SET_WIN', 'LOBBY']) rejected(h, act(cmd));
    const restored = restoreEngineViews(h);
    assert.equal(restored.publicSnapshot.gameViewJson, h.publicSnapshot.gameViewJson);
    assert.equal(view(restored).phase, 'in-game');
    if (id === 'card-janggi') {
      assert.equal(JSON.parse(h.publicSnapshot.gameViewJson!).targetWins, 1);
      assert.equal(JSON.parse(startEngineGame(fresh(id))!.publicSnapshot.gameViewJson!).targetWins, 2);
    }
  }
});

test('equation draw replays same slot, then hit-stay clinches 2-0 without double awards through reload', () => {
  const a = '123+4=127', b = '222-2=220';
  let h = ready('formula-light', 'hit-stay');
  const now = Date.now() + 1_000_000;
  for (const draw of [true, false]) {
    h = play(h, 'p2', act('START_SET'));
    h = play(h, 'p1', { type: 'SECRET', equation: a });
    h = play(h, 'p2', { type: 'SECRET', equation: b });
    h = play(h, 'p1', { type: 'GUESS', guess: draw ? b : a });
    h = play(h, 'p2', { type: 'GUESS', guess: a }, now);
    assert.equal(view(h).phase, 'set-result');
    rejected(h, act('START_SET'));
    h = advanceSeriesClock(restoreEngineViews(h), now + 3000);
    assert.equal(view(h).currentSetIndex, draw ? 0 : 1);
    assert.deepEqual(view(h).wins, { p1: 0, p2: draw ? 0 : 1 });
    assert.equal(view(h).lineup[0].draws, 1);
    assert.equal(view(h).lineup[0].moment?.gameId, draw ? undefined : 'formula-light');
    assert.equal(h.publicSnapshot.gameViewJson, undefined);
  }
  h = play(h, 'p1', act('START_SET'));
  for (let i = 0; i < 5; i++) {
    const first = i % 2 === 0 ? 'p1' : 'p2';
    h = play(h, first, { type: 'ROLL' });
    h = play(h, first, { type: 'FOLD' });
    h = play(h, 'p2', { type: 'FINISH_ROUND' }, now);
  }
  assert.equal(view(h).seriesWinner, 'p2');
  assert.equal(view(h).lineup[2].winner, null);
  assert.equal(view(h).lineup[1].moment?.hidePrivateDetails, true);
  assert.equal(view(h).phase, 'series-finished');
  const done = advanceSeriesClock(restoreEngineViews(h), now + 3000);
  assert.deepEqual(done.publicSnapshot.pieces, { p1: 0, p2: 2 });
  assert.equal(finishSet(raw(done), 'draw', now).phase, 'series-finished');
  rejected(done, act('START_SET'));
  assert.equal(play(done, 'p1', act('LOBBY')).seriesJson, undefined);
  const rematch = play(done, 'p2', act('RESET'));
  assert.notEqual(view(rematch).id, view(done).id);
  assert.deepEqual(view(rematch).wins, { p1: 0, p2: 0 });
  assert.deepEqual(view(rematch).lineup, []);
});

test('decider after 1-1, draw at match point, and one season entry regardless of reload or swapped seats', () => {
  let s = raw(ready('point-omok', 'wall-baduk'));
  for (const winner of ['p1', 'p2', 'draw', 'p1'] as const) {
    s = finishSet({ ...s, phase: 'in-game' }, winner === 'draw' ? winner : { winner, summary: '완료' }, 100);
    if (winner === 'draw') {
      assert.deepEqual(s.wins, { p1: 1, p2: 1 });
      assert.equal(s.currentSetIndex, 2);
    }
    s = advanceSeries(s, 3100);
  }
  assert.equal(s.seriesWinner, 'p1');
  assert.deepEqual(s.lineup.map(slot => slot.winner), ['p1', 'p2', 'p1']);
  const data = new Map<string, string>();
  const store: Storage = {
    get length() { return data.size; }, getItem: k => data.get(k) ?? null,
    key: i => [...data.keys()][i] ?? null, setItem: (k, v) => { data.set(k, v); },
    removeItem: k => { data.delete(k); }, clear: () => data.clear(),
  };
  const v = projectSeriesPublic(s);
  recordFinal(store, v, names);
  assert.deepEqual(recordFinal(store, v, names), { p1: 1, p2: 0 });
  assert.deepEqual(recordFinal(store, { ...v, id: 'another' }, { p1: names.p2, p2: names.p1 }), { p1: 1, p2: 1 });
});
