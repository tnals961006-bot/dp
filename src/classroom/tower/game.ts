import type {Team,Settings,Towers,Round,Problem,Action,GameState} from './types'
import {match,move} from './evaluate'
export const colors=['#ff9189','#86c2ff','#77e5cb','#ffd061','#c29dff','#ffa0d0','#ffb479','#94dafa']
export function team(id:number):Team{return {id,name:(id+1)+'모둠',size:5,color:colors[id],nextRep:1,score:0}}
export const defaults:Settings={teams:Array.from({length:5},(_,i)=>team(i)),difficulty:'normal',mode:'priority',think:120,undercut:30,challenge:90,points:5,rounds:7,values:false}
export const lesson:Settings={...defaults,lesson:true,think:90,undercut:15,challenge:60,points:0,rounds:6}
export const preset={lesson:false,difficulty:'full' as const,think:300,undercut:120,challenge:120,points:7,rounds:0,mode:'priority' as const}
function round(start:Towers,p:Problem,no:number):Round{
  return {...p,start,no,declarations:[],moves:[],delta:0,reason:''}
}
export function practice(settings=defaults):GameState{
  const board:Towers=[['+3','×2','5'],['7','−2','+5'],['×3','2','−7'],['+7','×5','−3']]
  return {settings,teams:settings.teams,board,round:round(board,{height:3,target:13,minMoves:1,solution:[{from:0,count:3,to:0,flip:true}],col:0},0),left:0,paused:false,log:[],phase:'practice'}
}
export const timed=(s:GameState)=>['think','undercut','challenge'].includes(s.phase)
export const ended=(s:GameState)=>!!((s.settings.rounds&&s.round.no>=s.settings.rounds)||(s.settings.points&&s.teams.some(t=>t.score>=s.settings.points)))
export const bid=(r:Round)=>r.declarations.at(-1)
const adjust=(teams:Team[],id:number,delta:number)=>teams.map(t=>t.id===id?{...t,score:t.score+delta}:t)
export function apply(s:GameState,a:Action):{state:GameState}|{error:string}{
  const {round:r,phase:p,settings:cfg}=s, current=bid(r)
  const ok=(patch:Partial<GameState>)=>({state:{...s,...patch}})
  const err=(error='지금은 사용할 수 없어요.')=>({error})
  function judge(reason:string,result:'success'|'fail'|'void',board=s.board,moves=r.moves){
    const delta=result==='void'?0:(result==='success'?1:-1)*(r.declarations.length>1?2:1)
    const teams=current?adjust(s.teams,current.teamId,delta):s.teams
    return ok({phase:'judge',paused:false,board,teams,round:{...r,moves,result,delta,reason}})
  }
  switch(a.type){
    case 'START':
      return ok({phase:'reveal',plan:0,settings:a.settings,teams:a.settings.teams.map(t=>({...t,score:0,nextRep:1})),log:[],board:a.board,round:round(a.board,a.problem,1),left:0,paused:false})
    case 'REVEAL':return p==='reveal'?ok({phase:'think',left:cfg.think,plan:cfg.lesson?20:0}):err()
    case 'PAUSE':return timed(s)?ok({paused:!s.paused}):err()
    case 'MORE':return timed(s)?ok({left:s.left+30}):err()
    case 'TICK':
      if(!timed(s)||s.paused||!Number.isSafeInteger(a.elapsed)||a.elapsed<=0)return err()
      return a.elapsed>=s.left?apply(s,{type:'TIMEOUT'}):ok({left:s.left-a.elapsed,plan:Math.max(0,(s.plan??0)-a.elapsed)})
    case 'DECLARE':{
      if((s.plan??0)>0)return err('모두의 작전 시간이 끝나면 선언하세요.')
      if(!['think','undercut'].includes(p)||s.left<=0||s.paused||!s.teams.some(t=>t.id===a.teamId))return err()
      if(r.declarations.some(d=>d.teamId===a.teamId))return err('모둠당 한 번만 선언할 수 있어요.')
      if(!Number.isInteger(a.moves)||a.moves<1||a.moves>9||current&&a.moves>=current.moves)return err('현재 선언보다 작은 횟수를 선택하세요.')
      const declarations=[...r.declarations,{teamId:a.teamId,moves:a.moves,at:a.at,...(current?{}:{thinkLeft:s.left})}]
      return ok({round:{...r,declarations},phase:a.moves===1||declarations.length===s.teams.length?'ready':'undercut',left:current?s.left:cfg.undercut})
    }
    case 'CLOSE_DECLARE':
      return p==='undercut'&&!s.paused&&current?ok({phase:'ready',paused:false}):err()
    case 'BEGIN':
      if(!current||p!=='ready')return err()
      const t=s.teams.find(x=>x.id===current.teamId)!
      return ok({phase:'challenge',paused:false,left:cfg.challenge,round:{...r,rep:t.nextRep},teams:s.teams.map(x=>x===t?{...x,nextRep:x.nextRep%x.size+1}:x)})
    case 'BONUS':{
      if(!cfg.lesson||p!=='explain'||r.result==='void'||!s.teams.some(t=>t.id===a.teamId))return err()
      const ids=r.bonus??[],remove=ids.includes(a.teamId)
      return ok({round:{...r,bonus:remove?ids.filter(i=>i!==a.teamId):[...ids,a.teamId]},teams:adjust(s.teams,a.teamId,remove?-1:1)})
    }
    case 'MOVE':{
      if(cfg.lesson&&a.move.count===1&&a.move.from===a.move.to)return err('한 블록은 다른 탑으로 옮겨야 해요.')
      if(s.paused||p!=='practice'&&(p!=='challenge'||!current||r.moves.length>=current.moves))return err()
      let board:Towers
      try{board=move(s.board,a.move)}catch{return err('잘못된 이동이에요.')}
      const moves=[...r.moves,a.move]
      if(p==='challenge'&&moves.length===current!.moves){
        const good=match(board,r,cfg.mode)>=0
        return judge(good?'목표 달성':'목표 불일치',good?'success':'fail',board,moves)
      }
      return ok({board,round:{...r,moves}})
    }
    case 'GIVE_UP':return p==='challenge'?judge('도전 포기','fail'):err()
    case 'TIMEOUT':
      if(s.paused)return err()
      if(p==='think')return ok({...judge('선언 없음','void').state,left:0})
      if(p==='undercut')return apply({...s,left:0},{type:'CLOSE_DECLARE'})
      return p==='challenge'?ok({...judge('시간 초과','fail').state,left:0}):err()
    case 'VOID':return ['think','undercut','ready','challenge'].includes(p)?judge('교사 넘김','void'):err()
    case 'ADJUST_SCORE':return Number.isInteger(a.delta)&&s.teams.some(t=>t.id===a.teamId)?ok({teams:adjust(s.teams,a.teamId,a.delta)}):err()
    case 'TEACHER_UNDO':{
      if(s.paused)return err()
      if((p==='ready'||p==='undercut')&&current){
        const ds=r.declarations.slice(0,-1)
        return ok({phase:ds.length?'undercut':'think',left:ds.length?Math.max(1,s.left):(current.thinkLeft??cfg.think),round:{...r,declarations:ds}})
      }
      if(!r.moves.length||!['practice','challenge','judge'].includes(p)||p==='judge'&&r.moves.length!==current?.moves)return err('취소할 이동이 없어요.')
      const moves=r.moves.slice(0,-1)
      return ok({phase:p==='practice'?'practice':'challenge',board:moves.reduce(move,r.start),teams:current?adjust(s.teams,current.teamId,-r.delta):s.teams,round:{...r,moves,result:undefined,delta:0,reason:''}})
    }
    case 'PRACTICE_RESET':return p==='practice'?ok(practice(cfg)):err()
    case 'EXPLAIN':return p==='judge'?ok({phase:'explain'}):err()
    case 'NEXT_ROUND':
      if(p!=='explain'||ended(s))return err()
      const board=a.board??s.board
      return ok({board,log:[...s.log,r],round:round(board,a.problem,r.no+1),phase:'reveal',plan:0,left:0,paused:false})
    case 'FINISH':return p==='explain'?ok({log:[...s.log,r],phase:'final'}):err()
  }
}
