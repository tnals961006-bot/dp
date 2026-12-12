import test from 'node:test';
import assert from 'node:assert/strict';
import type { GameId } from '../games/types';
import type { HostAuthoritativeState as Host, PlayerRole } from './types';
import {
  advanceSeries, createSeries, finishSet, projectSeriesPublic, SERIES_GAMES, submitChoice,
  type SeriesHostState, type SeriesPublicView,
} from './seriesEngine';
import {
  advanceRoomClock, advanceSeriesClock, applyValidatedInput, createInitialHostState, restoreEngineViews,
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
    h = play(h, first === 'p1' ? 'p2' : 'p1', { type: 'KEEP_HAND', round: i + 1 });
    h = play(h, 'p2', { type: 'FINISH_ROUND' }, now);
  }
  assert.equal(view(h).seriesWinner, 'p2');
  assert.equal(view(h).lineup[2].winner, null);
  assert.equal(view(h).lineup[1].moment?.hidePrivateDetails, true);
  assert.equal(view(h).phase, 'series-finished');
  const done = advanceSeriesClock(restoreEngineViews(h), now + 3000);
  assert.deepEqual(done.publicSnapshot.pieces, { p1: 0, p2: 5 });
  assert.deepEqual(restoreEngineViews(done).publicSnapshot.pieces, { p1: 0, p2: 5 });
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

test('2–1 finish pays 5 and 1, without carrying the previous set into the next or repeating a bonus', () => {
  let h = ready('formula-light','hit-stay');
  // Exercise the deciding set with a fixed draw from the remaining four games.
  const series = raw(h);
  series.lineup[2].gameId = 'gradation';
  h = { ...h, seriesJson: JSON.stringify(series) };
  h = play(h,'p1',act('START_SET'));
  const a = '123+4=127', b = '222+2=224';
  h = play(h,'p1',{type:'SECRET',equation:a});
  h = play(h,'p2',{type:'SECRET',equation:b});
  h = play(h,'p1',{type:'GUESS',guess:b});
  h = play(h,'p2',{type:'GUESS',guess:b});
  h = advanceSeriesClock(h,4000);
  assert.deepEqual(view(h).wins,{p1:1,p2:0});
  h = play(h,'p2',act('START_SET'));
  for(let round = 1; round <= 5; round++) {
    const first = round % 2 ? 'p1' : 'p2';
    h = play(h,first,{type:'ROLL'});
    h = play(h,first,{type:'FOLD'});
    h = play(h,first==='p1'?'p2':'p1',{type:'KEEP_HAND',round});
    h = play(h,'p2',{type:'FINISH_ROUND'});
  }
  h = advanceSeriesClock(h,4000);
  assert.deepEqual(h.publicSnapshot.pieces,{p1:1,p2:1});
  const stale = input(h,act('START_SET'));
  h = play(h,'p1',act('START_SET'));
  assert.equal(validatePlayerInput('p2',stale,h).status,'duplicate');
  assert.equal(h.selectedGame,'gradation');
  h = play(h,'p1',{ type:'SETUP', arrangement:[1,2,3,4,5,6,7] });
  h = play(h,'p2',{ type:'SETUP', arrangement:[0,1,2,3,4,5,6] });
  for (let slot = 0; slot < 7; slot++) {
    const first = slot % 2 ? 'p2' : 'p1';
    h = play(h,first,{type:'PICK',slot});
    h = play(h,first==='p1'?'p2':'p1',{type:'PICK',slot});
    h = play(advanceRoomClock(h,2200),'p2',{type:'NEXT'},2300);
  }
  assert.deepEqual(view(h).wins,{p1:2,p2:1});
  assert.equal(view(h).bonus,3);
  assert.deepEqual(h.publicSnapshot.pieces,{p1:5,p2:1});
  const restored = restoreEngineViews(restoreEngineViews(h));
  assert.deepEqual(restored.publicSnapshot.pieces,{p1:5,p2:1});
  assert.deepEqual(play(restored,'p1',act('RESET')).publicSnapshot.pieces,{p1:5,p2:1});
});

