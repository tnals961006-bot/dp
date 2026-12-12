import {Shield} from 'lucide-react'
import type {GameState} from '../tower/types'
import {bid} from '../tower/game'
export function ScoreBoard({s,choose,id}:{s:GameState;choose:(i:number)=>void;id:number|null}){
 const current=bid(s.round),taking=!s.plan&&['think','undercut'].includes(s.phase)
 return <div className="scores">{s.teams.map((t,i)=>{
   const offer=s.round.declarations.find(x=>x.teamId===i)
   const selected=id===i||current?.teamId===i&&id===null
   return <button key={i} style={{'--team':t.color} as React.CSSProperties} className={selected?'active':''} disabled={!taking||!!offer||s.paused} onClick={()=>choose(i)} aria-pressed={id===i}>
     <div className="crest"><Shield size={52} fill={t.color}/><b>{i+1}</b></div>
     <div className="tinfo"><b>{t.name}</b><span>{offer?offer.moves+'회 '+(offer===current?'선언':'이전 선언'):taking?'선언하기':'대표 '+(s.round.rep&&current?.teamId===i?s.round.rep:t.nextRep)+'번'}</span></div>
     <div className="points">{t.score}<small>점</small></div>
   </button>
 })}</div>
}
