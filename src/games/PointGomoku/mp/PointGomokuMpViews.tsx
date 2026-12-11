import { useEffect, useRef } from 'react';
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
  const state = view as PGPublicState;
  const { turnNumber, revealStep } = state;
  const count = revealStep ? 2 : Number(state.bidSubmitted.p1) + Number(state.bidSubmitted.p2);
  const previous = useRef({count, turnNumber, revealStep});
  useEffect(() => {
    const prev = previous.current;
    if (prev.turnNumber === turnNumber) {
      if (count > prev.count) sound.lockAction();
      if (prev.revealStep === 'countdown' && revealStep === 'bids') sound.dramaticReveal();
    }
    previous.current = {count, turnNumber, revealStep};
  }, [count, turnNumber, revealStep, sound]);
  const dispatch = useRef(onAction);
  dispatch.current = onAction;

  useEffect(() => {
    if (!revealStep || revealStep === 'countdown') return;
    // 셋째 카드까지 뒤집힌 뒤 착수하고, 마지막 수는 승리 모달 전에 한 번 더 보여 준다.
    const timer = window.setTimeout(() => {
      dispatch.current({ type: 'ADVANCE_REVEAL', turn: turnNumber, step: revealStep });
    }, revealStep === 'bids' ? 950 : revealStep === 'stones' ? 850 : 1200);
    return () => window.clearTimeout(timer);
  }, [turnNumber, revealStep]);

  return (
    <PointGomokuDisplayView
      state={state}
      onCountdownEnd={() => onAction({ type: 'ADVANCE_REVEAL', turn: turnNumber, step: 'countdown' })}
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
      {pub.revealStep && (
        <p className="text-center text-sm text-[#D9BE7E]">TV에서 입찰 결과를 확인하세요.</p>
      )}
      {pub.phase === 'reveal' && !pub.revealStep && (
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
