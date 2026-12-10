import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Crown,
  RotateCcw,
  Undo2,
} from 'lucide-react';
import { BorderBeamCard } from '../../components/common/BorderBeamCard';
import { CountUpNumber } from '../../components/common/CountUpNumber';
import type { GameModuleProps, PlayerId } from '../types';
import { fireConfetti } from '../../utils/confetti';
import { vibrateTurnArrival } from '../../utils/haptics';
import { getOpponentId } from '../../utils/tournament';
import {
  SQUARE_PLACEMENT_ORDER,
  analyzeTerritories,
  applyWallPlacement,
  createEmptyHWalls,
  createEmptyVWalls,
  createInitialCirclePieces,
  getAvailableWallsAt,
  getPieceAt,
  getValidMovesForPiece,
  hasAnyLegalMove,
} from './logic';
import type {
  Piece,
  TerritoryAnalysis,
  WallGoPhase,
  WallOwner,
  WallSlot,
} from './types';
import { PieceToken } from './PieceToken';
import { WallGoBoard, type LastTurnMarker } from './WallGoBoard';

interface MoveSnapshot {
  pieceId: string;
  prevR: number;
  prevC: number;
}

const BASE_URL = import.meta.env.BASE_URL;

export function WallGo2Game({ players, sound, onGameEnd }: GameModuleProps) {
  const [phase, setPhase] = useState<WallGoPhase>('placement');
  const [placementStep, setPlacementStep] = useState<number>(0);
  const [pieces, setPieces] = useState<Piece[]>(() =>
    createInitialCirclePieces()
  );
  const [hWalls, setHWalls] = useState<WallOwner[][]>(() =>
    createEmptyHWalls()
  );
  const [vWalls, setVWalls] = useState<WallOwner[][]>(() =>
    createEmptyVWalls()
  );
  const [turnPlayer, setTurnPlayer] = useState<PlayerId>('player1');
  const [selectedPieceId, setSelectedPieceId] = useState<string | null>(null);
  const [movedPieceId, setMovedPieceId] = useState<string | null>(null);
  const [moveSnapshot, setMoveSnapshot] = useState<MoveSnapshot | null>(null);
  const [wallCount, setWallCount] = useState<number>(0);
  const [lastTurn, setLastTurn] = useState<LastTurnMarker | null>(null);
  const [blockedPieceNotice, setBlockedPieceNotice] = useState<string | null>(
    null
  );
  const [territoryAnalysis, setTerritoryAnalysis] =
    useState<TerritoryAnalysis | null>(null);

  const activeTurnOwner: PlayerId =
    phase === 'placement'
      ? SQUARE_PLACEMENT_ORDER[placementStep] ?? 'player1'
      : turnPlayer;

  useEffect(() => {
    if (phase === 'placement' || phase === 'select-piece') {
      vibrateTurnArrival();
    }
  }, [activeTurnOwner, phase]);

  const selectedPiece = useMemo(
    () => pieces.find((p) => p.id === selectedPieceId) ?? null,
    [pieces, selectedPieceId]
  );

  const movedPiece = useMemo(
    () => pieces.find((p) => p.id === movedPieceId) ?? null,
    [pieces, movedPieceId]
  );

  const validMoves = useMemo(() => {
    if (phase !== 'select-piece' || !selectedPiece) return [];
    return getValidMovesForPiece(selectedPiece, pieces, hWalls, vWalls);
  }, [hWalls, phase, pieces, selectedPiece, vWalls]);

  const availableWalls = useMemo(() => {
    if (phase !== 'place-wall' || !movedPiece) return [];
    return getAvailableWallsAt(movedPiece.r, movedPiece.c, hWalls, vWalls);
  }, [hWalls, movedPiece, phase, vWalls]);

  const handleResetGame = useCallback(() => {
    sound.playClick();
    setPhase('placement');
    setPlacementStep(0);
    setPieces(createInitialCirclePieces());
    setHWalls(createEmptyHWalls());
    setVWalls(createEmptyVWalls());
    setLastTurn(null);
    setTurnPlayer('player1');
    setSelectedPieceId(null);
    setMovedPieceId(null);
    setMoveSnapshot(null);
    setWallCount(0);
    setBlockedPieceNotice(null);
    setTerritoryAnalysis(null);
  }, [sound]);

  const handleCellClick = useCallback(
    (r: number, c: number) => {
      if (phase === 'placement') {
        if (getPieceAt(pieces, r, c)) return;
        const owner = SQUARE_PLACEMENT_ORDER[placementStep];
        if (!owner) return;

        const ownSquareCount = pieces.filter(
          (p) => p.owner === owner && p.shape === 'square'
        ).length;
        const newPiece: Piece = {
          id: `${owner}-square-${ownSquareCount + 1}`,
          owner,
          shape: 'square',
          r,
          c,
        };

        setPieces((prev) => [...prev, newPiece]);
        sound.playPiece();

        const nextStep = placementStep + 1;
        if (nextStep >= SQUARE_PLACEMENT_ORDER.length) {
          setPlacementStep(nextStep);
          setTurnPlayer('player1');
          setPhase('select-piece');
        } else {
          setPlacementStep(nextStep);
        }
        return;
      }

      if (phase === 'select-piece') {
        setBlockedPieceNotice(null);

        if (
          selectedPiece &&
          validMoves.some((m) => m.r === r && m.c === c)
        ) {
          setMoveSnapshot({
            pieceId: selectedPiece.id,
            prevR: selectedPiece.r,
            prevC: selectedPiece.c,
          });
          setPieces((prev) =>
            prev.map((p) =>
              p.id === selectedPiece.id ? { ...p, r, c } : p
            )
          );
          setMovedPieceId(selectedPiece.id);
          setSelectedPieceId(null);
          setPhase('place-wall');
          sound.playClick();
          return;
        }

        const clickedPiece = getPieceAt(pieces, r, c);
        if (clickedPiece && clickedPiece.owner === turnPlayer) {
          const moves = getValidMovesForPiece(
            clickedPiece,
            pieces,
            hWalls,
            vWalls
          );
          if (moves.length === 0) {
            sound.playLose();
            setBlockedPieceNotice(
              '선택한 말은 이동 후 벽을 세울 수 있는 변이 없습니다. 다른 말을 선택해 주세요.'
            );
            setSelectedPieceId(null);
            return;
          }
          sound.playClick();
          setSelectedPieceId(clickedPiece.id);
        }
      }
    },
    [hWalls, phase, pieces, placementStep, selectedPiece, sound, turnPlayer, vWalls, validMoves]
  );

  const handleUndoMove = useCallback(() => {
    if (phase !== 'place-wall' || !moveSnapshot) return;
    sound.playClick();
    setPieces((prev) =>
      prev.map((p) =>
        p.id === moveSnapshot.pieceId
          ? { ...p, r: moveSnapshot.prevR, c: moveSnapshot.prevC }
          : p
      )
    );
    setSelectedPieceId(moveSnapshot.pieceId);
    setMovedPieceId(null);
    setMoveSnapshot(null);
    setPhase('select-piece');
  }, [moveSnapshot, phase, sound]);

  const handleWallClick = useCallback(
    (slot: WallSlot) => {
      if (phase !== 'place-wall') return;

      const { hWalls: nextH, vWalls: nextV } = applyWallPlacement(
        slot,
        turnPlayer,
        hWalls,
        vWalls
      );
      setHWalls(nextH);
      setVWalls(nextV);
      setWallCount((cnt) => cnt + 1);
      {
        const moved = pieces.find((p) => p.id === movedPieceId);
        if (moved) {
          setLastTurn({
            owner: turnPlayer,
            from: moveSnapshot
              ? { r: moveSnapshot.prevR, c: moveSnapshot.prevC }
              : { r: moved.r, c: moved.c },
            to: { r: moved.r, c: moved.c },
            wall: { orientation: slot.orientation, r: slot.r, c: slot.c },
          });
        }
      }
      setMovedPieceId(null);
      setMoveSnapshot(null);
      setSelectedPieceId(null);
      setBlockedPieceNotice(null);

      // 매 벽 설치 직후 BFS 영토 분리 판정
      const analysis = analyzeTerritories(pieces, nextH, nextV);
      if (analysis.isSeparated) {
        setTerritoryAnalysis(analysis);
        setPhase('territory-reveal');
        if (analysis.p1Score !== analysis.p2Score) {
          fireConfetti(analysis.p1Score > analysis.p2Score ? 'p1' : 'p2', true);
          sound.gameVictory();
        } else {
          sound.playWin();
        }
        return;
      }

      const nextPlayer = getOpponentId(turnPlayer);
      if (!hasAnyLegalMove(nextPlayer, pieces, nextH, nextV)) {
        if (!hasAnyLegalMove(turnPlayer, pieces, nextH, nextV)) {
          setTerritoryAnalysis(analysis);
          setPhase('territory-reveal');
          if (analysis.p1Score !== analysis.p2Score) {
            fireConfetti(
              analysis.p1Score > analysis.p2Score ? 'p1' : 'p2',
              true
            );
            sound.gameVictory();
          } else {
            sound.playWin();
          }
          return;
        }
        setPhase('select-piece');
        sound.playPiece();
        return;
      }

      setTurnPlayer(nextPlayer);
      setPhase('select-piece');
      sound.playPiece();
    },
    [hWalls, moveSnapshot, movedPieceId, phase, pieces, sound, turnPlayer, vWalls]
  );

  const handleOpenResultModal = useCallback(() => {
    if (!territoryAnalysis) return;
    const { p1Score, p2Score } = territoryAnalysis;
    if (p1Score === p2Score) return;

    const winnerId: PlayerId = p1Score > p2Score ? 'player1' : 'player2';
    const loserId = getOpponentId(winnerId);
    const winArea = Math.max(p1Score, p2Score);
    const loseArea = Math.min(p1Score, p2Score);

    setPhase('finished');
    onGameEnd({
      winnerId,
      loserId,
      scoreSummary: `${p1Score}칸 vs ${p2Score}칸`,
      reason: `영토 완전 분리 완료 · ${players[winnerId].name} ${winArea}칸 대 ${loseArea}칸 승리`,
    });
  }, [onGameEnd, players, territoryAnalysis]);

  const activeAccent =
    activeTurnOwner === 'player1' ? '#EAC46D' : '#93B5D6';
  const activeSymbol = activeTurnOwner === 'player1' ? '●' : '◆';

  const currentStepIndex =
    phase === 'place-wall'
      ? 3
      : phase === 'select-piece' && selectedPieceId !== null
        ? 2
        : 1;

  const isRevealing = phase === 'territory-reveal' || phase === 'finished';
  const isDrawResult =
    territoryAnalysis !== null &&
    territoryAnalysis.p1Score === territoryAnalysis.p2Score;
  const winnerPlayerId: PlayerId | null =
    territoryAnalysis && !isDrawResult
      ? territoryAnalysis.p1Score > territoryAnalysis.p2Score
        ? 'player1'
        : 'player2'
      : null;

  const headerVariant = isRevealing
    ? winnerPlayerId === 'player2'
      ? 'steel'
      : 'gold'
    : activeTurnOwner === 'player1'
      ? 'gold'
      : 'steel';

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4 pb-24 sm:pb-4">
      {/* 상단 차례 및 진행 단계 바 */}
      <BorderBeamCard
        active={!isRevealing || winnerPlayerId !== null}
        variant={headerVariant}
        innerClassName="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
      >
        {isRevealing && territoryAnalysis ? (
          <div className="flex items-center gap-2.5">
            <Crown
              className="h-5 w-5 shrink-0"
              style={{
                color:
                  winnerPlayerId === 'player2' ? '#93B5D6' : '#EAC46D',
              }}
              aria-hidden="true"
            />
            <div>
              <p className="font-sans text-xs text-[#9CA3AF]">
                영토 분리 완료 · 최종 영역 계산
              </p>
              <p className="font-kr-display text-base font-bold text-[#F6EEDC] sm:text-xl">
                {isDrawResult ? (
                  '양측 동일 영토 무승부'
                ) : (
                  <>
                    <span
                      style={{
                        color:
                          winnerPlayerId === 'player1'
                            ? '#EAC46D'
                            : '#93B5D6',
                      }}
                    >
                      {winnerPlayerId === 'player1' ? '● ' : '◆ '}
                      {winnerPlayerId ? players[winnerPlayerId].name : ''}
                    </span>{' '}
                    영토 우세 승리 확정
                  </>
                )}
              </p>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center border bg-[#0B0D14]"
              style={{
                borderColor: activeAccent,
                boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.2)',
              }}
            >
              <PieceToken
                owner={activeTurnOwner}
                shape={
                  phase === 'placement'
                    ? 'square'
                    : (selectedPiece?.shape ?? movedPiece?.shape ?? 'circle')
                }
                compact
              />
            </div>
            <div>
              <div className="flex items-center gap-2 font-sans text-xs text-[#9CA3AF]">
                <span>
                  {phase === 'placement'
                    ? `초기 사각 말 배치 (${placementStep + 1} / 4)`
                    : '현재 차례'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  설치된 벽{' '}
                  <strong className="font-display text-sm text-[#F6EEDC]">
                    <CountUpNumber value={wallCount} className="font-display" />
                  </strong>
                  개
                </span>
              </div>
              <p
                className="font-kr-display text-base font-bold sm:text-xl"
                style={{ color: activeAccent }}
              >
                {activeSymbol} {players[activeTurnOwner].name}
              </p>
            </div>
          </div>
        )}

        {/* 진행 단계 표시 (초록색 배제 -> 플레이어 색 금색/파란색 적용) */}
        {phase === 'placement' ? (
          <div
            aria-label="사각 말 배치 순서"
            className="flex items-center gap-1.5 text-xs"
          >
            {SQUARE_PLACEMENT_ORDER.map((pid, idx) => {
              const isDone = idx < placementStep;
              const isCurrent = idx === placementStep;
              const color = pid === 'player1' ? '#EAC46D' : '#93B5D6';
              return (
                <div
                  key={`${pid}-${idx}`}
                  className={`flex items-center gap-1 border px-2.5 py-1 font-sans text-xs font-bold transition-colors ${
                    isCurrent
                      ? 'bg-[#0B0D14]'
                      : isDone
                        ? 'border-[#283044] bg-[#0B0D14]/40 text-[#6B7280] line-through'
                        : 'border-[#283044] bg-[#0B0D14]/60 text-[#9CA3AF]'
                  }`}
                  style={{
                    borderColor: isCurrent ? color : undefined,
                    color: isCurrent ? color : undefined,
                    boxShadow: isCurrent
                      ? 'inset 0 1px 0 rgba(255, 240, 200, 0.2)'
                      : undefined,
                  }}
                >
                  <span>{pid === 'player1' ? '●' : '◆'}</span>
                  <span>□</span>
                </div>
              );
            })}
          </div>
        ) : !isRevealing ? (
          <ol
            aria-label="턴 진행 단계"
            className="flex items-center gap-1.5 font-sans text-xs font-semibold"
          >
            {[
              { step: 1, label: '1. 말 선택' },
              { step: 2, label: '2. 이동' },
              { step: 3, label: '3. 벽 설치' },
            ].map(({ step, label }) => {
              const isActive = currentStepIndex === step;
              const isCompleted = currentStepIndex > step;
              return (
                <li
                  key={step}
                  aria-current={isActive ? 'step' : undefined}
                  className={`border px-2.5 py-1 whitespace-nowrap transition-colors ${
                    isActive
                      ? 'bg-[#0B0D14] font-bold'
                      : isCompleted
                        ? 'bg-[#0B0D14]/70'
                        : 'border-[#283044] bg-[#0B0D14]/50 text-[#6B7280]'
                  }`}
                  style={{
                    borderColor: isActive
                      ? activeAccent
                      : isCompleted
                        ? activeTurnOwner === 'player1'
                          ? 'rgba(212, 168, 75, 0.4)'
                          : 'rgba(147, 181, 214, 0.4)'
                        : undefined,
                    color: isActive
                      ? activeAccent
                      : isCompleted
                        ? activeAccent
                        : undefined,
                    boxShadow: isActive
                      ? 'inset 0 1px 0 rgba(255, 240, 200, 0.2)'
                      : undefined,
                  }}
                >
                  {label}
                </li>
              );
            })}
          </ol>
        ) : (
          <div className="flex items-center gap-3 font-sans text-base font-bold tabular-nums sm:text-xl">
            <span className="text-[#EAC46D]">
              ●{' '}
              <CountUpNumber
                value={territoryAnalysis?.p1Score ?? 0}
                suffix="칸"
                className="font-display"
              />
            </span>
            <span className="font-display text-xs font-bold text-[#D13838]">
              VS
            </span>
            <span className="text-[#93B5D6]">
              ◆{' '}
              <CountUpNumber
                value={territoryAnalysis?.p2Score ?? 0}
                suffix="칸"
                className="font-display"
              />
            </span>
          </div>
        )}
      </BorderBeamCard>

      {/* 메인 구역: 7x7 바둑판 + 우측 전술 안내 패널 */}
      <div className="flex flex-1 flex-col items-center gap-4 lg:flex-row lg:items-start lg:justify-center lg:gap-6">
        {/* 바둑판 컬럼 */}
        <div className="w-full max-w-[470px] sm:max-w-[520px]">
          <WallGoBoard
            players={players}
            pieces={pieces}
            hWalls={hWalls}
            vWalls={vWalls}
            phase={phase}
            currentTurn={activeTurnOwner}
            selectedPieceId={selectedPieceId}
            movedPieceId={movedPieceId}
            validMoves={validMoves}
            availableWalls={availableWalls}
            territoryAnalysis={territoryAnalysis}
            onCellClick={handleCellClick}
            onWallClick={handleWallClick}
            lastTurn={lastTurn}
          />
        </div>

        {/* 우측 / 하단 전술 패널 */}
        <aside className="flex w-full max-w-[470px] flex-col gap-3 sm:max-w-[520px] lg:w-[316px] lg:shrink-0">
          {/* 현재 단계 조작 안내 카드 */}
          <div
            className="border border-[#2C344A] bg-[#10131D] p-4"
            style={{
              backgroundImage:
                'linear-gradient(180deg, rgba(255,240,200,0.03) 0%, transparent 35%)',
              boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.16)',
            }}
          >
            {phase === 'placement' && (
              <div>
                <p className="font-sans text-xs font-semibold text-[#EAC46D]">
                  초기 배치 진행 중
                </p>
                <p className="mt-1.5 font-sans text-sm leading-relaxed text-[#F6EEDC]">
                  <span
                    className="font-kr-display font-bold"
                    style={{ color: activeAccent }}
                  >
                    {activeSymbol} {players[activeTurnOwner].name}
                  </span>
                  의 <strong className="text-[#F6EEDC]">사각 말(□)</strong>을
                  놓을 빈 칸을 바둑판에서 선택하세요.
                </p>
                <p className="mt-2 font-sans text-xs text-[#9CA3AF]">
                  원형 말(○) 2개는 대각선에 고정 배치되어 있으며, 사각 말 배치
                  순서는 ● → ◆ → ◆ → ●입니다.
                </p>
              </div>
            )}

            {phase === 'select-piece' && (
              <div>
                <p className="font-sans text-xs font-semibold text-[#9CA3AF]">
                  {selectedPiece
                    ? '2단계 · 이동 목적지 선택'
                    : '1단계 · 움직일 말 선택'}
                </p>
                <p className="mt-1.5 font-sans text-sm leading-relaxed text-[#F6EEDC]">
                  {selectedPiece ? (
                    <>
                      강조된 칸으로 이동하거나, 현재 말의{' '}
                      <strong className="text-[#F6EEDC]">[제자리]</strong>를 다시
                      눌러 이동 없이 벽만 세울 수 있습니다.
                    </>
                  ) : (
                    <>
                      <span
                        className="font-kr-display font-bold"
                        style={{ color: activeAccent }}
                      >
                        {activeSymbol} {players[turnPlayer].name}
                      </span>
                      의 말 4개 중 1개를 선택해 이동 가능 범위를 확인하세요.
                    </>
                  )}
                </p>

                {blockedPieceNotice && (
                  <div
                    role="alert"
                    className="mt-3 flex items-start gap-2 border border-[#D13838] bg-[#D13838]/15 px-3 py-2 font-sans text-xs text-[#FCA5A5]"
                  >
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D13838]" />
                    <span>{blockedPieceNotice}</span>
                  </div>
                )}
              </div>
            )}

            {phase === 'place-wall' && (
              <div>
                <p
                  className="font-sans text-xs font-semibold"
                  style={{ color: activeAccent }}
                >
                  3단계 · 인접한 변에 벽 설치
                </p>
                <p className="mt-1.5 font-sans text-sm leading-relaxed text-[#F6EEDC]">
                  방금 움직인 말의 상·하·좌·우에 빛나는 점선 변 중 1곳을 눌러{' '}
                  <span
                    className="font-kr-display font-bold"
                    style={{ color: activeAccent }}
                  >
                    {activeSymbol} {players[turnPlayer].name}의 벽
                  </span>
                  을 세우세요.
                </p>

                <button
                  type="button"
                  onClick={handleUndoMove}
                  className="mt-4 inline-flex min-h-[54px] w-full items-center justify-center gap-2 border border-[#2C344A] bg-[#0B0D14] px-4 py-2 font-sans text-sm font-bold text-[#F6EEDC] transition-colors hover:border-[#EAC46D] hover:text-[#EAC46D] whitespace-nowrap"
                  style={{
                    boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.14)',
                  }}
                >
                  <Undo2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>이동 취소</span>
                </button>
              </div>
            )}

            {isRevealing && territoryAnalysis && (
              <div>
                <p
                  className="font-sans text-xs font-semibold"
                  style={{
                    color:
                      winnerPlayerId === 'player2' ? '#93B5D6' : '#EAC46D',
                  }}
                >
                  영토 분리 완료 · 최종 영역 집계
                </p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <div
                    className="border border-[#D4A84B]/50 bg-[#D4A84B]/10 p-3 text-center"
                    style={{
                      boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.16)',
                    }}
                  >
                    <p className="font-kr-display truncate text-xs font-bold text-[#EAC46D]">
                      ● {players.player1.name}
                    </p>
                    <p className="mt-1 font-display text-3xl font-bold tabular-nums text-[#F6EEDC]">
                      <CountUpNumber
                        value={territoryAnalysis.p1Score}
                        className="font-display"
                      />
                      <span className="ml-0.5 font-sans text-xs font-normal text-[#CBD2E1]">
                        칸
                      </span>
                    </p>
                  </div>
                  <div
                    className="border border-[#5DA2E8]/50 bg-[#5DA2E8]/10 p-3 text-center"
                    style={{
                      boxShadow: 'inset 0 1px 0 rgba(201, 226, 250, 0.16)',
                    }}
                  >
                    <p className="font-kr-display truncate text-xs font-bold text-[#93B5D6]">
                      ◆ {players.player2.name}
                    </p>
                    <p className="mt-1 font-display text-3xl font-bold tabular-nums text-[#F6EEDC]">
                      <CountUpNumber
                        value={territoryAnalysis.p2Score}
                        className="font-display"
                      />
                      <span className="ml-0.5 font-sans text-xs font-normal text-[#CBD2E1]">
                        칸
                      </span>
                    </p>
                  </div>
                </div>

                {territoryAnalysis.neutralScore > 0 && (
                  <p className="mt-2 text-center font-sans text-xs text-[#9CA3AF] tabular-nums">
                    중립 빈 영역{' '}
                    <CountUpNumber
                      value={territoryAnalysis.neutralScore}
                      suffix="칸"
                      className="font-display text-[#CBD2E1]"
                    />{' '}
                    (0점)
                  </p>
                )}

                <div className="mt-4">
                  {isDrawResult ? (
                    <button
                      type="button"
                      onClick={handleResetGame}
                      className="inline-flex min-h-[54px] w-full items-center justify-center gap-2 bg-gradient-to-b from-[#EAC46D] to-[#C89B3C] px-5 py-3 font-sans text-sm font-bold text-[#0B0D14] transition-all hover:brightness-105 whitespace-nowrap"
                      style={{
                        boxShadow:
                          'inset 0 1px 0 rgba(255, 248, 225, 0.5)',
                      }}
                    >
                      <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>동점 무승부 — 새 판 시작</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleOpenResultModal}
                      className="inline-flex min-h-[54px] w-full items-center justify-center gap-2 bg-gradient-to-b from-[#EAC46D] to-[#C89B3C] px-5 py-3 font-sans text-sm font-bold text-[#0B0D14] transition-all hover:brightness-105 whitespace-nowrap"
                      style={{
                        boxShadow:
                          'inset 0 1px 0 rgba(255, 248, 225, 0.5)',
                      }}
                    >
                      <span>최종 결과 보기</span>
                      <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* 말 종류별 이동 규칙 안내 */}
          <div
            className="border border-[#2C344A] bg-[#10131D] p-4"
            style={{ boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.14)' }}
          >
            <p className="font-sans text-xs font-semibold text-[#9CA3AF]">
              말 종류별 이동 범위
            </p>
            <div className="mt-3 space-y-2.5">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 shrink-0">
                  <PieceToken owner={activeTurnOwner} shape="circle" compact />
                </div>
                <div className="min-w-0 font-sans text-xs leading-relaxed">
                  <p className="font-bold text-[#F6EEDC]">원형 말 (○)</p>
                  <p className="text-[#9CA3AF]">
                    제자리(0칸), 상하좌우 1칸, 또는 1칸 이동 후{' '}
                    <span className="text-[#F6EEDC]">90° 꺾어 1칸(총 2칸)</span>
                    . 직선 2칸 이동 불가.
                  </p>
                </div>
              </div>

              <div className="border-t border-[#283044] pt-2.5">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 shrink-0">
                    <PieceToken owner={activeTurnOwner} shape="square" compact />
                  </div>
                  <div className="min-w-0 font-sans text-xs leading-relaxed">
                    <p className="font-bold text-[#F6EEDC]">사각 말 (□)</p>
                    <p className="text-[#9CA3AF]">
                      제자리(0칸), 또는 상하좌우{' '}
                      <span className="text-[#F6EEDC]">직선 1~2칸</span> 이동.
                      벽·다른 말 통과 불가.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 참가자 구분 및 승리 조건 */}
          <div
            className="border border-[#283044] bg-[#0E111A] px-4 py-3 font-sans text-xs text-[#9CA3AF]"
            style={{ boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.1)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-kr-display font-bold text-[#EAC46D]">
                <img
                  src={`${BASE_URL}piece-gold-3d.webp`}
                  alt=""
                  aria-hidden="true"
                  className="h-4 w-4 object-contain"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
                ● {players.player1.name}
              </span>
              <span className="inline-flex items-center gap-1.5 font-kr-display font-bold text-[#93B5D6]">
                <img
                  src={`${BASE_URL}piece-blue-3d.webp`}
                  alt=""
                  aria-hidden="true"
                  className="h-4 w-4 object-contain"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
                ◆ {players.player2.name}
              </span>
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-[#7B8499]">
              두 참가자의 말이 벽으로 완전히 분리되는 즉시 게임이 종료되며,
              자신의 말이 속한 영토 칸 수 합계로 승패를 가립니다.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}