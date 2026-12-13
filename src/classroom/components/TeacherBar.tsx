import {Clapperboard,BookOpen,Maximize,Minimize,Volume2,VolumeX,Pause,Play,TimerReset,Undo2,SkipForward,SlidersHorizontal,Download,Settings,Flag} from 'lucide-react'
import {useEffect,useRef,useState} from 'react'
import type {ReactNode} from 'react'
import type {GameState} from '../tower/types'
import {timed,bid} from '../tower/game'
export function Hold({act,children,off=false}:{act:()=>void,children:ReactNode,off?:boolean}){
  // A slow board may not paint a frame at 600ms. Use elapsed time, not frame count.
  const [holding,setHolding]=useState(false)
  const start=useRef<number|null>(null),timer=useRef<number|undefined>(undefined)
  const callback=useRef(act)
  callback.current=act
  function cancel(){
    window.clearTimeout(timer.current)
    start.current=null
    setHolding(false)
  }
  function complete(){
    if(start.current===null)return
    cancel()
    if(!off&&!document.hidden)callback.current()
  }
  function begin(){
    if(off||start.current!==null)return
    start.current=performance.now()
    timer.current=window.setTimeout(complete,600)
    setHolding(true)
  }
  function end(){
    if(start.current!==null&&performance.now()-start.current>=600)complete()
    else cancel()
  }
  useEffect(()=>{
    if(off)cancel()
    window.addEventListener('blur',cancel)
    document.addEventListener('visibilitychange',cancel)
    return ()=>{
      window.clearTimeout(timer.current)
      window.removeEventListener('blur',cancel)
      document.removeEventListener('visibilitychange',cancel)
    }
  },[off])
  return <button type="button" disabled={off} className={'teachHold '+(holding?'holding':'')}
    onPointerDown={e=>{if(e.isPrimary&&e.button===0)begin()}}
    onPointerLeave={cancel} onPointerCancel={cancel} onPointerUp={end} onBlur={cancel}
    onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();if(!e.repeat)begin()}}}
    onKeyUp={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();end()}}}>
    <span aria-hidden="true"/><span><span>{children}</span><span>{holding?'누르는 중…':'0.6초 누르기'}</span></span>
  </button>
}
export function TeacherBar({s,act,muted,full,canSave}:{s:GameState;act:(a:string)=>void;muted:boolean;full:boolean;canSave:boolean}){
  const play=timed(s),practice=s.phase==='practice'
  const canUndo=(s.phase==='challenge'&&s.round.moves.length>0)||['undercut','ready'].includes(s.phase)||s.phase==='judge'&&s.round.moves.length===bid(s.round)?.moves
  return <div className="teacher">
    {practice&&<button className="watchGuide" onClick={()=>act('film')}><Clapperboard/>설명 영상</button>}
    <button onClick={()=>act('help')}><BookOpen/>게임 방법</button>
    <button onClick={()=>act('setup')}><Settings/>게임 설정</button>
    {s.phase==='explain'&&s.settings.lesson&&s.round.result!=='void'&&<button className="on" onClick={()=>act('bonus')}>최소 풀이 +1 · {s.round.bonus?.length??0}모둠</button>}
    {practice?<><button onClick={()=>act('undo')} disabled={!s.round.moves.length}><Undo2/>되돌리기</button>
      <button onClick={()=>act('reset')}><TimerReset/>연습 초기화</button></>:<>
      {s.phase!=='explain'&&<><Hold off={!play} act={()=>act('pause')}>{s.paused?<Play/>:<Pause/>}{s.paused?'재개':'정지'}</Hold>
      <Hold off={!play} act={()=>act('more')}>+30초</Hold>
      <Hold off={!canUndo} act={()=>act('undo')}><Undo2/>되돌리기</Hold>
      </>}<Hold act={()=>act('score')}><SlidersHorizontal/>점수 수정</Hold>
      {s.phase==='explain'?<Hold act={()=>act('finish')}><Flag/>종료</Hold>:<Hold off={!play&&s.phase!=='ready'} act={()=>act('skip')}><SkipForward/>넘기기</Hold>}
    </>}
    <div className="fill"/>
    {canSave&&practice&&<button onClick={()=>act('download')}><Download/>오프라인 저장</button>}
    <button aria-label={muted?'효과음 켜기':'효과음 끄기'} onClick={()=>act('sound')}>{muted?<VolumeX/>:<Volume2/>}</button>
    <button aria-label={full?'전체 화면 종료':'전체 화면'} onClick={()=>act('full')}>{full?<Minimize/>:<Maximize/>}</button>
  </div>
}
