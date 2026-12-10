import { useEffect, useRef } from 'react';
import type { EngineDisplayProps, EnginePhoneProps } from '../../../multiplayer/views';
import { PointGomokuDisplayView } from '../DisplayView';
import { PointGomokuControllerView } from '../ControllerView';
import type { PGPrivateState, PGPublicState } from '../types';

export function PointGomokuMpDisplay({ view, names, sound, onAction }: EngineDisplayProps) {
  const state = view as PGPublicState;
  const { turnNumber, revealStep } = state;
  const dispatch = useRef(onAction);
  dispatch.current = onAction;

  useEffect(() => {
    if (!revealStep || revealStep === 'countdown') return;
    // 셋째 카드까지 뒤집힌 뒤 착수하고, 마지막 수는 승리 모달 전에 한 번 더 보여 준다.
    const timer = window.setTimeout(() => {
      dispatch.current({ type: 'ADVANCE_REVEAL', turn: turnNumber, step: revealStep });
    }, revealStep === 'bids' ? 850 : 1200);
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
      {pub.revealStep && (
        <p className="text-center text-sm text-[#D9BE7E]">TV에서 입찰 결과를 확인하세요.</p>
      )}
      {pub.phase === 'reveal' && !pub.revealStep && (
        <button type="button" onClick={() => send({ type: 'NEXT' })} className="min-h-[48px] bg-[#D4A84B] font-bold text-[#0B0D14]">
          다음 턴
        </button>
      )}
    </div>
  );
}
