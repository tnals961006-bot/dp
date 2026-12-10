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

const BASE_URL = import.meta.env.BASE_URL;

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

  // 베팅 단계 상태
  const [turnPlayer, setTurnPlayer] = useState<PlayerId>('player1');
  const [streetBets, setStreetBets] = useState<Record<PlayerId, number>>({
    player1: 0,
    player2: 0,
  });
  const [acted, setActed] = useState<Record<PlayerId, boolean>>({
    player1: false,
    player2: false,
  });

  // HIT / STAY 단계 상태
  const [stayed, setStayed] = useState<Record<PlayerId, boolean>>({
    player1: false,
    player2: false,
  });

  // 결과 및 히스토리 상태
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

  // 차례 전환 진동
  useEffect(() => {
    if (
      phase === 'betting-1' ||
      phase === 'hit-stay' ||
      phase === 'betting-2'
    ) {
      vibrateTurnArrival();
    }
  }, [phase, turnPlayer, round]);

  // 쇼다운 카운트다운 트리거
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
          summary: `${result.p1Summary.sum} : ${result.p2Summary.sum} · ${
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

  // 1단계: 주사위 결과 확정 -> 참가비 차감 및 초기 카드 3장 배분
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

  // 4단계: HIT / STAY 선택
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

  // 다음 라운드 진행 또는 경기 종료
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
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4 px-1 pb-24 sm:pb-4">
      {/* 상단 HUD: 참가자 1 칩 | 한계 숫자 & 현재 팟 | 참가자 2 칩 */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-stretch">
        {/* 참가자 1 보유 칩 */}
        <BorderBeamCard
          active={activeTurnHighlighted === 'player1'}
          variant="gold"
          className="sm:col-span-3"
          innerClassName="flex items-center justify-between px-4 py-3 sm:flex-col sm:items-start"
        >
          <div className="flex items-center gap-2 text-xs">
            <img
              src={`${BASE_URL}piece-gold-3d.webp`}
              alt=""
              aria-hidden="true"
              className="h-5 w-5 object-contain"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
            <span className="font-kr-display font-bold text-[#EAC46D]">
              ● {players.player1.name}
            </span>
            <span className="text-[#6B7280]">·</span>
            <span className="font-sans text-[11px] text-[#9CA3AF]">
              {firstMover === 'player1' ? '선공' : '후공'}
            </span>
          </div>
          <div className="flex items-baseline gap-1.5 sm:mt-1.5">
            <Coins className="h-4 w-4 text-[#D4A84B]" aria-hidden="true" />
            <span
              data-testid="chips-p1"
              className="font-display text-3xl font-bold tabular-nums text-[#EAC46D]"
            >
              <CountUpNumber value={chips.player1} className="font-display" />
            </span>
            <span className="font-sans text-xs text-[#9CA3AF]">칩</span>
          </div>
        </BorderBeamCard>

        {/* 중앙 핵심 지표: 한계 숫자 & 현재 팟 */}
        <div className="grid grid-cols-2 gap-3 sm:col-span-6">
          <div className="hdp-goldline">
            <div
              className="flex h-full flex-col items-center justify-center bg-[#10131D] px-3 py-2.5 text-center"
              style={{
                backgroundImage:
                  'radial-gradient(80% 70% at 50% 0%, rgba(234, 196, 109, 0.14), transparent 70%)',
                boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.24)',
              }}
            >
              <div className="flex items-center gap-1.5 font-sans text-xs font-semibold text-[#EAC46D]">
                <Target className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>한계 숫자</span>
              </div>
              <div
                data-testid="hud-target"
                className="mt-1 font-display text-4xl font-bold tabular-nums text-[#F6EEDC] sm:text-5xl"
              >
                {target !== null ? target : '—'}
              </div>
            </div>
          </div>

          <div
            className="flex flex-col items-center justify-center border border-[#2C344A] bg-[#10131D] px-3 py-2.5 text-center"
            style={{
              backgroundImage:
                'radial-gradient(80% 70% at 50% 0%, rgba(93, 162, 232, 0.1), transparent 70%)',
              boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.16)',
            }}
          >
            <div className="flex items-center gap-1.5 font-sans text-xs font-semibold text-[#CBD2E1]">
              <Coins
                className="h-4 w-4 shrink-0 text-[#D4A84B]"
                aria-hidden="true"
              />
              <span>현재 팟</span>
            </div>
            <div
              data-testid="hud-pot"
              className="mt-1 font-display text-4xl font-bold tabular-nums text-[#EAC46D] sm:text-5xl"
            >
              <CountUpNumber value={pot} className="font-display" />
            </div>
          </div>
        </div>

        {/* 참가자 2 보유 칩 */}
        <BorderBeamCard
          active={activeTurnHighlighted === 'player2'}
          variant="steel"
          className="sm:col-span-3"
          innerClassName="flex items-center justify-between px-4 py-3 sm:flex-col sm:items-end"
        >
          <div className="flex items-center gap-2 text-xs">
            <span className="font-sans text-[11px] text-[#9CA3AF]">
              {firstMover === 'player2' ? '선공' : '후공'}
            </span>
            <span className="text-[#6B7280]">·</span>
            <span className="font-kr-display font-bold text-[#93B5D6]">
              ◆ {players.player2.name}
            </span>
            <img
              src={`${BASE_URL}piece-blue-3d.webp`}
              alt=""
              aria-hidden="true"
              className="h-5 w-5 object-contain"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
          </div>
          <div className="flex items-baseline gap-1.5 sm:mt-1.5">
            <span
              data-testid="chips-p2"
              className="font-display text-3xl font-bold tabular-nums text-[#93B5D6]"
            >
              <CountUpNumber value={chips.player2} className="font-display" />
            </span>
            <span className="font-sans text-xs text-[#9CA3AF]">칩</span>
            <Coins className="h-4 w-4 text-[#5DA2E8]" aria-hidden="true" />
          </div>
        </BorderBeamCard>
      </div>

      {/* 라운드 및 진행 단계 표시 바 */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 border border-[#283044] bg-[#0E111A] px-4 py-2.5 font-sans text-xs"
        style={{ boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.12)' }}
      >
        <div className="flex items-center gap-2">
          <span className="font-bold text-[#EAC46D]">
            {isSuddenDeath
              ? `서든데스 ${round}라운드`
              : `${round} / ${TOTAL_ROUNDS} 라운드`}
          </span>
          <span className="text-[#4A5268]">·</span>
          <span className="font-semibold text-[#F6EEDC]">
            {phase === 'dice-roll'
              ? '1단계 · 한계 숫자 결정'
              : phase === 'betting-1'
                ? '2단계 · 1차 베팅'
                : phase === 'hit-stay'
                  ? '3단계 · HIT / STAY 선택'
                  : phase === 'betting-2'
                    ? '4단계 · 2차 베팅'
                    : phase === 'showdown'
                      ? '5단계 · 쇼다운 동시 공개'
                      : phase === 'fold-result'
                        ? '폴드 라운드 종료'
                        : '최종 동점'}
          </span>
        </div>

        <div className="tabular-nums text-[#9CA3AF]">
          남은 카드{' '}
          <strong className="font-display text-[#F6EEDC]">{deck.length}</strong>
          장
          {carryOverPot > 0 ? ` · 이월 예정 ${carryOverPot}칩` : ''}
        </div>
      </div>

      {/* 1단계: 8면체 한계 주사위 */}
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

      {/* 2단계 & 4단계: 1차·2차 베팅 */}
      {isBettingPhase && target !== null && activeBetSummary && (
        <div
          className="flex flex-1 flex-col justify-between gap-5 border border-[#2C344A] bg-[#10131D] p-4 sm:p-6"
          style={{
            backgroundImage:
              'linear-gradient(180deg, rgba(255,240,200,0.03) 0%, transparent 28%)',
            boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.16)',
          }}
        >
          {/* 상대방 공개 패 */}
          {(() => {
            const oppId = getOpponentId(turnPlayer);
            const oppAccent = oppId === 'player1' ? '#EAC46D' : '#93B5D6';
            const oppSymbol = oppId === 'player1' ? '●' : '◆';
            const oppPublicSum = hands[oppId]
              .filter((c) => c.faceUp)
              .reduce((acc, c) => acc + c.value, 0);

            return (
              <div
                className="border border-[#283044] bg-[#0B0D14] p-4"
                style={{
                  boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.12)',
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 font-sans text-xs">
                  <div className="flex items-center gap-2">
                    <span
                      className="font-kr-display font-bold"
                      style={{ color: oppAccent }}
                    >
                      상대 · {oppSymbol} {players[oppId].name}
                    </span>
                    <span className="text-[#9CA3AF]">
                      총 {hands[oppId].length}장 (공개 합계{' '}
                      <strong className="font-display text-sm text-[#F6EEDC]">
                        {oppPublicSum}
                      </strong>
                      )
                    </span>
                  </div>
                  <span className="tabular-nums text-[#9CA3AF]">
                    이번 베팅 투입{' '}
                    <strong className="font-display text-sm text-[#F6EEDC]">
                      {streetBets[oppId]}
                    </strong>
                    칩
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

          {/* 현재 차례 플레이어 패 + 길게 눌러 비공개 카드 확인 */}
          {(() => {
            const myAccent = turnPlayer === 'player1' ? '#EAC46D' : '#93B5D6';
            const mySymbol = turnPlayer === 'player1' ? '●' : '◆';
            const publicCards = hands[turnPlayer].filter((c) => c.faceUp);
            const hiddenCards = hands[turnPlayer].filter((c) => !c.faceUp);
            const fillRatio = Math.min(
              100,
              Math.round((activeBetSummary.sum / Math.max(1, target)) * 100)
            );

            return (
              <div
                className="space-y-3 border border-[#2C344A] bg-[#0B0D14] p-4"
                style={{
                  boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.16)',
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 font-sans text-xs">
                  <div className="flex items-center gap-2">
                    <span
                      className="font-kr-display font-bold"
                      style={{ color: myAccent }}
                    >
                      내 패 · {mySymbol} {players[turnPlayer].name}
                    </span>
                    <span className="text-[#9CA3AF]">
                      ({hands[turnPlayer].length}장 · 이번 베팅 투입{' '}
                      <strong className="font-display text-sm text-[#F6EEDC]">
                        {streetBets[turnPlayer]}
                      </strong>
                      칩)
                    </span>
                  </div>
                  <span className="tabular-nums text-[#9CA3AF]">
                    공개 {publicCards.length}장 · 비공개 {hiddenCards.length}장
                  </span>
                </div>

                {/* 상시 공개 카드 */}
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

                {/* 훔쳐보기 방지 홀드 박스 */}
                <HoldToPeekBox
                  label={`${mySymbol} 내 비공개 카드 ${hiddenCards.length}장 및 전체 합계 확인`}
                  hint="길게 누르는 동안만 표시되며 손을 떼면 즉시 가려집니다"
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
                      className="flex min-w-[168px] flex-col items-end gap-1.5 font-sans text-sm tabular-nums"
                    >
                      <span className="text-[#CBD2E1]">
                        내 전체 합계{' '}
                        <strong className="font-display text-2xl font-bold text-[#F6EEDC]">
                          {activeBetSummary.sum}
                        </strong>{' '}
                        / <span className="font-display">{target}</span>
                      </span>

                      {/* 한계 근접 게이지 바 */}
                      <div className="h-1.5 w-full overflow-hidden bg-[#1A2030]">
                        <div
                          className="h-full transition-all duration-200"
                          style={{
                            width: `${fillRatio}%`,
                            backgroundColor: activeBetSummary.isBust
                              ? '#D13838'
                              : myAccent,
                          }}
                        />
                      </div>

                      {activeBetSummary.isBust ? (
                        <span className="inline-flex items-center gap-1 border border-[#D13838] bg-[#D13838]/20 px-2.5 py-0.5 text-xs font-bold text-[#FCA5A5]">
                          <AlertTriangle
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                          버스트 (+{Math.abs(activeBetSummary.margin)})
                        </span>
                      ) : (
                        <span
                          className="text-xs font-semibold"
                          style={{ color: myAccent }}
                        >
                          한계까지 여유 {activeBetSummary.margin}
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

      {/* 3단계: HIT / STAY */}
      {phase === 'hit-stay' && target !== null && (
        <div
          className="flex flex-1 flex-col justify-between gap-4 border border-[#2C344A] bg-[#10131D] p-4 sm:p-6"
          style={{
            backgroundImage:
              'linear-gradient(180deg, rgba(255,240,200,0.03) 0%, transparent 28%)',
            boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.16)',
          }}
        >
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
            {(['player1', 'player2'] as const).map((pid) => {
              const isTurn = turnPlayer === pid && !stayed[pid];
              const accent = pid === 'player1' ? '#EAC46D' : '#93B5D6';
              const symbol = pid === 'player1' ? '●' : '◆';
              const publicCards = hands[pid].filter((c) => c.faceUp);
              const hiddenCards = hands[pid].filter((c) => !c.faceUp);
              const publicSum = publicCards.reduce(
                (acc, c) => acc + c.value,
                0
              );
              const trueSummary = evaluateHand(hands[pid], target);
              const fillRatio = Math.min(
                100,
                Math.round((trueSummary.sum / Math.max(1, target)) * 100)
              );

              return (
                <BorderBeamCard
                  key={pid}
                  active={isTurn}
                  variant={pid === 'player1' ? 'gold' : 'steel'}
                  innerClassName="flex flex-col justify-between gap-3 p-4"
                >
                  <div className="flex items-center justify-between gap-2 font-sans text-xs">
                    <div className="flex items-center gap-2">
                      <span
                        className="font-kr-display font-bold"
                        style={{ color: accent }}
                      >
                        {symbol} {players[pid].name}
                      </span>
                      {stayed[pid] ? (
                        <span
                          className="border px-1.5 py-0.5 text-[11px] font-bold"
                          style={{
                            borderColor: accent,
                            color: accent,
                          }}
                        >
                          STAY 확정
                        </span>
                      ) : isTurn ? (
                        <span className="font-semibold text-[#F6EEDC]">
                          · 선택 차례
                        </span>
                      ) : (
                        <span className="text-[#6B7280]">· 대기 중</span>
                      )}
                    </div>

                    <span className="tabular-nums text-[#9CA3AF]">
                      총 {hands[pid].length}장 · 공개 합{' '}
                      <strong className="font-display text-sm text-[#F6EEDC]">
                        {publicSum}
                      </strong>
                    </span>
                  </div>

                  {/* 카드 목록 */}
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

                  {/* 현재 차례 플레이어의 비공개 카드 홀드 박스 */}
                  {isTurn ? (
                    <HoldToPeekBox
                      label={`${symbol} 내 비공개 카드 ${hiddenCards.length}장 확인 (길게 누르기)`}
                      hint="손을 떼면 즉시 가려집니다 · 한계 초과 시에도 블러핑 가능"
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
                        <div className="min-w-[132px] text-right font-sans text-xs tabular-nums">
                          <div className="text-[#F6EEDC]">
                            전체 합계{' '}
                            <strong className="font-display text-xl font-bold">
                              {trueSummary.sum}
                            </strong>{' '}
                            / <span className="font-display">{target}</span>
                          </div>
                          <div className="mt-1 h-1.5 w-full overflow-hidden bg-[#1A2030]">
                            <div
                              className="h-full"
                              style={{
                                width: `${fillRatio}%`,
                                backgroundColor: trueSummary.isBust
                                  ? '#D13838'
                                  : accent,
                              }}
                            />
                          </div>
                          {trueSummary.isBust ? (
                            <div className="mt-1 font-bold text-[#FCA5A5]">
                              버스트 (+{Math.abs(trueSummary.margin)})
                            </div>
                          ) : (
                            <div
                              className="mt-1 font-semibold"
                              style={{ color: accent }}
                            >
                              여유 {trueSummary.margin}
                            </div>
                          )}
                        </div>
                      </div>
                    </HoldToPeekBox>
                  ) : (
                    <div className="border-t border-[#283044]/70 pt-2 font-sans text-xs text-[#6B7280]">
                      비공개 카드 {hiddenCards.length}장 숨김 상태
                    </div>
                  )}
                </BorderBeamCard>
              );
            })}
          </div>

          {/* 하단 HIT / STAY 액션 바 */}
          <div className="border-t border-[#283044] pt-4">
            <p className="mb-3 font-sans text-xs text-[#CBD2E1]">
              <strong
                className="font-kr-display font-bold"
                style={{
                  color: turnPlayer === 'player1' ? '#EAC46D' : '#93B5D6',
                }}
              >
                {turnPlayer === 'player1' ? '●' : '◆'}{' '}
                {players[turnPlayer].name}
              </strong>
              의 선택 · 한계 숫자를 초과해도 블러핑으로 계속 진행할 수 있습니다
            </p>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={deck.length === 0}
                onClick={handleHit}
                className={`inline-flex min-h-[56px] flex-col items-center justify-center px-5 py-2.5 font-sans transition-all disabled:opacity-40 whitespace-nowrap ${
                  turnPlayer === 'player1'
                    ? 'bg-gradient-to-b from-[#EAC46D] to-[#C89B3C] text-[#0B0D14] hover:brightness-105'
                    : 'bg-gradient-to-b from-[#93B5D6] to-[#5DA2E8] text-[#0B0D14] hover:brightness-105'
                }`}
                style={{
                  boxShadow: 'inset 0 1px 0 rgba(255, 248, 225, 0.45)',
                }}
              >
                <span className="inline-flex items-center gap-1.5 font-display text-lg font-bold tracking-wider">
                  <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>HIT</span>
                </span>
                <span className="text-[11px] font-semibold opacity-85">
                  카드 1장 추가
                </span>
              </button>

              <button
                type="button"
                onClick={handleStay}
                className="inline-flex min-h-[56px] flex-col items-center justify-center border border-[#D4A84B]/65 bg-[#12151F] px-5 py-2.5 font-sans text-[#F6EEDC] transition-all hover:border-[#EAC46D] hover:bg-[#191E2D] whitespace-nowrap"
                style={{
                  boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.22)',
                }}
              >
                <span className="inline-flex items-center gap-1.5 font-display text-lg font-bold tracking-wider text-[#EAC46D]">
                  <Hand className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>STAY</span>
                </span>
                <span className="text-[11px] font-medium text-[#9CA3AF]">
                  현재 패 고정
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5단계: 쇼다운 (동시 공개) */}
      {phase === 'showdown' && showdownResult && target !== null && (
        <div
          className="flex flex-1 flex-col justify-between gap-5 border border-[#2C344A] bg-[#10131D] p-4 sm:p-6"
          style={{
            backgroundImage:
              'radial-gradient(60% 50% at 50% 0%, rgba(212, 168, 75, 0.08), transparent 70%)',
            boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.16)',
          }}
        >
          {showdownCountdown ? (
            <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
              <CountdownRing
                seconds={3}
                size={168}
                label="비공개 카드 동시 공개"
                onTick={(sec) => sound.countdownTick(sec)}
                onComplete={completeShowdownCountdown}
              />
              <button
                type="button"
                onClick={completeShowdownCountdown}
                className="mt-5 min-h-[44px] border border-[#D4A84B]/50 bg-[#0B0D14] px-6 py-2 font-sans text-xs font-semibold text-[#EAC46D] transition-colors hover:border-[#EAC46D]"
                style={{
                  boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.16)',
                }}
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
                  const accent = pid === 'player1' ? '#EAC46D' : '#93B5D6';
                  const symbol = pid === 'player1' ? '●' : '◆';
                  const isWinner = showdownResult.winnerId === pid;
                  return (
                    <BorderBeamCard
                      key={pid}
                      active={isWinner}
                      variant={
                        summary.isBust
                          ? 'red'
                          : pid === 'player1'
                            ? 'gold'
                            : 'steel'
                      }
                      innerClassName="p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="font-kr-display text-base font-bold"
                          style={{ color: accent }}
                        >
                          {symbol} {players[pid].name}
                        </span>

                        <div className="flex items-center gap-2 font-sans text-xs tabular-nums">
                          <span className="text-[#9CA3AF]">
                            {summary.cardCount}장
                          </span>
                          <span className="font-display text-2xl font-bold text-[#F6EEDC]">
                            합계{' '}
                            <CountUpNumber
                              value={summary.sum}
                              className="font-display"
                            />
                          </span>
                          {summary.isBust ? (
                            <span className="border border-[#D13838] bg-[#D13838]/25 px-2 py-0.5 font-bold text-[#FCA5A5]">
                              버스트
                            </span>
                          ) : isWinner ? (
                            <span
                              className="border px-2 py-0.5 font-bold"
                              style={{
                                borderColor: accent,
                                color: accent,
                              }}
                            >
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

              {/* 라운드 판정 결과 박스 */}
              <div className="hdp-goldline">
                <div
                  className="bg-[#0B0D14] p-5 text-center"
                  style={{
                    boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.2)',
                  }}
                >
                  {showdownResult.winnerId ? (
                    <h3 className="font-kr-display text-2xl font-bold text-[#F6EEDC]">
                      <span
                        style={{
                          color:
                            showdownResult.winnerId === 'player1'
                              ? '#EAC46D'
                              : '#93B5D6',
                        }}
                      >
                        {showdownResult.winnerId === 'player1' ? '●' : '◆'}{' '}
                        {players[showdownResult.winnerId].name}
                      </span>{' '}
                      라운드 승리 (
                      <CountUpNumber
                        value={pot}
                        prefix="+"
                        suffix="칩"
                        className="font-display text-[#EAC46D]"
                      />
                      )
                    </h3>
                  ) : (
                    <h3 className="font-kr-display text-2xl font-bold text-[#F6EEDC]">
                      무승부 — 팟 반분 (각{' '}
                      <CountUpNumber
                        value={showdownResult.p1Award}
                        prefix="+"
                        suffix="칩"
                        className="font-display text-[#EAC46D]"
                      />
                      )
                    </h3>
                  )}
                  <p className="mt-1.5 font-sans text-xs text-[#CBD2E1]">
                    {showdownResult.reasonLabel}
                    {showdownResult.carryOverNextRound > 0
                      ? ' · 홀수 나머지 1칩은 다음 라운드 팟으로 이월'
                      : showdownResult.oddReturnedToFirstMover
                        ? ` · 홀수 나머지 1칩은 선공(${players[firstMover].name}) 반환`
                        : ''}
                  </p>

                  <p className="mt-3 font-sans text-[11px] text-[#9CA3AF]">
                    {isMatchOverNext
                      ? '모든 정규 라운드가 종료되었습니다'
                      : `${round + 1}라운드 준비 완료`}
                  </p>

                  <button
                    type="button"
                    onClick={handleFinishRound}
                    className="mt-2 inline-flex min-h-[54px] w-full max-w-sm items-center justify-center gap-2 bg-gradient-to-b from-[#EAC46D] to-[#C89B3C] px-8 py-3 font-sans text-base font-bold text-[#0B0D14] transition-all hover:brightness-105 whitespace-nowrap"
                    style={{
                      boxShadow:
                        'inset 0 1px 0 rgba(255, 248, 225, 0.5), 0 10px 24px -8px rgba(212, 168, 75, 0.45)',
                    }}
                  >
                    <span>다음으로</span>
                    <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* 폴드 결과 화면 */}
      {phase === 'fold-result' && foldSummary && (
        <div className="hdp-goldline flex flex-1 flex-col">
          <div
            className="flex flex-1 flex-col items-center justify-center bg-[#10131D] p-8 text-center"
            style={{ boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.18)' }}
          >
            <div className="flex h-14 w-14 items-center justify-center border border-[#D13838] bg-[#0B0D14]">
              <Flag className="h-6 w-6 text-[#D13838]" aria-hidden="true" />
            </div>
            <h3 className="font-kr-display mt-4 text-2xl font-bold text-[#F6EEDC]">
              {players[foldSummary.foldedBy].name} 폴드 —{' '}
              <span
                style={{
                  color:
                    foldSummary.winnerId === 'player1' ? '#EAC46D' : '#93B5D6',
                }}
              >
                {foldSummary.winnerId === 'player1' ? '●' : '◆'}{' '}
                {players[foldSummary.winnerId].name}
              </span>{' '}
              <CountUpNumber
                value={foldSummary.awardedPot}
                prefix="+"
                suffix="칩"
                className="font-display text-[#EAC46D]"
              />{' '}
              획득
            </h3>
            <p className="mt-1.5 font-sans text-xs text-[#9CA3AF]">
              비공개 카드는 공개되지 않고 즉시 라운드가 종료되었습니다.
            </p>
            <button
              type="button"
              onClick={handleFinishRound}
              className="mt-6 inline-flex min-h-[54px] w-full max-w-sm items-center justify-center gap-2 bg-gradient-to-b from-[#EAC46D] to-[#C89B3C] px-8 py-3 font-sans text-base font-bold text-[#0B0D14] transition-all hover:brightness-105 whitespace-nowrap"
              style={{
                boxShadow:
                  'inset 0 1px 0 rgba(255, 248, 225, 0.5), 0 10px 24px -8px rgba(212, 168, 75, 0.45)',
              }}
            >
              <span>다음으로</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* 최종 동점 결정 (서든데스 라운드) */}
      {phase === 'tie-decision' && (
        <div className="hdp-goldline flex flex-1 flex-col">
          <div
            className="flex flex-1 flex-col items-center justify-center bg-[#10131D] p-8 text-center"
            style={{ boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.18)' }}
          >
            <div className="flex h-14 w-14 items-center justify-center border border-[#D4A84B] bg-[#0B0D14]">
              <Zap className="h-7 w-7 text-[#EAC46D]" aria-hidden="true" />
            </div>
            <p className="mt-4 font-sans text-xs font-semibold tracking-wider text-[#EAC46D]">
              최종 보유 칩 동점
            </p>
            <h3 className="font-kr-display mt-2 text-3xl font-bold text-[#F6EEDC]">
              최종 칩{' '}
              <CountUpNumber
                value={chips.player1}
                className="font-display text-[#EAC46D]"
              />{' '}
              :{' '}
              <CountUpNumber
                value={chips.player2}
                className="font-display text-[#93B5D6]"
              />{' '}
              동점
            </h3>
            <p className="mt-2 max-w-md font-sans text-sm text-[#CBD2E1]">
              정규 라운드 종료 시 보유 칩이 같습니다. 서든데스 1라운드를 추가로
              진행해 최종 승자를 가릴 수 있습니다.
            </p>

            <div className="mt-6 flex w-full max-w-md flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={handleAddSuddenDeathRound}
                className="inline-flex min-h-[54px] flex-1 items-center justify-center gap-2 bg-gradient-to-b from-[#EAC46D] to-[#C89B3C] px-5 py-3 font-sans text-sm font-bold text-[#0B0D14] transition-all hover:brightness-105 whitespace-nowrap"
                style={{
                  boxShadow: 'inset 0 1px 0 rgba(255, 248, 225, 0.5)',
                }}
              >
                <Zap className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>서든데스 라운드</span>
              </button>
              <button
                type="button"
                onClick={handleFullRematch}
                className="inline-flex min-h-[54px] flex-1 items-center justify-center gap-2 border border-[#2C344A] bg-[#0B0D14] px-5 py-3 font-sans text-sm font-bold text-[#F6EEDC] transition-colors hover:border-[#D4A84B] whitespace-nowrap"
                style={{
                  boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.14)',
                }}
              >
                <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>처음부터 재대결</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 최근 라운드 기록 */}
      {roundLogs.length > 0 && (
        <div
          className="border border-[#283044] bg-[#0E111A] px-4 py-3 font-sans text-xs"
          style={{ boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.12)' }}
        >
          <div className="font-semibold text-[#9CA3AF]">라운드 기록</div>
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1.5 tabular-nums text-[#CBD2E1]">
            {roundLogs.map((log) => (
              <span key={log.round}>
                <strong className="font-display text-[#EAC46D]">
                  {log.round}라운드
                </strong>{' '}
                (한계 {log.target} · 팟 {log.pot}) — {log.summary}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}