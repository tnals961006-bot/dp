import type { GameId } from '../games/types';
import type { PlayerRole as Role } from '../multiplayer/types';
import type { HSPublicView } from '../games/HitStay/mp/HitStayDisplay';
import { TUBE_SPECS } from '../games/Gradation/logic';
import type { GradRoundRecord, BlackDuel } from '../games/Gradation/mp/engine';
import type { PGPublicState } from '../games/PointGomoku/types';
import type { EQState } from '../games/EquationSignal/mp/engine';
import type { CJState } from '../games/CardJanggi/mp/engine';
import type { WGState } from '../games/WallGo2/mp/engine';
import { ANIMAL_CARDS } from '../games/CardJanggi/logic';

export interface DecisiveMoment {
  gameId: GameId;
  actor: Role;
  badge: string;
  headline: string;
  metrics: { label: string; value: string; tone?: 'gold' | 'steel' | 'crimson' | 'neutral' }[];
  commentary: string;
  hidePrivateDetails?: boolean;
}
export interface Peak { moment: DecisiveMoment; pot: number; bluff: boolean }
const coord = ({r,c}: {r:number;c:number}) => `${r+1}행 ${c+1}열`;
const pair = (label:string, a:number, b:number, unit=''): DecisiveMoment['metrics'] => [
  {label:'● '+label, value:a+unit, tone:'gold'}, {label:'◆ '+label, value:b+unit, tone:'steel'},
];

// Only publicly confirmed facts can affect the caption OR which round wins.
export function hitPeak(v:HSPublicView, previous:Peak|null):Peak|null {
  if (!['showdown','fold-result','finished'].includes(v.phase) || v.target == null) return previous;
  const gameId = 'hit-stay';
  const f = v.fold;
  const d = v.showdown;
  const pot = f?.pot ?? v.pot;
  const metrics: DecisiveMoment['metrics'] = [{label:'한계 숫자',value:String(v.target)}, {label:'팟',value:pot+'칩',tone:'gold'}];
  let moment: DecisiveMoment;
  let bluff = false;
  if (f) {
    const raise = f.lastRaise ?? 0;
    const cards = v.hands[f.winner];
    const shown = f.revealed && cards.length && cards.every(c=>c.value !== null);
    const sum = shown ? cards.reduce((n,c)=>n+c.value!,0) : null;
    bluff = sum !== null && sum > v.target && raise > 0;
    if (f.net != null) metrics.push({label:'순이익',value:'+'+f.net+'칩'});
    if (raise) metrics.push({label:'마지막 레이즈',value:'+'+raise+'칩'});
    if (sum !== null) metrics.push({label:'공개한 합계',value:String(sum),tone:sum>v.target?'crimson':'neutral'});
    moment = {gameId, actor:f.winner, hidePrivateDetails:sum===null, metrics,
      badge:v.round+'라운드 · '+(bluff?'버스트 블러핑 성공':'폴드 승리'),
      headline:bluff?'한계를 넘긴 패로 상대를 물러나게 했습니다':raise?'레이즈 직후 상대가 폴드했습니다':'상대의 폴드로 팟을 가져갔습니다',
      commentary:sum===null?'승자의 패는 비공개로 남았습니다.':'폴드가 확정된 뒤 승자가 직접 패를 공개했습니다.'};
  } else if (d?.winnerId) {
    metrics.push(...pair('합계',d.p1Summary.sum,d.p2Summary.sum));
    moment = {gameId,actor:d.winnerId==='player1'?'p1':'p2',metrics,
      badge:v.round+'라운드 · 쇼다운',headline:d.reasonLabel,commentary:'승부가 갈린 쇼다운 중 가장 큰 팟입니다.'};
  } else return previous;
  if (previous && (previous.bluff !== bluff ? previous.bluff : previous.pot > pot)) return previous;
  return {moment,pot,bluff};
}

