import {useState,useEffect,useMemo} from 'react'
import {Play,Pause,RotateCcw} from 'lucide-react'
import {TowersView} from '../components/TowerColumn'
import {steps,describe,feedback,printMath} from '../tower/evaluate'
import {replay} from '../tower/replay'
import {bid} from '../tower/game'
import type {Round,Mode} from '../tower/types'

type Props={r:Round;mode:Mode;exit:()=>void;exitText:string;teamName?:string;blocked:boolean;lesson?:boolean}
export function ExplainScreen({r,mode,exit,exitText,teamName,blocked,lesson}:Props){
 const [index,setIndex]=useState(0),[auto,setAuto]=useState(false)
 const [attempt,setAttempt]=useState(false)
 const {path,boards,hits}=useMemo(()=>replay(r,mode,attempt),[r,mode,attempt])
 const b=boards[index],end=index===path.length,win=hits[index]
 const early=attempt&&win>=0&&index!==(bid(r)?.moves??0)
 const equations=win>=0?steps(b[win],mode).map(printMath):[]
 const choosePath=(student:boolean)=>{setAuto(false);setIndex(0);setAttempt(student)}
 const seek=(n:number)=>{setIndex(Math.max(0,Math.min(n,path.length)));setAuto(false)}
 useEffect(()=>{
   if(!auto)return
   if(end||blocked){setAuto(false);return}
   const timer=setTimeout(()=>setIndex(k=>Math.min(k+1,path.length)),early?3200:1900)
   return ()=>clearTimeout(timer)
 },[auto,index,end,blocked,path.length,early])
 const summary=()=>{
   if(attempt&&end&&r.reason!=='목표 불일치'&&r.result!=='success'){
     return r.reason+' · '+index+'회 이동 / '+bid(r)?.moves+'회 선언'+(early?' · 목표를 만들었지만 횟수가 부족해요.':'')
   }
   if(end&&win>=0)return <span className={'proof '+(equations.length>4?'long':'')}>
     {equations.map((v,i)=><span key={i}>{i>0&&<i>=</i>}{v}</span>)}
   </span>
   if(end)return feedback(b,r,mode)
   return <>이동 {index+1}　<b>{describe(path[index])}</b></>
 }
 return <>
   <div className="boardWrap">
    <TowersView board={b} mode={mode} allow={false} values={end&&attempt} choose={()=>{}} select={null} onMove={()=>{}} win={win} mark={path[index-1]} next={path[index]} onExpand={()=>setAuto(false)}/>
    <div className={'caption replayCaption '+(early?'early':'')}>
     {attempt?teamName+' 도전 · '+bid(r)?.moves+'회 선언':'최소 풀이 · '+r.minMoves+'회'}
     {early?<b>{index}회째 {'ABCD'[win]} 탑에서 목표 완성 · 선언까지 {bid(r)!.moves-index}회 남음</b>:end?<b>{attempt?r.reason:'완성 · '+('ABCD'[win]??'')+' 탑'}</b>:<b>{index===0?'시작 배치':index+'회 이동 완료'}</b>}
    </div>
   </div>
   <div className="math">
    {r.moves.length>0?<div className="switchPath" role="group" aria-label="풀이 선택">
     <button aria-pressed={!attempt} onClick={()=>choosePath(false)}>최소 풀이</button>
     <button aria-pressed={attempt} onClick={()=>choosePath(true)}>모둠 복기</button>
    </div>:<strong>최소 {r.minMoves}회</strong>}
    <div className="nextMove" aria-live="polite">{summary()}</div>
   </div>
   <div className="actions playback">
    <button onClick={()=>seek(0)}><RotateCcw/>처음</button>
    <button disabled={!index} onClick={()=>seek(index-1)}>이전 수</button>
    <b>{index} / {path.length}</b>
    <button disabled={end} onClick={()=>seek(index+1)}>다음 수</button>
    <button onClick={()=>{if(end)setIndex(0);setAuto(!auto)}}>{auto?<Pause/>:<Play/>}{auto?'멈춤':'자동 재생'}</button>
    <div className="fill"/>{lesson&&r.result!=='void'?<small>작전지를 확인한 뒤 아래에서 보너스를 주세요.</small>:!attempt&&!end&&<small>금색 테두리 안의 블록을 옮겨요.</small>}
    <button className="gold" onClick={exit}>{exitText}</button>
   </div>
 </>
}
