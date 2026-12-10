import type {GameState} from '../tower/types'
import {bid} from '../tower/game'
export function DeclarePanel({s,id,onBid,close}:{s:GameState;id:number|null;onBid:(n:number)=>void;close:()=>void}){
 const offer=bid(s.round)
 return <div className="actions">
   <div className="instruction">{id!==null?<><b style={{color:s.teams[id].color}}>{s.teams[id].name}</b> · 횟수를 선택하세요</>:offer?'가로챌 모둠을 누르세요':'선언할 모둠을 먼저 누르세요'}</div>
   <div className="numbers">{Array.from({length:9},(_,j)=><button key={j} aria-label={(j+1)+'회 선언'} disabled={s.paused||id===null||j+1>=(offer?.moves??10)} onClick={()=>onBid(j+1)}>{j+1}</button>)}</div>
   {offer&&<button className="gold" disabled={s.paused} onClick={close}>선언 마감</button>}
 </div>
}
