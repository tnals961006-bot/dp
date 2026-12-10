import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  CheckCircle2,
  Coins,
  Crown,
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
  /** 한 기기 모드 또는 멀티플레이 TV 공용 화면 모드 */
  mode: 'local' | 'multiplayer-display';
  onStartAfterCoinToss: () => void;
  onConfirmCellsLocal?: (cells: PGCoord[]) => void;
  onOpenLocalBid?: (player: PGPlayer) => void;
  onNextTurn: () => void;
  onFinalizeResult?: () => void;
  onRematch?: () => void;
}

const BASE_URL = import.meta.env.BASE_URL;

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
}: PointGomokuDisplayViewProps) {
  const [draftCells, setDraftCells] = useState<PGCoord[]>([]);
  const [selectHint, setSelectHint] = useState<string | null>(null);

  const [countdownActive, setCountdownActive] = useState<boolean>(false);
  const [revealedTurnKey, setRevealedTurnKey] = useState<string | null>(null);
  const celebratedFinishRef = useRef<string | null>(null);

  useEffect(() => {
    setDraftCells([]);
    setSelectHint(null);
  }, [state.turnNumber, state.phase]);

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
        setSelectHint(
          '이 칸에서는 연속 3칸을 만들 수 없습니다. 다른 빈 칸을 선택하세요.'
        );
        return;
      }
      sound.click();
      setDraftCells([coord]);
      setSelectHint('인접한 8방향 강조 칸 중 두 번째 칸을 선택하세요.');
      return;
    }

    if (draftCells.length === 1) {
      const validSeconds = getSecondCellCandidates(
        state.board,
        state.options.boardSize,
        draftCells[0]
      );
      if (!validSeconds.some((c) => sameCoord(c, coord))) {
        setSelectHint(
          '첫 칸과 인접한 강조 칸만 두 번째 칸으로 고를 수 있습니다.'
        );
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
        setSelectHint('강조된 직선 양 끝 후보 중 한 곳을 선택하세요.');
        return;
      }
      sound.playPiece();
      setDraftCells(sortThreeCells([draftCells[0], draftCells[1], coord]));
      setSelectHint(
        'A · B · C 3칸이 선택되었습니다. 아래 버튼을 길게 눌러 확정하세요.'
      );
    }
  };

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

  const firstAccent = state.firstPlayer === 'p1' ? '#EAC46D' : '#93B5D6';
  const secondAccent = state.secondPlayer === 'p1' ? '#EAC46D' : '#93B5D6';
  const firstSymbol = state.firstPlayer === 'p1' ? '●' : '◆';
  const secondSymbol = state.secondPlayer === 'p1' ? '●' : '◆';

  return (
    <div
      className={`flex flex-1 flex-col px-1 sm:px-2 ${
        mode === 'multiplayer-display' ? 'gap-3' : 'gap-4'
      } ${
        mode === 'local' ? 'pb-24 sm:pb-4' : ''
      }`}
    >
      {/* 상단 스코어보드 & 보유 포인트 HUD */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
        {/* 턴 & 규칙 요약 패널 */}
        <div
          className="flex flex-col justify-between border border-[#2C344A] bg-[#10131D] p-4 md:col-span-4"
          style={{ boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.16)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-sans text-sm font-bold tabular-nums text-[#EAC46D]">
              <span className="font-display text-base">{state.turnNumber}</span>
              턴 ·{' '}
              <span className="font-display">
                {state.options.boardSize}×{state.options.boardSize}
              </span>
            </span>
            <span className="border border-[#283044] bg-[#0B0D14] px-2.5 py-0.5 font-sans text-xs tabular-nums text-[#CBD2E1]">
              칸당 최소{' '}
              <strong className="font-display text-[#F6EEDC]">
                {state.options.minBid}P
              </strong>
            </span>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-sans text-xs">
            <span className="text-[#9CA3AF]">
              선공{' '}
              <strong
                className="font-kr-display font-bold"
                style={{ color: firstAccent }}
              >
                {firstSymbol} {names[state.firstPlayer]}
              </strong>
            </span>
            <span className="text-[#4A5268]" aria-hidden="true">
              ·
            </span>
            <span className="text-[#9CA3AF]">
              후공(동률 승){' '}
              <strong
                className="font-kr-display font-bold"
                style={{ color: secondAccent }}
              >
                {secondSymbol} {names[state.secondPlayer]}
              </strong>
            </span>
          </div>
        </div>

        {/* ● 참가자 1 & ◆ 참가자 2 보유 포인트 카드 */}
        {(['p1', 'p2'] as const).map((role) => {
          const isP1 = role === 'p1';
          const textHex = isP1 ? '#EAC46D' : '#93B5D6';
          const symbol = isP1 ? '●' : '◆';
          const pieceFile = isP1 ? 'piece-gold-3d.webp' : 'piece-blue-3d.webp';
          const isFirst = state.firstPlayer === role;
          const isActiveTurn =
            (state.phase === 'select-cells' && isFirst) ||
            (state.phase === 'bidding' && !state.bidSubmitted[role]) ||
            (state.phase === 'finished' && state.winner === role);

          return (
            <BorderBeamCard
              key={role}
              active={isActiveTurn}
              variant={isP1 ? 'gold' : 'steel'}
              className="md:col-span-4"
              innerClassName="flex items-center justify-between gap-3 p-4"
            >
              <div className="flex min-w-0 items-center gap-3">
                <img
                  src={`${BASE_URL}${pieceFile}`}
                  alt=""
                  aria-hidden="true"
                  className="h-9 w-9 shrink-0 object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.75)]"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="font-kr-display truncate text-base font-bold"
                      style={{ color: textHex }}
                    >
                      {symbol} {names[role]}
                    </span>
                  </div>
                  <p
                    className="mt-1 font-sans text-xs font-semibold"
                    style={{ color: textHex }}
                  >
                    {isFirst
                      ? '이번 턴 선공 (3칸 지정)'
                      : '이번 턴 후공 (동률 우선권)'}
                  </p>
                </div>
              </div>

              <div className="shrink-0 text-right">
                <p className="font-sans text-[11px] font-medium text-[#9CA3AF]">
                  보유 포인트
                </p>
                <p
                  className="font-display text-3xl font-bold tabular-nums leading-none sm:text-4xl"
                  style={{ color: textHex }}
                >
                  <CountUpNumber
                    value={state.points[role]}
                    className="font-display"
                  />
                  <span className="ml-0.5 text-sm font-bold">P</span>
                </p>
              </div>
            </BorderBeamCard>
          );
        })}
      </div>

      {/* 메인 구역: 대형 아레나 바둑판 + 단계별 진행 및 동시 공개 패널 */}
      <div
        className="grid grid-cols-1 gap-4 border border-[#2C344A] bg-[#0E111A] bg-cover bg-center p-3 sm:p-4 lg:grid-cols-12 lg:items-start"
        style={{
          backgroundImage: `linear-gradient(180deg, rgba(11, 13, 20, 0.88) 0%, rgba(14, 17, 26, 0.85) 50%, rgba(11, 13, 20, 0.92) 100%), url('${BASE_URL}bg-stage-arena.webp')`,
          boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.16)',
        }}
      >
        {/* 좌측/중앙: 대형 바둑판 */}
        <div
          className="relative lg:col-span-7 xl:col-span-8"
          style={
            mode === 'multiplayer-display'
              ? { width: 'min(100%, calc(var(--u) * 26))', marginInline: 'auto' }
              : undefined
          }
        >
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

          {/* 3-2-1 카운트다운 오버레이 */}
          {isRevealMasked && (
            <div
              data-testid="pg-reveal-countdown"
              className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#0B0D14]/90 p-6 text-center backdrop-blur-[2px]"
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
                className="mt-5 min-h-[44px] border border-[#D4A84B]/55 bg-[#10131D] px-6 py-2 font-sans text-xs font-semibold text-[#EAC46D] transition-colors hover:border-[#EAC46D]"
                style={{
                  boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.16)',
                }}
              >
                즉시 공개
              </button>
            </div>
          )}
        </div>

        {/* 우측: 단계별 조작 및 결과 공개 패널 */}
        <div
          className="flex flex-col gap-4 border border-[#2C344A] bg-[#10131D]/95 p-5 backdrop-blur-[2px] lg:col-span-5 xl:col-span-4"
          style={{
            backgroundImage:
              'linear-gradient(180deg, rgba(255,240,200,0.03) 0%, transparent 32%)',
            boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.16)',
          }}
        >
          {/* 0단계: 코인토스 선공 결정 */}
          {state.phase === 'coin-toss' && (
            <div className="flex flex-col items-center py-6 text-center">
              <motion.div
                initial={{ rotateY: 180, scale: 0.85 }}
                animate={{ rotateY: 0, scale: 1 }}
                transition={{ duration: 0.6, ease: 'easeOut' }}
                className="flex h-20 w-20 items-center justify-center border-2 bg-[#0B0D14]"
                style={{
                  borderColor: firstAccent,
                  boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.24)',
                }}
              >
                <Coins
                  className="h-9 w-9"
                  style={{ color: firstAccent }}
                  aria-hidden="true"
                />
              </motion.div>
              <p className="mt-4 font-sans text-xs font-semibold tracking-wider text-[#EAC46D]">
                선공 추첨 결과
              </p>
              <h3 className="font-kr-display mt-2 text-2xl font-bold text-[#F6EEDC] sm:text-3xl">
                <span style={{ color: firstAccent }}>
                  {firstSymbol} {names[state.coinTossWinner]}
                </span>
                <span className="mt-1 block text-lg text-[#F6EEDC]">
                  1턴 선공 확정
                </span>
              </h3>
              <p className="mt-3 font-sans text-xs leading-relaxed text-[#CBD2E1] break-keep">
                양측 모두{' '}
                <strong className="font-display text-sm font-bold text-[#F6EEDC]">
                  10P
                </strong>
                로 시작합니다. 동률 시{' '}
                <strong
                  className="font-kr-display font-bold"
                  style={{ color: secondAccent }}
                >
                  {secondSymbol} {names[state.secondPlayer]}
                </strong>
                이(가) 착수권을 가집니다.
              </p>

              <button
                type="button"
                onClick={() => {
                  sound.playPiece();
                  onStartAfterCoinToss();
                }}
                className="mt-6 inline-flex min-h-[56px] w-full items-center justify-center gap-2 bg-gradient-to-b from-[#EAC46D] to-[#C89B3C] px-5 py-3 font-sans text-base font-bold text-[#0B0D14] transition-all hover:brightness-105"
                style={{
                  boxShadow:
                    'inset 0 1px 0 rgba(255, 248, 225, 0.5), 0 10px 24px -8px rgba(212, 168, 75, 0.45)',
                }}
              >
                <Sparkles className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>1턴 시작하기</span>
              </button>
            </div>
          )}

          {/* 1단계: 선공 연속 3칸 지정 */}
          {state.phase === 'select-cells' && (
            <div className="flex flex-col gap-4">
              <div>
                <p className="font-sans text-xs font-semibold text-[#EAC46D]">
                  1단계 · 연속 3칸 지정
                </p>
                <h3 className="font-kr-display mt-1 text-2xl font-bold text-[#F6EEDC]">
                  <span style={{ color: firstAccent }}>
                    {firstSymbol} {names[state.firstPlayer]}
                  </span>
                  의 3칸 선택
                </h3>
                <p className="mt-1.5 font-sans text-xs leading-relaxed text-[#CBD2E1] break-keep">
                  {mode === 'local'
                    ? '바둑판에서 가로·세로·대각선으로 연속된 빈 칸 3개를 순서대로 눌러 지정하세요.'
                    : `${names[state.firstPlayer]}님이 본인 기기에서 연속 3칸(A·B·C)을 지정하고 있습니다...`}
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
                              ? 'border-[#EAC46D] bg-[#0B0D14]'
                              : 'border-dashed border-[#283044] bg-[#0B0D14]/60'
                          }`}
                          style={
                            picked
                              ? {
                                  boxShadow:
                                    'inset 0 1px 0 rgba(255, 240, 200, 0.18)',
                                }
                              : undefined
                          }
                        >
                          <p className="font-sans text-xs font-bold text-[#EAC46D]">
                            <span className="font-display">
                              {SLOT_LABELS[idx]}
                            </span>{' '}
                            구역
                          </p>
                          <p className="mt-1 font-display text-lg font-bold tabular-nums text-[#F6EEDC]">
                            {picked
                              ? formatCoordLabel(picked, state.options.boardSize)
                              : '—'}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  {selectHint && (
                    <p
                      className="border border-[#283044] bg-[#0B0D14] px-3 py-2 font-sans text-xs text-[#CBD2E1] break-keep"
                      style={{
                        boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.1)',
                      }}
                    >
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
                      className="inline-flex min-h-[56px] items-center justify-center gap-1.5 border border-[#2C344A] bg-[#0B0D14] px-3.5 font-sans text-xs font-semibold text-[#CBD2E1] hover:border-[#EAC46D] hover:text-[#F6EEDC] disabled:opacity-40 whitespace-nowrap"
                      style={{
                        boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.12)',
                      }}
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
                <div
                  className="flex items-center gap-2.5 border border-dashed border-[#2C344A] bg-[#0B0D14] p-4 font-sans text-xs text-[#9CA3AF]"
                  style={{
                    boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.1)',
                  }}
                >
                  <Hourglass
                    className="h-4 w-4 shrink-0 text-[#EAC46D]"
                    aria-hidden="true"
                  />
                  <span>
                    선공 기기에서 3칸을 확정하면 즉시 동시 비밀 입찰이
                    시작됩니다.
                  </span>
                </div>
              )}
            </div>
          )}

          {/* 2단계: 동시 비밀 입찰 현황 */}
          {state.phase === 'bidding' && state.selectedCells && (
            <div className="flex flex-col gap-4">
              <div>
                <p className="font-sans text-xs font-semibold text-[#EAC46D]">
                  2단계 · 비밀 입찰
                </p>
                <h3 className="font-kr-display mt-1 text-2xl font-bold text-[#F6EEDC]">
                  A · B · C 구역 입찰
                </h3>
                <p className="mt-1 font-sans text-xs leading-relaxed text-[#CBD2E1] break-keep">
                  양측이 입찰을 완료하면 카운트다운 후 동시에 공개됩니다. 동률
                  칸은{' '}
                  <strong
                    className="font-kr-display font-bold"
                    style={{ color: secondAccent }}
                  >
                    {secondSymbol} {names[state.secondPlayer]}
                  </strong>
                  이(가) 차지합니다.
                </p>
              </div>

              {/* 확정된 A, B, C 좌표 */}
              <div className="grid grid-cols-3 gap-2">
                {state.selectedCells.map((coord, idx) => (
                  <div
                    key={SLOT_LABELS[idx]}
                    className="border border-[#D4A84B]/60 bg-[#0B0D14] px-3 py-2.5 text-center"
                    style={{
                      boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.16)',
                    }}
                  >
                    <p className="font-display text-xs font-bold text-[#EAC46D]">
                      {SLOT_LABELS[idx]}
                    </p>
                    <p className="mt-0.5 font-display text-base font-bold tabular-nums text-[#F6EEDC]">
                      {formatCoordLabel(coord, state.options.boardSize)}
                    </p>
                  </div>
                ))}
              </div>

              {/* 입찰 완료 여부 상태 패널 (초록색 배제 -> 참가자 색 적용) */}
              <div
                data-testid="pg-bid-status-panel"
                className="space-y-2.5 border border-[#2C344A] bg-[#0B0D14] p-4"
                style={{
                  boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.12)',
                }}
              >
                {(['p1', 'p2'] as const).map((role) => {
                  const done = state.bidSubmitted[role];
                  const textHex = role === 'p1' ? '#EAC46D' : '#93B5D6';
                  const symbol = role === 'p1' ? '●' : '◆';
                  return (
                    <div
                      key={role}
                      className="flex items-center justify-between gap-2 font-sans text-sm font-semibold"
                    >
                      <span
                        className="font-kr-display font-bold"
                        style={{ color: textHex }}
                      >
                        {symbol} {names[role]}
                      </span>
                      <span
                        className="inline-flex items-center gap-1.5"
                        style={{ color: done ? textHex : '#9CA3AF' }}
                      >
                        {done ? (
                          <>
                            <CheckCircle2
                              className="h-4 w-4"
                              aria-hidden="true"
                            />
                            <span>입찰 완료</span>
                          </>
                        ) : (
                          <>
                            <Hourglass
                              className="h-4 w-4"
                              aria-hidden="true"
                            />
                            <span>입찰 중...</span>
                          </>
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* 한 기기 모드 비밀 입찰 진입 버튼 */}
              {mode === 'local' && onOpenLocalBid && (
                <div className="flex flex-col gap-2.5">
                  {(['p1', 'p2'] as const).map((role) => {
                    const done = state.bidSubmitted[role];
                    const isP1Role = role === 'p1';
                    const symbol = isP1Role ? '●' : '◆';
                    return (
                      <button
                        key={role}
                        type="button"
                        disabled={done}
                        onClick={() => {
                          sound.playCurtain();
                          onOpenLocalBid(role);
                        }}
                        className={`inline-flex min-h-[56px] w-full items-center justify-center gap-2 border px-4 font-sans text-sm font-bold transition-all disabled:cursor-not-allowed disabled:opacity-45 ${
                          done
                            ? 'border-[#283044] bg-[#0B0D14] text-[#8B93A7]'
                            : isP1Role
                              ? 'border-[#EAC46D] bg-gradient-to-b from-[#EAC46D] to-[#C89B3C] text-[#0B0D14] hover:brightness-105'
                              : 'border-[#93B5D6] bg-gradient-to-b from-[#93B5D6] to-[#5DA2E8] text-[#0B0D14] hover:brightness-105'
                        }`}
                        style={
                          !done
                            ? {
                                boxShadow:
                                  'inset 0 1px 0 rgba(255, 248, 225, 0.45)',
                              }
                            : undefined
                        }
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

          {/* 3단계: 동시 입찰 카드 플립 공개 & 이월 포인트 / 최종 승리 */}
          {(state.phase === 'reveal' || state.phase === 'finished') && (
            <div className="flex flex-col gap-4">
              {isRevealMasked && (
                <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
                  <p className="font-sans text-xs font-semibold tracking-wider text-[#EAC46D]">
                    3단계 · 동시 공개 대기
                  </p>
                  <p className="font-kr-display text-xl font-bold text-[#F6EEDC]">
                    양측 입찰 완료 · 동시 공개 대기
                  </p>
                  <p className="font-sans text-xs leading-relaxed text-[#9CA3AF] break-keep">
                    카운트다운이 끝나면 A·B·C 입찰 카드가 뒤집히며 착수 결과와
                    다음 턴 이월 포인트가 공개됩니다.
                  </p>
                </div>
              )}

              {state.phase === 'finished' && !isRevealMasked && (
                <BorderBeamCard
                  active
                  variant={state.winner === 'p2' ? 'steel' : 'gold'}
                  innerClassName="p-4 text-center"
                >
                  <div
                    data-testid="pg-finish-banner"
                    className="font-kr-display inline-flex items-center gap-2 text-xl font-bold text-[#F6EEDC]"
                  >
                    {state.winner === 'draw' ? (
                      <Trophy
                        className="h-6 w-6 text-[#EAC46D]"
                        aria-hidden="true"
                      />
                    ) : (
                      <Crown
                        className="h-6 w-6"
                        style={{
                          color:
                            state.winner === 'p2' ? '#93B5D6' : '#EAC46D',
                        }}
                        aria-hidden="true"
                      />
                    )}
                    <span>
                      {state.winner === 'draw' ? (
                        '무승부로 경기 종료'
                      ) : (
                        <>
                          <span
                            style={{
                              color:
                                state.winner === 'p2' ? '#93B5D6' : '#EAC46D',
                            }}
                          >
                            {state.winner === 'p1' ? '●' : '◆'}{' '}
                            {names[state.winner!]}
                          </span>{' '}
                          5목 승리
                        </>
                      )}
                    </span>
                  </div>
                  {state.winReason && (
                    <p className="mt-1.5 font-sans text-xs leading-relaxed text-[#CBD2E1] break-keep">
                      {state.winReason}
                    </p>
                  )}
                </BorderBeamCard>
              )}

              {/* 입체 카드 플립 입찰 결과 */}
              {state.currentReveal && !isRevealMasked && (
                <>
                  <div>
                    <p className="font-sans text-xs font-semibold text-[#EAC46D]">
                      3단계 ·{' '}
                      <span className="font-display text-sm">
                        {state.currentReveal.turnNumber}
                      </span>
                      턴 입찰 동시 공개
                    </p>
                    <div
                      className="mt-2.5 space-y-2.5"
                      style={{ perspective: 900 }}
                    >
                      {state.currentReveal.cells.map((cell, idx) => {
                        const winAccent =
                          cell.winner === 'p1' ? '#EAC46D' : '#93B5D6';
                        const winSymbol = cell.winner === 'p1' ? '●' : '◆';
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
                            style={{
                              transformStyle: 'preserve-3d',
                              borderColor: winAccent,
                              boxShadow:
                                'inset 0 1px 0 rgba(255, 240, 200, 0.18)',
                            }}
                            className="flex items-center justify-between gap-2 border bg-[#0B0D14] px-3.5 py-3 text-xs"
                          >
                            <div className="flex items-center gap-2">
                              <span
                                className="inline-flex h-7 w-7 items-center justify-center border border-[#EAC46D] bg-[#10131D] font-display text-sm font-bold text-[#EAC46D]"
                                style={{
                                  boxShadow:
                                    'inset 0 1px 0 rgba(255, 240, 200, 0.2)',
                                }}
                              >
                                {cell.label}
                              </span>
                              <span className="font-display text-xs font-semibold text-[#9CA3AF]">
                                {formatCoordLabel(
                                  cell.coord,
                                  state.options.boardSize
                                )}
                              </span>
                            </div>

                            <div className="flex items-center gap-2 font-display text-base font-bold tabular-nums">
                              <span className="text-[#EAC46D]">
                                <CountUpNumber
                                  value={cell.p1Bid}
                                  suffix="P"
                                  className="font-display"
                                />
                              </span>
                              <span className="text-xs font-bold text-[#D13838]">
                                VS
                              </span>
                              <span className="text-[#93B5D6]">
                                <CountUpNumber
                                  value={cell.p2Bid}
                                  suffix="P"
                                  className="font-display"
                                />
                              </span>
                            </div>

                            <span
                              className="font-kr-display text-xs font-bold whitespace-nowrap"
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

                  {/* 잔여 및 다음 턴 예상 이월 포인트 */}
                  <div
                    data-testid="pg-carryover-panel"
                    className="border border-[#2C344A] bg-[#0B0D14] p-3.5"
                    style={{
                      boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.14)',
                    }}
                  >
                    <p className="font-sans text-[11px] font-semibold text-[#9CA3AF]">
                      잔여 포인트 및 다음 턴 이월 (+10P + 잔여 절반 버림)
                    </p>
                    <div className="mt-2.5 grid grid-cols-2 gap-2.5">
                      {(['p1', 'p2'] as const).map((role) => {
                        const accent = role === 'p1' ? '#EAC46D' : '#93B5D6';
                        const symbol = role === 'p1' ? '●' : '◆';
                        const rem = state.currentReveal!.remaining[role];
                        const carry = state.currentReveal!.carryover[role];
                        const nextP = state.currentReveal!.nextTurnPoints[role];
                        return (
                          <div
                            key={role}
                            className="border border-[#283044] bg-[#10131D] p-3 text-xs"
                            style={{
                              boxShadow:
                                'inset 0 1px 0 rgba(255, 240, 200, 0.12)',
                            }}
                          >
                            <p
                              className="font-kr-display truncate font-bold"
                              style={{ color: accent }}
                            >
                              {symbol} {names[role]}
                            </p>
                            <p className="mt-1 font-sans text-[11px] tabular-nums text-[#CBD2E1]">
                              잔여{' '}
                              <CountUpNumber
                                value={rem}
                                suffix="P"
                                className="font-display text-[#F6EEDC]"
                              />{' '}
                              → 이월{' '}
                              <CountUpNumber
                                value={carry}
                                prefix="+"
                                suffix="P"
                                className="font-display text-[#F6EEDC]"
                              />
                            </p>
                            <p
                              className="mt-1 font-sans text-sm font-bold tabular-nums"
                              style={{ color: accent }}
                            >
                              다음 턴{' '}
                              <CountUpNumber
                                value={nextP}
                                suffix="P"
                                className="font-display text-base"
                              />
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}

              {/* 하단 진행 버튼 */}
              {!isRevealMasked && state.phase === 'reveal' && (
                <button
                  type="button"
                  onClick={() => {
                    sound.click();
                    onNextTurn();
                  }}
                  className="inline-flex min-h-[56px] w-full items-center justify-center gap-2 bg-gradient-to-b from-[#EAC46D] to-[#C89B3C] px-5 py-3 font-sans text-sm font-bold text-[#0B0D14] transition-all hover:brightness-105"
                  style={{
                    boxShadow:
                      'inset 0 1px 0 rgba(255, 248, 225, 0.5), 0 10px 24px -8px rgba(212, 168, 75, 0.45)',
                  }}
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
                        className="inline-flex min-h-[56px] w-full items-center justify-center gap-2 bg-gradient-to-b from-[#EAC46D] to-[#C89B3C] px-5 py-3 font-sans text-sm font-bold text-[#0B0D14] transition-all hover:brightness-105"
                        style={{
                          boxShadow:
                            'inset 0 1px 0 rgba(255, 248, 225, 0.5), 0 10px 24px -8px rgba(212, 168, 75, 0.45)',
                        }}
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
                      className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 border border-[#D4A84B]/65 bg-[#0B0D14] px-4 font-sans text-xs font-bold text-[#EAC46D] transition-colors hover:border-[#EAC46D] hover:bg-[#191E2D]"
                      style={{
                        boxShadow:
                          'inset 0 1px 0 rgba(255, 240, 200, 0.16)',
                      }}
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