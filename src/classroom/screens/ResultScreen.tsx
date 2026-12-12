import {useEffect} from 'react'
import {Trophy} from 'lucide-react'
import confetti from 'canvas-confetti'
import {bid} from '../tower/game'
import type {GameState,Round} from '../tower/types'
export function ResultScreen({s,review,again,score}:{s:GameState;review:(r:Round)=>void;again:()=>void;score:()=>void}){
 const list=[...s.teams].sort((a,b)=>b.score-a.score)
 const leaders=list.filter(t=>t.score===list[0].score)
 useEffect(()=>{
   const colors=leaders.map(t=>t.color)
   for(const x of [.23,.77])confetti({particleCount:90,spread:92,origin:{x,y:.48},colors,disableForReducedMotion:true})
 },[])
 return <div className="final">
  <div className="resultTitle" style={{fontSize:leaders.map(t=>t.name).join(" · ").length>26?37:56}}><Trophy size={48}/> {leaders.length===list.length?'전 모둠 동점':leaders.map(t=>t.name).join(' · ')+(leaders.length===1?' 우승!':' 공동 우승!')}</div>
  <div className="rankings"><div><h2>최종 순위</h2>{list.map(t=><div className="rank" key={t.id}><span>{1+list.findIndex(u=>u.score===t.score)}위</span><b style={{color:t.color}}>{t.name}</b><div className="fill"/>{t.score}점</div>)}</div>
  <div><h2>라운드 기록</h2><div className="records"><table><thead><tr>{['회','목표','선언 순서','도전 결과','점수','해설'].map(t=><th key={t}>{t}</th>)}</tr></thead>
   <tbody>{s.log.map(r=>{
     const d=bid(r),t=d?s.teams[d.teamId]:null
     return <tr key={r.no}><td>{r.no}</td><td>{r.target} · {r.height}층</td><td>{r.declarations.map(b=>s.teams[b.teamId].name+' '+b.moves+'회').join(' → ')||'선언 없음'}{!!r.bonus?.length&&<div className="bonusLog">+1점　{r.bonus.map(i=>s.teams[i].name).join(' · ')}</div>}</td><td style={{color:t?.color}}>{r.result==='void'?'무효':t?.name+' '+(r.result==='success'?'성공':r.reason==='목표 불일치'?'실패':r.reason)}</td><td>{r.delta>0?'+':''}{r.delta}</td><td><button onClick={()=>review(r)}>복기</button></td></tr>
    })}</tbody></table></div></div></div>
  <div className="bottomRow"><p>{s.settings.lesson?'최종 점수에 도전 점수와 최소 풀이 보너스, 교사 조정을 합산했어요.':'라운드별 점수는 판정 당시의 기록이에요. 최종 순위에는 교사가 조정한 점수도 반영돼요.'}</p><div className="fill"/><button onClick={score}>점수 수정</button><button className="gold" onClick={again}>연습으로</button></div>
 </div>
}
