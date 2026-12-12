import test from 'node:test';
import assert from 'node:assert/strict';
import { hitStayEngine as hs, type HSState } from '../games/HitStay/mp/engine';
import type { HSPublicView } from '../games/HitStay/mp/HitStayDisplay';
import { hitPeak, finalMoment } from './decisiveMomentBuilders';
import { tensionAudio } from './tensionAudio';

function fold(value:number): HSState {
  const s = hs.init({p1:'A', p2:'B'});
  const r = hs.apply({...s, phase:'betting-2', target:15, pot:18, turn:'p2',
    streetBets:{p1:12,p2:4}, hands:{
      p1:[1,2,3].map(i=>({id:String(i), value, faceUp:false})),
      p2:[{id:'private',value:7,faceUp:false}],
    }}, 'p2', {type:'FOLD'});
  assert.ok('state' in r);
  return r.state;
}
const view = (s:HSState) => hs.publicView(s) as HSPublicView;

test('hidden bust and normal fold have identical public highlights and ranking',()=>{
  const a = hitPeak(view(fold(9)),null)!;
  assert.deepEqual(a,hitPeak(view(fold(2)),null));
  assert.equal(a.moment.hidePrivateDetails,true);
  assert.doesNotMatch(JSON.stringify(a.moment),/버스트|합계|블러핑/);
  assert.equal(a.moment.metrics.at(-1)?.value,'+8칩');
});
test('only the winning phone can disclose its own hand in the correct round',()=>{
  const s = fold(9);
  const show = {type:'SHOW_HAND',round:s.round} as const;
  for (const actor of ['display','p2'] as const) assert.ok('error' in hs.apply(s,actor,show));
  assert.ok('error' in hs.apply(s,'p1',{...show,round:s.round+1}));
  const r = hs.apply(s,'p1',show);
  assert.ok('state' in r);
  const v = view(r.state);
  assert.equal(v.hands.p2[0].value,null);
  assert.equal(v.hands.p1[0].value,9);
  const peak = hitPeak(v,hitPeak(view(fold(2)),null))!;
  assert.match(peak.moment.badge,/버스트 블러핑/);
  assert.equal(hitPeak(view(fold(2)),peak),peak);
  assert.ok('error' in hs.apply(r.state,'p1',show));
});
test('gradation prefers the most recent close win and handles a tie-break',()=>{
  const history=['p2','p1','p1','p1'].map((winner,i)=>({winner,round:i+1,p1:{value:i===0?4:6,slot:0},p2:{value:5,slot:3}}));
  const result=finalMoment('gradation',{history,sd:{}},'p1')!;
  assert.equal(result.badge,'4라운드 · 1 차이');
  assert.equal(result.metrics[0].label,'● 검정');
  assert.equal(result.metrics[2].value,'3 : 1');
  history[3].p1.value = 9;
  assert.equal(finalMoment('gradation',{history,sd:{}},'p1')!.badge,'3라운드 · 1 차이');
  assert.match(finalMoment('gradation',{history,sd:{duel:{hider:'p2'},values:{p1:9,p2:9}}},'p1')!.headline,/맞혔/);
});
test('only a stone on the winning line qualifies',()=>{
  const cells = [0,1,2].map(c=>({coord:{r:1,c},label:'ABC'[c],winner:'p2',p1Bid:5,p2Bid:5+c}));
  const m=finalMoment('point-omok',{turnNumber:4,currentReveal:{cells},winningLine:cells.slice(1).map(c=>c.coord)},'p2');
  assert.equal(m?.badge,'4턴 · 1P 차이');
  assert.equal(m?.metrics[0].value,'2행 2열');
});
test('equation counts new matches, ignoring repeated and previously lost positions',()=>{
  const p1=['ggggrrrrr','ggggggrrr','rrrrrrggg'].map((s,i)=>({guess:String(i),signals:[...s].map(c=>c==='g'?'green':'red')}));
  const m=finalMoment('formula-light',{guesses:{p1}},'p1');
  assert.equal(m?.metrics[1].value,'+4칸');
  assert.equal(m?.metrics[2].value,'4 / 9칸');
});
test('janggi uses final card and actual move',()=>{
  const m=finalMoment('card-janggi',{round:2,lastMove:{from:{r:1,c:2},to:{r:0,c:2}},outcome:{card:'mouse',reason:'reach-goal'}},'p2');
  assert.match(m!.headline,/쥐.*본진/);
  assert.equal(m?.metrics[2].value,'1행 3열');
});
test('wall result does not credit the winner for the opponent’s last wall',()=>{
  const m=finalMoment('wall-baduk',{wallCount:15,lastTurn:{owner:'player2'},analysis:{p1Score:25,p2Score:21,neutralScore:3,isSeparated:true}},'p1');
  assert.match(m!.headline,/4칸 차이/);
  assert.equal(m?.metrics[2].value,'3칸');
});
test('silent context never schedules effects',()=>{
  const audio=tensionAudio(()=>null,()=>assert.fail());
  audio.lockAction(); audio.heartbeatTick(3); audio.dramaticReveal();
});
