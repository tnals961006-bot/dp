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
import {apply,practice,timed} from './tower/game'
import type {Action,GameState,Settings,Round} from './tower/types'
import {generate,type Query} from './tower/generator'
import SolverWorker from './tower/solver.worker?worker&inline'

const initial=practice()
const key='class.tower.v2'
const portable=typeof __PORTABLE__!=='undefined'&&__PORTABLE__
declare const __PORTABLE__:boolean
function soundBurst(short:boolean){
 try{
  const ctx=new AudioContext(),len=short ? .13 : .33,src=ctx.createBufferSource(),filter=ctx.createBiquadFilter()
  const buf=ctx.createBuffer(1,Math.floor(ctx.sampleRate*len),ctx.sampleRate)
  const a=buf.getChannelData(0)
  for(let i=0;i<a.length;i++)a[i]=(Math.random()-.5)*.42*(1-i/a.length)
  src.buffer=buf;filter.type='bandpass';filter.frequency.value=short?2250:370
  src.connect(filter).connect(ctx.destination);src.onended=()=>void ctx.close();src.start()
 }catch{}
}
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
 link.href=url;link.download='class.html';link.click();setTimeout(()=>URL.revokeObjectURL(url),60000)
}
export function ClassroomApp(){
 const [saved,write]=useLocalStorage<GameState>(key,initial)
 const [s,update]=useState<GameState>(()=>saved?.round?.start&&saved.settings?.teams?{...saved,paused:timed(saved)||saved.paused}:initial)
 const ref=useRef(s),clock=useRef(performance.now()),sound=useSound()
 const [panel,show]=useState(''),[review,reviewOf]=useState<Round>(),[changes,edit]=useState<number[]>([])
 const [refresh,reset]=useState(0),[full,expand]=useState(false),[pending,wait]=useState<Settings>()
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
   if(a.type==='DECLARE'&&!muted)soundBurst(true)
   if(a.type==='MOVE')sound.cardFlip()
   if(prev.phase!==v.state.phase&&v.state.phase==='judge'){
     if(v.state.round.result==='success')sound.playClick()
     else if(!muted)soundBurst(false)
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
   if(state.left-elapsed<=5&&state.left>elapsed)sound.click()
   if(state.phase!==ref.current.phase)show('')
 }
 function send(a:Action){
   const phase=ref.current.phase;tick()
   if(phase===ref.current.phase)dispatch(a)
 }
 useEffect(()=>{
   const interval=setInterval(tick,140)
   const hidden=()=>{if(document.hidden&&timed(ref.current)&&!ref.current.paused){tick();if(timed(ref.current))dispatch({type:'PAUSE'})}}
   const screen=()=>expand(!!document.fullscreenElement)
   const resize=()=>setScale(1+(Number(document.documentElement.dataset.uiScale||1)-1)*.18)
   const ignore=(e:PointerEvent)=>{if(e.pointerType==='touch'&&e.isPrimary===false){e.preventDefault();e.stopImmediatePropagation()}}
   resize()
   window.addEventListener('hdp-ui-scale',resize);document.addEventListener('fullscreenchange',screen)
   document.addEventListener('visibilitychange',hidden);document.addEventListener('pointerdown',ignore,true)
   document.addEventListener('click',ignore,true)
   return ()=>{clearInterval(interval);window.removeEventListener('hdp-ui-scale',resize);document.removeEventListener('visibilitychange',hidden);document.removeEventListener('fullscreenchange',screen);document.removeEventListener('pointerdown',ignore,true);document.removeEventListener('click',ignore,true)}
 },[muted])
 useEffect(()=>{if(s.phase==='reveal'&&!panel){const t=setTimeout(()=>dispatch({type:'REVEAL'}),1800);return ()=>clearTimeout(t)}},[s.phase,panel])
 useEffect(()=>{if(notice){const t=setTimeout(()=>warn(''),2400);return ()=>clearTimeout(t)}},[notice])
 async function build(settings?:Settings,shuffle=false){
   if(busy)return
   show('');setBusy(true)
   const cfg=settings??s.settings
   try{
     const q:Query={seed:Math.floor(Math.random()*4294967296),mode:cfg.mode,difficulty:cfg.difficulty,
        board:settings||shuffle?undefined:s.board,last:settings?undefined:s.round}
     const result=await calculate(q)
     if(!result){if(settings||shuffle)warn('새 배치를 만들지 못했어요. 다시 시도해 주세요.');else show('shuffle');return}
     if(settings)dispatch({type:'START',settings,...result})
     else dispatch({type:'NEXT_ROUND',...result})
     sound.click()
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
     case 'finish':dispatch({type:'FINISH'});break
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
   if(panel==='new')return confirm('새 게임을 시작할까요?','현재 점수와 라운드 기록이 초기화돼요.','새 게임 시작',()=>void build(pending))
   if(panel==='skip')return confirm('이번 문제를 넘길까요?','득점 없이 무효로 기록하고 최소 풀이를 확인해요.','무효 처리',()=>dispatch({type:'VOID'}))
   if(panel==='shuffle')return confirm('현재 배치에서 새 문제가 없어요.','같은 난이도에서 블록을 다시 섞어 다음 라운드를 시작할까요?','다시 섞기',()=>void build(undefined,true))
   if(panel==='give')return confirm('도전을 포기할까요?',(s.round.declarations.length>1?'2':'1')+'점을 잃고 이번 도전이 끝나요.','도전 포기',()=>dispatch({type:'GIVE_UP'}))
   if(panel==='score')return <><h2>점수 수정</h2>{s.teams.map((t,i)=><div className="adjust" key={i}><b style={{color:t.color}}>{t.name}</b><div className="fill"/>{[-1,1].map(n=><div key={n}>{n===1&&<strong>{changes[i]}</strong>}<button onClick={()=>edit(changes.map((v,k)=>k===i?v+n:v))}>{n===1?'+':'−'}</button></div>)}</div>)}
    <div className="bottomRow"><button onClick={close}>취소</button><button className="gold" onClick={()=>{changes.forEach((v,i)=>{if(v!==s.teams[i].score)dispatch({type:'ADJUST_SCORE',teamId:i,delta:v-s.teams[i].score})});close()}}>저장</button></div></>
   if(panel==='hint')return <><h2>한 번에 13을 만드는 법</h2><p>처음 배치에서 A 탑의 맨 아래 5를 누르고, 아래의 <b>뒤집기</b>를 누르세요. A에 다시 놓으면 위에서부터 5 × 2 + 3이 돼요.</p><button className="gold" onClick={()=>{close();act('reset')}}>처음 배치로 연습</button></>
   return <><h2>수식의 탑 · 게임 방법</h2>
     <p><b>목표</b>　탑 하나를 정확한 층수로 쌓고 위에서부터 계산하세요. 맨 위는 숫자 하나, 아래는 기호 블록이어야 해요. {s.settings.mode==='priority'?'곱셈 먼저 계산해요. 7 + 3 × 5 = 22':'위에서부터 계산해요. (7 + 3) × 5 = 50'}</p>
     <p><b>이동</b>　누른 블록부터 위까지 함께 들어요. 그대로 또는 뒤집어 놓으면 1회예요. 같은 탑도 뒤집어 놓을 수 있고, 한 개만 제자리에서 뒤집어도 1회예요. 7층부터는 탑 이름을 눌러 확대할 수 있어요.</p>
     <p><b>선언</b>　작전을 미니 보드에 적고 모둠장이 횟수를 외치면 선생님이 모둠과 숫자를 눌러요. 동시에 손을 들면 작은 수부터, 같으면 가위바위보로 정해요.</p>
     <p><b>가로채기</b>　다른 모둠은 현재보다 작은 수만 한 번 선언할 수 있어요. 가장 적게 부른 모둠 한 팀만 도전해요. 아무도 선언하지 않으면 무효예요.</p>
     <p><b>도전</b>　대표는 번호순으로 한 명씩 나와요. 다른 친구들은 조용히 지켜봐요. 선언한 횟수를 정확히 채웠을 때만 판정해요. 첫 선언은 ±1점, 가로채기는 ±2점이에요. 포기와 시간 초과도 실패예요.</p>
     <p><b>진행</b>　탑은 다음 라운드에 이어져요. 교사 버튼은 0.6초간 누르세요. 화면 꺼짐 방지 {lock.isActive?'작동 중':'기기 설정 확인 필요'}</p>
     <button className="gold" onClick={close}>확인</button></>
 }
 const final=s.phase==='final'&&!review
 return <div className="viewport" style={{'--read':scale} as React.CSSProperties}>
 <div className="fitBox"><AutoFit min={.1} max={6}>
 <div className="stage" onContextMenu={e=>e.preventDefault()}>
 <div inert={!!panel||busy||s.paused}>
 {final?<ResultScreen s={s} review={reviewOf} score={()=>act('score')} again={()=>commit(practice(s.settings))}/>:<>
   <BoardScreen s={s} review={review} send={send} act={act} refresh={refresh}/>
   {review?<div className="teacher"><button onClick={()=>reviewOf(undefined)}>기록표로 돌아가기</button></div>:<TeacherBar s={s} act={act} full={full} muted={muted} canSave={portable&&!!document.getElementById('classfile')&&location.protocol!=='file:'}/>}
 </>}
 </div>
 {s.paused&&!panel&&!busy&&<div className="pauseBox"><h2>잠시 멈춤</h2><span>{s.round.no}라운드 · 남은 시간 {s.left}초</span><button className="gold" onClick={()=>act('pause')}>계속하기</button><Hold act={()=>act('more')}>30초 연장</Hold></div>}
 {notice&&<div className="note" role="status">{notice}</div>}
 {(panel||busy)&&<div className="overlay"><section role="dialog" aria-modal="true" className={'sheet '+(panel==='setup'?'large':'')}>
    {!busy&&panel!=='setup'&&<button aria-label="닫기" className="dismiss" onClick={close}><X/></button>}{content()}
 </section></div>}
 </div>
 </AutoFit></div></div>
}