export function finalMoment(gameId:GameId, view:unknown, actor:Role):DecisiveMoment|null {
  const base = {gameId,actor};
  switch (gameId) {
    case 'gradation': {
      const v = view as {history:GradRoundRecord[];sd:{duel?:BlackDuel;values:Record<Role,number|null>|null}};
      const {duel,values} = v.sd;
      if (values && values.p1 !== null && values.p2 !== null) {
        const hide = duel?.hider;
        return {...base,badge:'서든데스', headline:hide ? hide===actor?'검정 통의 숫자를 숨겼습니다':'검정 통의 숫자를 맞혔습니다':'연장전에서 승부를 결정했습니다',
          metrics:hide?[{label:'숨긴 숫자',value:String(values[hide])},{label:'상대의 답',value:String(values[hide==='p1'?'p2':'p1'])}]:pair('선택',values.p1,values.p2),
          commentary:'정규 라운드 동점 후 이어진 마지막 승부입니다.'};
      }
      let close = false;
      const score = {p1:0,p2:0};
      let best:DecisiveMoment|null = null;
      for (const r of v.history) {
        if (!r.winner) continue;
        score[r.winner]++;
        const gap = Math.abs(r.p1.value-r.p2.value);
        if (r.winner !== actor || (close && gap !== 1)) continue;
        close = gap === 1;
        best = {...base,badge:r.round+'라운드 · '+(close ? '1 차이' : '라운드 승리'),
          headline:`숫자 ${r[actor].value}로 한 점을 가져갔습니다`,
          metrics:[{label:'● '+(TUBE_SPECS[r.p1.slot]?.label ?? '제시'),value:String(r.p1.value),tone:'gold'},
            {label:'◆ '+(TUBE_SPECS[r.p2.slot]?.label ?? '제시'),value:String(r.p2.value),tone:'steel'},
            {label:'당시 점수',value:score.p1+' : '+score.p2}],
          commentary:`두 사람이 낸 숫자는 ${gap} 차이였습니다.`};
      }
      return best;
    }
    case 'point-omok': {
      const v = view as PGPublicState;
      const diff = (c:{p1Bid:number;p2Bid:number})=>Math.abs(c.p1Bid-c.p2Bid);
      const cell = v.currentReveal?.cells.filter(c=>c.winner===actor && v.winningLine.some(p=>p.r===c.coord.r && p.c===c.coord.c))
        .sort((a,b)=>diff(a)-diff(b))[0];
      if (!cell) return null;
      return {...base,badge:v.turnNumber+'턴 · '+(cell.wasTie?'동률 착수':diff(cell)+'P 차이'),
        headline:cell.label+' 칸에 놓은 돌이 오목을 완성했습니다',
        metrics:[{label:'착수 위치',value:coord(cell.coord)},...pair('입찰',cell.p1Bid,cell.p2Bid,'P')],
        commentary:(cell.wasTie?'동률로 후공이 착수했습니다. ':'')+
          `승리선　${coord(v.winningLine[0])} → ${coord(v.winningLine[v.winningLine.length-1])}`,};
    }
    case 'formula-light': {
      const {guesses} = view as Pick<EQState,'guesses'>;
      const seen = new Set<number>();
      let max = 0;
      let best:DecisiveMoment|null = null;
      guesses[actor].forEach(({guess,signals},i)=>{
        const before = seen.size;
        signals.forEach((color,j)=>{ if (color==='green') seen.add(j); });
        const added = seen.size-before;
        if (!added || added < max) return;
        max=added;
        best={...base,badge:(i+1)+'번째 추리',headline:`한 번에 ${added}칸의 위치를 새로 맞혔습니다`,
          metrics:[{label:'제출 수식',value:guess,tone:'gold'},{label:'새로 일치',value:'+'+added+'칸'},{label:'누적 일치',value:seen.size+' / 9칸'}],
          commentary:`새로 맞힌 위치　${[...seen].slice(before).map(pos=>pos+1).join(' · ')}번째 칸`};
      });
      return best;
    }
    case 'card-janggi': {
      const {round,outcome,lastMove} = view as Pick<CJState,'round'|'outcome'|'lastMove'>;
      if (!outcome || !lastMove) return null;
      const card = ANIMAL_CARDS[outcome.card].name;
      const capture = outcome.reason==='capture-king';
      return {...base,badge:round+'라운드 · 결승 수', headline:card+' 카드로 '+(capture?'상대 왕을 잡았습니다':'상대 본진에 도착했습니다'),
        metrics:[{label:'결정적 카드',value:card,tone:'gold'},{label:'출발',value:coord(lastMove.from)},{label:'도착',value:coord(lastMove.to)}],
        commentary:capture?'상대의 왕을 잡은 순간 대국이 끝났습니다.':'왕이 상대 본진에 먼저 들어가 승리했습니다.'};
    }
    case 'wall-baduk': {
      const {analysis:a,wallCount,lastTurn} = view as Pick<WGState,'analysis'|'wallCount'|'lastTurn'>;
      const wall = lastTurn?.wall;
      const boundary = !wall ? '' : `마지막 벽은 ${coord(wall)} ${wall.orientation==='h'?'아래':'오른쪽'}입니다. `;
      if (!a) return null;
      const gap = Math.abs(a.p1Score-a.p2Score);
      return {...base,badge:'벽 '+wallCount+'개 · 영토 판정',headline:`${gap}칸 차이로 더 넓은 영토를 확보했습니다`,
        metrics:[...pair('영토',a.p1Score,a.p2Score,'칸'),{label:'중립',value:a.neutralScore+'칸'}],
        commentary:boundary+(a.isSeparated?'두 진영의 영토가 완전히 분리됐습니다.':'더 이상 진행할 수 없어 영토를 계산했습니다.')};
    }
    default: return null;
  }
}
