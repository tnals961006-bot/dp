import test from 'node:test'
import assert from 'node:assert/strict'
import {defaults,practice,apply,ended,preset} from './game'
import {generate,seeded,makeBlockSet,dealTowers,pickProblem,levels} from './generator'
import {solve} from './solver'
import {match,move,evaluateTower,steps,toExpression} from './evaluate'
import type {Action,GameState,Move,Towers} from './types'
const step=(s:GameState,a:Action)=>{
  const v=apply(s,a)
  if('error'in v)throw Error(v.error)
  return v.state
}
const call=(s:GameState,type:'BEGIN'|'TIMEOUT'|'CLOSE_DECLARE'|'EXPLAIN'|'TEACHER_UNDO'|'FINISH'|'GIVE_UP')=>step(s,{type})
function init(){
  const p=practice()
  return step(step(p,{type:'START',settings:defaults,board:p.board,problem:p.round}),{type:'REVEAL'})
}
const declare=(s:GameState,teamId:number,moves:number)=>step(s,{type:'DECLARE',teamId,moves,at:0})
const play=(s:GameState,move:Move)=>step(s,{type:'MOVE',move})
const flip:Move={from:0,to:0,count:3,flip:true}
const hold:Move={...flip,count:1}
test('both calculation modes and invalid towers',()=>{
 const c=['7','+3','×5']
 assert.equal(evaluateTower(c),22);assert.equal(evaluateTower(c,'linear'),50)
 assert.equal(toExpression(c),'7+3×5')
 assert.equal(evaluateTower(['+2','3']),null);assert.equal(evaluateTower(['7','3']),null)
 assert.deepEqual(steps(['5','−3','×7'],'priority'),['5 −3 ×7','5 −21','-16'])
 assert.equal(steps(c,'linear').at(-1),'50')
})
test('all tiers, seeded unique deals, legal heights and target limits, path replay',()=>{
 for(const d of ['easy','normal','full'] as const)for(const mode of ['priority','linear'] as const){
 const rng=seeded(480),blocks=makeBlockSet(d,rng),b=dealTowers(blocks,rng),l=levels[d]
 assert.equal(new Set(b.flat()).size,l.nums+l.ops)
 assert.equal(blocks.filter(x=>x.kind==='num').length,l.nums)
 assert.deepEqual(b.map(c=>c.length),Array(4).fill(l.nums))
 assert(b.flat().every(t=>/^[+×−]?[2357]$/.test(t)))
 const q=generate({seed:12,difficulty:d,mode,board:b})!.problem
 assert(q.minMoves>=1&&q.minMoves<=l.depth&&q.target<=l.target&&q.height>=l.min&&q.height<=l.max)
 assert.equal(match(b,q,mode),-1);assert(match(q.solution.reduce(move,b),q,mode)>=0)
 assert.equal(solve(b,mode,q.minMoves-1).filter(p=>p.height===q.height&&p.target===q.target).length,0)
 const other=pickProblem(b,d,mode,q,rng)
 if(other)assert(other.target!==q.target||other.height!==q.height)
 }
})
test('solver excludes already completed problems and detects one move',()=>{
 const p=practice(),solutions=solve(p.board,'priority',1)
 assert.equal(solutions.find(q=>q.height===3&&q.target===13)?.minMoves,1)
 assert.equal(pickProblem([['2'],[],[],[]],'normal','priority'),null)
 assert.equal(move(p.board,hold)[0].join(','),p.board[0].join(','))
})
test('one bid per team, strictly lower, undercut keeps the same deadline',()=>{
 const s=step(declare(init(),0,5),{type:'TICK',elapsed:7})
 for(const [teamId,moves] of [[1,5],[1,6],[0,3],[1,0],[2,10]])assert('error'in apply(s,{type:'DECLARE',teamId,moves,at:0}))
 const t=declare(s,1,3);assert.equal(t.left,23)
 assert.equal(call(t,'TIMEOUT').phase,'ready')
})
test('must reach declared count exactly, single flip counts, undo reverses verdict',()=>{
 const s=call(call(declare(init(),0,2),'CLOSE_DECLARE'),'BEGIN')
 const one=play(s,flip)
 assert.equal(one.phase,'challenge');assert.equal(one.teams[0].score,0)
 const ok=play(one,hold);assert.equal(ok.teams[0].score,1)
 assert.equal(ok.round.moves.length,2);assert.equal(ok.teams[0].nextRep,2)
 const back=call(ok,'TEACHER_UNDO')
 assert.equal(back.round.moves.length,1);assert.equal(back.teams[0].score,0)
 const fail=play(back,flip);assert.equal(fail.teams[0].score,-1);assert.equal(fail.phase,'judge')
})
test('undercut ±2, timeout and forfeit do not pass to another team',()=>{
 const s=call(declare(declare(init(),0,3),1,1),'BEGIN')
 assert.equal(play(s,flip).teams[1].score,2)
 for(const v of [play(s,hold),call(s,'TIMEOUT'),call(s,'GIVE_UP')]){
 assert.equal(v.teams[0].score,0);assert.equal(v.teams[1].score,-2);assert.equal(v.phase,'judge')
 }
})
test('void round, tower continuity, score and round limits',()=>{
 const voided=call(init(),'TIMEOUT')
 assert.equal(voided.round.result,'void');assert.equal(voided.round.delta,0)
 const s=call(play(call(declare(init(),0,1),'BEGIN'),flip),'EXPLAIN')
 const q=pickProblem(s.board,'normal','priority',s.round,seeded(11))!
 const next=step(s,{type:'NEXT_ROUND',problem:q})
 assert.deepEqual(next.board,s.board);assert.deepEqual(next.round.start,s.board);assert.equal(next.log[0].rep,1)
 assert(!ended(s));assert(ended(step(s,{type:'ADJUST_SCORE',teamId:0,delta:4})))
 assert(ended({...s,settings:{...s.settings,rounds:1}}));assert.equal(call(s,'FINISH').log.length,1)
 assert.deepEqual([defaults.think,defaults.undercut,defaults.challenge,defaults.points,defaults.rounds],[120,30,90,5,7])
 assert.deepEqual([preset.think,preset.undercut,preset.challenge,preset.points],[300,120,120,7])
})
test('pause freezes time, extending is exact, resume preserves board, no bid is void',()=>{
 const x=step(init(),{type:'TICK',elapsed:63})
 const paused=step(x,{type:'PAUSE'})
 assert('error' in apply(paused,{type:'TICK',elapsed:59}))
 assert('error' in apply(paused,{type:'DECLARE',teamId:0,moves:1,at:4}))
 const ready=step(step(paused,{type:'MORE'}),{type:'PAUSE'})
 assert.deepEqual(ready.board,x.board)
 assert.equal(ready.left,87)
 const expired=step(ready,{type:'TICK',elapsed:87})
 assert.equal(expired.round.result,'void')
 assert.deepEqual(expired.teams,x.teams)
})
test('one undercut can be corrected and the previous team gets its turn back',()=>{
 const t=call(declare(declare(init(),1,5),2,1),'TEACHER_UNDO')
 assert.equal(t.phase,'undercut')
 assert.equal(t.round.declarations.length,1)
 assert.equal(t.round.declarations[0].teamId,1)
 assert.equal(call(t,'TEACHER_UNDO').phase,'think')
})
test('failed challenge carries the real, modified board into the next round',()=>{
 let x=call(call(declare(init(),0,3),'CLOSE_DECLARE'),'BEGIN')
 x=play(x,{from:0,to:2,count:2,flip:true})
 const snapshot=JSON.stringify(x.board)
 x=call(call(x,'GIVE_UP'),'EXPLAIN')
 const p=pickProblem(x.board,'normal','priority',x.round,seeded(28))!
 const replay=x.round.solution.reduce(move,x.round.start)
 assert.equal(match(replay,x.round,'priority'),0)
 const y=step(x,{type:'NEXT_ROUND',problem:p})
 assert.equal(JSON.stringify(y.round.start),snapshot)
 assert.equal(y.teams[0].score,-1)
 assert.equal(y.teams[0].nextRep,2)
})
test('4 moves in full mode must be replayable and absent at all shorter depths',()=>{
 const rng=seeded(481)
 const board=dealTowers(makeBlockSet('full',rng),rng)
 const all=solve(board,'priority',4,rng)
 const short=new Set(solve(board,'priority',3).map(q=>q.target+'-'+q.height))
 const longest=all.filter(q=>q.minMoves===4)
 assert(longest.length>0)
 for(const p of all){
   assert.equal(p.minMoves,p.solution.length)
   assert.equal(evaluateTower(p.solution.reduce(move,board)[p.col]),p.target)
   if(p.minMoves===4)assert(!short.has(p.target+'-'+p.height))
 }
})

