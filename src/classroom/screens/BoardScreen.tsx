import {Castle,Layers3,Target,Check,Repeat2,Play,Flag} from 'lucide-react'
import {useState,useEffect} from 'react'
import {TowersView,type Selection} from '../components/TowerColumn'
import {ScoreBoard} from '../components/ScoreBoard'
import {DeclarePanel} from '../components/DeclarePanel'
import {ExplainScreen} from './ExplainScreen'
import type {GameState,Action,Round} from '../tower/types'
import {timed,bid,ended} from '../tower/game'
import {match,steps,feedback,printMath} from '../tower/evaluate'
const names={setup:'설정',practice:'연습 문제',reveal:'문제 공개',think:'생각 시간',undercut:'가로채기',ready:'도전 대기',challenge:'도전 중',judge:'판정 결과',explain:'풀이 해설',final:'최종 순위'}
const fmt=(sec:number)=>[Math.floor(sec/60),sec%60].map(n=>String(n).padStart(2,'0')).join(':')
function Clock({s}:{s:GameState}){
 const total=s.phase==='think'?s.settings.think:s.phase==='undercut'?s.settings.undercut:s.settings.challenge
 const [max,setMax]=useState(Math.max(total,s.left))
 useEffect(()=>{if(s.left>max)setMax(s.left)},[s.left,max])
 return <div className={'clock '+(s.left<=10?'red':'')}>
 <div className="ring" aria-hidden="true"><svg width="68" height="68" viewBox="0 0 68 68" fill="none">
  <circle cx="34" cy="34" r="29" stroke="#354465" strokeWidth="7"/>
  <circle cx="34" cy="34" r="29" stroke="currentColor" strokeWidth="7" pathLength="100" strokeDasharray="100" strokeDashoffset={100-100*Math.min(s.left/max,1)} strokeLinecap="round"/>
 </svg></div>
 <div><small>{s.paused?'일시 정지':names[s.phase]}</small><b>{fmt(s.left)}</b></div></div>
}
type Props={s:GameState;send:(a:Action)=>void;act:(x:string)=>void;review?:Round;refresh:number;blocked:boolean}
export function BoardScreen({s,send,act,review,refresh,blocked}:Props){
 const [id,pick]=useState<number|null>(null),[a,choose]=useState<Selection|null>(null)
 const {round,phase:p,settings:cfg}=s,r=review??round,offer=bid(r),t=offer?s.teams[offer.teamId]:null
 const free=p==='practice',talk=p==='think'||p==='undercut',play=p==='challenge'
 const explain=!!review||p==='explain',ok=match(s.board,r,cfg.mode),won=free&&ok>=0
 const left=(offer?.moves??0)-r.moves.length,stakes=r.declarations.length>1?2:1
 useEffect(()=>{pick(null);choose(null)},[p,refresh,r.no])
 const guide=free&&!r.moves.length&&(!a||a.from===0&&a.count===3)
 const modeText=cfg.mode==='priority'?'곱셈 먼저':'위에서부터 차례로'
 const verdict=p!=='judge'?'':r.result==='void'?r.reason+' · 점수 변동 없음':r.reason==='시간 초과'||r.reason==='도전 포기'
    ?r.reason+' · '+r.moves.length+'회 이동 / '+offer?.moves+'회 선언':feedback(s.board,r,cfg.mode)
 const message=()=>{
   if(guide)return !a?'A 탑 맨 아래의 5를 눌러 세 블록을 함께 집으세요.':!a.flip?'아래의 뒤집기를 눌러 순서를 바꿔 보세요.':'A 탑에 다시 놓아 13을 만드세요.'
   if(free)return won&&!a?'정답! '+printMath(steps(s.board[ok],cfg.mode)[0])+' = 13':a?a.count+'개 선택 · '+(a.flip?'뒤집은 묶음을 놓으세요.':'놓을 탑을 누르세요.'):'탑 하나를 3층으로 쌓아 13을 만드세요.'
   if(p==='think'&&cfg.lesson){
     if(s.plan)return '작전지에 최소 풀이를 적으면 +1점 · '+s.plan+'초 후 선언 가능'
     if(s.left<=30)return '힌트 · '+ 'ABCD'[r.solution[0].from]+' 탑 맨 위에서 시작하는 풀이가 있어요.'
     return '모둠장이 횟수를 외치세요. 최소 풀이를 적은 모둠은 +1점!'
   }
   if(p==='think')return '몇 번 만에 만들 수 있을까요?　첫 선언 ±1점 · 가로채기 ±2점'
   if(p==='undercut')return t?.name+' '+offer?.moves+'회 · '+(offer!.moves===2?'1회만 가능해요':'1~'+(offer!.moves-1)+'회로 가로챌 수 있어요')
   if(p==='ready')return cfg.lesson?'모두 펜을 내려놓으세요. 옆 모둠과 작전지를 교환하세요.':t?.name+' · '+t?.nextRep+'번 대표 준비'
   if(play)return t?.name+' · '+r.rep+'번 대표'+(cfg.lesson?'　다른 모둠은 받은 작전을 검산하세요.':'')
   if(p==='judge')return r.result==='void'?'무효 · '+r.reason:t?.name+' '+(r.result==='success'?'성공  +':'실패  ')+r.delta+'점'
   if(explain)return '최소 '+r.minMoves+'회'
   return '문제 공개'
 }
 return <>
  <header className="hud">
   <div className="brand"><div className="title"><Castle/>수식의 탑</div><div className="round">{free?'연습 문제':r.no+'라운드'+(cfg.rounds?' / '+cfg.rounds:'')}<span className="modeText">{modeText}</span></div></div>
   <div className="mission"><div><Target/>목표 수</div><strong>{r.target}</strong><i/><div><Layers3/>목표 층수</div><b>{r.height}<small>층</small></b></div>
   {timed(s)?<Clock key={p} s={s}/>:<div className="phase">{free?(cfg.lesson?'중3 · 45분':'모둠전'):names[explain?'explain':p]}<small>{free?s.teams.length+'모둠 · '+(cfg.points?cfg.points+'점 선착':cfg.rounds+'라운드'):cfg.points?cfg.points+'점 선착':cfg.rounds+'라운드'}</small></div>}
  </header>
  {explain?<ExplainScreen lesson={cfg.lesson&&!review} blocked={blocked} teamName={t?.name} key={r.no} r={r} mode={cfg.mode} exit={()=>act(review?'return':ended(s)?'finish':'next')} exitText={review?'순위로 돌아가기':ended(s)?'최종 순위':'다음 라운드'}/>:<>
    <div className="boardWrap" style={{'--accent':play?t?.color:undefined} as React.CSSProperties}>
      <TowersView guide={guide} key={p} board={s.board} mode={cfg.mode} select={play||free?a:null} choose={choose} values={cfg.values||p==='judge'} win={won||p==='judge'?ok:-1} allow={(free||play)&&!s.paused} onMove={m=>{choose(null);send({type:'MOVE',move:m})}} mark={r.moves.at(-1)}/>
      <div className={'caption '+(s.paused?'paused':won||r.result==='success'?'victory':r.result==='fail'?'miss':'')}>{s.paused?'일시 정지':message()}{play&&<b>남은 이동 {left}/{offer!.moves}</b>}</div>
    </div>
    <ScoreBoard s={s} id={id} choose={x=>pick(x===id?null:x)}/>
    {talk&&s.plan?<div className="actions planning"><b>작전 {s.plan}초</b><div className="instruction">각자 생각한 첫 수를 말하고, 종이에 이동 순서를 적으세요.</div><progress max="20" value={s.plan}/></div>:talk?<DeclarePanel s={s} id={id} onBid={n=>{if(id!==null){send({type:'DECLARE',moves:n,teamId:id,at:Date.now()});pick(null)}}} close={()=>send({type:'CLOSE_DECLARE'})}/>:<div className="actions">
     {free||play?<>
       <div className="instruction">{a?'ABCD'[a.from]+' 탑 위 '+a.count+'개 · '+(cfg.lesson&&a.count===1?'다른 탑에 놓으세요':a.flip?'뒤집은 순서':'원래 순서'):free?(won&&cfg.lesson?'연습 성공! 종이와 펜을 준비하세요. 최소 풀이를 적으면 +1점!':won?'연습 성공! 게임을 시작하면 모둠별로 횟수를 선언해요.':guide?'① 블록 집기　 ② 뒤집기　 ③ A에 놓기':'시간 제한 없이 연습할 수 있어요.'):'정확히 '+offer?.moves+'회 이동 후 판정 · ±'+stakes+'점'}</div>
       {a?<><button disabled={s.paused||cfg.lesson&&a.count===1} className={guide&&!a.flip?'gold':a.flip?'on':''} onClick={()=>choose({...a,flip:!a.flip})}><Repeat2/>{a.flip?'뒤집기 취소':'뒤집기'}</button><button onClick={()=>choose(null)}>집기 취소</button></>:free?<><button onClick={()=>act(r.moves.length?'reset':'hint')}>{r.moves.length?'다시 연습':'힌트'}</button>{!cfg.lesson&&<button onClick={()=>act('lesson')}>중3 · 45분 시작</button>}<button className="gold" onClick={()=>act('start')}><Play fill="currentColor"/>{cfg.lesson?'45분 모둠전 시작':'게임 시작'}</button></>:<button disabled={s.paused} onClick={()=>act('give')}><Flag/>도전 포기</button>}
     </>:p==='ready'?<><div className="instruction">{t?.name} 대표 {t?.nextRep}번 · 정확히 {offer?.moves}회 이동 · 성공 +{stakes}점 / 실패 −{stakes}점</div><button className="gold" onClick={()=>send({type:'BEGIN'})}><Play/>도전 시작</button></>:p==='judge'?<>
       <div className="instruction">{verdict}</div><button className="gold" onClick={()=>send({type:'EXPLAIN'})}><Check/>풀이 보기</button>
     </>:<button onClick={()=>send({type:'REVEAL'})}>생각 시작</button>}
    </div>}
  </>}
  {p==='reveal'&&<div className="reveal"><p>{r.no}라운드{cfg.lesson?(r.no===6?' · 결승':r.no<=2?' · 몸풀기':' · 작전 대결'):''}</p><strong>{r.target}</strong><b>목표 {r.height}층</b></div>}
 </>
}
