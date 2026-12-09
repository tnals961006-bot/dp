import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  CheckCircle2,
  Coins,
  Crown,
  Flame,
  Hourglass,
  RotateCcw,
  Sparkles,
  Swords,
  Trophy,
} from 'lucide-react';
import type { SoundEffects } from '../../games/types';
import { BorderBeamCard } from '../../components/common/BorderBeamCard';
import { CountdownRing } from '../../components/common/CountdownRing';
import { CountUpNumber } from '../../components/common/CountUpNumber';
import { HoldToConfirmButton } from '../../components/common/HoldToConfirmButton';
import { fireConfetti } from '../../utils/confetti';
import { GobanBoard } from './GobanBoard';
import {
  SLOT_LABELS,
  formatCoordLabel,
  getSecondCellCandidates,
  getThirdCellCandidates,
  sameCoord,
  sortThreeCells,
} from './engine';
import type { PGCoord, PGPlayer, PGPublicState } from './types';

interface PointGomokuDisplayViewProps {
  state: PGPublicState;
  names: Record<PGPlayer, string>;
  sound: SoundEffects;
  /** Mode determines whether board selection / bidding buttons are interactive locally */
  mode: 'local' | 'multiplayer-display';
  /** Host / Local transition callbacks */
  onStartAfterCoinToss: () => void;
  onConfirmCellsLocal?: (cells: PGCoord[]) => void;
  onOpenLocalBid?: (player: PGPlayer) => void;
  onNextTurn: () => void;
  onFinalizeResult?: () => void;
  onRematch?: () => void;
  penalty?: string;
}