import {feedback} from './evaluate'
import {replay} from './replay'
test('correcting the first bid returns the exact remaining think time including extensions',()=>{
  let s=step(init(),{type:'TICK',elapsed:93})
  s=step(s,{type:'MORE'})
  const first=declare(s,0,4)
  const second=declare(step(first,{type:'TICK',elapsed:12}),1,2)
  const back=call(second,'TEACHER_UNDO')
  assert.equal(back.left,18)
  const restored=call(back,'TEACHER_UNDO')
  assert.equal(restored.left,57)
  assert.equal(call(declare(restored,0,1),'TEACHER_UNDO').left,57)
  assert.equal(call(call(first,'TIMEOUT'),'TEACHER_UNDO').left,57)
  const previous={...first,round:{...first.round,declarations:[{teamId:0,moves:4,at:0}]}}
  assert.equal(call(previous,'TEACHER_UNDO').left,defaults.think)
})
test('linear equations show required parentheses at every intermediate step',()=>{
  assert.deepEqual(steps(['7','+3','×5'],'linear'),['(7 +3) ×5','10 ×5','50'])
  assert.deepEqual(steps(['2','−7','×3','+5','×2'],'linear'),['((2 −7) ×3 +5) ×2','(-5 ×3 +5) ×2','(-15 +5) ×2','-10 ×2','-20'])
  assert.equal(steps(['7','+3','×5'],'priority')[0],'7 +3 ×5')
})
test('student replay shows a lost intermediate match, and never changes score or board',()=>{
  const s=play(play(call(call(declare(init(),0,2),'CLOSE_DECLARE'),'BEGIN'),flip),flip)
  const copy=JSON.stringify(s)
  assert.equal(s.round.result,'fail')
  assert.deepEqual(replay(s.round,'priority',true).hits,[-1,0,-1])
  assert.deepEqual(replay(s.round,'priority',false).hits,[-1,0])
  assert.equal(JSON.stringify(s),copy)
  assert.equal(replay(call(init(),'TIMEOUT').round,'priority',true).boards.length,1)
})
test('reason for missing a target is specific to the actual towers',()=>{
  const f=(c:string[])=>feedback([c,[],[],[]],{height:3,target:13},'priority')
  assert.match(f(['5','×2','+3']),/= 13/)
  assert.match(f(['5','×2','+3','+2','−2']),/5층/)
  assert.match(f(['5','×2','+2']),/12/)
  assert.match(f(['+3','×2','5']),/기호/)
  assert.match(f(['5','×2','7']),/두 개/)
  assert.match(f(['5']),/3층인 탑이 없어요/)
})
test('paused undercut cannot be closed or undone and invalid elapsed values are rejected',()=>{
  const paused=step(declare(init(),0,2),{type:'PAUSE'})
  assert('error' in apply(paused,{type:'CLOSE_DECLARE'}))
  assert('error' in apply(paused,{type:'TEACHER_UNDO'}))
  for(const elapsed of [0,-1,NaN,Infinity,0.1])assert('error' in apply(init(),{type:'TICK',elapsed}))
})
import {lesson} from './game'
test('lesson protects planning time, disallows padding, records reversible bonus for several teams',()=>{
 const p=practice(lesson)
 let s=step(step(p,{type:'START',settings:lesson,board:p.board,problem:p.round}),{type:'REVEAL'})
 s=step(s,{type:'TICK',elapsed:19})
 assert.equal(s.plan,1)
 assert('error'in apply(s,{type:'DECLARE',teamId:0,moves:1,at:0}))
 s=step(s,{type:'TICK',elapsed:1})
 assert.equal(s.left,70)
 const attempt=call(declare(s,0,1),'BEGIN')
 assert('error'in apply(attempt,{type:'MOVE',move:hold}))
 const explain=call(play(attempt,flip),'EXPLAIN')
 const bonus=(g:GameState,i:number)=>step(g,{type:'BONUS',teamId:i})
 const x=bonus(bonus(bonus(explain,1),0),1)
 assert.deepEqual(x.teams.map(t=>t.score),[2,0,0,0,0])
 assert.deepEqual(call(bonus(x,2),'FINISH').log[0].bonus,[0,2])
 assert('error'in apply(call(call(s,'TIMEOUT'),'EXPLAIN'),{type:'BONUS',teamId:0}))
})
test('lesson starts at one move, keeps the board and every path is playable',()=>{
 for(let seed=0;seed<5;seed++){
  let board:Towers|undefined,last:import('./types').Problem|undefined
  for(let roundNo=1;roundNo<=6;roundNo++){
   const result:ReturnType<typeof generate>=generate({difficulty:'normal',mode:'priority',seed:seed*77+roundNo,board,last,roundNo})
   assert(result)
   if(board)assert.deepEqual(board,result.board)
   if(roundNo===1)assert.equal(result.problem.minMoves,1)
   board=result.problem.solution.reduce(move,result.board)
   assert(match(board,result.problem,'priority')>=0)
   last=result.problem
  }
 }
})
