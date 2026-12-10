import {useState,useEffect} from 'react'
import {Play,Pause,RotateCcw} from 'lucide-react'
import {TowersView} from '../components/TowerColumn'
import {move,steps,describe} from '../tower/evaluate'
import type {Round,Mode} from '../tower/types'
export function ExplainScreen({r,mode,exit,exitText}:{r:Round;mode:Mode;exit:()=>void;exitText:string}){
 const [index,setIndex]=useState(0),[auto,setAuto]=useState(false)
 const b=r.solution.slice(0,index).reduce(move,r.start),end=index===r.minMoves
 useEffect(()=>{
   if(!auto)return
   if(end){setAuto(false);return}
   const t=setTimeout(()=>setIndex(k=>k+1),1350);return ()=>clearTimeout(t)
 },[auto,index,end])
 const focus=r.solution[index-1]
 return <>
   <TowersView board={b} mode={mode} allow={false} values={false} choose={()=>{}} select={null} onMove={()=>{}} win={end?r.col:-1} mark={focus}/>
   <div className="math"><strong>최소 {r.minMoves}회</strong>
    {end?<span>{steps(b[r.col],mode).join('  →  ')}</span>:<span>{index+1}번째 이동 &nbsp; {describe(r.solution[index])}</span>}
   </div>
   <div className="actions"><button onClick={()=>{setIndex(0);setAuto(false)}}><RotateCcw/>처음</button>
    <button disabled={!index} onClick={()=>{setIndex(index-1);setAuto(false)}}>이전 수</button><b>{index} / {r.minMoves}</b>
    <button disabled={end} onClick={()=>{setIndex(index+1);setAuto(false)}}>다음 수</button>
    <button onClick={()=>{if(end)setIndex(0);setAuto(!auto)}}>{auto?<Pause/>:<Play/>}{auto?'멈춤':'자동 재생'}</button>
    <div className="fill"/><button className="gold" onClick={exit}>{exitText}</button></div>
 </>
}
