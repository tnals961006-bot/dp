import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Coins,
  Flag,
  Hand,
  Plus,
  RotateCcw,
  Target,
  Zap,
} from 'lucide-react';
import type { GameModuleProps, PlayerId } from '../types';
import { getOpponentId } from '../../utils/tournament';
import { BorderBeamCard } from '../../components/common/BorderBeamCard';
import { CountdownRing } from '../../components/common/CountdownRing';
import { CountUpNumber } from '../../components/common/CountUpNumber';
import { HoldToPeekBox } from '../../components/common/HoldToPeekBox';
import { fireConfetti } from '../../utils/confetti';
import { vibrateTurnArrival } from '../../utils/haptics';
import {
  ANTE_AMOUNT,
  STARTING_CHIPS,
  TOTAL_ROUNDS,
  createShuffledDeck,
  dealInitialHands,
  evaluateHand,
  getCallAmount,
  getFirstMoverForRound,
  getMaxRaiseAmount,
  isBettingStreetComplete,
  judgeShowdown,
} from './logic';
import type {
  DeckCard,
  HitStayPhase,
  RoundLogEntry,
  ShowdownResult,
} from './types';
import { PlayingCard } from './PlayingCard';
import { DiceStage } from './DiceStage';
import { BettingControls } from './BettingControls';

