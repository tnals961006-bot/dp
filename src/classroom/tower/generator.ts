import type {Difficulty,Block,Towers,Mode,Problem} from './types'
import {solve} from './solver'
export const levels={
  easy:{nums:2,ops:6,min:2,max:3,depth:2,target:60},
  normal:{nums:3,ops:9,min:3,max:4,depth:3,target:99},
  full:{nums:4,ops:12,min:3,max:5,depth:4,target:120}
}
export function seeded(seed:number){let x=seed>>>0;return ()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296}}
function shuffle<T>(a:T[],rng:()=>number){
  for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a
}
export function makeBlockSet(d:Difficulty,rng=Math.random):Block[]{
  const pool=(['num','+','−','×'] as const).flatMap(kind=>[2,3,5,7].map(value=>({kind,value,id:(kind==='num'?'':kind)+value})))
  return [...shuffle(pool.slice(0,4),rng).slice(0,levels[d].nums),...shuffle(pool.slice(4),rng).slice(0,levels[d].ops)]
}
export function dealTowers(blocks:Block[],rng=Math.random):Towers{
  const a=shuffle(blocks.map(b=>b.id),rng),k=a.length/4
  return [a.slice(0,k),a.slice(k,2*k),a.slice(2*k,3*k),a.slice(3*k)]
}
export function pickProblem(b:Towers,d:Difficulty,mode:Mode,last?:Problem,rng=Math.random,roundNo=0){
  const r=levels[d]
  const pool=solve(b,mode,r.depth,rng).filter(p=>p.minMoves>=1&&p.height>=r.min&&p.height<=r.max&&p.target<=r.target&&!(last?.height===p.height&&last.target===p.target))
  if(roundNo){
    const roll=rng()
    const goal=roundNo===1?1:roundNo===2?(roll<.35?1:2):
      roundNo===3?(roll<.15?1:roll<.85?2:3):
      roundNo===4?(roll<.65?2:3):roundNo===5?(roll<.4?2:3):(roll<.2?2:3)
    // Prefer readable arithmetic early. Never sacrifice tower continuity to hit a quota.
    const weight=(p:Problem)=>Math.abs(p.minMoves-goal)*10+(p.minMoves>goal?3:0)
      +(roundNo<=2?Number(p.target>30)+Number(p.height>3):0)
    const best=Math.min(...pool.map(weight))
    const candidates=pool.filter(p=>weight(p)===best)
    if(candidates.length)return candidates[Math.floor(rng()*candidates.length)]
  }
  return pool.length?pool[Math.floor(rng()*pool.length)]:null
}
export type Query={seed:number;board?:Towers;difficulty:Difficulty;mode:Mode;roundNo?:number;last?:Problem}
export function generate({seed,board,difficulty,mode,last,roundNo}:Query){
  const rng=seeded(seed)
  for(let i=0;i<(board?1:roundNo===1?60:10);i++){
    const start=board??dealTowers(makeBlockSet(difficulty,rng),rng)
    const problem=pickProblem(start,difficulty,mode,last,rng,roundNo)
    if(roundNo===1&&!board&&problem?.minMoves!==1)continue
    if(problem)return {board:start,problem}
  }
  return null
}
