import test from 'node:test';
import assert from 'node:assert/strict';
import type { GameId } from '../games/types';
import type { HostAuthoritativeState as Host, PlayerRole } from './types';
import type { PGPublicState } from '../games/PointGomoku/types';
import { clinchingPlayer } from '../games/Gradation/mp/engine';
import { createInitialPointGomokuState, setBoardCell } from '../games/PointGomoku/engine';
import {
  advanceRoomClock, applyEngineAction, applyValidatedInput, createInitialHostState,
  projectEngineState, restoreEngineViews, roomDeadline, roomLobby, startEngineGame, validatePlayerInput,
} from './protocol';

const names = {p1:'A', p2:'B'};
const fresh = (selectedGame: GameId) => startEngineGame(createInitialHostState({
  names, roomCode:'7890', createdAt:100, selectedGame, pieces:{p1:0,p2:0},
}), 100)!;
let seq = 0;
const msg = (h:Host, action:unknown) => ({
  inputId:String(++seq), ts:100, round:h.round, sessionId:h.publicSnapshot.sessionId,
  type:'GAME_ACTION', payload:{actionJson:JSON.stringify(action)},
});
function play(h:Host, role: PlayerRole, action:unknown, now=1000) {
  const input = msg(h,action);
  assert.equal(validatePlayerInput(role,input,h).status,'accepted');
  const next = applyValidatedInput(role,input,h,now);
  assert.ok(!next.privateSnapshots[role].error, next.privateSnapshots[role].error?.message);
  for (const p of ['p1','p2'] as const) {
    assert.equal(next.privateSnapshots[p].revision,next.publicSnapshot.revision);
  }
  return next;
}
const view = (h:Host) => JSON.parse(h.publicSnapshot.gameViewJson!);
const fromTV = (h:Host,a:unknown) => applyEngineAction(h,'display',JSON.stringify(a));

test('a delayed call cannot land in the next betting street of the same round', () => {
  let h = play(fresh('hit-stay'),'p1',{type:'ROLL'});
  const stale = msg(h,{type:'CALL'});
  h = play(h,'p1',{type:'CALL'});
  h = play(h,'p2',{type:'CALL'});
  h = play(h,'p1',{type:'STAY'});
  h = play(h,'p2',{type:'STAY'});
  assert.equal(view(h).round,1);
  assert.equal(h.turn,'p1');
  assert.equal(validatePlayerInput('p1',stale,h).status,'duplicate');
  assert.equal(validatePlayerInput('p1',msg(h,{type:'CALL'}),h).status,'accepted');
});

test('simultaneous setup accepts both phones from the same snapshot and hides equal-color positions', () => {
  const arrangement=[1,2,3,4,5,6,7];
  const begin = fresh('gradation');
  const setup = {type:'SETUP',arrangement};
  const simultaneous=msg(begin,setup);
  const first=play(begin,'p1',setup);
  assert.equal(first.privateSnapshots.p1.canAct,false);
  assert.equal(first.publicSnapshot.simultaneous,true);
  assert.equal(validatePlayerInput('p2',simultaneous,first).status,'accepted');
  const h=applyValidatedInput('p2',simultaneous,first);
  assert.equal(h.publicSnapshot.simultaneous,false);
  const left=play(h,'p1',{type:'PICK',slot:0});
  const right=play(h,'p1',{type:'PICK',slot:6});
  assert.deepEqual(left.publicSnapshot,right.publicSnapshot);
  assert.deepEqual(left.privateSnapshots.p2,right.privateSnapshots.p2);
  assert.notDeepEqual(left.privateSnapshots.p1,right.privateSnapshots.p1);
});

test('fold only settles once and a late disclosure or resumed TV keeps the hand private',()=>{
  let h=play(fresh('hit-stay'),'p1',{type:'ROLL'});
  h=play(h,'p1',{type:'RAISE',amount:5});
  h=play(h,'p2',{type:'FOLD'});
  assert.equal(view(h).fold.pot,7);
  assert.equal(view(h).fold.net,1);
  assert.equal(h.turn,'p1');
  assert.equal(roomDeadline(h),9000);
  assert.equal(advanceRoomClock(h,8999),h);
  assert.equal(fromTV(h,{type:'FINISH_ROUND'}),h);
  assert.ok(applyEngineAction(h,'p2',JSON.stringify({type:'FINISH_ROUND'}),2000).privateSnapshots.p2.error);
  const show={type:'SHOW_HAND',round:1};
  const early=play(h,'p1',show,8999);
  assert.equal(view(early).fold.revealed,true);
  assert.equal(view(early).hands.p2[1].value,null);
  for(const end of [restoreEngineViews(h),advanceRoomClock(h,9000),play(h,'p1',show,9000),play(h,'p1',{type:'KEEP_HAND',round:1})]){
    assert.equal(view(end).fold.revealed,false);
    assert.equal(view(end).hands.p1[1].value,null);
    assert.deepEqual(view(end).chips,{p1:31,p2:29});
    assert.equal(roomDeadline(end),null);
    assert.equal(advanceRoomClock(end,12000),end);
    assert.equal(view(applyEngineAction(end,'p1',JSON.stringify(show))).fold.revealed,false);
  }
});

