import {BookOpen,Maximize,Minimize,Volume2,VolumeX,Pause,Play,TimerReset,Undo2,SkipForward,SlidersHorizontal,Download,Settings,Flag} from 'lucide-react'
import {HoldToConfirmButton} from '../../components/common/HoldToConfirmButton'
import type {ReactNode} from 'react'
import type {GameState} from '../tower/types'
import {timed,bid} from '../tower/game'
export function Hold({act,children,off=false}:{act:()=>void,children:ReactNode,off?:boolean}){
  return <HoldToConfirmButton holdDurationMs={600} className="teachHold" disabled={off} onConfirm={act} variant="steel" hint="0.6초 누르기">{children}</HoldToConfirmButton>
}
export function TeacherBar({s,act,muted,full,canSave}:{s:GameState;act:(a:string)=>void;muted:boolean;full:boolean;canSave:boolean}){
  const play=timed(s),practice=s.phase==='practice'
  const canUndo=(s.phase==='challenge'&&s.round.moves.length>0)||['undercut','ready'].includes(s.phase)||s.phase==='judge'&&s.round.moves.length===bid(s.round)?.moves
  return <div className="teacher">
    <button onClick={()=>act('help')}><BookOpen/>게임 방법</button>
    <button onClick={()=>act('setup')}><Settings/>게임 설정</button>
    {practice?<><button onClick={()=>act('undo')} disabled={!s.round.moves.length}><Undo2/>되돌리기</button>
      <button onClick={()=>act('reset')}><TimerReset/>연습 초기화</button></>:<>
      <Hold off={!play} act={()=>act('pause')}>{s.paused?<Play/>:<Pause/>}{s.paused?'재개':'정지'}</Hold>
      <Hold off={!play} act={()=>act('more')}>+30초</Hold>
      <Hold off={!canUndo} act={()=>act('undo')}><Undo2/>되돌리기</Hold>
      <Hold act={()=>act('score')}><SlidersHorizontal/>점수 수정</Hold>
      {s.phase==='explain'?<Hold act={()=>act('finish')}><Flag/>종료</Hold>:<Hold off={!play&&s.phase!=='ready'} act={()=>act('skip')}><SkipForward/>넘기기</Hold>}
    </>}
    <div className="fill"/>
    {canSave&&practice&&<button onClick={()=>act('download')}><Download/>파일 저장</button>}
    <button aria-label={muted?'효과음 켜기':'효과음 끄기'} onClick={()=>act('sound')}>{muted?<VolumeX/>:<Volume2/>}</button>
    <button aria-label={full?'전체 화면 종료':'전체 화면'} onClick={()=>act('full')}>{full?<Minimize/>:<Maximize/>}</button>
  </div>
}
