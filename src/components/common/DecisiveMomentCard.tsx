import { EyeOff, Sparkles } from 'lucide-react';
import { getGameById } from '../../games/registry';
import type { PublicRoomState } from '../../multiplayer/types';
import { P_STYLE } from '../../multiplayer/views';
import type { DecisiveMoment } from '../../utils/decisiveMomentBuilders';
import { PIECE_IMG } from '../multiplayer/arena/Arena';
import './moment.css';

export type { DecisiveMoment };
const colors = { gold:'#EAC46D', steel:'#93B5D6', crimson:'#FCA5A5', neutral:'#F6EEDC' };

export function DecisiveMomentCard({ moment:m, names, tv=false }: {
  moment:DecisiveMoment; names:PublicRoomState['names']; tv?:boolean;
}) {
  const st = P_STYLE[m.actor];
  return (
    <section aria-label="결정적 순간 요약" data-testid="decisive-moment"
      className={'hdp-goldline hdp-fade-up moment '+(tv?'moment-tv':'moment-phone')}>
      <div className="moment-panel" style={{color:st.text}}>
        <div className="moment-label">
          <Sparkles size="1.05em" aria-hidden /> 결정적 순간 · {getGameById(m.gameId).title}
          <span style={{color:st.text}}>{m.badge}</span>
        </div>
        <div className="moment-body">
          <div className="flex min-w-0 items-center gap-[.8em]">
            <img src={m.actor==='p1'?PIECE_IMG.gold:PIECE_IMG.blue} alt="" className="w-[3.7em] shrink-0" />
            <div className="min-w-0 font-kr-display">
              <p className="truncate font-bold">{st.symbol} {names[m.actor]}</p>
              <h3>{m.headline}</h3>
            </div>
          </div>
          <dl className="moment-metrics">
            {m.metrics.map(item=><div key={item.label}>
              <dt>{item.label}</dt>
              <dd style={{color:colors[item.tone ?? 'neutral']}}>{item.value}</dd>
            </div>)}
          </dl>
        </div>
        <p className="moment-comment">{m.hidePrivateDetails && <EyeOff size="1em" aria-hidden />}{m.commentary}</p>
      </div>
    </section>
  );
}