export function PointGomokuDisplayView({
  state,
  names,
  sound,
  mode,
  onStartAfterCoinToss,
  onConfirmCellsLocal,
  onOpenLocalBid,
  onNextTurn,
  onFinalizeResult,
  onRematch,
  penalty,
}: PointGomokuDisplayViewProps) {
  // Local Step A draft selection (used only in 1-device mode)
  const [draftCells, setDraftCells] = useState<PGCoord[]>([]);
  const [selectHint, setSelectHint] = useState<string | null>(null);

  // Step C 3-2-1 countdown reveal state (powered by CountdownRing)
  const [countdownActive, setCountdownActive] = useState<boolean>(false);
  const [revealedTurnKey, setRevealedTurnKey] = useState<string | null>(null);
  const celebratedFinishRef = useRef<string | null>(null);

  // Reset local draft cells when turn/phase changes
  useEffect(() => {
    setDraftCells([]);
    setSelectHint(null);
  }, [state.turnNumber, state.phase]);

  // Trigger dramatic 3 -> 2 -> 1 CountdownRing whenever a new reveal arrives
  const revealTurnKey = state.currentReveal
    ? `${state.currentReveal.turnNumber}-${state.phase}`
    : null;

  useEffect(() => {
    if (
      (state.phase === 'reveal' || state.phase === 'finished') &&
      state.currentReveal &&
      revealTurnKey &&
      revealTurnKey !== revealedTurnKey
    ) {
      setCountdownActive(true);
    } else if (state.phase !== 'reveal' && state.phase !== 'finished') {
      setCountdownActive(false);
    }
  }, [revealTurnKey, revealedTurnKey, state.currentReveal, state.phase]);

  const finishCountdown = () => {
    setCountdownActive(false);
    if (revealTurnKey) {
      setRevealedTurnKey(revealTurnKey);
    }
    if (state.phase === 'finished' && state.winner && state.winner !== 'draw') {
      if (celebratedFinishRef.current !== revealTurnKey) {
        celebratedFinishRef.current = revealTurnKey;
        fireConfetti(state.winner, true);
      }
      sound.gameVictory();
    } else {
      sound.cardFlip();
      sound.reveal();
    }
  };

  const isRevealMasked =
    countdownActive &&
    (state.phase === 'reveal' || state.phase === 'finished') &&
    Boolean(state.currentReveal);

  // Compute legal candidates for local Step A picking
  const candidateCells: PGCoord[] = (() => {
    if (mode !== 'local' || state.phase !== 'select-cells') return [];
    if (draftCells.length === 1) {
      return getSecondCellCandidates(
        state.board,
        state.options.boardSize,
        draftCells[0]
      );
    }
    if (draftCells.length === 2) {
      return getThirdCellCandidates(
        state.board,
        state.options.boardSize,
        draftCells[0],
        draftCells[1]
      );
    }
    return [];
  })();

  const handleLocalCellClick = (coord: PGCoord) => {
    if (mode !== 'local' || state.phase !== 'select-cells') return;

    const existingIdx = draftCells.findIndex((c) => sameCoord(c, coord));
    if (existingIdx !== -1) {
      sound.click();
      setDraftCells(draftCells.slice(0, existingIdx));
      setSelectHint(null);
      return;
    }

    if (draftCells.length === 0) {
      const nextSeconds = getSecondCellCandidates(
        state.board,
        state.options.boardSize,
        coord
      );
      if (nextSeconds.length === 0) {
        setSelectHint('이 칸에서는 연속 3칸을 만들 수 없습니다. 다른 빈 칸을 선택하세요.');
        return;
      }
      sound.click();
      setDraftCells([coord]);
      setSelectHint('인접한 8방향 하이라이트 칸 중 두 번째 칸을 선택하세요.');
      return;
    }

    if (draftCells.length === 1) {
      const validSeconds = getSecondCellCandidates(
        state.board,
        state.options.boardSize,
        draftCells[0]
      );
      if (!validSeconds.some((c) => sameCoord(c, coord))) {
        setSelectHint('첫 칸과 인접한 하이라이트 칸만 두 번째 칸으로 고를 수 있습니다.');
        return;
      }
      sound.click();
      setDraftCells([draftCells[0], coord]);
      setSelectHint('직선의 양쪽 끝 후보 중 세 번째 칸을 선택하세요.');
      return;
    }

    if (draftCells.length === 2) {
      const validThirds = getThirdCellCandidates(
        state.board,
        state.options.boardSize,
        draftCells[0],
        draftCells[1]
      );
      if (!validThirds.some((c) => sameCoord(c, coord))) {
        setSelectHint('하이라이트된 직선 양 끝 후보 중 한 곳을 선택하세요.');
        return;
      }
      sound.playPiece();
      setDraftCells(sortThreeCells([draftCells[0], draftCells[1], coord]));
      setSelectHint('A · B · C 3칸이 선택되었습니다. 아래 버튼을 길게 눌러 확정하세요.');
    }
  };

  // Board displayed during countdown hides the brand-new reveal stones until countdown hits 0
  const displayBoard = (() => {
    if (!isRevealMasked || !state.currentReveal) return state.board;
    let masked = state.board;
    const size = state.options.boardSize;
    for (const cell of state.currentReveal.cells) {
      const idx = cell.coord.r * size + cell.coord.c;
      masked = masked.slice(0, idx) + '.' + masked.slice(idx + 1);
    }
    return masked;
  })();

  const firstAccent = state.firstPlayer === 'p1' ? '#D4A84B' : '#93B5D6';
  const secondAccent = state.secondPlayer === 'p1' ? '#D4A84B' : '#93B5D6';
  const firstSymbol = state.firstPlayer === 'p1' ? 'P1 ●' : 'P2 ◆';
  const secondSymbol = state.secondPlayer === 'p1' ? 'P1 ●' : 'P2 ◆';

  return (
    <div className="flex flex-1 flex-col gap-4 px-1 sm:px-2">
      {/* Top Scoreboard & Points Bar */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
        {/* Turn & Rules Indicator */}
        <div className="flex flex-col justify-between border border-[#283044] bg-[#141824] p-4 md:col-span-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-sm font-bold tabular-nums text-[#D4A84B]">
              TURN {state.turnNumber} · {state.options.boardSize}×
              {state.options.boardSize}
            </span>
            <span className="border border-[#283044] bg-[#0B0D14] px-2.5 py-0.5 font-mono text-xs tabular-nums text-[#B4BCCF]">
              최소 {state.options.minBid}P
            </span>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            <span className="text-[#8B93A7]">
              선공:{' '}
              <strong style={{ color: firstAccent }}>
                {firstSymbol} {names[state.firstPlayer]}
              </strong>
            </span>
            <span className="text-[#4A5268]" aria-hidden="true">
              ·
            </span>
            <span className="text-[#8B93A7]">
              후공(동률 승):{' '}
              <strong style={{ color: secondAccent }}>
                {secondSymbol} {names[state.secondPlayer]}
              </strong>
            </span>
          </div>
        </div>

        {/* P1 ● & P2 ◆ Available Points Cards with BorderBeamCard */}
        {(['p1', 'p2'] as const).map((role) => {
          const isP1 = role === 'p1';
          const textHex = isP1 ? '#D4A84B' : '#93B5D6';
          const symbol = isP1 ? 'P1 ●' : 'P2 ◆';
          const isFirst = state.firstPlayer === role;
          const isActiveTurn =
            (state.phase === 'select-cells' && isFirst) ||
            (state.phase === 'bidding' && !state.bidSubmitted[role]) ||
            (state.phase === 'finished' && state.winner === role);

          return (
            <BorderBeamCard
              key={role}
              active={isActiveTurn}
              variant={
                state.phase === 'finished' && state.winner === role
                  ? 'emerald'
                  : isP1
                    ? 'gold'
                    : 'steel'
              }
              className="md:col-span-4"
              innerClassName="flex items-center justify-between gap-3 p-4"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className="font-mono text-xs font-bold tracking-wider"
                    style={{ color: textHex }}
                  >
                    {symbol}
                  </span>
                  <span className="truncate text-base font-bold text-[#F3F4F6]">
                    {names[role]}
                  </span>
                </div>
                <p
                  className="mt-1 text-xs font-semibold"
                  style={{ color: textHex }}
                >
                  {isFirst
                    ? '이번 턴 선공 (3칸 지정)'
                    : '이번 턴 후공 (동률 우선권)'}
                </p>
              </div>

              <div className="shrink-0 text-right">
                <p className="text-[11px] font-semibold text-[#8B93A7]">
                  보유 포인트
                </p>
                <p
                  className="text-3xl font-bold sm:text-4xl"
                  style={{ color: textHex }}
                >
                  <CountUpNumber value={state.points[role]} />
                  <span className="ml-0.5 text-sm font-semibold">P</span>
                </p>
              </div>
            </BorderBeamCard>
          );
        })}
      </div>

      {/* Main Split: Large Goban + Phase Control & Reveal Panel */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start">
        {/* Left/Center: Large Goban Board (zoomable in 1-device mode for 19x19 clarity) */}
        <div className="relative lg:col-span-7 xl:col-span-8">
          <GobanBoard
            board={displayBoard}
            size={state.options.boardSize}
            draftCells={draftCells}
            candidateCells={candidateCells}
            confirmedCells={state.selectedCells}
            lastPlacedCells={isRevealMasked ? [] : state.lastPlacedCells}
            winningLine={isRevealMasked ? [] : state.winningLine}
            activeColor={state.firstPlayer}
            zoomable={mode === 'local'}
            onCellClick={
              mode === 'local' && state.phase === 'select-cells'
                ? handleLocalCellClick
                : undefined
            }
          />

          {/* Dramatic 3-2-1 CountdownRing Overlay on Top of Board */}
          {isRevealMasked && (
            <div
              data-testid="pg-reveal-countdown"
              className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#0B0D14]/88 p-6 text-center backdrop-blur-[2px]"
            >
              <CountdownRing
                seconds={3}
                size={168}
                label="A · B · C 동시 입찰 공개"
                onTick={(sec) => sound.countdownTick(sec)}
                onComplete={finishCountdown}
              />
              <button
                type="button"
                onClick={finishCountdown}
                className="mt-5 min-h-[44px] border border-[#283044] bg-[#141824] px-5 py-2 text-xs font-semibold text-[#B4BCCF] hover:border-[#D4A84B] hover:text-[#D4A84B]"
              >
                즉시 공개
              </button>
            </div>
          )}
        </div>

        {/* Right: Authoritative Phase Panel */}
        <div className="flex flex-col gap-4 border border-[#283044] bg-[#141824] p-5 lg:col-span-5 xl:col-span-4">
          {/* PHASE 0: COIN TOSS */}
          {state.phase === 'coin-toss' && (
            <div className="flex flex-col items-center py-6 text-center">
              <motion.div
                initial={{ rotateY: 180, scale: 0.85 }}
                animate={{ rotateY: 0, scale: 1 }}
                transition={{ duration: 0.6, ease: 'easeOut' }}
                className="flex h-20 w-20 items-center justify-center border-2 bg-[#0B0D14]"
                style={{ borderColor: firstAccent }}
              >
                <Coins
                  className="h-9 w-9"
                  style={{ color: firstAccent }}
                  aria-hidden="true"
                />
              </motion.div>
              <p className="mt-4 font-mono text-xs font-bold tracking-[0.2em] text-[#D4A84B]">
                COIN TOSS RESULT
              </p>
              <h3 className="mt-2 text-2xl font-bold text-[#F3F4F6] sm:text-3xl">
                <span style={{ color: firstAccent }}>
                  {firstSymbol} {names[state.coinTossWinner]}
                </span>
                <span className="mt-1 block text-lg text-[#F3F4F6]">
                  1턴 선공 확정!
                </span>
              </h3>
              <p className="mt-3 text-xs leading-relaxed text-[#B4BCCF] break-keep">
                양측 모두 <strong className="font-mono tabular-nums">10P</strong>로
                시작합니다. 동률 시{' '}
                <strong style={{ color: secondAccent }}>
                  {secondSymbol} {names[state.secondPlayer]}
                </strong>
                이 착수권을 가집니다.
              </p>

              <button
                type="button"
                onClick={() => {
                  sound.playPiece();
                  onStartAfterCoinToss();
                }}
                className="mt-6 inline-flex min-h-[56px] w-full items-center justify-center gap-2 bg-[#D4A84B] px-5 py-3 text-base font-bold text-[#0B0D14] transition-colors hover:bg-[#EAC46D]"
              >
                <Sparkles className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>1턴 시작하기</span>
              </button>
            </div>
          )}

          {/* PHASE 1: STEP A — FIRST PLAYER SELECTS 3 CONSECUTIVE CELLS */}
          {state.phase === 'select-cells' && (
            <div className="flex flex-col gap-4">
              <div>
                <p className="font-mono text-xs font-bold text-[#D4A84B]">
                  STEP A · 연속 3칸 지정
                </p>
                <h3 className="mt-1 text-2xl font-bold text-[#F3F4F6]">
                  <span style={{ color: firstAccent }}>
                    {firstSymbol} {names[state.firstPlayer]}
                  </span>
                  의 3칸 선택
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#B4BCCF] break-keep">
                  {mode === 'local'
                    ? '왼쪽 바둑판에서 가로·세로·대각선으로 연속된 빈 칸 3개를 순서대로 탭해 지정하세요.'
                    : `${names[state.firstPlayer]}님이 본인 스마트폰에서 연속 3칸(A·B·C)을 지정하고 있습니다...`}
                </p>
              </div>

              {mode === 'local' && (
                <>
                  <div className="grid grid-cols-3 gap-2">
                    {[0, 1, 2].map((idx) => {
                      const sortedDraft =
                        draftCells.length === 3
                          ? sortThreeCells(draftCells)
                          : draftCells;
                      const picked = sortedDraft[idx];
                      return (
                        <div
                          key={idx}
                          className={`border px-3 py-3 text-center ${
                            picked
                              ? 'border-[#D4A84B] bg-[#0B0D14]'
                              : 'border-dashed border-[#283044] bg-[#0B0D14]/60'
                          }`}
                        >
                          <p className="font-mono text-xs font-bold text-[#D4A84B]">
                            {SLOT_LABELS[idx]} 구역
                          </p>
                          <p className="mt-1 font-mono text-lg font-bold tabular-nums text-[#F3F4F6]">
                            {picked
                              ? formatCoordLabel(picked, state.options.boardSize)
                              : '—'}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  {selectHint && (
                    <p className="border border-[#283044] bg-[#0B0D14] px-3 py-2 text-xs text-[#B4BCCF] break-keep">
                      {selectHint}
                    </p>
                  )}

                  <div className="flex items-stretch gap-2">
                    <button
                      type="button"
                      disabled={draftCells.length === 0}
                      onClick={() => {
                        sound.click();
                        setDraftCells([]);
                        setSelectHint(null);
                      }}
                      className="inline-flex min-h-[56px] items-center justify-center gap-1.5 border border-[#283044] bg-[#0B0D14] px-3.5 text-xs font-semibold text-[#B4BCCF] hover:border-[#4A5268] hover:text-[#F3F4F6] disabled:opacity-40 whitespace-nowrap"
                    >
                      <RotateCcw className="h-4 w-4" aria-hidden="true" />
                      <span>초기화</span>
                    </button>

                    <div className="flex-1">
                      <HoldToConfirmButton
                        variant={state.firstPlayer === 'p1' ? 'gold' : 'steel'}
                        disabled={draftCells.length !== 3}
                        className="min-h-[56px]"
                        onConfirm={() => {
                          if (draftCells.length === 3 && onConfirmCellsLocal) {
                            sound.playPiece();
                            onConfirmCellsLocal(sortThreeCells(draftCells));
                          }
                        }}
                      >
                        <span>3칸 확정 ({draftCells.length}/3)</span>
                      </HoldToConfirmButton>
                    </div>
                  </div>
                </>
              )}

              {mode === 'multiplayer-display' && (
                <div className="flex items-center gap-2.5 border border-dashed border-[#283044] bg-[#0B0D14] p-4 text-xs text-[#8B93A7]">
                  <Hourglass
                    className="h-4 w-4 shrink-0 text-[#D4A84B]"
                    aria-hidden="true"
                  />
                  <span>
                    선공 폰에서 [3칸 확정]을 길게 누르면 즉시 동시 입찰이
                    시작됩니다.
                  </span>
                </div>
              )}
            </div>
          )}

          {/* PHASE 2: STEP B — SIMULTANEOUS SECRET BIDDING */}
          {state.phase === 'bidding' && state.selectedCells && (
            <div className="flex flex-col gap-4">
              <div>
                <p className="font-mono text-xs font-bold text-[#D4A84B]">
                  STEP B · 동시 비밀 입찰
                </p>
                <h3 className="mt-1 text-2xl font-bold text-[#F3F4F6]">
                  A · B · C 구역 입찰
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#B4BCCF] break-keep">
                  양측이 입찰을 완료하면 3·2·1 카운트다운 후 동시에 공개됩니다.
                  동률 칸은{' '}
                  <strong style={{ color: secondAccent }}>
                    {secondSymbol} {names[state.secondPlayer]}
                  </strong>
                  이 차지합니다.
                </p>
              </div>

              {/* Confirmed A, B, C coordinates */}
              <div className="grid grid-cols-3 gap-2">
                {state.selectedCells.map((coord, idx) => (
                  <div
                    key={SLOT_LABELS[idx]}
                    className="border border-[#D4A84B]/60 bg-[#0B0D14] px-3 py-2.5 text-center"
                  >
                    <p className="font-mono text-xs font-bold text-[#D4A84B]">
                      {SLOT_LABELS[idx]}
                    </p>
                    <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-[#F3F4F6]">
                      {formatCoordLabel(coord, state.options.boardSize)}
                    </p>
                  </div>
                ))}
              </div>

              {/* Public Bid Completion Status ONLY */}
              <div
                data-testid="pg-bid-status-panel"
                className="space-y-2.5 border border-[#283044] bg-[#0B0D14] p-4"
              >
                {(['p1', 'p2'] as const).map((role) => {
                  const done = state.bidSubmitted[role];
                  const textHex = role === 'p1' ? '#D4A84B' : '#93B5D6';
                  const symbol = role === 'p1' ? 'P1 ●' : 'P2 ◆';
                  return (
                    <div
                      key={role}
                      className="flex items-center justify-between gap-2 text-sm font-semibold"
                    >
                      <span style={{ color: textHex }}>
                        {symbol} {names[role]}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1.5 ${
                          done ? 'text-[#2ECC71]' : 'text-[#8B93A7]'
                        }`}
                      >
                        {done ? (
                          <>
                            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                            <span>입찰 완료</span>
                          </>
                        ) : (
                          <>
                            <Hourglass className="h-4 w-4" aria-hidden="true" />
                            <span>입찰 중...</span>
                          </>
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* 1-Device Local Bidding Trigger Buttons */}
              {mode === 'local' && onOpenLocalBid && (
                <div className="flex flex-col gap-2.5">
                  {(['p1', 'p2'] as const).map((role) => {
                    const done = state.bidSubmitted[role];
                    const accent = role === 'p1' ? '#D4A84B' : '#6B8CAE';
                    const symbol = role === 'p1' ? 'P1 ●' : 'P2 ◆';
                    return (
                      <button
                        key={role}
                        type="button"
                        disabled={done}
                        onClick={() => {
                          sound.playCurtain();
                          onOpenLocalBid(role);
                        }}
                        className="inline-flex min-h-[56px] w-full items-center justify-center gap-2 border px-4 text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-45"
                        style={{
                          borderColor: done ? '#283044' : accent,
                          backgroundColor: done ? '#0B0D14' : accent,
                          color: done ? '#8B93A7' : '#0B0D14',
                        }}
                      >
                        <Swords className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>
                          {done
                            ? `${symbol} ${names[role]} 입찰 완료 (잠금)`
                            : `${symbol} ${names[role]} 비밀 입찰 입력`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* PHASE 3 & 4: STEP C — 3D FLIP REVEAL & CARRYOVER / FINISH */}
          {(state.phase === 'reveal' || state.phase === 'finished') && (
            <div className="flex flex-col gap-4">
              {isRevealMasked && (
                <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
                  <p className="font-mono text-xs font-bold tracking-[0.2em] text-[#D4A84B]">
                    STEP C · COUNTDOWN
                  </p>
                  <p className="text-xl font-bold text-[#F3F4F6]">
                    양측 입찰 완료 · 동시 공개 대기
                  </p>
                  <p className="text-xs leading-relaxed text-[#8B93A7] break-keep">
                    카운트다운이 끝나면 A·B·C 입찰 카드가 뒤집히며 착수 결과와
                    다음 턴 이월 포인트가 공개됩니다.
                  </p>
                </div>
              )}

              {state.phase === 'finished' && !isRevealMasked && (
                <BorderBeamCard
                  active
                  variant={state.winner === 'draw' ? 'gold' : 'emerald'}
                  innerClassName="p-4 text-center"
                >
                  <div
                    data-testid="pg-finish-banner"
                    className="inline-flex items-center gap-2 text-xl font-bold text-[#F3F4F6]"
                  >
                    {state.winner === 'draw' ? (
                      <Trophy
                        className="h-6 w-6 text-[#D4A84B]"
                        aria-hidden="true"
                      />
                    ) : (
                      <Crown
                        className="h-6 w-6 text-[#2ECC71]"
                        aria-hidden="true"
                      />
                    )}
                    <span>
                      {state.winner === 'draw'
                        ? '무승부로 경기 종료'
                        : `${state.winner === 'p1' ? 'P1 ●' : 'P2 ◆'} ${names[state.winner!]} 5목 승리!`}
                    </span>
                  </div>
                  {state.winReason && (
                    <p className="mt-1.5 text-xs leading-relaxed text-[#B4BCCF] break-keep">
                      {state.winReason}
                    </p>
                  )}
                  {mode === 'multiplayer-display' &&
                    state.winner &&
                    state.winner !== 'draw' &&
                    penalty && (
                      <p className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#FCA5A5]">
                        <Flame
                          className="h-3.5 w-3.5 text-[#C0392B]"
                          aria-hidden="true"
                        />
                        <span>감옥동 벌칙 확정: {penalty}</span>
                      </p>
                    )}
                </BorderBeamCard>
              )}

              {/* 3D Flip Reveal Cards (shown ONLY after 3-2-1 countdown finishes) */}
              {state.currentReveal && !isRevealMasked && (
                <>
                  <div>
                    <p className="font-mono text-xs font-bold text-[#D4A84B]">
                      STEP C · TURN {state.currentReveal.turnNumber} 동시 공개
                    </p>
                    <div
                      className="mt-2.5 space-y-2.5"
                      style={{ perspective: 900 }}
                    >
                      {state.currentReveal.cells.map((cell, idx) => {
                        const winAccent =
                          cell.winner === 'p1' ? '#D4A84B' : '#93B5D6';
                        const winSymbol =
                          cell.winner === 'p1' ? 'P1 ●' : 'P2 ◆';
                        return (
                          <motion.div
                            key={`${state.currentReveal!.turnNumber}-${cell.label}`}
                            initial={{ rotateY: 90, opacity: 0 }}
                            animate={{ rotateY: 0, opacity: 1 }}
                            transition={{
                              duration: 0.48,
                              delay: idx * 0.14,
                              ease: [0.22, 1, 0.36, 1],
                            }}
                            style={{ transformStyle: 'preserve-3d' }}
                            className="flex items-center justify-between gap-2 border border-[#283044] bg-[#0B0D14] px-3.5 py-3 text-xs"
                          >
                            <div className="flex items-center gap-2">
                              <span className="inline-flex h-7 w-7 items-center justify-center border border-[#D4A84B] font-mono text-sm font-bold text-[#D4A84B]">
                                {cell.label}
                              </span>
                              <span className="font-mono text-xs text-[#8B93A7]">
                                {formatCoordLabel(
                                  cell.coord,
                                  state.options.boardSize
                                )}
                              </span>
                            </div>

                            <div className="flex items-center gap-2 font-mono text-base font-bold tabular-nums">
                              <span className="text-[#D4A84B]">
                                <CountUpNumber value={cell.p1Bid} suffix="P" />
                              </span>
                              <span className="text-xs text-[#4A5268]">vs</span>
                              <span className="text-[#93B5D6]">
                                <CountUpNumber value={cell.p2Bid} suffix="P" />
                              </span>
                            </div>

                            <span
                              className="text-xs font-bold whitespace-nowrap"
                              style={{ color: winAccent }}
                            >
                              {winSymbol} {names[cell.winner]}
                              {cell.wasTie ? ' (동률)' : ''}
                            </span>
                          </motion.div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Post-Reveal Remaining & Next-Turn Carryover Panel */}
                  <div
                    data-testid="pg-carryover-panel"
                    className="border border-[#283044] bg-[#0B0D14] p-3.5"
                  >
                    <p className="text-[11px] font-bold text-[#8B93A7]">
                      잔여 포인트 및 다음 턴 예상 이월 (+10P + 잔여 절반 버림)
                    </p>
                    <div className="mt-2.5 grid grid-cols-2 gap-2.5">
                      {(['p1', 'p2'] as const).map((role) => {
                        const accent = role === 'p1' ? '#D4A84B' : '#93B5D6';
                        const symbol = role === 'p1' ? 'P1 ●' : 'P2 ◆';
                        const rem = state.currentReveal!.remaining[role];
                        const carry = state.currentReveal!.carryover[role];
                        const nextP = state.currentReveal!.nextTurnPoints[role];
                        return (
                          <div
                            key={role}
                            className="border border-[#283044] bg-[#141824] p-3 text-xs"
                          >
                            <p
                              className="truncate font-bold"
                              style={{ color: accent }}
                            >
                              {symbol} {names[role]}
                            </p>
                            <p className="mt-1 font-mono text-[11px] tabular-nums text-[#B4BCCF]">
                              잔여 <CountUpNumber value={rem} suffix="P" /> → 이월{' '}
                              <CountUpNumber value={carry} prefix="+" suffix="P" />
                            </p>
                            <p
                              className="mt-1 font-mono text-base font-bold tabular-nums"
                              style={{ color: accent }}
                            >
                              다음 턴 <CountUpNumber value={nextP} suffix="P" />
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}

              {/* Action Buttons */}
              {!isRevealMasked && state.phase === 'reveal' && (
                <button
                  type="button"
                  onClick={() => {
                    sound.click();
                    onNextTurn();
                  }}
                  className="inline-flex min-h-[56px] w-full items-center justify-center gap-2 bg-[#D4A84B] px-5 py-3 text-sm font-bold text-[#0B0D14] transition-colors hover:bg-[#EAC46D]"
                >
                  <span>다음 턴 진행 (선후공 교대)</span>
                </button>
              )}

              {!isRevealMasked && state.phase === 'finished' && (
                <div className="flex flex-col gap-2">
                  {state.winner &&
                    state.winner !== 'draw' &&
                    onFinalizeResult && (
                      <button
                        type="button"
                        onClick={() => {
                          sound.gameVictory();
                          onFinalizeResult();
                        }}
                        className="inline-flex min-h-[56px] w-full items-center justify-center gap-2 bg-[#2ECC71] px-5 py-3 text-sm font-bold text-[#0B0D14] transition-colors hover:bg-[#3CE080]"
                      >
                        <Trophy
                          className="h-4 w-4 shrink-0"
                          aria-hidden="true"
                        />
                        <span>결과 확정 및 피스 정산</span>
                      </button>
                    )}

                  {onRematch && (
                    <button
                      type="button"
                      onClick={() => {
                        sound.click();
                        onRematch();
                      }}
                      className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 border border-[#D4A84B] bg-[#0B0D14] px-4 text-xs font-bold text-[#D4A84B] transition-colors hover:bg-[#D4A84B] hover:text-[#0B0D14]"
                    >
                      <RotateCcw
                        className="h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>다시 대결 (새 게임)</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