test('season recording keeps profiles off both phones and handles same-name opponents swapping seats',()=>{
  const ids = {p1:'aaaaaaaa-1111-4111-8111-111111111111',p2:'bbbbbbbb-2222-4222-8222-222222222222'};
  let h = play(fresh(),'p1',act('OPEN'));
  for (const who of ['p1','p2'] as const)
    h = play(h,who,{...act('SUBMIT_BAN','gradation'),profile:ids[who]});
  assert.deepEqual(raw(h).profiles,ids);
  assert.doesNotMatch(JSON.stringify([h.publicSnapshot,h.privateSnapshots]),/aaaaaaaa|bbbbbbbb/);
  const data = new Map<string,string>();
  const store: Storage = {
    get length() { return data.size; }, getItem: k => data.get(k) ?? null,
    key: i => [...data.keys()][i] ?? null, setItem: (k,v) => {data.set(k,v);},
    removeItem: k => {data.delete(k);}, clear: () => data.clear(),
  };
  const same = {p1:'선수',p2:'선수'};
  let s = raw(ready('hit-stay','gradation'));
  for (const now of [1,2]) s = finishSet({...s,phase:'in-game'},{winner:'p1',summary:'win'},now);
  const v = projectSeriesPublic(s);
  assert.deepEqual(recordFinal(store,v,same,ids),{p1:1,p2:0});
  assert.deepEqual(recordFinal(store,v,same,{p1:ids.p2,p2:ids.p1}),{p1:0,p2:1});
  assert.equal(store.length,1);
  const entry = JSON.parse([...data.values()][0]);
  assert.equal(entry.finishedAt,2);
  assert.equal(entry.sets.length,2);
  assert.deepEqual(entry.earned,{p1:5,p2:0});
  assert.doesNotMatch([...data.values()][0],/moment|summary|bans|picks|secretData/);
});

test('대기실 복귀는 요청한 쪽이 스스로 승인할 수 없으며, 거절과 재요청을 구분한다', () => {
  const ask = { type: 'ASK_EXIT' };
  const answer = (id: string, accept = true) => ({ type: 'ANSWER_EXIT', id, accept });
  for (const base of [
    startEngineGame(fresh('gradation'))!,
    play(fresh(), 'p2', act('OPEN')),
    ready('formula-light', 'gradation'),
    play(ready('formula-light', 'gradation'), 'p2', act('START_SET')),
  ]) {
    let h = play(base, 'p1', ask);
    const request = h.publicSnapshot.exitRequest!;
    assert.equal(request.by, 'p1');
    rejected(h, answer(request.id));
    const before = h.secretData;
    h = play(h, 'p2', answer(request.id, false));
    assert.equal(h.publicSnapshot.exitRequest, null);
    assert.deepEqual(h.secretData, before);
    h = play(h, 'p1', ask);
    assert.equal(validatePlayerInput('p2', input(h, answer(request.id)), h).status, 'duplicate');
    h = play(h, 'p2', answer(h.publicSnapshot.exitRequest!.id));
    assert.equal(h.stage, 'lobby');
    assert.equal(h.selectedGame, null);
    assert.ok(!h.seriesJson && !h.publicSnapshot.exitRequest && !h.privateSnapshots.p1.gameViewJson);
    assert.deepEqual(h.publicSnapshot.pieces, base.publicSnapshot.pieces);
    assert.notEqual(h.publicSnapshot.sessionId, base.publicSnapshot.sessionId);
  }
});

test('경기 중단 요청은 이미 끝난 경기나 다음 경기로 넘어가지 않는다', () => {
  let h = startEngineGame(fresh('formula-light'))!;
  h = play(h, 'p1', { type: 'SECRET', equation: '100-25=75' });
  h = play(h, 'p2', { type: 'SECRET', equation: '2^3+1=3×3' });
  h = play(h, 'p1', { type: 'ASK_EXIT' });
  const id = h.publicSnapshot.exitRequest!.id;
  h = play(h, 'p1', { type: 'GUESS', guess: '2^3+1=3×3' });
  h = play(h, 'p2', { type: 'GUESS', guess: '2×3=6=1+5' });
  assert.equal(h.publicSnapshot.exitRequest, null);
  assert.equal(h.publicSnapshot.pieces.p1, 1);
  assert.equal(validatePlayerInput('p2', input(h, { type: 'ANSWER_EXIT', id, accept: true }), h).status, 'duplicate');
});
