import {GuideFilm} from './components/GuideFilm'
import {useEffect,useRef,useState,type ReactNode} from 'react'
import {X} from 'lucide-react'
import {AutoFit} from '../components/multiplayer/arena/AutoFit'
import {useLocalStorage} from '../hooks/useLocalStorage'
import {useWakeLock} from '../hooks/useWakeLock'
import {useSound} from '../hooks/useSound'
import {BoardScreen} from './screens/BoardScreen'
import {ResultScreen} from './screens/ResultScreen'
import {SetupScreen} from './screens/SetupScreen'
import {TeacherBar,Hold} from './components/TeacherBar'
import {apply,practice,timed,lesson} from './tower/game'
import type {Action,GameState,Settings,Round} from './tower/types'
import {generate,type Query} from './tower/generator'
import SolverWorker from './tower/solver.worker?worker&inline'

const initial=practice(lesson)
const key='class.tower.v2'
const portable=typeof __PORTABLE__!=='undefined'&&__PORTABLE__
declare const __PORTABLE__:boolean
function calculate(q:Query):Promise<ReturnType<typeof generate>>{
 return new Promise((resolve,reject)=>{
  let worker:Worker|undefined
  const fallback=()=>{worker?.terminate();try{resolve(generate(q))}catch(err){reject(err)}}
  try{
    worker=new SolverWorker()
    const guard=setTimeout(fallback,7000)
    worker.onmessage=e=>{clearTimeout(guard);worker?.terminate();resolve(e.data)}
    worker.onerror=()=>{clearTimeout(guard);fallback()}
    worker.postMessage(q)
  }catch{fallback()}
 })
}
function download(){
 const raw=document.getElementById('classfile')?.textContent
 if(!raw)return
 const data=Uint8Array.from(atob(raw),x=>x.charCodeAt(0))
 const url=URL.createObjectURL(new Blob([data],{type:'text/html;charset=utf-8'}))
 const link=document.createElement('a')
 link.href=url;link.download='수식의_탑_전자칠판_오프라인.html';link.click();setTimeout(()=>URL.revokeObjectURL(url),60000)
}
export function ClassroomApp(){
 const [saved,write]=useLocalStorage<GameState>(key,initial)
 const [s,update]=useState<GameState>(()=>saved?.round?.start&&saved.settings?.teams?{...saved,paused:timed(saved)||saved.paused}:initial)
 const ref=useRef(s),clock=useRef(performance.now()),sound=useSound()
 const [panel,show]=useState(''),[review,reviewOf]=useState<Round>(),[changes,edit]=useState<number[]>([])
 const [refresh,reset]=useState(0),[full,expand]=useState(false),[pending,wait]=useState<Settings>()
 const [visible,setVisible]=useState(!document.hidden)
 const [busy,setBusy]=useState(false),[notice,warn]=useState(''),[scale,setScale]=useState(1)
 const lock=useWakeLock(s.phase!=='final')
 const muted=sound.isMuted
 const active=s.phase!=='practice'&&s.phase!=='final'
 function commit(state:GameState){
   const prev=ref.current
   if(prev.phase!==state.phase||prev.paused!==state.paused)clock.current=performance.now()
   ref.current=state;update(state);write(state)
 }
 function dispatch(a:Action){
   const prev=ref.current,v=apply(prev,a)
   if('error'in v){warn(v.error);return false}
   commit(v.state)
   if(a.type==='TEACHER_UNDO'||a.type==='PRACTICE_RESET')reset(k=>k+1)
   if(a.type==='DECLARE')sound.playPiece()
   if(v.state.phase==='reveal'&&prev.phase!=='reveal')sound.reveal()
   if(v.state.phase==='final'&&prev.phase!=='final')sound.gameVictory()
   if(a.type==='MOVE')sound.cardFlip()
   if(prev.phase!==v.state.phase&&v.state.phase==='judge'){
     if(v.state.round.result==='success')sound.roundWin()
     else if(v.state.round.result==='fail')sound.playLose()
   }
   return true
 }
 const tick=()=>{
   const state=ref.current
   if(state.paused||!timed(state))return
   const elapsed=Math.floor((performance.now()-clock.current)/1000)
   if(elapsed<1)return
   clock.current+=elapsed*1000
   dispatch({type:'TICK',elapsed})
   if(state.left-elapsed<=5&&state.left>elapsed)sound.countdownTick(state.left-elapsed)
   if(state.phase!==ref.current.phase)show('')
 }
 function send(a:Action){
   const phase=ref.current.phase;tick()
   if(phase===ref.current.phase)dispatch(a)
 }
 useEffect(()=>{
   const interval=setInterval(tick,140)
   const hidden=()=>{setVisible(!document.hidden);if(document.hidden&&timed(ref.current)&&!ref.current.paused){tick();if(timed(ref.current))dispatch({type:'PAUSE'})}}
   const screen=()=>expand(!!document.fullscreenElement)
   const resize=()=>setScale(1+(Number(document.documentElement.dataset.uiScale||1)-1)*.18)
   const ignore=(e:PointerEvent)=>{if(e.pointerType==='touch'&&e.isPrimary===false){e.preventDefault();e.stopImmediatePropagation()}}
   resize()
   window.addEventListener('hdp-ui-scale',resize);document.addEventListener('fullscreenchange',screen)
   document.addEventListener('visibilitychange',hidden);document.addEventListener('pointerdown',ignore,true)
   document.addEventListener('click',ignore,true)
   return ()=>{clearInterval(interval);window.removeEventListener('hdp-ui-scale',resize);document.removeEventListener('visibilitychange',hidden);document.removeEventListener('fullscreenchange',screen);document.removeEventListener('pointerdown',ignore,true);document.removeEventListener('click',ignore,true)}
 },[muted])
 useEffect(()=>{if(s.phase==='reveal'&&!panel&&visible){const t=setTimeout(()=>dispatch({type:'REVEAL'}),1800);return ()=>clearTimeout(t)}},[s.phase,panel,visible])
 useEffect(()=>{if(notice){const t=setTimeout(()=>warn(''),2400);return ()=>clearTimeout(t)}},[notice])
 async function build(settings?:Settings,shuffle=false){
   if(busy)return
   show('');setBusy(true)
   const cfg=settings??s.settings
   try{
     const q:Query={seed:Math.floor(Math.random()*4294967296),mode:cfg.mode,difficulty:cfg.difficulty,
        roundNo:cfg.lesson?(settings?1:s.round.no+1):undefined,board:settings||shuffle?undefined:s.board,last:settings?undefined:s.round}
     const result=await calculate(q)
     if(!result){if(settings||shuffle)warn('새 배치를 만들지 못했어요. 다시 시도해 주세요.');else show('shuffle');return}
     if(settings)dispatch({type:'START',settings,...result})
     else dispatch({type:'NEXT_ROUND',...result})
   }catch{warn('출제 중 오류가 발생했어요. 다시 시도해 주세요.')}
   finally{setBusy(false)}
 }
 const reopen=useRef(false)
 function close(){
   show('');if(reopen.current&&timed(ref.current)&&ref.current.paused)dispatch({type:'PAUSE'})
   reopen.current=false
 }
 function act(x:string){
   if(busy)return
   const from=ref.current.phase
   tick();if(ref.current.phase!==from)return
   switch(x){
     case 'lesson':void build({...lesson,teams:s.settings.teams});break
     case 'start':void build(s.settings);break
     case 'next':void build();break
     case 'sound':sound.toggleMute();break
     case 'download':download();break
     case 'full':try{void (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>warn('전체 화면은 F11을 이용하세요.'))}catch{warn('전체 화면은 F11을 이용하세요.')}break
     case 'pause':send({type:'PAUSE'});break
     case 'more':send({type:'MORE'});break
     case 'undo':send({type:'TEACHER_UNDO'});break
     case 'reset':dispatch({type:'PRACTICE_RESET'});break
     case 'return':reviewOf(undefined);break
     case 'finish':if(s.phase==='explain')dispatch({type:'FINISH'});break
     default:
       reopen.current=timed(s)&&!s.paused
       if(reopen.current)dispatch({type:'PAUSE'})
       if(x==='score')edit(s.teams.map(t=>t.score))
       show(x)
   }
 }
 function accept(settings:Settings,start:boolean){
   if(active){wait(settings);show('new');return}
   if(start)void build(settings);else{show('');commit(practice(settings));reset(k=>k+1)}
 }
 function confirm(title:string,body:ReactNode,label:string,yes:()=>void){
   return <><h2>{title}</h2><p>{body}</p><div className="bottomRow"><button onClick={close}>취소</button><button className="gold" onClick={()=>{show('');reopen.current=false;yes()}}>{label}</button></div></>
 }
 function content(){
   if(busy)return <h2>최소 이동을 계산하고 있어요…</h2>
   if(panel==='setup')return <SetupScreen settings={s.settings} running={active} accept={accept} back={close}/>
   if(panel==='practice')return confirm('연습으로 돌아갈까요?','이 경기의 점수와 라운드 기록이 지워져요. 모둠 설정은 유지돼요.','연습으로',()=>commit(practice(s.settings)))
   if(panel==='new')return confirm('새 게임을 시작할까요?','현재 점수와 라운드 기록이 초기화돼요.','새 게임 시작',()=>void build(pending))
   if(panel==='skip')return confirm('이번 문제를 넘길까요?','득점 없이 무효로 기록하고 최소 풀이를 확인해요.','무효 처리',()=>dispatch({type:'VOID'}))
   if(panel==='shuffle')return confirm('현재 배치에서 새 문제가 없어요.','같은 난이도에서 블록을 다시 섞어 다음 라운드를 시작할까요?','다시 섞기',()=>void build(undefined,true))
   if(panel==='give')return confirm('도전을 포기할까요?',(s.round.declarations.length>1?'2':'1')+'점을 잃고 이번 도전이 끝나요.','도전 포기',()=>dispatch({type:'GIVE_UP'}))
   if(panel==='bonus')return <><h2>최소 풀이 보너스 · 모둠당 1점</h2>
    <p>도전 전에 적어 둔 {s.round.minMoves}회 풀이를 옆 모둠과 확인하세요. 다른 경로도 목표 수와 층수가 맞으면 인정해요. 도전 모둠도 받을 수 있어요.</p>
    <div className="bonusGrid">{s.teams.map(t=><button key={t.id} className={s.round.bonus?.includes(t.id)?'on':''} aria-pressed={!!s.round.bonus?.includes(t.id)} onClick={()=>dispatch({type:'BONUS',teamId:t.id})}>{t.name}　{s.round.bonus?.includes(t.id)?'✓ +1':'＋'}</button>)}</div>
    <div className="bottomRow"><p>누르면 즉시 반영되고 다시 누르면 취소돼요.</p><button className="gold" onClick={close}>완료</button></div></>
   if(panel==='score')return <><h2>점수 수정</h2>{s.teams.map((t,i)=><div className="adjust" key={i}><b style={{color:t.color}}>{t.name}</b><div className="fill"/>{[-1,1].map(n=><div key={n}>{n===1&&<strong>{changes[i]}</strong>}<button onClick={()=>edit(changes.map((v,k)=>k===i?v+n:v))}>{n===1?'+':'−'}</button></div>)}</div>)}
    <div className="bottomRow"><button onClick={close}>취소</button><button className="gold" onClick={()=>{changes.forEach((v,i)=>{if(v!==s.teams[i].score)dispatch({type:'ADJUST_SCORE',teamId:i,delta:v-s.teams[i].score})});close()}}>저장</button></div></>
   if(panel==='hint')return <><h2>한 번에 13을 만드는 법</h2><p>처음 배치에서 A 탑의 맨 아래 5를 누르고, 아래의 <b>뒤집기</b>를 누르세요. A에 다시 놓으면 위에서부터 5 × 2 + 3이 돼요.</p><button className="gold" onClick={()=>{close();act('reset')}}>처음 배치로 연습</button></>
   return <div className="rules">
    <h2>수식의 탑 · 게임 방법　<button className="watchGuide" onClick={()=>show('film')}>45분 모둠전 설명 영상</button></h2>
    <div className="example">
     <div><b>맨 위는 숫자 하나, 아래는 모두 기호 블록</b>
      <p>탑 하나의 층수와 계산한 값이 목표와 모두 같아야 해요.</p></div>
     <strong>{s.settings.mode==='priority'?'7 + 3 × 5 = 22':'(7 + 3) × 5 = 50'}<small>{s.settings.mode==='priority'?'곱셈 먼저':'위에서부터 차례로'}</small></strong>
    </div>
    <div className="ruleGrid">
     <div><b>블록 집기와 뒤집기</b><p>누른 블록과 그 위를 함께 집어요. 다른 탑에 그대로 놓거나 뒤집어 놓으면 1회예요. 제자리에서는 뒤집어야 1회로 세요. {s.settings.lesson?'제자리 뒤집기는 두 개부터 가능해요.':'블록 한 개도 가능해요.'}</p></div>
     <div><b>생각과 선언</b><p>{s.settings.lesson?'처음 20초는 모두 작전을 적어요. 이후 모둠장만 횟수를 외쳐요. 도전 시작 전에 펜을 내려놓으세요.':'미니 보드에 순서를 적고 모둠장이 1~9회 중 하나를 외쳐요. 선생님은 모둠과 횟수를 눌러요.'} 동시에 외치면 작은 수가 우선이고, 같으면 가위바위보로 정해요.</p></div>
     <div><b>가로채기</b><p>각 모둠은 한 번씩만 선언해요. 첫 선언 뒤에는 더 작은 수로 가로챌 수 있어요. 가장 적게 부른 모둠만 도전해요. 아무도 선언하지 않으면 무효예요.</p></div>
     <div><b>도전과 점수</b><p>대표가 번호순으로 돌아가며 혼자 조작해요. 선언한 횟수를 다 쓴 뒤 판정해요. 첫 선언은 ±1점, 가로채기는 ±2점이에요. 포기와 시간 초과는 실패예요.</p></div>
    </div>
    <div className="bottomRow"><p>{s.settings.lesson?'도전 전에 최소 풀이를 적은 모든 모둠은 1점 추가! 무효 문제는 제외해요.':'배치는 다음 라운드로 이어져요. 7층 이상은 탑 이름을 눌러 확대하세요.'}<br/>교사 버튼은 0.6초간 누르세요. 화면 꺼짐 방지 {lock.isActive?'작동 중':'기기 설정 확인 필요'}</p><div className="fill"/><button className="gold" onClick={close}>확인</button></div>
   </div>
 }
 const final=s.phase==='final'&&!review
 return <div className="viewport" style={{'--read':scale} as React.CSSProperties}>
 <div className="fitBox"><AutoFit min={.1} max={6}>
 <div className="stage" onContextMenu={e=>e.preventDefault()}>
 <div inert={!!panel||busy||s.paused}>
 {final?<ResultScreen s={s} review={reviewOf} score={()=>act('score')} again={()=>act('practice')}/>:<>
   <BoardScreen blocked={!!panel||busy||!visible} s={s} review={review} send={send} act={act} refresh={refresh}/>
   {review?<div className="teacher"><button onClick={()=>reviewOf(undefined)}>기록표로 돌아가기</button></div>:<TeacherBar key={s.phase} s={s} act={act} full={full} muted={muted} canSave={portable&&!!document.getElementById('classfile')&&location.protocol!=='file:'}/>}
 </>}
 </div>
 {s.paused&&!panel&&!busy&&<div className="pauseBox"><h2>잠시 멈춤</h2><span>{s.round.no}라운드 · 남은 시간 {s.left}초</span><button className="gold" onClick={()=>act('pause')}>계속하기</button><Hold act={()=>act('more')}>30초 연장</Hold><button onClick={()=>act('setup')}>게임 설정</button></div>}
 {notice&&<div className="note" role="status">{notice}</div>}
 {panel==='film'?<GuideFilm close={close}/>:(panel||busy)&&<div className="overlay"><section role="dialog" aria-modal="true" className={'sheet '+(panel==='setup'||panel==='help'?'large':'')}>
    {!busy&&panel!=='setup'&&<button aria-label="닫기" className="dismiss" onClick={close}><X/></button>}{content()}
 </section></div>}
 </div>
 </AutoFit></div></div>
}
