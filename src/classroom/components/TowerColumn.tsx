import {useEffect,useState} from 'react'
import {Search} from 'lucide-react'
import type {Column,Towers,Mode,Move} from '../tower/types'
import {columns} from '../tower/types'
import {evaluateTower} from '../tower/evaluate'
import {drawSky} from '../scenery.js'
export type Selection={from:Column;count:number;flip:boolean}
type Props={board:Towers;mode:Mode;values:boolean;select:Selection|null;allow:boolean;choose:(s:Selection|null)=>void;onMove:(m:Move)=>void;win?:number;mark?:Move}
function kind(t:string){return ({'+':'plus','−':'minus','×':'times'} as Record<string,string>)[t[0]]||'num'}
export function TowersView({board,mode,values,select:a,allow,choose,onMove,win,mark}:Props){
 useEffect(()=>{drawSky()},[])
 const [zoom,enlarge]=useState<Column|null>(null)
 useEffect(()=>{enlarge(null)},[allow,board])
 const common=Math.max(3,...board.map(c=>c.length>5?0:c.length))
 const expanded=zoom===null?[]:board[zoom]
 return <section className="land" aria-label="수식 게임판">
  <canvas id="sky" aria-hidden="true"/>
  {columns.map(i=>{
   const c=board[i],source=a?.from===i,name='ABCD'[i]
   const shown=source&&a.flip?c.slice(0,a.count).reverse().concat(c.slice(a.count)):c
   const dest=a&&(!source||a.flip)
   const v=evaluateTower(c,mode)
   // Keep ordinary towers legible when another grows very tall.
   const h=Math.min(100,Math.floor((values?298:338)/Math.max(common,c.length))-4)
   const scale={'--tile':h+'px','--letters':Math.max(14,Math.round(h*(c.length>6 ? .74 : .61)))+'px'} as React.CSSProperties
   return <div key={i} style={scale} className={'column '+(source?'chosen ':'')+(win===i?'solved':'')}>
    {values&&<div className="value">{v===null?'식 없음':'= '+v}</div>}
    <div className="stack">{shown.map((tile,k)=>{
      const on=source&&k<a.count
      return <button key={tile} aria-label={name+' 위 '+(k+1)+'개 선택 '+tile} disabled={!allow||!!dest} aria-pressed={on}
        className={['block',kind(tile),on?'lit':'',mark?.to===i&&k<mark.count?'landed':''].join(' ')}
        onClick={()=>choose(source?null:{from:i,count:k+1,flip:false})}>{tile}</button>
    })}</div>
    <div className="plinth">{c.length>6&&!a?<button className="magnify" aria-label={name+' 탑 확대'} onClick={()=>enlarge(i)}><Search/>{name} · {c.length}층 확대</button>:<span>{name}</span>}</div>
    {allow&&a&&<button className={'place '+(!dest?'cancelPlace':'')} aria-label={!dest?'선택 취소':source?'제자리 뒤집기':name+'에 놓기'} onClick={()=>dest?onMove({...a,to:i}):choose(null)}>
      <span>{dest?source?'제자리 뒤집기':name+'에 놓기':'취소'}</span></button>}
   </div>
  })}
  {zoom!==null&&<div className="expanded" role="dialog" aria-label="탑 확대">
    <div className="zoomInfo"><h2>{'ABCD'[zoom]} 탑 · {expanded.length}층</h2>
      <p>{allow?'블록을 누르면 표시된 개수만큼 맨 위부터 집어요.':'왼쪽 맨 위부터 아래로 읽으세요.'}</p>
      <button onClick={()=>enlarge(null)}>돌아가기</button></div>
    <div className="windowTiles" style={{gridTemplateRows:'repeat('+Math.ceil(expanded.length/2)+',1fr)'}}>
      {expanded.map((tile,k)=><button key={tile} className={'block '+kind(tile)} disabled={!allow}
         onClick={()=>{choose({from:zoom,count:k+1,flip:false});enlarge(null)}}>
         <span>위 {k+1}개</span><strong>{tile}</strong></button>)}
    </div>
  </div>}
 </section>
}
