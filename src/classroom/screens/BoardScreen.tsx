import {Castle,Layers3,Target,Check,Repeat2,Play,Flag} from 'lucide-react'
import {useState,useEffect,useRef} from 'react'
import {CountdownRing} from '../../components/common/CountdownRing'
import {TowersView,type Selection} from '../components/TowerColumn'
import {ScoreBoard} from '../components/ScoreBoard'
import {DeclarePanel} from '../components/DeclarePanel'
import {ExplainScreen} from './ExplainScreen'
import type {GameState,Action,Round} from '../tower/types'
import {timed,bid,ended} from '../tower/game'
import {match,steps} from '../tower/evaluate'
const names={setup:'설정',practice:'연습 문제',reveal:'문제 공개',think:'생각 시간',undercut:'가로채기',ready:'도전 대기',challenge:'도전 중',judge:'판정 결과',explain:'최소 풀이',final:'최종 순위'}
const fmt=(sec:number)=>[Math.floor(sec/60),sec%60].map(n=>('0'+n).slice(-2)).join(':')
function Clock({s}:{s:GameState}){
 const live=timed(s)&&!s.paused
 const [start,setStart]=useState({seconds:s.left,revision:0})
 const last=useRef(s.left)
 useEffect(()=>{
    if(s.left>last.current)setStart(a=>({seconds:s.left,revision:a.revision+1}))
    last.current=s.left
 },[s.left])
 return <div className={'clock '+(s.left<=10?'red':'')}>
 {live&&<div className="ring" aria-hidden="true"><CountdownRing key={start.revision} seconds={Math.max(1,start.seconds)} size={58} strokeWidth={6} label="" onComplete={()=>{}}/></div>}
 <div><small>{s.paused?'일시 정지':names[s.phase]}</small><b>{fmt(s.left)}</b></div></div>
}
type Props={s:GameState;send:(a:Action)=>void;act:(x:string)=>void;review?:Round;refresh:number}
export function BoardScreen({s,send,act,review,refresh}:Props){
 const [id,pick]=useState<number|null>(null),[a,choose]=useState<Selection|null>(null)
 const {round,phase:p,settings:cfg}=s,r=review??round,offer=bid(r),t=offer?s.teams[offer.teamId]:null
 const free=p==='practice',talk=p==='think'||p==='undercut',play=p==='challenge'
 const explain=!!review||p==='explain',ok=match(s.board,r,cfg.mode),won=free&&ok>=0
 const left=(offer?.moves??0)-r.moves.length,stakes=r.declarations.length>1?2:1
 useEffect(()=>{pick(null);choose(null)},[p,refresh,r.no])
 const message=()=>{
   if(free)return won?'정답! '+steps(s.board[ok],cfg.mode).at(0)+' = 13':a?a.count+'개 선택 · '+(a.flip?'뒤집은 묶음을 놓으세요.':'놓을 탑을 누르세요.'):'블록을 누르면 그 위까지 함께 선택돼요.'
   if(p==='think')return '몇 번 만에 만들 수 있을까요?'
   if(p==='undercut')return t?.name+' '+offer?.moves+'회 · 더 적게 부르세요'
   if(p==='ready')return t?.name+' · '+t?.nextRep+'번 대표 준비'
   if(play)return t?.name+' · '+r.rep+'번 대표'
   if(p==='judge')return r.result==='void'?'무효 · '+r.reason:t?.name+' '+(r.result==='success'?'성공  +':'실패  ')+r.delta+'점'
   if(explain)return '최소 '+r.minMoves+'회'
   return '문제 공개'
 }
 return <>
  <header className="hud">
   <div className="brand"><div className="title"><Castle/>수식의 탑</div><div className="round">{free?'연습 문제':r.no+'라운드'+(cfg.rounds?' / '+cfg.rounds:'')}</div></div>
   <div className="mission"><div><Target/>목표 수</div><strong>{r.target}</strong><i/><div><Layers3/>목표 층수</div><b>{r.height}<small>층</small></b></div>
   {timed(s)?<Clock key={p+String(s.paused)} s={s}/>:<div className="phase">{free?'모둠전':names[explain?'explain':p]}<small>{free?s.teams.length+'모둠 · '+(cfg.points?cfg.points+'점 선착':cfg.rounds+'라운드'):cfg.mode==='priority'?'곱셈 먼저':'차례 계산'}</small></div>}
  </header>
  {explain?<ExplainScreen key={r.no} r={r} mode={cfg.mode} exit={()=>act(review?'return':ended(s)?'finish':'next')} exitText={review?'순위로 돌아가기':ended(s)?'최종 순위':'다음 라운드'}/>:<>
    <div className="boardWrap" style={{'--accent':play?t?.color:undefined} as React.CSSProperties}>
      <TowersView key={p} board={s.board} mode={cfg.mode} select={a} choose={choose} values={cfg.values||p==='judge'} win={won||p==='judge'?ok:-1} allow={(free||play)&&!s.paused} onMove={m=>{choose(null);send({type:'MOVE',move:m})}} mark={r.moves.at(-1)}/>
      <div className={'caption '+(s.paused?'paused':'')}>{s.paused?'일시 정지':message()}{play&&<b>남은 이동 {left}/{offer!.moves}</b>}</div>
    </div>
    <ScoreBoard s={s} id={id} choose={x=>pick(x===id?null:x)}/>
    {talk?<DeclarePanel s={s} id={id} onBid={n=>{if(id!==null){send({type:'DECLARE',moves:n,teamId:id,at:Date.now()});pick(null)}}} close={()=>send({type:'CLOSE_DECLARE'})}/>:<div className="actions">
     {free||play?<>
       <div className="instruction">{a?'ABCD'[a.from]+' 탑 위 '+a.count+'개 · '+(a.flip?'뒤집은 순서':'원래 순서'):free?'연습은 시간과 점수 제한이 없어요.':'정확히 '+offer?.moves+'회 이동 후 판정 · ±'+stakes+'점'}</div>
       {a?<><button disabled={s.paused} className={a.flip?'gold':''} onClick={()=>choose({...a,flip:!a.flip})}><Repeat2/>{a.flip?'뒤집기 취소':'뒤집기'}</button><button onClick={()=>choose(null)}>집기 취소</button></>:free?<><button onClick={()=>act('hint')}>힌트</button><button className="gold" onClick={()=>act('start')}><Play fill="currentColor"/>게임 시작</button></>:<button disabled={s.paused} onClick={()=>act('give')}><Flag/>도전 포기</button>}
     </>:p==='ready'?<><div className="instruction">{t?.name} 대표 {t?.nextRep}번 · 정확히 {offer?.moves}회 이동 · 성공 +{stakes}점 / 실패 −{stakes}점</div><button className="gold" onClick={()=>send({type:'BEGIN'})}><Play/>도전 시작</button></>:p==='judge'?<>
       <div className="instruction">{r.result==='success'&&ok>=0?steps(s.board[ok],cfg.mode)[0]+' = '+r.target:r.reason+' · 최소 이동은 '+r.minMoves+'회예요.'}</div><button className="gold" onClick={()=>send({type:'EXPLAIN'})}><Check/>최소 풀이 보기</button>
     </>:<button onClick={()=>send({type:'REVEAL'})}>생각 시작</button>}
    </div>}
  </>}
  {p==='reveal'&&<div className="reveal"><p>{r.no}라운드</p><strong>{r.target}</strong><b>목표 {r.height}층</b></div>}
 </>
}
