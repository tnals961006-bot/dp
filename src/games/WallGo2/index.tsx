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

        // If a piece is already selected and clicked cell is a valid move destination (including 0-step stay)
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

        // Otherwise check if user clicked one of their own pieces to select / switch selection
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

      // Run BFS territory analysis immediately after every wall placement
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

      // Advance to opponent turn (with softlock fallback guard)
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
        // Only opponent had no moves; keep turn on current player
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
    activeTurnOwner === 'player1' ? '#D4A84B' : '#93B5D6';
  const activeSymbol = activeTurnOwner === 'player1' ? 'P1 ●' : 'P2 ◆';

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
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4">
      {/* Top Turn & Step Status Bar */}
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
                  winnerPlayerId === 'player2' ? '#93B5D6' : '#D4A84B',
              }}
              aria-hidden="true"
            />
            <div>
              <p className="text-xs text-[#8B93A7]">영토 분리 완료 · 최종 계산</p>
              <p className="text-base font-bold text-[#F3F4F6] sm:text-xl">
                {isDrawResult ? (
                  '양측 동일 영토 무승부!'
                ) : (
                  <>
                    <span
                      style={{
                        color:
                          winnerPlayerId === 'player1'
                            ? '#D4A84B'
                            : '#93B5D6',
                      }}
                    >
                      {winnerPlayerId === 'player1' ? 'P1 ● ' : 'P2 ◆ '}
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
              style={{ borderColor: activeAccent }}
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
              <div className="flex items-center gap-2 text-xs text-[#8B93A7]">
                <span>
                  {phase === 'placement'
                    ? `초기 사각 말 배치 (${placementStep + 1} / 4)`
                    : '현재 차례'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  설치된 벽 <CountUpNumber value={wallCount} />
                </span>
              </div>
              <p
                className="text-base font-bold sm:text-xl"
                style={{ color: activeAccent }}
              >
                {activeSymbol} {players[activeTurnOwner].name}
              </p>
            </div>
          </div>
        )}

        {/* Phase Step Progression (1. 말 선택 -> 2. 이동 -> 3. 벽 설치) or Placement Order */}
        {phase === 'placement' ? (
          <div
            aria-label="사각 말 배치 순서"
            className="flex items-center gap-1.5 text-xs"
          >
            {SQUARE_PLACEMENT_ORDER.map((pid, idx) => {
              const isDone = idx < placementStep;
              const isCurrent = idx === placementStep;
              const color = pid === 'player1' ? '#D4A84B' : '#93B5D6';
              return (
                <div
                  key={`${pid}-${idx}`}
                  className={`flex items-center gap-1 border px-2 py-1 font-mono text-[11px] font-bold transition-colors ${
                    isCurrent
                      ? 'bg-[#0B0D14]'
                      : isDone
                        ? 'border-[#283044] bg-[#0B0D14]/40 text-[#6B7280] line-through'
                        : 'border-[#283044] bg-[#0B0D14]/60 text-[#8B93A7]'
                  }`}
                  style={{
                    borderColor: isCurrent ? color : undefined,
                    color: isCurrent ? color : undefined,
                  }}
                >
                  <span>{pid === 'player1' ? 'P1 ●' : 'P2 ◆'}</span>
                  <span>□</span>
                </div>
              );
            })}
          </div>
        ) : !isRevealing ? (
          <ol
            aria-label="턴 진행 단계"
            className="flex items-center gap-1.5 text-xs font-semibold"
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
                        ? 'border-[#2ECC71]/40 bg-[#2ECC71]/10 text-[#6EE7A0]'
                        : 'border-[#283044] bg-[#0B0D14]/50 text-[#6B7280]'
                  }`}
                  style={{
                    borderColor: isActive ? activeAccent : undefined,
                    color: isActive ? activeAccent : undefined,
                  }}
                >
                  {label}
                </li>
              );
            })}
          </ol>
        ) : (
          <div className="flex items-center gap-4 font-mono text-base font-bold tabular-nums sm:text-xl">
            <span className="text-[#D4A84B]">
              P1 ● <CountUpNumber value={territoryAnalysis?.p1Score ?? 0} suffix="칸" />
            </span>
            <span className="text-[#6B7280]">:</span>
            <span className="text-[#93B5D6]">
              P2 ◆ <CountUpNumber value={territoryAnalysis?.p2Score ?? 0} suffix="칸" />
            </span>
          </div>
        )}
      </BorderBeamCard>

      {/* Main Split: 7x7 Board + Side Tactical Guide & Controls */}
      <div className="flex flex-1 flex-col items-center gap-4 lg:flex-row lg:items-start lg:justify-center lg:gap-6">
        {/* Board Column */}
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

        {/* Right Side / Bottom Tactical Panel */}
        <aside className="flex w-full max-w-[470px] flex-col gap-3 sm:max-w-[520px] lg:w-[310px] lg:shrink-0">
          {/* Active Instruction & Contextual Action Card */}
          <div className="border border-[#2A2F3D] bg-[#161922] p-4">
            {phase === 'placement' && (
              <div>
                <p className="text-xs font-semibold text-[#8B93A7]">
                  초기 배치 진행 중
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-[#F3F4F6]">
                  <span className="font-bold" style={{ color: activeAccent }}>
                    {players[activeTurnOwner].name}
                  </span>
                  의{' '}
                  <strong className="text-[#F3F4F6]">사각 말(□)</strong>을 놓을
                  빈 칸을 보드에서 클릭하세요.
                </p>
                <p className="mt-2 text-xs text-[#8B93A7]">
                  원형 말(○) 2개는 대각선에 고정 배치되어 있으며, 사각 말 배치
                  순서는 P1 → P2 → P2 → P1입니다.
                </p>
              </div>
            )}

            {phase === 'select-piece' && (
              <div>
                <p className="text-xs font-semibold text-[#8B93A7]">
                  {selectedPiece ? '2단계 · 이동 목적지 선택' : '1단계 · 움직일 말 선택'}
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-[#F3F4F6]">
                  {selectedPiece ? (
                    <>
                      강조된 칸으로 이동하거나, 현재 말의{' '}
                      <strong className="text-[#F3F4F6]">[제자리]</strong>를 다시
                      눌러 이동 없이 벽만 세울 수 있습니다.
                    </>
                  ) : (
                    <>
                      <span className="font-bold" style={{ color: activeAccent }}>
                        {players[turnPlayer].name}
                      </span>
                      의 말 4개 중 1개를 클릭해 이동 가능 범위를 확인하세요.
                    </>
                  )}
                </p>

                {blockedPieceNotice && (
                  <div
                    role="alert"
                    className="mt-3 flex items-start gap-2 border border-[#C0392B] bg-[#C0392B]/15 px-3 py-2 text-xs text-[#FCA5A5]"
                  >
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#EF4444]" />
                    <span>{blockedPieceNotice}</span>
                  </div>
                )}
              </div>
            )}

            {phase === 'place-wall' && (
              <div>
                <p className="text-xs font-semibold text-[#2ECC71]">
                  3단계 · 인접한 변에 벽 설치
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-[#F3F4F6]">
                  방금 움직인 말의 상·하·좌·우에 빛나는 점선 변 중 1곳을 클릭해{' '}
                  <span className="font-bold" style={{ color: activeAccent }}>
                    {players[turnPlayer].name}의 벽
                  </span>
                  을 세우세요.
                </p>

                <button
                  type="button"
                  onClick={handleUndoMove}
                  className="mt-4 inline-flex min-h-[56px] w-full items-center justify-center gap-2 border border-[#283044] bg-[#0B0D14] px-4 py-2 text-sm font-bold text-[#F3F4F6] transition-colors hover:border-[#D4A84B] hover:text-[#D4A84B] whitespace-nowrap"
                >
                  <Undo2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>이동 취소</span>
                </button>
              </div>
            )}

            {isRevealing && territoryAnalysis && (
              <div>
                <p className="text-xs font-semibold text-[#2ECC71]">
                  영토 분리 완료 · 최종 영역 집계
                </p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <div className="border border-[#D4A84B]/45 bg-[#D4A84B]/10 p-3 text-center">
                    <p className="truncate text-xs font-semibold text-[#D4A84B]">
                      P1 ● {players.player1.name}
                    </p>
                    <p className="mt-1 font-mono text-3xl font-bold tabular-nums text-[#F3F4F6]">
                      <CountUpNumber value={territoryAnalysis.p1Score} />
                      <span className="ml-0.5 text-xs font-normal text-[#B4BCCF]">
                        칸
                      </span>
                    </p>
                  </div>
                  <div className="border border-[#6B8CAE]/50 bg-[#6B8CAE]/12 p-3 text-center">
                    <p className="truncate text-xs font-semibold text-[#93B5D6]">
                      P2 ◆ {players.player2.name}
                    </p>
                    <p className="mt-1 font-mono text-3xl font-bold tabular-nums text-[#F3F4F6]">
                      <CountUpNumber value={territoryAnalysis.p2Score} />
                      <span className="ml-0.5 text-xs font-normal text-[#B4BCCF]">
                        칸
                      </span>
                    </p>
                  </div>
                </div>

                {territoryAnalysis.neutralScore > 0 && (
                  <p className="mt-2 text-center font-mono text-xs text-[#8B93A7] tabular-nums">
                    중립 빈 영역:{' '}
                    <CountUpNumber
                      value={territoryAnalysis.neutralScore}
                      suffix="칸"
                    />{' '}
                    (0점)
                  </p>
                )}

                <div className="mt-4">
                  {isDrawResult ? (
                    <button
                      type="button"
                      onClick={handleResetGame}
                      className="inline-flex min-h-[56px] w-full items-center justify-center gap-2 bg-[#D4A84B] px-5 py-3 text-sm font-bold text-[#0B0D14] transition-colors hover:bg-[#E5C158] whitespace-nowrap"
                    >
                      <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>동점 무승부 — 새 판 시작</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleOpenResultModal}
                      className="inline-flex min-h-[56px] w-full items-center justify-center gap-2 bg-[#D4A84B] px-5 py-3 text-sm font-bold text-[#0B0D14] transition-colors hover:bg-[#E5C158] whitespace-nowrap"
                    >
                      <span>최종 결과 보기</span>
                      <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Piece Movement Reference Card */}
          <div className="border border-[#2A2F3D] bg-[#161922] p-4">
            <p className="text-xs font-semibold text-[#8B93A7]">
              말 종류별 이동 범위
            </p>
            <div className="mt-3 space-y-2.5">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 shrink-0">
                  <PieceToken owner={activeTurnOwner} shape="circle" compact />
                </div>
                <div className="min-w-0 text-xs leading-relaxed">
                  <p className="font-bold text-[#F3F4F6]">원형 말 (○)</p>
                  <p className="text-[#8B93A7]">
                    제자리(0칸), 상하좌우 1칸, 또는 1칸 이동 후{' '}
                    <span className="text-[#F3F4F6]">90° 꺾어 1칸(총 2칸)</span>
                    . 직선 2칸 이동 불가.
                  </p>
                </div>
              </div>

              <div className="border-t border-[#2A2F3D] pt-2.5">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 shrink-0">
                    <PieceToken owner={activeTurnOwner} shape="square" compact />
                  </div>
                  <div className="min-w-0 text-xs leading-relaxed">
                    <p className="font-bold text-[#F3F4F6]">사각 말 (□)</p>
                    <p className="text-[#8B93A7]">
                      제자리(0칸), 또는 상하좌우{' '}
                      <span className="text-[#F3F4F6]">직선 1~2칸</span> 이동.
                      벽·다른 말 통과 불가.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Territory Color Legend (always subtle reference, clearest at end) */}
          <div className="border border-[#283044] bg-[#141824] px-4 py-3 text-xs text-[#8B93A7]">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[#D4A84B]">
                <span className="inline-block h-2.5 w-2.5 bg-[#D4A84B]" />
                P1 ● {players.player1.name}
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#93B5D6]">
                <span className="inline-block h-2.5 w-2.5 bg-[#6B8CAE]" />
                P2 ◆ {players.player2.name}
              </span>
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-[#6B7280]">
              두 플레이어의 말이 벽으로 완전히 분리되는 즉시 게임이 종료되며,
              자신의 말이 속한 영토 칸 수 합계로 승패를 가립니다.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
