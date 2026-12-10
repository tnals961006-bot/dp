import type { EngineDisplayProps, EnginePhoneProps } from '../../../multiplayer/views';
import { PointGomokuDisplayView } from '../DisplayView';
import { PointGomokuControllerView } from '../ControllerView';
import type { PGPrivateState, PGPublicState } from '../types';

export function PointGomokuMpDisplay({
  view,
  names,
  sound,
  onAction,
}: EngineDisplayProps) {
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

export function PointGomokuMpPhone({
  role,
  view,
  publicView,
  names,
  sound,
  send,
}: EnginePhoneProps) {
  const pub = publicView as PGPublicState | null;
  const me = view as PGPrivateState | null;
  if (!pub || !me) return null;

  return (
    <div className="flex flex-col gap-3 pb-24 sm:pb-4">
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
        <button
          type="button"
          onClick={() => send({ type: 'START' })}
          className="min-h-[54px] bg-gradient-to-b from-[#EAC46D] to-[#C89B3C] font-sans text-base font-bold text-[#0B0D14] transition-all hover:brightness-105"
          style={{
            boxShadow:
              'inset 0 1px 0 rgba(255, 248, 225, 0.5), 0 10px 24px -8px rgba(212, 168, 75, 0.45)',
          }}
        >
          경기 시작
        </button>
      )}
      {pub.phase === 'reveal' && (
        <button
          type="button"
          onClick={() => send({ type: 'NEXT' })}
          className="min-h-[54px] bg-gradient-to-b from-[#EAC46D] to-[#C89B3C] font-sans text-base font-bold text-[#0B0D14] transition-all hover:brightness-105"
          style={{
            boxShadow:
              'inset 0 1px 0 rgba(255, 248, 225, 0.5), 0 10px 24px -8px rgba(212, 168, 75, 0.45)',
          }}
        >
          다음 턴
        </button>
      )}
    </div>
  );
}
