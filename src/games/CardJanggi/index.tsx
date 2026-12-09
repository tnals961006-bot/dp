import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowRight,
  Crown,
  Layers,
  SkipForward,
} from 'lucide-react';
import { BorderBeamCard } from '../../components/common/BorderBeamCard';
import { CountUpNumber } from '../../components/common/CountUpNumber';
import { HoldToPeekBox } from '../../components/common/HoldToPeekBox';
import type { GameModuleProps, PlayerId, PlayerProfile } from '../types';
import { fireConfetti } from '../../utils/confetti';
import { vibrateTurnArrival } from '../../utils/haptics';
import { getOpponentId } from '../../utils/tournament';
import {
  ANIMAL_CARDS,
  createInitialPieces,
  executeMove,
  getFirstPlayerForRound,
  getMovablePieceIds,
  getPieceAt,
  getValidMovesForPiece,
} from './logic';
import type {
  AnimalCardId,
  CardJanggiPhase,
  JanggiPiece,
  MatchMode,
  RoundWinReason,
} from './types';
import { MovementDiagram } from './AnimalCardView';
import { MatchOptionsScreen, QueueSetupScreen } from './QueueSetupPhase';
import { JanggiBoard } from './JanggiBoard';

interface RoundOutcome {
  winnerId: PlayerId;
  winReason: RoundWinReason;
  winningCard: AnimalCardId;
}

interface PlayerCycleStripProps {
  player: PlayerProfile;
  isActiveTurn: boolean;
  activeCard: AnimalCardId | null;
  remainingHiddenCount: number;
  usedCards: readonly AnimalCardId[];
  wins: number;
  targetWins: number;
}

