import { useState } from 'react';
import { Coins, Grid3x3, ShieldCheck, Sparkles } from 'lucide-react';
import type { GameModuleProps } from '../types';
import { createUniqueInputId } from '../../multiplayer/protocol';
import { PointGomokuDisplayView } from './DisplayView';
import { PointGomokuControllerView } from './ControllerView';
import {
  advanceToNextTurn,
  createInitialPointGomokuState,
  project,
  reducer,
  startFirstTurnAfterCoinToss,
} from './engine';
import type {
  PGBidTuple,
  PGBoardSize,
  PGCoord,
  PGHostState,
  PGMinBid,
  PGPlayer,
} from './types';

export function PointGomokuGame({
  players,
  sound,
  onGameEnd,
  onRequestCurtain,
}: GameModuleProps) {
  const [boardSize, setBoardSize] = useState<PGBoardSize>(19);
  const [minBid, setMinBid] = useState<PGMinBid>(0);
  const [hostState, setHostState] = useState<PGHostState | null>(null);
  const [activeLocalBidder, setActiveLocalBidder] = useState<PGPlayer | null>(
    null
  );
  const [localError, setLocalError] = useState<string | null>(null);

  const names: Record<PGPlayer, string> = {
    p1: players.player1.name,
    p2: players.player2.name,
  };

  const handleStartMatch = () => {
    sound.playPiece();
    setLocalError(null);
    setActiveLocalBidder(null);
    setHostState(createInitialPointGomokuState({ boardSize, minBid }));
  };

  // 대국 전 옵션 설정 화면
  if (!hostState) {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center py-4 pb-24 sm:pb-4">
        <div className="hdp-goldline">
          <div
            className="bg-[#10131D] p-6 sm:p-8"
            style={{
              backgroundImage:
                'radial-gradient(70% 55% at 50% 0%, rgba(212, 168, 75, 0.14), transparent 70%), linear-gradient(180deg, #131723 0%, #0B0D14 100%)',
              boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.22)',
            }}
          >
            <div className="flex items-center gap-2 font-sans text-xs font-semibold tracking-wider text-[#EAC46D]">
              <Coins className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>비밀 입찰 5목 대결</span>
            </div>
            <h2 className="font-kr-display mt-2 text-2xl font-bold text-[#F6EEDC] sm:text-3xl">
              포인트 오목 경기 옵션
            </h2>
            <p className="mt-1.5 font-sans text-sm leading-relaxed text-[#CBD2E1] break-keep">
              선공이 연속 3칸(A·B·C)을 지정하면 양측이 비밀 포인트를 분배해
              착수권을 다툽니다. 매 턴{' '}
              <strong className="font-display text-[#EAC46D]">+10P</strong>가
              지급되며, 남은 포인트의 절반(소수점 버림)이 다음 턴으로 이월됩니다.
            </p>

            <div className="mt-6 space-y-5">
              {/* 옵션 1: 바둑판 크기 */}
              <div>
                <div className="flex items-center gap-1.5 font-sans text-xs font-bold text-[#F6EEDC]">
                  <Grid3x3
                    className="h-3.5 w-3.5 text-[#EAC46D]"
                    aria-hidden="true"
                  />
                  <span>바둑판 크기</span>
                </div>
                <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {(
                    [
                      {
                        size: 19 as const,
                        title: '19×19 정통 바둑판 (기본값)',
                        desc: '넓은 전략 공간 · 화점 9개 · 장기 포인트 운영',
                      },
                      {
                        size: 15 as const,
                        title: '15×15 컴팩트 모드',
                        desc: '빠른 교전 템포 · 화점 5개 · 모바일 터치 쾌적',
                      },
                    ] as const
                  ).map((opt) => {
                    const active = boardSize === opt.size;
                    return (
                      <button
                        key={opt.size}
                        type="button"
                        onClick={() => {
                          sound.playClick();
                          setBoardSize(opt.size);
                        }}
                        className={`min-h-[56px] border p-4 text-left transition-all ${
                          active
                            ? 'border-[#EAC46D] bg-[#D4A84B]/12'
                            : 'border-[#2C344A] bg-[#0B0D14] hover:border-[#D4A84B]/55'
                        }`}
                        style={{
                          boxShadow: active
                            ? 'inset 0 1px 0 rgba(255, 240, 200, 0.24)'
                            : 'inset 0 1px 0 rgba(255, 240, 200, 0.1)',
                        }}
                      >
                        <p
                          className={`font-kr-display text-sm font-bold ${
                            active ? 'text-[#EAC46D]' : 'text-[#F6EEDC]'
                          }`}
                        >
                          {opt.title}
                        </p>
                        <p className="mt-1 font-sans text-xs text-[#9CA3AF]">
                          {opt.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 옵션 2: 칸당 최소 입찰 포인트 */}
              <div>
                <div className="flex items-center gap-1.5 font-sans text-xs font-bold text-[#F6EEDC]">
                  <ShieldCheck
                    className="h-3.5 w-3.5 text-[#93B5D6]"
                    aria-hidden="true"
                  />
                  <span>칸당 최소 입찰 포인트</span>
                </div>
                <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {(
                    [
                      {
                        val: 0 as const,
                        title: '0P 이상 (기본값)',
                        desc: '전략적 0P 포기 및 올인 블러핑 허용',
                      },
                      {
                        val: 1 as const,
                        title: '1P 이상 필수',
                        desc: 'A·B·C 모든 칸에 최소 1P 이상 의무 배분',
                      },
                    ] as const
                  ).map((opt) => {
                    const active = minBid === opt.val;
                    return (
                      <button
                        key={opt.val}
                        type="button"
                        onClick={() => {
                          sound.playClick();
                          setMinBid(opt.val);
                        }}
                        className={`min-h-[56px] border p-4 text-left transition-all ${
                          active
                            ? 'border-[#93B5D6] bg-[#5DA2E8]/12'
                            : 'border-[#2C344A] bg-[#0B0D14] hover:border-[#93B5D6]/55'
                        }`}
                        style={{
                          boxShadow: active
                            ? 'inset 0 1px 0 rgba(201, 226, 250, 0.24)'
                            : 'inset 0 1px 0 rgba(255, 240, 200, 0.1)',
                        }}
                      >
                        <p
                          className={`font-kr-display text-sm font-bold ${
                            active ? 'text-[#93B5D6]' : 'text-[#F6EEDC]'
                          }`}
                        >
                          {opt.title}
                        </p>
                        <p className="mt-1 font-sans text-xs text-[#9CA3AF]">
                          {opt.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 핵심 승리 규칙 요약 */}
              <div
                className="space-y-1 border border-[#283044] bg-[#0B0D14] p-4 font-sans text-xs leading-relaxed text-[#9CA3AF]"
                style={{
                  boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.1)',
                }}
              >
                <p>
                  · 동률 칸은 이번 턴 후공(3칸을 고르지 않은 쪽)이 착수합니다.
                </p>
                <p>
                  · 정확히 5목만 승리로 인정되며, 6목 이상 장목은 승리
                  불인정입니다.
                </p>
                <p>
                  · 같은 턴에 양측이 동시에 5목을 완성하면 이번 턴 후공이
                  승리합니다.
                </p>
              </div>
            </div>

            <button
              type="button"
              data-testid="pg-start-btn"
              onClick={handleStartMatch}
              className="mt-6 inline-flex min-h-[56px] w-full items-center justify-center gap-2 bg-gradient-to-b from-[#EAC46D] to-[#C89B3C] px-6 py-3 font-sans text-base font-bold text-[#0B0D14] transition-all hover:brightness-105"
              style={{
                boxShadow:
                  'inset 0 1px 0 rgba(255, 248, 225, 0.5), 0 10px 24px -8px rgba(212, 168, 75, 0.45)',
              }}
            >
              <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>선공 추첨 및 경기 시작</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const projection = project(hostState);

  const dispatchLocal = (
    role: PGPlayer,
    type: 'PG_CONFIRM_CELLS' | 'PG_SUBMIT_BID',
    payload: Record<string, unknown>
  ): boolean => {
    const res = reducer(hostState, role, {
      inputId: createUniqueInputId(role),
      type,
      payload,
      round: hostState.turnNumber,
      ts: Date.now(),
    });
    if (res.error) {
      setLocalError(res.error);
      return false;
    }
    setLocalError(null);
    setHostState(res.nextState);
    return true;
  };

  if (activeLocalBidder && hostState.phase === 'bidding') {
    const bidderRole = activeLocalBidder;
    return (
      <div className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-3">
        {localError && (
          <div
            role="alert"
            className="border border-[#D13838] bg-[#D13838]/15 px-4 py-2.5 font-sans text-xs font-semibold text-[#FCA5A5]"
          >
            {localError}
          </div>
        )}
        <PointGomokuControllerView
          role={bidderRole}
          playerName={names[bidderRole]}
          publicState={projection.publicState}
          privateState={projection.private[bidderRole]}
          sound={sound}
          onConfirmCells={() => undefined}
          onSubmitBid={(bids: PGBidTuple) => {
            const ok = dispatchLocal(bidderRole, 'PG_SUBMIT_BID', { bids });
            if (ok) {
              setActiveLocalBidder(null);
            }
          }}
          onCancelLocal={() => setActiveLocalBidder(null)}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-3">
      {localError && (
        <div
          role="alert"
          className="border border-[#D13838] bg-[#D13838]/15 px-4 py-2.5 font-sans text-xs font-semibold text-[#FCA5A5]"
        >
          {localError}
        </div>
      )}
      <PointGomokuDisplayView
        state={projection.publicState}
        names={names}
        sound={sound}
        mode="local"
        onStartAfterCoinToss={() =>
          setHostState((prev) =>
            prev ? startFirstTurnAfterCoinToss(prev) : prev
          )
        }
        onConfirmCellsLocal={(cells: PGCoord[]) => {
          dispatchLocal(hostState.firstPlayer, 'PG_CONFIRM_CELLS', { cells });
        }}
        onOpenLocalBid={(role: PGPlayer) => {
          const targetId = role === 'p1' ? 'player1' : 'player2';
          onRequestCurtain(
            targetId,
            `${names[role]}님의 비밀 입찰 차례입니다. 상대방이 화면을 보지 않도록 가려주세요.`,
            () => {
              setActiveLocalBidder(role);
            }
          );
        }}
        onNextTurn={() =>
          setHostState((prev) => (prev ? advanceToNextTurn(prev) : prev))
        }
        onFinalizeResult={() => {
          if (!hostState.winner || hostState.winner === 'draw') return;
          const winnerId = hostState.winner === 'p1' ? 'player1' : 'player2';
          const loserId = winnerId === 'player1' ? 'player2' : 'player1';
          onGameEnd({
            winnerId,
            loserId,
            reason:
              hostState.winReason ??
              `${hostState.turnNumber}턴 만에 정확히 5목을 완성했습니다.`,
            scoreSummary: `${hostState.options.boardSize}×${hostState.options.boardSize} · 총 ${hostState.turnNumber}턴 진행`,
          });
        }}
        onRematch={() => {
          setActiveLocalBidder(null);
          setLocalError(null);
          setHostState(null);
        }}
      />
    </div>
  );
}

export { PointGomokuDisplayView } from './DisplayView';
export { PointGomokuControllerView } from './ControllerView';