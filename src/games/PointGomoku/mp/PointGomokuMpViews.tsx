import type { EngineDisplayProps, EnginePhoneProps } from '../../../multiplayer/views';
import { PointGomokuDisplayView } from '../DisplayView';
import { PointGomokuControllerView } from '../ControllerView';
import type { PGPrivateState, PGPublicState } from '../types';

export function PointGomokuMpDisplay({ view, names, sound, onAction }: EngineDisplayProps) {
  return (
    <PointGomokuDisplayView
      state={view as PGPublicState}
      names={names}
      sound={sound}
      mode="multiplayer-display"
      onStartAfterCoinToss={() => onAction({ type: 'START' })}
      onNextTurn={() => onAction({ type: 'NEXT' })}
    />
  );
}

export function PointGomokuMpPhone({ role, view, publicView, names, sound, send }: EnginePhoneProps) {
  const pub = publicView as PGPublicState | null;
  const me = view as PGPrivateState | null;
  if (!pub || !me) return null;
  return (
    <div className="flex flex-col gap-3">
      <PointGomokuControllerView
        role={role}
        playerName={names[role]}
        publicState={pub}
        privateState={me}
        sound={sound}
        onConfirmCells={(cells) => send({ type: 'CELLS', cells })}
        onSubmitBid={(bids) => send({ type: 'BID', bids })}
      />
      {pub.phase === 'coin-toss' && (
        <button type="button" onClick={() => send({ type: 'START' })} className="min-h-[48px] bg-[#D4A84B] font-bold text-[#0B0D14]">
          경기 시작
        </button>
      )}
      {pub.phase === 'reveal' && (
        <button type="button" onClick={() => send({ type: 'NEXT' })} className="min-h-[48px] bg-[#D4A84B] font-bold text-[#0B0D14]">
          다음 턴
        </button>
      )}
    </div>
  );
}