function PlayerCycleStrip({
  player,
  isActiveTurn,
  activeCard,
  remainingHiddenCount,
  usedCards,
  wins,
  targetWins,
}: PlayerCycleStripProps) {
  const isP1 = player.id === 'player1';
  const accent = isP1 ? '#D4A84B' : '#93B5D6';
  const symbol = isP1 ? 'P1 ●' : 'P2 ◆';

  return (
    <BorderBeamCard
      active={isActiveTurn}
      variant={isP1 ? 'gold' : 'steel'}
      innerClassName="flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5"
    >
      {/* Left: Player Name + Series Wins + Hidden Queue Count */}
      <div data-player-strip={player.id} className="flex items-center gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold sm:text-base" style={{ color: accent }}>
              {symbol} {player.name}
            </span>
            {targetWins > 1 && (
              <span className="font-mono text-xs font-semibold tabular-nums text-[#B4BCCF]">
                <CountUpNumber value={wins} /> / {targetWins}승
              </span>
            )}
            {isActiveTurn && (
              <span
                className="text-[11px] font-bold"
                style={{ color: accent }}
              >
                · 차례
              </span>
            )}
          </div>

          <div className="mt-1 flex items-center gap-2 text-[11px] text-[#8B93A7]">
            <span className="inline-flex items-center gap-1 font-mono tabular-nums">
              <Layers className="h-3 w-3 shrink-0" aria-hidden="true" />
              남은 뒷면 <CountUpNumber value={remainingHiddenCount} suffix="장" />
            </span>
            <span className="flex items-center gap-0.5" aria-hidden="true">
              {Array.from({ length: 5 }).map((_, i) => (
                <span
                  key={i}
                  className="inline-block h-3 w-2 border"
                  style={{
                    borderColor:
                      i < remainingHiddenCount ? accent : '#283044',
                    backgroundColor:
                      i < remainingHiddenCount
                        ? isP1
                          ? 'rgba(212, 168, 75, 0.35)'
                          : 'rgba(107, 140, 174, 0.35)'
                        : 'transparent',
                  }}
                />
              ))}
            </span>
          </div>
        </div>
      </div>

      {/* Right: Used Cards in Current Cycle + Current Revealed Card */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="text-right">
          <p className="text-[10px] text-[#6B7280]">이번 사이클 사용 카드</p>
          <div className="mt-0.5 flex flex-wrap justify-end gap-1">
            {usedCards.length === 0 ? (
              <span className="text-[11px] text-[#6B7280]">없음</span>
            ) : (
              usedCards.map((cid, idx) => (
                <span
                  key={`${cid}-${idx}`}
                  className="border border-[#283044] bg-[#0B0D14] px-1.5 py-0.5 text-[10px] font-semibold text-[#B4BCCF]"
                >
                  {ANIMAL_CARDS[cid].name}
                </span>
              ))
            )}
          </div>
        </div>

        {/* Active Revealed Card Mini Box */}
        {isActiveTurn && activeCard ? (
          <div
            data-active-card={activeCard}
            className="flex items-center gap-2 border bg-[#0B0D14] px-2.5 py-1.5"
            style={{ borderColor: accent }}
          >
            <MovementDiagram
              cardId={activeCard}
              accentHex={accent}
              size="xs"
            />
            <div className="leading-tight">
              <p className="text-[10px] font-semibold text-[#8B93A7]">
                공개 카드
              </p>
              <p className="text-xs font-bold text-[#F3F4F6]">
                {ANIMAL_CARDS[activeCard].name}
              </p>
            </div>
          </div>
        ) : (
          <div className="border border-dashed border-[#283044] bg-[#0B0D14]/60 px-2.5 py-2 text-[11px] text-[#6B7280]">
            공개 대기
          </div>
        )}
      </div>
    </BorderBeamCard>
  );
}

export function CardJanggiGame({
  players,
  sound,
  onGameEnd,
  onRequestCurtain,
}: GameModuleProps) {
  const [phase, setPhase] = useState<CardJanggiPhase>('options');
  const [mode, setMode] = useState<MatchMode>('bo3');
  const [roundNumber, setRoundNumber] = useState<number>(1);
  const [roundWins, setRoundWins] = useState<Record<PlayerId, number>>({
    player1: 0,
    player2: 0,
  });
  const [pieces, setPieces] = useState<JanggiPiece[]>(() =>
    createInitialPieces()
  );
  const [lastMove, setLastMove] = useState<{
    owner: PlayerId;
    from: { r: number; c: number };
    to: { r: number; c: number };
    captured: boolean;
  } | null>(null);
  const [queues, setQueues] = useState<Record<PlayerId, AnimalCardId[]>>({
    player1: [],
    player2: [],
  });
  const [usedCards, setUsedCards] = useState<Record<PlayerId, AnimalCardId[]>>({
    player1: [],
    player2: [],
  });
  const [turnPlayer, setTurnPlayer] = useState<PlayerId>('player1');
  const [activeCard, setActiveCard] = useState<AnimalCardId | null>(null);
  const [selectedPieceId, setSelectedPieceId] = useState<string | null>(null);
  const [roundOutcome, setRoundOutcome] = useState<RoundOutcome | null>(null);
  const [setupKey, setSetupKey] = useState<number>(0);

  const targetWins = mode === 'bo3' ? 2 : 1;
  const firstPlayerOfRound = getFirstPlayerForRound(roundNumber);
  const secondPlayerOfRound = getOpponentId(firstPlayerOfRound);

  useEffect(() => {
    if (phase === 'playing') {
      vibrateTurnArrival();
    }
  }, [phase, turnPlayer]);

  const startRound = useCallback(
    (nextRoundNum: number) => {
      const firstPlayer = getFirstPlayerForRound(nextRoundNum);
      setRoundNumber(nextRoundNum);
      setPieces(createInitialPieces());
      setLastMove(null);
      setQueues({ player1: [], player2: [] });
      setUsedCards({ player1: [], player2: [] });
      setTurnPlayer(firstPlayer);
      setActiveCard(null);
      setSelectedPieceId(null);
      setRoundOutcome(null);
      setSetupKey((k) => k + 1);
      setPhase('setup-first');
      sound.playCurtain();
      onRequestCurtain(
        firstPlayer,
        `${nextRoundNum}라운드 선공 ${players[firstPlayer].name}의 행마 카드 5장 비밀 배치입니다.`
      );
    },
    [onRequestCurtain, players, sound]
  );

  const handleStartMatch = useCallback(() => {
    setRoundWins({ player1: 0, player2: 0 });
    startRound(1);
  }, [startRound]);

  const handleFirstQueueConfirmed = useCallback(
    (queue: AnimalCardId[]) => {
      setQueues((prev) => ({ ...prev, [firstPlayerOfRound]: queue }));
      setSetupKey((k) => k + 1);
      setPhase('setup-second');
      sound.playCurtain();
      onRequestCurtain(
        secondPlayerOfRound,
        `${roundNumber}라운드 후공 ${players[secondPlayerOfRound].name}의 카드 4장 선택 비밀 배치입니다.`
      );
    },
    [
      firstPlayerOfRound,
      onRequestCurtain,
      players,
      roundNumber,
      secondPlayerOfRound,
      sound,
    ]
  );

  const handleSecondQueueConfirmed = useCallback(
    (secondQueue: AnimalCardId[]) => {
      const firstQueue = queues[firstPlayerOfRound];
      const [firstRevealed, ...firstRemaining] = firstQueue;

      setQueues({
        [firstPlayerOfRound]: firstRemaining,
        [secondPlayerOfRound]: secondQueue,
      } as Record<PlayerId, AnimalCardId[]>);
      setUsedCards({ player1: [], player2: [] });
      setTurnPlayer(firstPlayerOfRound);
      setActiveCard(firstRevealed);
      setSelectedPieceId(null);
      setPhase('playing');
      sound.cardFlip();
    },
    [firstPlayerOfRound, queues, secondPlayerOfRound, sound]
  );

  const handleRefillQueueConfirmed = useCallback(
    (newQueue: AnimalCardId[]) => {
      const [revealed, ...rest] = newQueue;
      setQueues((prev) => ({ ...prev, [turnPlayer]: rest }));
      setUsedCards((prev) => ({ ...prev, [turnPlayer]: [] }));
      setActiveCard(revealed);
      setSelectedPieceId(null);
      setPhase('playing');
      sound.cardFlip();
    },
    [sound, turnPlayer]
  );

  const advanceToNextTurn = useCallback(
    (
      nextPlayer: PlayerId,
      latestQueues: Record<PlayerId, AnimalCardId[]>
    ) => {
      const nextQueue = latestQueues[nextPlayer];
      if (nextQueue.length === 0) {
        // Queue exhausted -> PrivacyCurtain + 5-card secret refill
        setTurnPlayer(nextPlayer);
        setActiveCard(null);
        setSelectedPieceId(null);
        setSetupKey((k) => k + 1);
        setPhase('refill-setup');
        sound.playCurtain();
        onRequestCurtain(
          nextPlayer,
          `${players[nextPlayer].name}의 예약 카드가 모두 소진되었습니다. 5장 전체를 새로운 순서로 비밀 재배치하세요.`
        );
        return;
      }

      const [nextRevealed, ...remaining] = nextQueue;
      setQueues({
        ...latestQueues,
        [nextPlayer]: remaining,
      });
      setTurnPlayer(nextPlayer);
      setActiveCard(nextRevealed);
      setSelectedPieceId(null);
      setPhase('playing');
      sound.cardFlip();
    },
    [onRequestCurtain, players, sound]
  );

  const movablePieceIds = useMemo(() => {
    if (phase !== 'playing' || !activeCard) return [];
    return getMovablePieceIds(turnPlayer, activeCard, pieces);
  }, [activeCard, phase, pieces, turnPlayer]);

  const selectedPiece = useMemo(
    () => pieces.find((p) => p.id === selectedPieceId) ?? null,
    [pieces, selectedPieceId]
  );

  const validMoves = useMemo(() => {
    if (phase !== 'playing' || !activeCard || !selectedPiece) return [];
    return getValidMovesForPiece(selectedPiece, activeCard, pieces);
  }, [activeCard, phase, pieces, selectedPiece]);

  const handleCellClick = useCallback(
    (r: number, c: number) => {
      if (phase !== 'playing' || !activeCard) return;

      // If destination of currently selected piece is clicked -> execute move
      if (
        selectedPiece &&
        validMoves.some((m) => m.r === r && m.c === c)
      ) {
        const res = executeMove(pieces, selectedPiece.id, r, c);
        const nextUsed = {
          ...usedCards,
          [turnPlayer]: [...usedCards[turnPlayer], activeCard],
        };
        setPieces(res.nextPieces);
        setLastMove({
          owner: turnPlayer,
          from: { r: selectedPiece.r, c: selectedPiece.c },
          to: { r, c },
          captured: res.capturedPiece !== null,
        });
        setUsedCards(nextUsed);
        setSelectedPieceId(null);

        if (res.roundWinner && res.winReason) {
          const nextWinnerCount = roundWins[res.roundWinner] + 1;
          const clinched = nextWinnerCount >= targetWins;
          setRoundWins((prev) => ({
            ...prev,
            [res.roundWinner!]: prev[res.roundWinner!] + 1,
          }));
          setRoundOutcome({
            winnerId: res.roundWinner,
            winReason: res.winReason,
            winningCard: activeCard,
          });
          setActiveCard(null);
          setPhase('round-over');
          fireConfetti(res.roundWinner === 'player1' ? 'p1' : 'p2', clinched);
          if (clinched) {
            sound.gameVictory();
          } else {
            sound.roundWin();
          }
          return;
        }

        if (res.capturedPiece) {
          sound.playPiece();
        } else {
          sound.playClick();
        }

        advanceToNextTurn(getOpponentId(turnPlayer), queues);
        return;
      }

      // Otherwise check if user tapped one of their movable pieces to select / switch
      const clickedPiece = getPieceAt(pieces, r, c);
      if (
        clickedPiece &&
        clickedPiece.owner === turnPlayer &&
        movablePieceIds.includes(clickedPiece.id)
      ) {
        sound.playClick();
        setSelectedPieceId((prev) =>
          prev === clickedPiece.id ? null : clickedPiece.id
        );
      }
    },
    [
      activeCard,
      advanceToNextTurn,
      movablePieceIds,
      phase,
      pieces,
      queues,
      roundWins,
      selectedPiece,
      sound,
      targetWins,
      turnPlayer,
      usedCards,
      validMoves,
    ]
  );

  const handlePassNoMoves = useCallback(() => {
    if (phase !== 'playing' || !activeCard || movablePieceIds.length > 0) return;
    sound.playLose();
    setUsedCards((prev) => ({
      ...prev,
      [turnPlayer]: [...prev[turnPlayer], activeCard],
    }));
    advanceToNextTurn(getOpponentId(turnPlayer), queues);
  }, [
    activeCard,
    advanceToNextTurn,
    movablePieceIds.length,
    phase,
    queues,
    sound,
    turnPlayer,
  ]);

  const handleConfirmMatchEnd = useCallback(() => {
    if (!roundOutcome) return;
    const winnerId = roundOutcome.winnerId;
    const loserId = getOpponentId(winnerId);
    const reasonText =
      roundOutcome.winReason === 'capture-king'
        ? '상대 큰 말(王) 포획 승리'
        : '상대 본진(王) 입성 승리';

    setPhase('finished');
    onGameEnd({
      winnerId,
      loserId,
      scoreSummary:
        mode === 'bo3'
          ? `${roundWins.player1}승 vs ${roundWins.player2}승`
          : '단판 승부',
      reason:
        mode === 'bo3'
          ? `${roundNumber}라운드 ${reasonText}`
          : reasonText,
    });
  }, [mode, onGameEnd, roundNumber, roundOutcome, roundWins.player1, roundWins.player2]);

  if (phase === 'options') {
    return (
      <MatchOptionsScreen
        players={players}
        mode={mode}
        sound={sound}
        onSelectMode={setMode}
        onStartMatch={handleStartMatch}
      />
    );
  }

  if (phase === 'setup-first') {
    return (
      <QueueSetupScreen
        key={`first-${setupKey}`}
        player={players[firstPlayerOfRound]}
        requiredCount={5}
        isRefill={false}
        roundNumber={roundNumber}
        sound={sound}
        onConfirmQueue={handleFirstQueueConfirmed}
      />
    );
  }

  if (phase === 'setup-second') {
    return (
      <QueueSetupScreen
        key={`second-${setupKey}`}
        player={players[secondPlayerOfRound]}
        requiredCount={4}
        isRefill={false}
        roundNumber={roundNumber}
        sound={sound}
        onConfirmQueue={handleSecondQueueConfirmed}
      />
    );
  }

  if (phase === 'refill-setup') {
    return (
      <QueueSetupScreen
        key={`refill-${setupKey}`}
        player={players[turnPlayer]}
        requiredCount={5}
        isRefill
        roundNumber={roundNumber}
        sound={sound}
        onConfirmQueue={handleRefillQueueConfirmed}
      />
    );
  }

  // PLAYING / ROUND-OVER / FINISHED BOARD VIEW
  const turnAccent = turnPlayer === 'player1' ? '#D4A84B' : '#93B5D6';
  const turnSymbol = turnPlayer === 'player1' ? 'P1 ●' : 'P2 ◆';
  const hasNoLegalMoves =
    phase === 'playing' && activeCard !== null && movablePieceIds.length === 0;
  const isMatchClinched =
    roundOutcome !== null && roundWins[roundOutcome.winnerId] >= targetWins;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-3">
      {/* Main Split: Board + Top/Bottom Player Strips on Left, Active Card & Round Verdict Panel on Right */}
      <div className="flex flex-1 flex-col items-center gap-4 lg:flex-row lg:items-start lg:justify-center lg:gap-6">
        {/* Board Column with P2 Top Strip & P1 Bottom Strip */}
        <div className="flex w-full max-w-[440px] flex-col gap-2.5">
          <PlayerCycleStrip
            player={players.player2}
            isActiveTurn={phase === 'playing' && turnPlayer === 'player2'}
            activeCard={turnPlayer === 'player2' ? activeCard : null}
            remainingHiddenCount={queues.player2.length}
            usedCards={usedCards.player2}
            wins={roundWins.player2}
            targetWins={targetWins}
          />

          <JanggiBoard
            players={players}
            pieces={pieces}
            turnPlayer={turnPlayer}
            movablePieceIds={movablePieceIds}
            selectedPieceId={selectedPieceId}
            validMoves={validMoves}
            interactive={phase === 'playing' && !hasNoLegalMoves}
            onCellClick={handleCellClick}
            lastMove={lastMove}
          />

          <PlayerCycleStrip
            player={players.player1}
            isActiveTurn={phase === 'playing' && turnPlayer === 'player1'}
            activeCard={turnPlayer === 'player1' ? activeCard : null}
            remainingHiddenCount={queues.player1.length}
            usedCards={usedCards.player1}
            wins={roundWins.player1}
            targetWins={targetWins}
          />
        </div>

        {/* Right Side Tactical Panel: Active Revealed Card Detail / No-Move Pass / Round Over Verdict */}
        <aside className="flex w-full max-w-[440px] flex-col gap-3 lg:w-[320px] lg:shrink-0">
          {/* Round Score & Turn Header */}
          <div className="border border-[#283044] bg-[#141824] p-4">
            <div className="flex items-center justify-between text-xs text-[#8B93A7]">
              <span className="font-mono font-semibold text-[#D4A84B]">
                {mode === 'bo3'
                  ? `ROUND ${roundNumber} · 3판 2선승`
                  : '단판 승부'}
              </span>
              <span className="font-mono tabular-nums">
                선공: {firstPlayerOfRound === 'player1' ? 'P1 ●' : 'P2 ◆'}{' '}
                {players[firstPlayerOfRound].name}
              </span>
            </div>

            {mode === 'bo3' && (
              <div className="mt-2.5 grid grid-cols-2 gap-2 text-center font-mono text-xs tabular-nums">
                <div className="border border-[#D4A84B]/35 bg-[#0B0D14] py-2">
                  <span className="text-[#D4A84B]">
                    P1 ● {players.player1.name}
                  </span>{' '}
                  <strong className="text-lg text-[#F3F4F6]">
                    <CountUpNumber value={roundWins.player1} suffix="승" />
                  </strong>
                </div>
                <div className="border border-[#6B8CAE]/40 bg-[#0B0D14] py-2">
                  <span className="text-[#93B5D6]">
                    P2 ◆ {players.player2.name}
                  </span>{' '}
                  <strong className="text-lg text-[#F3F4F6]">
                    <CountUpNumber value={roundWins.player2} suffix="승" />
                  </strong>
                </div>
              </div>
            )}
          </div>

          {/* Active Card Spotlight OR Round-Over Verdict */}
          {phase === 'round-over' && roundOutcome ? (
            <BorderBeamCard
              active
              variant={roundOutcome.winnerId === 'player1' ? 'gold' : 'steel'}
              innerClassName="p-5 text-center"
            >
              <div data-testid="round-over-panel">
                <div
                  className="mx-auto flex h-12 w-12 items-center justify-center border bg-[#0B0D14]"
                  style={{
                    borderColor:
                      roundOutcome.winnerId === 'player1'
                        ? '#D4A84B'
                        : '#93B5D6',
                  }}
                >
                  <Crown
                    className="h-6 w-6"
                    style={{
                      color:
                        roundOutcome.winnerId === 'player1'
                          ? '#D4A84B'
                          : '#93B5D6',
                    }}
                    aria-hidden="true"
                  />
                </div>

                <p className="mt-3 font-display text-xs tracking-[0.22em] text-[#8B93A7]">
                  {isMatchClinched
                    ? 'MATCH VICTORY'
                    : `ROUND ${roundNumber} CLEAR`}
                </p>

                <h3 className="mt-1.5 text-2xl font-bold text-[#F3F4F6]">
                  <span
                    style={{
                      color:
                        roundOutcome.winnerId === 'player1'
                          ? '#D4A84B'
                          : '#93B5D6',
                    }}
                  >
                    {roundOutcome.winnerId === 'player1' ? 'P1 ● ' : 'P2 ◆ '}
                    {players[roundOutcome.winnerId].name}
                  </span>{' '}
                  라운드 승리!
                </h3>

                <p className="mt-1.5 text-xs leading-relaxed text-[#B4BCCF]">
                  [{ANIMAL_CARDS[roundOutcome.winningCard].name}] 카드로{' '}
                  {roundOutcome.winReason === 'capture-king'
                    ? '상대의 큰 말(王)을 포획했습니다!'
                    : '상대 큰 말의 본진(王)에 입성했습니다!'}
                </p>

                <div className="mt-5">
                  {isMatchClinched ? (
                    <button
                      type="button"
                      onClick={handleConfirmMatchEnd}
                      className="inline-flex min-h-[56px] w-full items-center justify-center gap-2 bg-[#D4A84B] px-5 py-3 text-sm font-bold text-[#0B0D14] transition-colors hover:bg-[#E5C158] whitespace-nowrap"
                    >
                      <span>최종 결과 보기</span>
                      <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => startRound(roundNumber + 1)}
                      className="inline-flex min-h-[56px] w-full items-center justify-center gap-2 bg-[#D4A84B] px-5 py-3 text-sm font-bold text-[#0B0D14] transition-colors hover:bg-[#E5C158] whitespace-nowrap"
                    >
                      <span>다음 라운드 시작 ({roundNumber + 1}R)</span>
                      <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            </BorderBeamCard>
          ) : (
            activeCard && (
              <div className="space-y-3">
                <BorderBeamCard
                  active
                  variant={turnPlayer === 'player1' ? 'gold' : 'steel'}
                  innerClassName="p-4"
                >
                  <p className="text-xs font-semibold text-[#8B93A7]">
                    현재 차례 · 공개된 행마 카드
                  </p>
                  <p
                    className="mt-0.5 text-lg font-bold"
                    style={{ color: turnAccent }}
                  >
                    {turnSymbol} {players[turnPlayer].name}
                  </p>

                  {/* 3D Flip Reveal for Newly Drawn Active Card */}
                  <div style={{ perspective: '1000px' }} className="mt-3">
                    <motion.div
                      key={`${turnPlayer}-${activeCard}-${usedCards[turnPlayer].length}`}
                      initial={{ rotateY: 90, opacity: 0 }}
                      animate={{ rotateY: 0, opacity: 1 }}
                      transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
                      style={{ transformStyle: 'preserve-3d' }}
                      className="flex items-center gap-3.5 border border-[#283044] bg-[#0B0D14] p-3"
                    >
                      <MovementDiagram
                        cardId={activeCard}
                        accentHex={turnAccent}
                        size="md"
                      />
                      <div className="min-w-0">
                        <p className="text-xl font-bold text-[#F3F4F6]">
                          {ANIMAL_CARDS[activeCard].name}
                        </p>
                        <p className="mt-0.5 text-xs leading-relaxed text-[#B4BCCF]">
                          {ANIMAL_CARDS[activeCard].summary}
                        </p>
                        {ANIMAL_CARDS[activeCard].canJump && (
                          <p className="mt-1 text-[11px] font-semibold text-[#2ECC71]">
                            중간 말 점프 가능
                          </p>
                        )}
                      </div>
                    </motion.div>
                  </div>

                  {hasNoLegalMoves ? (
                    <div className="mt-3 space-y-2.5">
                      <div
                        role="alert"
                        className="flex items-center gap-2 border border-[#C0392B] bg-[#C0392B]/15 px-3 py-2 text-xs font-semibold text-[#FCA5A5]"
                      >
                        <AlertCircle className="h-4 w-4 shrink-0 text-[#EF4444]" />
                        <span>이동할 수 있는 말이 없습니다</span>
                      </div>
                      <button
                        type="button"
                        onClick={handlePassNoMoves}
                        className="inline-flex min-h-[56px] w-full items-center justify-center gap-2 bg-[#C0392B] px-4 py-2 text-sm font-bold text-[#F3F4F6] transition-colors hover:bg-[#D44637] whitespace-nowrap"
                      >
                        <SkipForward className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>카드 소모 후 턴 넘기기</span>
                      </button>
                    </div>
                  ) : (
                    <p className="mt-3 text-xs leading-relaxed text-[#8B93A7]">
                      {selectedPiece
                        ? '보드에 강조된 칸을 눌러 이동하거나, 다른 강조된 말을 눌러 변경하세요.'
                        : '강조된 내 말 중 1개를 클릭해 이동할 위치를 선택하세요.'}
                    </p>
                  )}
                </BorderBeamCard>

                {/* Private Hidden Card Queue Peek (Blurred unless held) */}
                <HoldToPeekBox
                  label={`${turnSymbol} 내 남은 비밀 카드 순서`}
                  hint="꾹 눌러서 확인"
                  accentColor={turnAccent}
                >
                  {queues[turnPlayer].length === 0 ? (
                    <p className="py-2 text-center text-xs text-[#8B93A7]">
                      남은 예약 카드 없음 · 다음 내 차례에 5장 새로 배치
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {queues[turnPlayer].map((cid, idx) => (
                        <div
                          key={`${cid}-${idx}`}
                          className="flex items-center gap-1.5 border border-[#283044] bg-[#141824] px-2 py-1 text-xs"
                        >
                          <span
                            className="font-mono text-[10px] font-bold tabular-nums"
                            style={{ color: turnAccent }}
                          >
                            {idx + 1}
                          </span>
                          <span className="font-semibold text-[#F3F4F6]">
                            {ANIMAL_CARDS[cid].name}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </HoldToPeekBox>
              </div>
            )
          )}

          {/* Win Condition Quick Guide */}
          <div className="border border-[#283044] bg-[#141824] px-4 py-3 text-xs leading-relaxed text-[#8B93A7]">
            <p className="font-semibold text-[#F3F4F6]">라운드 승리 조건</p>
            <p className="mt-1">
              1) 상대의 <strong className="text-[#F3F4F6]">큰 말(王)</strong>을
              포획하거나,
              <br />
              2) 내 <strong className="text-[#F3F4F6]">큰 말(王)</strong>이 상대
              본진(<span className="text-[#D4A84B]">P1 ●→1행3열</span> ·{' '}
              <span className="text-[#93B5D6]">P2 ◆→6행3열</span>)에 도달하면 즉시
              승리합니다.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
