import {useState} from 'react'
import {ScaleControl} from '../../components/common/ScaleControl'
import {colors,defaults,preset,team,lesson} from '../tower/game'
import type {Settings} from '../tower/types'
export function SetupScreen({settings,accept,back,running}:{settings:Settings;accept:(v:Settings,start:boolean)=>void;back:()=>void;running:boolean}){
 const [v,set]=useState(settings)
 const update=(p:Partial<Settings>)=>set({...v,...p,lesson:(p.teams||'values' in p||'mode' in p)?v.lesson:false})
 const change=(i:number,p:Partial<Settings['teams'][number]>)=>update({teams:v.teams.map((t,j)=>j===i?{...t,...p}:t)})
 const clean=v.teams.map((t,i)=>({...t,name:t.name.trim()||team(i).name}))
 const valid=new Set(clean.map(t=>t.name)).size===clean.length&&(v.points||v.rounds)
 function changeCount(n:number){
  const teams=v.teams.slice(0,n)
  while(teams.length<n){
   const next=team(teams.length)
   next.color=colors.find(c=>!teams.some(x=>x.color===c))??next.color
   teams.push(next)
  }
  update({teams})
 }
 function row(key:keyof Settings,label:string,options:(string|number|boolean)[],labels?:string[]){
  return <div className="opts"><span>{label}</span>{options.map((x,i)=><button key={i} aria-pressed={(key==='teams'?v.teams.length:v[key])===x} className={(key==='teams'?v.teams.length:v[key])===x?'on':''} onClick={()=>key==='teams'?changeCount(Number(x)):update({[key]:x})}>{labels?.[i]??String(x)}</button>)}</div>
 }
 return <div className="setup">
   <div className="setupTop"><h2>게임 설정</h2><div className="fill"/><ScaleControl/><button className={v.lesson?'on':''} onClick={()=>set({...lesson,teams:v.teams})}>중3 · 45분</button><button onClick={()=>set({...defaults,teams:v.teams})}>기존 규칙</button><button onClick={()=>set({...v,...preset})}>방송 규칙</button></div>
   <div className="setupGrid">
    <div>{row('teams','모둠 수',[4,5,6])}
      <p>색을 누르면 바뀌어요. 대표는 번호순으로 돌아가요.</p>
      {v.teams.map((t,i)=><div className="editName" key={i}>
        <button aria-label={(i+1)+'모둠 색 변경'} style={{background:t.color}} onClick={()=>{
          const start=colors.indexOf(t.color)
          const next=[...colors,...colors].slice(start+1).find(c=>!v.teams.some(x=>x.color===c))
          if(next)change(i,{color:next})
        }}>{i+1}</button>
        <input aria-label={(i+1)+'모둠 이름'} value={t.name} maxLength={6} onChange={e=>change(i,{name:e.target.value})}/>
        <button aria-label={(i+1)+'모둠 인원'} onClick={()=>change(i,{size:t.size===4?5:4})}>{t.size}명</button>
      </div>)}
    </div>
    <div className="config">
     {row('difficulty','난이도',['easy','normal','full'],['쉬움 · 8개','보통 · 12개','방송판 · 16개'])}
     {row('mode','계산 순서',['priority','linear'],['곱셈 먼저','위에서부터 차례로'])}
     {row('values','탑의 값',[false,true],['숨기기','표시하기'])}
     {row('think','생각 시간',[60,90,120,180,300],['1분','90초','2분','3분','5분'])}
     {row('undercut','가로채기',[15,30,60,120],['15초','30초','1분','2분'])}
     {row('challenge','도전 시간',[30,60,90,120],['30초','1분','90초','2분'])}
     {row('points','목표 점수',[0,3,5,7,10],['없음','3점','5점','7점','10점'])}
     {row('rounds','라운드 한도',[0,1,3,5,6,7,10],['없음','1회','3회','5회','6회','7회','10회'])}
    </div>
   </div>
   <div className="bottomRow"><p>{!valid?'모둠 이름을 다르게 하고 종료 조건을 하나 이상 선택하세요.':v.lesson?'6라운드 · 20초 작전 · 최소 풀이 +1점 (난이도·시간·종료 조건 변경 시 해제)':running?'새 게임을 시작하면 이전 진행 기록이 초기화돼요.':'목표 점수와 라운드 한도 중 먼저 도달하는 조건으로 끝나요.'}</p><div className="fill"/>
   <button onClick={back}>취소</button>{!running&&<button disabled={!valid} onClick={()=>accept({...v,teams:clean},false)}>연습에 적용</button>}
   <button disabled={!valid} className="gold" onClick={()=>accept({...v,teams:clean},true)}>{running?'새 게임 시작':'게임 시작'}</button></div>
 </div>
}
