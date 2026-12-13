import {useEffect,useRef,useState} from 'react'
import {X,RotateCcw,Play} from 'lucide-react'

const chapters=[
  [0,'목표와 계산'],[26.01,'블록 뒤집기'],[52.03,'작전과 선언'],[80.07,'대표 도전'],[92.79,'점수와 우승']
] as const
export function GuideFilm({close}:{close:()=>void}){
 const ref=useRef<HTMLVideoElement>(null)
 const [time,update]=useState(0),[failed,error]=useState(false),[ended,finish]=useState(false)
 const src=document.getElementById('guideData')?.textContent||'./tower-guide.mp4'
 function play(t:number){
   const el=ref.current
   if(!el)return
   el.currentTime=t
   finish(false)
   void el.play().catch(()=>{})
 }
 useEffect(()=>{
   const el=ref.current!
   const hidden=()=>{if(document.hidden)el.pause()}
   const key=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!document.fullscreenElement)close()}
   document.addEventListener('visibilitychange',hidden)
   document.addEventListener('keydown',key)
   return ()=>{el.pause();document.removeEventListener('visibilitychange',hidden);document.removeEventListener('keydown',key)}
 },[])
 return <section className="film" role="dialog" aria-modal="true" aria-label="중3 45분 모둠전 설명 영상">
   <div className="filmHead"><b>수식의 탑　·　45분 모둠전</b><span>한국어 음성 및 자막　 1분 56초</span>
    <button onClick={close}><X/> {ended?'게임으로 돌아가기':'닫기'}</button>
   </div>
   <div className="filmBody">
    <video aria-label="수식의 탑 게임 설명" ref={ref} src={src} autoPlay playsInline controls
      onTimeUpdate={e=>update(e.currentTarget.currentTime)} onPlay={()=>finish(false)} onEnded={()=>finish(true)} onError={()=>error(true)}/>
    {ended&&<div className="filmEnd"><button onClick={()=>play(0)}><RotateCcw/>다시 보기</button><button className="gold" onClick={close}><Play/>게임으로 돌아가기</button></div>}
    {failed&&<div className="filmEnd">영상을 열 수 없어요. 게임 방법에서 규칙을 확인하세요.<button onClick={close}>돌아가기</button></div>}
   </div>
   <div className="filmChapters">{chapters.map(([t,name],i)=><button key={t} aria-pressed={time>=t&&time<(chapters[i+1]?.[0]??Infinity)} onClick={()=>play(t)}>{name}</button>)}</div>
 </section>
}