test('black-tube roles alternate across games, guesses never reveal the hidden choice before commitment',()=>{
  const arr=[1,2,3,4,5,6,7];
  let h=fresh('gradation');
  let prior: PlayerRole|null=null;
  for(let game=0;game<2;game++) {
    h=play(play(h,'p1',{type:'SETUP',arrangement:arr}),'p2',{type:'SETUP',arrangement:arr});
    for(let slot=0;slot<7;slot++) {
      const first = slot%2 ? 'p2':'p1';
      h=play(h,first,{type:'PICK',slot});
      h=play(h,first==='p1'?'p2':'p1',{type:'PICK',slot});
      assert.equal(fromTV(h,{type:'NEXT'}),h);
      h=play(advanceRoomClock(h,2200),'p1',{type:'NEXT'});
    }
    const hider:PlayerRole=view(h).sd.duel.hider;
    assert.notEqual(hider,prior);
    prior=hider;
    const guesser=hider==='p1'?'p2':'p1';
    h=play(h,'p2',{type:'START_SD'});
    const low=play(h,hider,{type:'SD_PICK',value:1});
    const high=play(h,hider,{type:'SD_PICK',value:7});
    assert.deepEqual(low.publicSnapshot,high.publicSnapshot);
    assert.deepEqual(low.privateSnapshots[guesser],high.privateSnapshots[guesser]);
    h=play(restoreEngineViews(low),guesser,{type:'SD_PICK',value:1});
    h=play(advanceRoomClock(h,2200),'p2',{type:'SD_NEXT'});
    assert.equal(h.publicSnapshot.winnerRole,guesser);
    h=startEngineGame(roomLobby(h,'gradation'))!;
  }
});

test('dealer only predicts clinching when a win would put a lead beyond remaining rounds',()=>{
  assert.equal(clinchingPlayer({p1:2,p2:1},5),null);
  assert.equal(clinchingPlayer({p1:2,p2:1},6),'p1');
  assert.equal(clinchingPlayer({p1:1,p2:3},5),'p2');
  assert.equal(clinchingPlayer({p1:0,p2:4},6),null);
});

test('last bid, stones, line, announcement and one award survive TV reload',()=>{
  const pg=createInitialPointGomokuState({boardSize:19,minBid:0},()=>0.1);
  for(let c=0;c<4;c++)pg.board=setBoardCell(pg.board,19,3,c,'p1');
  let h=projectEngineState(fresh('point-omok'),pg,100,null);
  h=play(h,'p1',{type:'START'});
  h=play(h,'p1',{type:'CELLS',cells:[4,5,6].map(c=>({r:3,c}))});
  const bid=msg(h,{type:'BID',bids:[0,1,1]});
  h=play(h,'p1',{type:'BID',bids:[2,0,0]});
  assert.equal(validatePlayerInput('p2',bid,h).status,'accepted');
  h=applyValidatedInput('p2',bid,h);
  for(const step of ['countdown','bids','stones','line']) {
    h=restoreEngineViews(h);
    const v:PGPublicState=view(h);
    assert.equal(v.revealStep,step);
    assert.equal(v.winner,null);
    assert.equal(v.currentReveal===null,step==='countdown');
    assert.equal(v.board===pg.board,step==='countdown'||step==='bids');
    assert.equal(v.winningLine.length,step==='line'?5:0);
    assert.equal(h.publicSnapshot.pieces.p1,0);
    assert.equal(h.publicSnapshot.winnerRole,null);
    assert.doesNotMatch(h.privateSnapshots.p1.gameViewJson!,/승리|패배/);
    assert.equal(fromTV(h,{type:'NEXT'}),h);
    h=fromTV(h,{type:'ADVANCE_REVEAL',turn:1,step});
  }
  assert.equal(h.publicSnapshot.winnerRole,'p1');
  assert.equal(restoreEngineViews(h).publicSnapshot.pieces.p1,1);
});