export function HitStayGame({
  players,
  sound,
  onGameEnd,
  onRequestCurtain,
}: GameModuleProps) {
  const [round, setRound] = useState<number>(1);
  const [phase, setPhase] = useState<HitStayPhase>('dice-roll');
  const [chips, setChips] = useState<Record<PlayerId, number>>({
    player1: STARTING_CHIPS,
    player2: STARTING_CHIPS,
  });
  const [pot, setPot] = useState<number>(0);
  const [carryOverPot, setCarryOverPot] = useState<number>(0);
  const [target, setTarget] = useState<number | null>(null);
  const [deck, setDeck] = useState<DeckCard[]>([]);
  const [hands, setHands] = useState<Record<PlayerId, DeckCard[]>>({
    player1: [],
    player2: [],
  });

  // Betting street state
  const [turnPlayer, setTurnPlayer] = useState<PlayerId>('player1');
  const [streetBets, setStreetBets] = useState<Record<PlayerId, number>>({
    player1: 0,
    player2: 0,
  });
  const [acted, setActed] = useState<Record<PlayerId, boolean>>({
    player1: false,
    player2: false,
  });

  // HIT / STAY phase state
  const [stayed, setStayed] = useState<Record<PlayerId, boolean>>({
    player1: false,
    player2: false,
  });

  // Outcome & History state
  const [showdownResult, setShowdownResult] = useState<ShowdownResult | null>(
    null
  );
  const [showdownCountdown, setShowdownCountdown] = useState<boolean>(false);
  const [showdownFlipped, setShowdownFlipped] = useState<boolean>(false);
  const lastShowdownKeyRef = useRef<string | null>(null);

  const [foldSummary, setFoldSummary] = useState<{
    foldedBy: PlayerId;
    winnerId: PlayerId;
    awardedPot: number;
  } | null>(null);
  const [roundLogs, setRoundLogs] = useState<RoundLogEntry[]>([]);

  const firstMover = getFirstMoverForRound(round);
  const isSuddenDeath = round > TOTAL_ROUNDS;

  // Vibrate on active turn change
  useEffect(() => {
    if (
      phase === 'betting-1' ||
      phase === 'hit-stay' ||
      phase === 'betting-2'
    ) {
      vibrateTurnArrival();
    }
  }, [phase, turnPlayer, round]);

  // Trigger 3-2-1 CountdownRing before Showdown 3D card flip
  useEffect(() => {
    const key = phase === 'showdown' ? `showdown-${round}` : null;
    if (key && lastShowdownKeyRef.current !== key) {
      lastShowdownKeyRef.current = key;
      setShowdownCountdown(true);
      setShowdownFlipped(false);
    } else if (!key) {
      setShowdownCountdown(false);
      setShowdownFlipped(false);
    }
  }, [phase, round]);

  const enterShowdown = useCallback(
    (
      currentHands: Record<PlayerId, DeckCard[]>,
      currentTarget: number,
      currentPot: number,
      currentChips: Record<PlayerId, number>
    ) => {
      const isFinalCandidate =
        round >= TOTAL_ROUNDS ||
        currentChips.player1 === 0 ||
        currentChips.player2 === 0;
      const result = judgeShowdown(
        currentHands.player1,
        currentHands.player2,
        currentTarget,
        currentPot,
        firstMover,
        isFinalCandidate
      );

      setShowdownResult(result);
      setChips({
        player1: currentChips.player1 + result.p1Award,
        player2: currentChips.player2 + result.p2Award,
      });
      setCarryOverPot(result.carryOverNextRound);

      setRoundLogs((prev) => [
        ...prev,
        {
          round,
          target: currentTarget,
          pot: currentPot,
          winnerId: result.winnerId,
          summary: `${result.p1Summary.sum} vs ${result.p2Summary.sum} · ${
            result.winnerId
              ? `${players[result.winnerId].name} +${currentPot}칩`
              : '팟 반분'
          }`,
        },
      ]);

      setPhase('showdown');
    },
    [firstMover, players, round]
  );

  // Step 1: Dice rolled -> collect Ante + deal 3 cards each
  const handleDiceRolled = useCallback(
    (rolledTarget: number) => {
      const freshDeck = createShuffledDeck();
      const { p1Hand, p2Hand, remainingDeck } = dealInitialHands(freshDeck);

      const p1Ante = Math.min(ANTE_AMOUNT, chips.player1);
      const p2Ante = Math.min(ANTE_AMOUNT, chips.player2);

      setTarget(rolledTarget);
      setDeck(remainingDeck);
      setHands({ player1: p1Hand, player2: p2Hand });
      setChips({
        player1: chips.player1 - p1Ante,
        player2: chips.player2 - p2Ante,
      });
      setPot(carryOverPot + p1Ante + p2Ante);
      setCarryOverPot(0);
      setStreetBets({ player1: 0, player2: 0 });
      setActed({ player1: false, player2: false });
      setStayed({ player1: false, player2: false });
      setShowdownResult(null);
      setFoldSummary(null);
    },
    [carryOverPot, chips.player1, chips.player2]
  );

  const handleProceedToBetting1 = useCallback(() => {
    setTurnPlayer(firstMover);
    setStreetBets({ player1: 0, player2: 0 });
    setActed({ player1: false, player2: false });
    setPhase('betting-1');
    sound.playCurtain();
    onRequestCurtain(
      firstMover,
      `${round}라운드 1차 베팅 — ${players[firstMover].name} 차례 (한계 숫자 ${target ?? '-'})`
    );
  }, [firstMover, onRequestCurtain, players, round, sound, target]);

  const advanceAfterBettingStreet = useCallback(
    (
      completedPhase: 'betting-1' | 'betting-2',
      nextChips: Record<PlayerId, number>,
      nextPot: number
    ) => {
      if (completedPhase === 'betting-1') {
        setTurnPlayer(firstMover);
        setStayed({ player1: false, player2: false });
        setPhase('hit-stay');
        return;
      }

      if (target !== null) {
        enterShowdown(hands, target, nextPot, nextChips);
      }
    },
    [enterShowdown, firstMover, hands, target]
  );

  const handleCheckOrCall = useCallback(() => {
    if (phase !== 'betting-1' && phase !== 'betting-2') return;
    const actor = turnPlayer;
    const opp = getOpponentId(actor);
    const callAmt = getCallAmount(actor, streetBets, chips);

    const nextChips: Record<PlayerId, number> = {
      ...chips,
      [actor]: chips[actor] - callAmt,
    };
    const nextPot = pot + callAmt;
    const nextStreetBets: Record<PlayerId, number> = {
      ...streetBets,
      [actor]: streetBets[actor] + callAmt,
    };
    const nextActed: Record<PlayerId, boolean> = {
      ...acted,
      [actor]: true,
    };

    setChips(nextChips);
    setPot(nextPot);
    setStreetBets(nextStreetBets);
    setActed(nextActed);

    if (isBettingStreetComplete(nextStreetBets, nextActed, nextChips)) {
      advanceAfterBettingStreet(phase, nextChips, nextPot);
      return;
    }

    setTurnPlayer(opp);
    sound.playCurtain();
    onRequestCurtain(
      opp,
      `${round}라운드 ${phase === 'betting-1' ? '1차' : '2차'} 베팅 — ${players[opp].name} 차례`
    );
  }, [
    acted,
    advanceAfterBettingStreet,
    chips,
    onRequestCurtain,
    phase,
    players,
    pot,
    round,
    sound,
    streetBets,
    turnPlayer,
  ]);

  const handleRaise = useCallback(
    (raiseAmount: number) => {
      if (phase !== 'betting-1' && phase !== 'betting-2') return;
      const actor = turnPlayer;
      const opp = getOpponentId(actor);
      const callAmt = getCallAmount(actor, streetBets, chips);
      const maxRaise = getMaxRaiseAmount(actor, streetBets, chips);
      const safeRaise = Math.min(raiseAmount, maxRaise);
      if (safeRaise <= 0) return;

      const totalCommit = callAmt + safeRaise;
      const nextChips: Record<PlayerId, number> = {
        ...chips,
        [actor]: chips[actor] - totalCommit,
      };
      const nextPot = pot + totalCommit;
      const nextStreetBets: Record<PlayerId, number> = {
        ...streetBets,
        [actor]: streetBets[actor] + totalCommit,
      };
      const nextActed: Record<PlayerId, boolean> = {
        ...acted,
        [actor]: true,
      };

      setChips(nextChips);
      setPot(nextPot);
      setStreetBets(nextStreetBets);
      setActed(nextActed);
      setTurnPlayer(opp);

      sound.playCurtain();
      onRequestCurtain(
        opp,
        `${players[actor].name}이(가) +${safeRaise}칩 레이즈! ${players[opp].name} 대응 차례`
      );
    },
    [
      acted,
      chips,
      onRequestCurtain,
      phase,
      players,
      pot,
      sound,
      streetBets,
      turnPlayer,
    ]
  );

  const handleFold = useCallback(() => {
    const actor = turnPlayer;
    const winnerId = getOpponentId(actor);
    const awardedPot = pot;

    setChips((prev) => ({
      ...prev,
      [winnerId]: prev[winnerId] + awardedPot,
    }));
    setFoldSummary({
      foldedBy: actor,
      winnerId,
      awardedPot,
    });
    setRoundLogs((prev) => [
      ...prev,
      {
        round,
        target: target ?? 0,
        pot: awardedPot,
        winnerId,
        summary: `${players[actor].name} 폴드 · ${players[winnerId].name} +${awardedPot}칩`,
      },
    ]);
    fireConfetti(winnerId === 'player1' ? 'p1' : 'p2', false);
    setPhase('fold-result');
  }, [players, pot, round, target, turnPlayer]);

  // Step 4: HIT / STAY Actions
  const handleHit = useCallback(() => {
    if (phase !== 'hit-stay' || deck.length === 0) return;
    const actor = turnPlayer;
    if (stayed[actor]) return;

    sound.cardFlip();
    const drawnCard: DeckCard = { ...deck[0], faceUp: true };
    const nextDeck = deck.slice(1);
    const nextHands: Record<PlayerId, DeckCard[]> = {
      ...hands,
      [actor]: [...hands[actor], drawnCard],
    };

    setDeck(nextDeck);
    setHands(nextHands);

    const opp = getOpponentId(actor);
    if (!stayed[opp]) {
      setTurnPlayer(opp);
    }
  }, [deck, hands, phase, sound, stayed, turnPlayer]);

  const handleStay = useCallback(() => {
    if (phase !== 'hit-stay') return;
    const actor = turnPlayer;
    if (stayed[actor]) return;

    sound.click();
    const nextStayed: Record<PlayerId, boolean> = {
      ...stayed,
      [actor]: true,
    };
    setStayed(nextStayed);

    const opp = getOpponentId(actor);
    if (!nextStayed[opp]) {
      setTurnPlayer(opp);
      return;
    }

    if (chips.player1 === 0 || chips.player2 === 0) {
      if (target !== null) {
        enterShowdown(hands, target, pot, chips);
      }
      return;
    }

    setTurnPlayer(firstMover);
    setStreetBets({ player1: 0, player2: 0 });
    setActed({ player1: false, player2: false });
    setPhase('betting-2');
    sound.playCurtain();
    onRequestCurtain(
      firstMover,
      `${round}라운드 2차 베팅 — ${players[firstMover].name} 차례`
    );
  }, [
    chips,
    enterShowdown,
    firstMover,
    hands,
    onRequestCurtain,
    phase,
    players,
    pot,
    round,
    sound,
    stayed,
    target,
    turnPlayer,
  ]);

  // Proceed to Next Round or End Match
  const handleFinishRound = useCallback(() => {
    sound.click();
    const isBankrupt = chips.player1 <= 0 || chips.player2 <= 0;
    const reachedEnd = round >= TOTAL_ROUNDS;

    if (isBankrupt || reachedEnd) {
      if (chips.player1 !== chips.player2) {
        const winnerId: PlayerId =
          chips.player1 > chips.player2 ? 'player1' : 'player2';
        const loserId = getOpponentId(winnerId);
        fireConfetti(winnerId === 'player1' ? 'p1' : 'p2', true);
        sound.gameVictory();
        setPhase('finished');
        onGameEnd({
          winnerId,
          loserId,
          reason: isBankrupt
            ? `상대 파산 승리 (최종 칩 ${chips.player1} : ${chips.player2})`
            : `최종 칩 ${chips.player1} : ${chips.player2}`,
        });
        return;
      }

      sound.countdownTick(1);
      setPhase('tie-decision');
      return;
    }

    setRound((r) => r + 1);
    setTarget(null);
    setPot(0);
    setHands({ player1: [], player2: [] });
    setShowdownResult(null);
    setFoldSummary(null);
    setPhase('dice-roll');
  }, [chips.player1, chips.player2, onGameEnd, round, sound]);

  const handleAddSuddenDeathRound = useCallback(() => {
    sound.click();
    setRound((r) => r + 1);
    setTarget(null);
    setPot(0);
    setHands({ player1: [], player2: [] });
    setShowdownResult(null);
    setFoldSummary(null);
    setPhase('dice-roll');
  }, [sound]);

  const handleFullRematch = useCallback(() => {
    sound.click();
    setRound(1);
    setChips({ player1: STARTING_CHIPS, player2: STARTING_CHIPS });
    setPot(0);
    setCarryOverPot(0);
    setTarget(null);
    setDeck([]);
    setHands({ player1: [], player2: [] });
    setStreetBets({ player1: 0, player2: 0 });
    setActed({ player1: false, player2: false });
    setStayed({ player1: false, player2: false });
    setShowdownResult(null);
    setFoldSummary(null);
    setRoundLogs([]);
    setPhase('dice-roll');
  }, [sound]);

  const isBettingPhase = phase === 'betting-1' || phase === 'betting-2';
  const activeBetSummary =
    target !== null && hands[turnPlayer].length > 0
      ? evaluateHand(hands[turnPlayer], target)
      : null;

  const isMatchOverNext =
    chips.player1 <= 0 || chips.player2 <= 0 || round >= TOTAL_ROUNDS;

  const completeShowdownCountdown = () => {
    setShowdownCountdown(false);
    setShowdownFlipped(true);
    sound.cardFlip();
    if (showdownResult?.winnerId) {
      const wRole = showdownResult.winnerId === 'player1' ? 'p1' : 'p2';
      fireConfetti(wRole, isMatchOverNext && chips.player1 !== chips.player2);
      if (isMatchOverNext && chips.player1 !== chips.player2) {
        sound.gameVictory();
      } else {
        sound.roundWin();
      }
    } else {
      sound.reveal();
    }
  };

  const activeTurnHighlighted =
    isBettingPhase || phase === 'hit-stay' ? turnPlayer : null;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4 px-1">
      {/* HERO TOP HUD: P1 Chips (BorderBeamCard) | TARGET & POT | P2 Chips (BorderBeamCard) */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-stretch">
        {/* Player 1 Chips */}
        <BorderBeamCard
          active={activeTurnHighlighted === 'player1'}
          variant="gold"
          className="sm:col-span-3"
          innerClassName="flex items-center justify-between px-4 py-3 sm:flex-col sm:items-start"
        >
          <div className="flex items-center gap-1.5 text-xs">
            <span className="font-bold text-[#D4A84B]">
              P1 ● {players.player1.name}
            </span>
            <span className="text-[#6B7280]">·</span>
            <span className="text-[11px] text-[#8B93A7]">
              {firstMover === 'player1' ? '선공' : '후공'}
            </span>
          </div>
          <div className="flex items-baseline gap-1.5 sm:mt-1.5">
            <Coins className="h-4 w-4 text-[#D4A84B]" aria-hidden="true" />
            <span
              data-testid="chips-p1"
              className="text-3xl font-bold text-[#D4A84B]"
            >
              <CountUpNumber value={chips.player1} />
            </span>
            <span className="text-xs text-[#8B93A7]">칩</span>
          </div>
        </BorderBeamCard>

        {/* Center Highlight: TARGET & POT */}
        <div className="grid grid-cols-2 gap-3 sm:col-span-6">
          <div className="flex flex-col items-center justify-center border border-[#D4A84B]/55 bg-[#141824] px-3 py-2.5 text-center">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#D4A84B]">
              <Target className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>한계 숫자 (TARGET)</span>
            </div>
            <div
              data-testid="hud-target"
              className="mt-1 font-mono text-4xl font-bold tabular-nums text-[#F3F4F6] sm:text-5xl"
            >
              {target !== null ? target : '—'}
            </div>
          </div>

          <div className="flex flex-col items-center justify-center border border-[#2ECC71]/45 bg-[#141824] px-3 py-2.5 text-center">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#2ECC71]">
              <Coins className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>현재 팟 (POT)</span>
            </div>
            <div
              data-testid="hud-pot"
              className="mt-1 text-4xl font-bold text-[#2ECC71] sm:text-5xl"
            >
              <CountUpNumber value={pot} />
            </div>
          </div>
        </div>

        {/* Player 2 Chips */}
        <BorderBeamCard
          active={activeTurnHighlighted === 'player2'}
          variant="steel"
          className="sm:col-span-3"
          innerClassName="flex items-center justify-between px-4 py-3 sm:flex-col sm:items-end"
        >
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-[11px] text-[#8B93A7]">
              {firstMover === 'player2' ? '선공' : '후공'}
            </span>
            <span className="text-[#6B7280]">·</span>
            <span className="font-bold text-[#93B5D6]">
              P2 ◆ {players.player2.name}
            </span>
          </div>
          <div className="flex items-baseline gap-1.5 sm:mt-1.5">
            <span
              data-testid="chips-p2"
              className="text-3xl font-bold text-[#93B5D6]"
            >
              <CountUpNumber value={chips.player2} />
            </span>
            <span className="text-xs text-[#8B93A7]">칩</span>
            <Coins className="h-4 w-4 text-[#93B5D6]" aria-hidden="true" />
          </div>
        </BorderBeamCard>
      </div>

      {/* Phase Sub-Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border border-[#283044] bg-[#0B0D14] px-4 py-2.5 text-xs">
        <div className="flex items-center gap-2 font-mono text-[#D4A84B]">
          <span className="font-bold">
            {isSuddenDeath
              ? `SUDDEN DEATH R${round}`
              : `ROUND ${round} / ${TOTAL_ROUNDS}`}
          </span>
          <span className="text-[#4A5268]">·</span>
          <span className="font-sans font-semibold text-[#F3F4F6]">
            {phase === 'dice-roll'
              ? '① 목표 숫자 결정'
              : phase === 'betting-1'
                ? '③ 1차 베팅'
                : phase === 'hit-stay'
                  ? '④ HIT / STAY 단계'
                  : phase === 'betting-2'
                    ? '⑤ 2차 베팅'
                    : phase === 'showdown'
                      ? '⑥ 쇼다운 (동시 공개)'
                      : phase === 'fold-result'
                        ? '폴드 종료'
                        : '최종 동점'}
          </span>
        </div>

        <div className="font-mono tabular-nums text-[#8B93A7]">
          남은 덱: {deck.length}장
          {carryOverPot > 0 ? ` · 이월 예정 ${carryOverPot}칩` : ''}
        </div>
      </div>

      {/* PHASE 1: D8 Dice Roll */}
      {phase === 'dice-roll' && (
        <DiceStage
          round={round}
          isSuddenDeath={isSuddenDeath}
          firstMover={firstMover}
          players={players}
          carryOverPot={carryOverPot}
          sound={sound}
          rolledTarget={target}
          onRolled={handleDiceRolled}
          onProceedToBetting={handleProceedToBetting1}
        />
      )}

      {/* PHASE 3 & 5: Betting 1 & Betting 2 (HoldToPeekBox for 2 Hidden Hole Cards) */}
      {isBettingPhase && target !== null && activeBetSummary && (
        <div className="flex flex-1 flex-col justify-between gap-5 border border-[#283044] bg-[#141824] p-4 sm:p-6">
          {/* Opponent Public Cards */}
          {(() => {
            const oppId = getOpponentId(turnPlayer);
            const oppAccent = oppId === 'player1' ? '#D4A84B' : '#93B5D6';
            const oppSymbol = oppId === 'player1' ? 'P1 ●' : 'P2 ◆';
            const oppPublicSum = hands[oppId]
              .filter((c) => c.faceUp)
              .reduce((acc, c) => acc + c.value, 0);

            return (
              <div className="border border-[#283044] bg-[#0B0D14] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-bold" style={{ color: oppAccent }}>
                      상대: {oppSymbol} {players[oppId].name}
                    </span>
                    <span className="text-[#8B93A7]">
                      총 {hands[oppId].length}장 (공개 합계 {oppPublicSum})
                    </span>
                  </div>
                  <span className="font-mono tabular-nums text-[#8B93A7]">
                    이번 베팅 투입: {streetBets[oppId]}칩
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  {hands[oppId].map((card) => (
                    <PlayingCard
                      key={card.id}
                      card={card}
                      showValue={card.faceUp}
                      ownerAccent={oppAccent}
                      compact
                    />
                  ))}
                </div>
              </div>
            );
          })()}

          {/* Active Player's Hand: Public Cards + HoldToPeekBox for 2 Hidden Cards */}
          {(() => {
            const myAccent = turnPlayer === 'player1' ? '#D4A84B' : '#93B5D6';
            const mySymbol = turnPlayer === 'player1' ? 'P1 ●' : 'P2 ◆';
            const publicCards = hands[turnPlayer].filter((c) => c.faceUp);
            const hiddenCards = hands[turnPlayer].filter((c) => !c.faceUp);

            return (
              <div className="space-y-3 border border-[#283044] bg-[#0B0D14] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-bold" style={{ color: myAccent }}>
                      내 패: {mySymbol} {players[turnPlayer].name}
                    </span>
                    <span className="text-[#8B93A7]">
                      ({hands[turnPlayer].length}장 · 이번 베팅 투입{' '}
                      {streetBets[turnPlayer]}칩)
                    </span>
                  </div>
                  <span className="font-mono tabular-nums text-[#8B93A7]">
                    공개 카드 {publicCards.length}장 · 비공개 카드{' '}
                    {hiddenCards.length}장
                  </span>
                </div>

                {/* Always-visible Public Cards */}
                <div className="flex flex-wrap items-center gap-2.5">
                  {publicCards.map((card) => (
                    <PlayingCard
                      key={card.id}
                      card={card}
                      showValue={true}
                      ownerAccent={myAccent}
                    />
                  ))}
                </div>

                {/* Anti-Peeking HoldToPeekBox wrapping the 2 hidden cards & true sum */}
                <HoldToPeekBox
                  label={`${mySymbol} 내 비공개 카드 ${hiddenCards.length}장 & 합계 (길게 눌러 확인)`}
                  hint="거실 훔쳐보기 방지 · 손을 떼면 즉시 가려집니다"
                  accentColor={myAccent}
                >
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex flex-wrap gap-2.5">
                      {hiddenCards.map((card) => (
                        <PlayingCard
                          key={card.id}
                          card={card}
                          showValue={true}
                          ownerAccent={myAccent}
                        />
                      ))}
                    </div>

                    <div
                      data-testid="active-hand-status"
                      className="flex flex-col items-end gap-1 font-mono text-sm tabular-nums"
                    >
                      <span className="text-[#B4BCCF]">
                        내 전체 합계{' '}
                        <strong className="text-2xl text-[#F3F4F6]">
                          {activeBetSummary.sum}
                        </strong>{' '}
                        / {target}
                      </span>
                      {activeBetSummary.isBust ? (
                        <span className="inline-flex items-center gap-1 border border-[#C0392B] bg-[#C0392B]/25 px-2.5 py-0.5 text-xs font-bold text-[#FCA5A5]">
                          <AlertTriangle
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                          BUST (+{Math.abs(activeBetSummary.margin)})
                        </span>
                      ) : (
                        <span className="text-xs font-semibold text-[#2ECC71]">
                          여유 {activeBetSummary.margin}
                        </span>
                      )}
                    </div>
                  </div>
                </HoldToPeekBox>
              </div>
            );
          })()}

          <BettingControls
            actorId={turnPlayer}
            actorName={players[turnPlayer].name}
            callAmount={getCallAmount(turnPlayer, streetBets, chips)}
            maxRaise={getMaxRaiseAmount(turnPlayer, streetBets, chips)}
            sound={sound}
            onCheckOrCall={handleCheckOrCall}
            onRaise={handleRaise}
            onFold={handleFold}
          />
        </div>
      )}

      {/* PHASE 4: HIT / STAY (Fast Table — Public Cards + HoldToPeekBox for Active Player's 2 Hidden Cards) */}
      {phase === 'hit-stay' && target !== null && (
        <div className="flex flex-1 flex-col justify-between gap-4 border border-[#283044] bg-[#141824] p-4 sm:p-6">
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
            {(['player1', 'player2'] as const).map((pid) => {
              const isTurn = turnPlayer === pid && !stayed[pid];
              const accent = pid === 'player1' ? '#D4A84B' : '#93B5D6';
              const symbol = pid === 'player1' ? 'P1 ●' : 'P2 ◆';
              const publicCards = hands[pid].filter((c) => c.faceUp);
              const hiddenCards = hands[pid].filter((c) => !c.faceUp);
              const publicSum = publicCards.reduce(
                (acc, c) => acc + c.value,
                0
              );
              const trueSummary = evaluateHand(hands[pid], target);

              return (
                <BorderBeamCard
                  key={pid}
                  active={isTurn}
                  variant={pid === 'player1' ? 'gold' : 'steel'}
                  innerClassName="flex flex-col justify-between gap-3 p-4"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-bold" style={{ color: accent }}>
                        {symbol} {players[pid].name}
                      </span>
                      {stayed[pid] ? (
                        <span className="font-mono font-semibold text-[#2ECC71]">
                          STAY 고정
                        </span>
                      ) : isTurn ? (
                        <span className="font-semibold text-[#F3F4F6]">
                          · 현재 차례
                        </span>
                      ) : (
                        <span className="text-[#6B7280]">· 대기</span>
                      )}
                    </div>

                    <span className="font-mono tabular-nums text-[#8B93A7]">
                      총 {hands[pid].length}장 · 공개합 {publicSum}
                    </span>
                  </div>

                  {/* Public Cards */}
                  <div className="flex flex-wrap gap-2">
                    {publicCards.map((card) => (
                      <PlayingCard
                        key={card.id}
                        card={card}
                        showValue={true}
                        ownerAccent={accent}
                        compact
                      />
                    ))}
                    {!isTurn &&
                      hiddenCards.map((card) => (
                        <PlayingCard
                          key={card.id}
                          card={card}
                          showValue={false}
                          ownerAccent={accent}
                          compact
                        />
                      ))}
                  </div>

                  {/* Active Player's 2 Hidden Cards inside HoldToPeekBox */}
                  {isTurn ? (
                    <HoldToPeekBox
                      label={`${symbol} 내 비공개 카드 ${hiddenCards.length}장 확인 (길게 누르기)`}
                      hint="손을 떼면 즉시 가려집니다 · 버스트해도 블러핑 가능"
                      accentColor={accent}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex gap-2">
                          {hiddenCards.map((card) => (
                            <PlayingCard
                              key={card.id}
                              card={card}
                              showValue={true}
                              ownerAccent={accent}
                              compact
                            />
                          ))}
                        </div>
                        <div className="text-right font-mono text-xs tabular-nums">
                          <div className="text-[#F3F4F6]">
                            전체 합계:{' '}
                            <strong className="text-xl">{trueSummary.sum}</strong>{' '}
                            / {target}
                          </div>
                          {trueSummary.isBust ? (
                            <div className="mt-0.5 font-bold text-[#EF4444]">
                              BUST (+{Math.abs(trueSummary.margin)})
                            </div>
                          ) : (
                            <div className="mt-0.5 font-semibold text-[#2ECC71]">
                              여유 {trueSummary.margin}
                            </div>
                          )}
                        </div>
                      </div>
                    </HoldToPeekBox>
                  ) : (
                    <div className="border-t border-[#283044]/70 pt-2 text-xs text-[#6B7280]">
                      비공개 카드 {hiddenCards.length}장 숨김 상태
                    </div>
                  )}
                </BorderBeamCard>
              );
            })}
          </div>

          {/* HIT / STAY Bottom Action Bar (>= 56px) */}
          <div className="border-t border-[#283044] pt-4">
            <p className="mb-3 text-xs text-[#B4BCCF]">
              <strong
                style={{
                  color: turnPlayer === 'player1' ? '#D4A84B' : '#93B5D6',
                }}
              >
                {turnPlayer === 'player1' ? 'P1 ●' : 'P2 ◆'}{' '}
                {players[turnPlayer].name}
              </strong>
              의 선택 · 한계 숫자를 초과해도 블러핑으로 계속 진행할 수 있습니다
            </p>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={deck.length === 0}
                onClick={handleHit}
                className={`inline-flex min-h-[56px] items-center justify-center gap-2 px-5 py-3 text-base font-bold transition-colors disabled:opacity-40 whitespace-nowrap ${
                  turnPlayer === 'player1'
                    ? 'bg-[#D4A84B] text-[#0B0D14] hover:bg-[#EAC46D]'
                    : 'bg-[#6B8CAE] text-[#0B0D14] hover:bg-[#93B5D6]'
                }`}
              >
                <Plus className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>HIT (카드 +1)</span>
              </button>

              <button
                type="button"
                onClick={handleStay}
                className="inline-flex min-h-[56px] items-center justify-center gap-2 border border-[#2ECC71] bg-[#2ECC71]/15 px-5 py-3 text-base font-bold text-[#6EE7A0] transition-colors hover:bg-[#2ECC71] hover:text-[#0B0D14] whitespace-nowrap"
              >
                <Hand className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>STAY (고정)</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PHASE 6: SHOWDOWN (CountdownRing -> 3D Card Flip -> CountUp Settlement) */}
      {phase === 'showdown' && showdownResult && target !== null && (
        <div className="flex flex-1 flex-col justify-between gap-5 border border-[#283044] bg-[#141824] p-4 sm:p-6">
          {showdownCountdown ? (
            <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
              <CountdownRing
                seconds={3}
                size={168}
                label="쇼다운 비공개 카드 동시 공개"
                onTick={(sec) => sound.countdownTick(sec)}
                onComplete={completeShowdownCountdown}
              />
              <button
                type="button"
                onClick={completeShowdownCountdown}
                className="mt-5 min-h-[44px] border border-[#283044] bg-[#0B0D14] px-5 py-2 text-xs font-semibold text-[#B4BCCF] hover:border-[#D4A84B] hover:text-[#D4A84B]"
              >
                즉시 공개
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {(
                  [
                    {
                      pid: 'player1' as const,
                      summary: showdownResult.p1Summary,
                    },
                    {
                      pid: 'player2' as const,
                      summary: showdownResult.p2Summary,
                    },
                  ] as const
                ).map(({ pid, summary }) => {
                  const accent = pid === 'player1' ? '#D4A84B' : '#93B5D6';
                  const symbol = pid === 'player1' ? 'P1 ●' : 'P2 ◆';
                  const isWinner = showdownResult.winnerId === pid;
                  return (
                    <BorderBeamCard
                      key={pid}
                      active={isWinner}
                      variant={
                        isWinner
                          ? 'emerald'
                          : summary.isBust
                            ? 'red'
                            : pid === 'player1'
                              ? 'gold'
                              : 'steel'
                      }
                      innerClassName="p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="text-base font-bold"
                          style={{ color: accent }}
                        >
                          {symbol} {players[pid].name}
                        </span>

                        <div className="flex items-center gap-2 font-mono text-xs tabular-nums">
                          <span className="text-[#8B93A7]">
                            {summary.cardCount}장
                          </span>
                          <span className="text-2xl font-bold text-[#F3F4F6]">
                            합계 <CountUpNumber value={summary.sum} />
                          </span>
                          {summary.isBust ? (
                            <span className="border border-[#C0392B] bg-[#C0392B]/25 px-2 py-0.5 font-bold text-[#FCA5A5]">
                              BUST
                            </span>
                          ) : isWinner ? (
                            <span className="font-bold text-[#2ECC71]">
                              승리
                            </span>
                          ) : null}
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-2">
                        {hands[pid].map((card) => (
                          <PlayingCard
                            key={card.id}
                            card={card}
                            showValue={card.faceUp || showdownFlipped}
                            ownerAccent={accent}
                            compact
                          />
                        ))}
                      </div>
                    </BorderBeamCard>
                  );
                })}
              </div>

              {/* Verdict Box */}
              <div className="border border-[#283044] bg-[#0B0D14] p-5 text-center">
                {showdownResult.winnerId ? (
                  <h3 className="text-2xl font-bold text-[#F3F4F6]">
                    <span
                      style={{
                        color:
                          showdownResult.winnerId === 'player1'
                            ? '#D4A84B'
                            : '#93B5D6',
                      }}
                    >
                      {showdownResult.winnerId === 'player1' ? 'P1 ●' : 'P2 ◆'}{' '}
                      {players[showdownResult.winnerId].name}
                    </span>{' '}
                    라운드 승리 (<CountUpNumber value={pot} prefix="+" suffix="칩" />)
                  </h3>
                ) : (
                  <h3 className="text-2xl font-bold text-[#F3F4F6]">
                    무승부 — 팟 반분 (각{' '}
                    <CountUpNumber
                      value={showdownResult.p1Award}
                      prefix="+"
                      suffix="칩"
                    />
                    )
                  </h3>
                )}
                <p className="mt-1.5 text-xs text-[#B4BCCF]">
                  {showdownResult.reasonLabel}
                  {showdownResult.carryOverNextRound > 0
                    ? ' · 홀수 나머지 1칩은 다음 라운드 팟으로 이월'
                    : showdownResult.oddReturnedToFirstMover
                      ? ` · 홀수 나머지 1칩은 선공(${players[firstMover].name}) 반환`
                      : ''}
                </p>

                <button
                  type="button"
                  onClick={handleFinishRound}
                  className="mt-5 inline-flex min-h-[56px] w-full max-w-sm items-center justify-center gap-2 bg-[#D4A84B] px-8 py-3 text-base font-bold text-[#0B0D14] transition-colors hover:bg-[#EAC46D] whitespace-nowrap"
                >
                  <span>
                    {isMatchOverNext
                      ? '최종 결과 확인'
                      : `다음 라운드 (${round + 1}R)`}
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* FOLD RESULT SCREEN */}
      {phase === 'fold-result' && foldSummary && (
        <div className="flex flex-1 flex-col items-center justify-center border border-[#283044] bg-[#141824] p-8 text-center">
          <div className="flex h-14 w-14 items-center justify-center border border-[#C0392B] bg-[#0B0D14]">
            <Flag className="h-6 w-6 text-[#C0392B]" aria-hidden="true" />
          </div>
          <h3 className="mt-4 text-2xl font-bold text-[#F3F4F6]">
            {players[foldSummary.foldedBy].name} 폴드 —{' '}
            <span
              style={{
                color:
                  foldSummary.winnerId === 'player1' ? '#D4A84B' : '#93B5D6',
              }}
            >
              {foldSummary.winnerId === 'player1' ? 'P1 ●' : 'P2 ◆'}{' '}
              {players[foldSummary.winnerId].name}
            </span>{' '}
            <CountUpNumber
              value={foldSummary.awardedPot}
              prefix="+"
              suffix="칩"
            />{' '}
            획득
          </h3>
          <p className="mt-1.5 text-xs text-[#8B93A7]">
            비공개 카드는 공개되지 않고 즉시 라운드가 종료되었습니다.
          </p>
          <button
            type="button"
            onClick={handleFinishRound}
            className="mt-6 inline-flex min-h-[56px] w-full max-w-sm items-center justify-center gap-2 bg-[#D4A84B] px-8 py-3 text-base font-bold text-[#0B0D14] transition-colors hover:bg-[#EAC46D] whitespace-nowrap"
          >
            <span>
              {isMatchOverNext
                ? '최종 결과 확인'
                : `다음 라운드 (${round + 1}R)`}
            </span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* FINAL TIE DECISION (Sudden Death +1 Round) */}
      {phase === 'tie-decision' && (
        <div className="flex flex-1 flex-col items-center justify-center border border-[#283044] bg-[#141824] p-8 text-center">
          <div className="flex h-14 w-14 items-center justify-center border border-[#D4A84B] bg-[#0B0D14]">
            <Zap className="h-7 w-7 text-[#D4A84B]" aria-hidden="true" />
          </div>
          <p className="mt-4 font-display text-xs tracking-[0.24em] text-[#D4A84B]">
            FINAL CHIPS TIED
          </p>
          <h3 className="mt-2 text-3xl font-bold text-[#F3F4F6]">
            최종 칩 <CountUpNumber value={chips.player1} /> :{' '}
            <CountUpNumber value={chips.player2} /> 동점!
          </h3>
          <p className="mt-2 max-w-md text-sm text-[#B4BCCF]">
            정규 라운드 종료 시 보유 칩이 같습니다. 서든데스 1라운드를 추가로
            진행해 최종 승자를 가릴 수 있습니다.
          </p>

          <div className="mt-6 flex w-full max-w-md flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={handleAddSuddenDeathRound}
              className="inline-flex min-h-[56px] flex-1 items-center justify-center gap-2 bg-[#D4A84B] px-5 py-3 text-sm font-bold text-[#0B0D14] transition-colors hover:bg-[#EAC46D] whitespace-nowrap"
            >
              <Zap className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>서든데스 1라운드 추가</span>
            </button>
            <button
              type="button"
              onClick={handleFullRematch}
              className="inline-flex min-h-[56px] flex-1 items-center justify-center gap-2 border border-[#283044] bg-[#0B0D14] px-5 py-3 text-sm font-bold text-[#F3F4F6] transition-colors hover:border-[#D4A84B] whitespace-nowrap"
            >
              <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>처음부터 재대결</span>
            </button>
          </div>
        </div>
      )}

      {/* Compact Recent Round History Strip */}
      {roundLogs.length > 0 && (
        <div className="border border-[#283044] bg-[#141824] px-4 py-3 text-xs">
          <div className="font-semibold text-[#8B93A7]">라운드 기록</div>
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1.5 font-mono tabular-nums text-[#CBD2E1]">
            {roundLogs.map((log) => (
              <span key={log.round}>
                <strong className="text-[#D4A84B]">{log.round}R</strong> (목표{' '}
                {log.target} · 팟 {log.pot}) — {log.summary}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
