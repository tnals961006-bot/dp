import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  History,
  RotateCcw,
  Swords,
  Zap,
} from 'lucide-react';
import type { PlayerId, PlayersMap, SoundEffects } from '../types';
import { BorderBeamCard } from '../../components/common/BorderBeamCard';
import { CountdownRing } from '../../components/common/CountdownRing';
import { CountUpNumber } from '../../components/common/CountUpNumber';
import { HoldToConfirmButton } from '../../components/common/HoldToConfirmButton';
import { HoldToPeekBox } from '../../components/common/HoldToPeekBox';
import { fireConfetti } from '../../utils/confetti';
import { vibrateTurnArrival } from '../../utils/haptics';
import { DIGITS, TOTAL_ROUNDS, TUBE_SPECS } from './logic';
import type { GradationPhase, RoundRecord, SubmittedTube } from './types';
import { ArenaDuelTube, TubeVisual } from './TubeVisual';

interface BattlePhaseProps {
  phase: GradationPhase;
  round: number;
  firstMover: PlayerId;
  secondMover: PlayerId;
  players: PlayersMap;
  arrangements: Record<PlayerId, number[]>;
  usedSlots: Record<PlayerId, Record<number, number>>;
  scores: Record<PlayerId, number>;
  firstSubmission: SubmittedTube | null;
  secondSubmission: SubmittedTube | null;
  history: RoundRecord[];
  suddenDeathRound: number;
  suddenDeathP1Value: number | null;
  suddenDeathP2Value: number | null;
  sound: SoundEffects;
  onSubmitTube: (playerId: PlayerId, slotIndex: number) => void;
  onNextRound: () => void;
  onStartSuddenDeath: () => void;
  onRematch: () => void;
  onSubmitSuddenDeath: (playerId: PlayerId, value: number) => void;
  onContinueSuddenDeath: () => void;
}

export function BattlePhase({
  phase,
  round,
  firstMover,
  secondMover,
  players,
  arrangements,
  usedSlots,
  scores,
  firstSubmission,
  secondSubmission,
  history,
  suddenDeathRound,
  suddenDeathP1Value,
  suddenDeathP2Value,
  sound,
  onSubmitTube,
  onNextRound,
  onStartSuddenDeath,
  onRematch,
  onSubmitSuddenDeath,
  onContinueSuddenDeath,
}: BattlePhaseProps) {
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [selectedSdValue, setSelectedSdValue] = useState<number | null>(null);
  const [historyOpen, setHistoryOpen] = useState<boolean>(true);

  // 3-2-1 CountdownRing -> 3D flip reveal state
  const [countdownActive, setCountdownActive] = useState<boolean>(false);
  const [flipped, setFlipped] = useState<boolean>(false);
  const lastRevealKeyRef = useRef<string | null>(null);

  const activePlayerId: PlayerId | null =
    phase === 'turn-first'
      ? firstMover
      : phase === 'turn-second'
        ? secondMover
        : phase === 'sudden-death-p1'
          ? 'player1'
          : phase === 'sudden-death-p2'
            ? 'player2'
            : null;

  useEffect(() => {
    setSelectedSlot(null);
    setSelectedSdValue(null);
    if (activePlayerId) {
      vibrateTurnArrival();
    }
  }, [phase, round, suddenDeathRound, activePlayerId]);

  const revealKey =
    phase === 'round-reveal'
      ? `round-${round}`
      : phase === 'sudden-death-reveal'
        ? `sd-${suddenDeathRound}`
        : null;

  useEffect(() => {
    if (revealKey && lastRevealKeyRef.current !== revealKey) {
      lastRevealKeyRef.current = revealKey;
      setCountdownActive(true);
      setFlipped(false);
    } else if (!revealKey) {
      setCountdownActive(false);
      setFlipped(false);
    }
  }, [revealKey]);

  const p1Sub =
    firstSubmission?.playerId === 'player1'
      ? firstSubmission
      : secondSubmission?.playerId === 'player1'
        ? secondSubmission
        : null;
  const p2Sub =
    firstSubmission?.playerId === 'player2'
      ? firstSubmission
      : secondSubmission?.playerId === 'player2'
        ? secondSubmission
        : null;

  const latestRecord =
    phase === 'round-reveal' && history.length > 0
      ? history[history.length - 1]
      : null;

  const sdWinner: PlayerId | null =
    suddenDeathP1Value !== null && suddenDeathP2Value !== null
      ? suddenDeathP1Value > suddenDeathP2Value
        ? 'player1'
        : suddenDeathP2Value > suddenDeathP1Value
          ? 'player2'
          : null
      : null;

  const completeCountdownReveal = () => {
    setCountdownActive(false);
    setFlipped(true);
    sound.cardFlip();
    if (phase === 'round-reveal' && latestRecord?.winnerId) {
      const winnerRole = latestRecord.winnerId === 'player1' ? 'p1' : 'p2';
      const isFinalMatch = round >= TOTAL_ROUNDS && scores.player1 !== scores.player2;
      fireConfetti(winnerRole, isFinalMatch);
      if (isFinalMatch) {
        sound.gameVictory();
      } else {
        sound.roundWin();
      }
    } else if (phase === 'sudden-death-reveal' && sdWinner) {
      fireConfetti(sdWinner === 'player1' ? 'p1' : 'p2', true);
      sound.gameVictory();
    } else {
      sound.reveal();
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-3.5 px-1 pb-24 sm:gap-4 sm:pb-4">
      {/* Top Scoreboard with BorderBeamCard on active turn player */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12 sm:items-stretch sm:gap-3">
        <BorderBeamCard
          active={activePlayerId === 'player1'}
          variant="gold"
          className="sm:col-span-4"
          innerClassName="flex items-center justify-between gap-3 px-4 py-2.5 sm:py-3"
        >
          <div className="min-w-0">
            <div className="truncate font-kr-display text-sm font-black text-[#D4A84B] sm:text-base">
              P1 ● {players.player1.name}
            </div>
            <div className="text-[11px] text-[#9F9378]">
              {phase.startsWith('sudden-death')
                ? '서든데스'
                : firstMover === 'player1'
                  ? '선공 차례'
                  : '후공 차례'}
            </div>
          </div>
          <span
            data-testid="score-p1"
            className="font-display text-3xl font-bold text-[#F6EEDC] sm:text-4xl"
          >
            <CountUpNumber value={scores.player1} />
          </span>
        </BorderBeamCard>

        <div className="flex flex-col items-center justify-center border border-[#D4A84B]/25 bg-gradient-to-b from-[#171A24] to-[#0E1017] px-4 py-2.5 text-center shadow-[inset_0_1px_0_rgba(255,240,200,0.12)] sm:col-span-4 sm:py-3">
          <div className="hdp-gold-text font-display text-xs font-bold tracking-[0.22em]">
            {phase.startsWith('sudden-death')
              ? `SUDDEN DEATH #${suddenDeathRound}`
              : phase === 'tie-decision'
                ? 'FINAL TIE'
                : `ROUND ${round} / ${TOTAL_ROUNDS}`}
          </div>
          <div className="mt-0.5 font-kr-display text-sm font-black text-[#F6EEDC] sm:text-base">
            {phase === 'turn-first'
              ? `${players[firstMover].name} 선공 선택`
              : phase === 'turn-second'
                ? `${players[secondMover].name} 후공 대응`
                : phase === 'round-reveal'
                  ? '라운드 동시 공개'
                  : phase === 'tie-decision'
                    ? '7라운드 동점'
                    : phase.startsWith('sudden-death')
                      ? '단판 승부'
                      : '경기 종료'}
          </div>
        </div>

        <BorderBeamCard
          active={activePlayerId === 'player2'}
          variant="steel"
          className="sm:col-span-4"
          innerClassName="flex items-center justify-between gap-3 px-4 py-2.5 sm:py-3"
        >
          <span
            data-testid="score-p2"
            className="font-display text-3xl font-bold text-[#F6EEDC] sm:text-4xl"
          >
            <CountUpNumber value={scores.player2} />
          </span>
          <div className="min-w-0 text-right">
            <div className="truncate font-kr-display text-sm font-black text-[#93B5D6] sm:text-base">
              P2 ◆ {players.player2.name}
            </div>
            <div className="text-[11px] text-[#9F9378]">
              {phase.startsWith('sudden-death')
                ? '서든데스'
                : firstMover === 'player2'
                  ? '선공 차례'
                  : '후공 차례'}
            </div>
          </div>
        </BorderBeamCard>
      </div>

      {/* Collapsible Round History Table */}
      <div className="border border-white/10 bg-[#12151F]">
        <button
          type="button"
          onClick={() => {
            sound.click();
            setHistoryOpen((prev) => !prev);
          }}
          aria-expanded={historyOpen}
          className="flex w-full items-center justify-between px-4 py-2 text-left text-xs font-semibold text-[#CFC6B4] transition-colors hover:text-[#F6EEDC]"
        >
          <span className="inline-flex items-center gap-2">
            <History
              className="h-3.5 w-3.5 text-[#D4A84B]"
              aria-hidden="true"
            />
            <span>
              이전 라운드 기록 ({history.length} / {TOTAL_ROUNDS})
            </span>
          </span>
          {historyOpen ? (
            <ChevronUp className="h-4 w-4 text-[#9F9378]" aria-hidden="true" />
          ) : (
            <ChevronDown
              className="h-4 w-4 text-[#9F9378]"
              aria-hidden="true"
            />
          )}
        </button>

        {historyOpen && (
          <div className="border-t border-white/10 px-4 py-2">
            {history.length === 0 ? (
              <p className="py-1 text-center text-xs text-[#7E7665]">
                아직 완료된 라운드가 없습니다. 라운드가 끝나면 통 색상과 숫자가
                이곳에 기록됩니다.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[320px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-white/10 text-[#9F9378]">
                      <th className="py-1.5 pr-2 font-medium">라운드</th>
                      <th className="py-1.5 px-2 font-medium text-[#D4A84B]">
                        P1 ● {players.player1.name}
                      </th>
                      <th className="py-1.5 px-2 font-medium text-[#93B5D6]">
                        P2 ◆ {players.player2.name}
                      </th>
                      <th className="py-1.5 pl-2 text-right font-medium">
                        승자
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {history.map((rec) => (
                      <tr key={rec.round}>
                        <td className="py-1.5 pr-2 font-mono font-semibold tabular-nums text-[#CFC6B4]">
                          {rec.round}R{' '}
                          <span className="text-[10px] text-[#7E7665]">
                            ({rec.firstMover === 'player1' ? 'P1선' : 'P2선'})
                          </span>
                        </td>
                        <td className="py-1.5 px-2">
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              className="inline-block h-3 w-3 shrink-0 border border-white/25"
                              style={{ backgroundColor: rec.player1.colorHex }}
                              aria-hidden="true"
                            />
                            <span className="text-[#9F9378]">
                              {rec.player1.colorLabel}
                            </span>
                            <span className="font-display text-sm font-bold tabular-nums text-[#F6EEDC]">
                              {rec.player1.value}
                            </span>
                          </span>
                        </td>
                        <td className="py-1.5 px-2">
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              className="inline-block h-3 w-3 shrink-0 border border-white/25"
                              style={{ backgroundColor: rec.player2.colorHex }}
                              aria-hidden="true"
                            />
                            <span className="text-[#9F9378]">
                              {rec.player2.colorLabel}
                            </span>
                            <span className="font-display text-sm font-bold tabular-nums text-[#F6EEDC]">
                              {rec.player2.value}
                            </span>
                          </span>
                        </td>
                        <td className="py-1.5 pl-2 text-right font-semibold">
                          {rec.winnerId === 'player1' ? (
                            <span className="text-[#D4A84B]">
                              P1 ● {players.player1.name}
                            </span>
                          ) : rec.winnerId === 'player2' ? (
                            <span className="text-[#93B5D6]">
                              P2 ◆ {players.player2.name}
                            </span>
                          ) : (
                            <span className="text-[#9F9378]">무승부</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Main Battle Arena Card */}
      <div
        className="hdp-noise relative flex flex-1 flex-col justify-between overflow-hidden border border-white/10 bg-[#12151F] p-3.5 sm:p-6"
        style={{
          backgroundImage:
            'radial-gradient(65% 55% at 50% 0%, rgba(212,168,75,0.08), transparent 70%)',
        }}
      >
        {/* CASE 1: Regular Turn (First or Second Mover) */}
        {(phase === 'turn-first' || phase === 'turn-second') &&
          activePlayerId && (
            <>
              {/* Opponent Clue Area */}
              <div className="flex flex-col items-center justify-center border border-white/10 bg-[#0A0C12]/90 px-4 py-4 text-center sm:py-5">
                {phase === 'turn-first' ? (
                  <>
                    <Swords
                      className="h-5 w-5 text-[#D4A84B] sm:h-6 sm:w-6"
                      aria-hidden="true"
                    />
                    <h3 className="mt-1.5 font-kr-display text-lg font-black text-[#F6EEDC] sm:text-2xl">
                      <span
                        style={{
                          color:
                            activePlayerId === 'player1'
                              ? '#D4A84B'
                              : '#93B5D6',
                        }}
                      >
                        {activePlayerId === 'player1' ? 'P1 ●' : 'P2 ◆'}{' '}
                        {players[activePlayerId].name}
                      </span>
                      의 선공 차례입니다
                    </h3>
                    <p className="mt-1 text-xs text-[#9F9378]">
                      아래 남은 통 중 1개를 선택하세요. 상대에게는 선택한 통의
                      색깔만 공개됩니다.
                    </p>
                  </>
                ) : (
                  firstSubmission && (
                    <div className="flex flex-col items-center">
                      <p className="text-xs font-semibold text-[#9F9378]">
                        선공{' '}
                        <span
                          className="font-kr-display font-bold"
                          style={{
                            color:
                              firstMover === 'player1' ? '#D4A84B' : '#93B5D6',
                          }}
                        >
                          {firstMover === 'player1' ? 'P1 ●' : 'P2 ◆'}{' '}
                          {players[firstMover].name}
                        </span>
                        이(가) 제출한 통 (숫자 비공개)
                      </p>
                      <div className="mt-3">
                        <ArenaDuelTube
                          playerName={players[firstMover].name}
                          playerSymbol={
                            firstMover === 'player1' ? 'P1 ●' : 'P2 ◆'
                          }
                          playerAccent={
                            firstMover === 'player1' ? '#D4A84B' : '#93B5D6'
                          }
                          roleLabel="선공 제출"
                          colorHex={firstSubmission.colorHex}
                          colorLabel={firstSubmission.colorLabel}
                          isLightSurface={
                            TUBE_SPECS[firstSubmission.slotIndex].isLightSurface
                          }
                          value={null}
                          revealed={false}
                        />
                      </div>
                    </div>
                  )
                )}
              </div>

              {/* Secret Arrangement Overview protected by HoldToPeekBox */}
              <div className="mt-3.5">
                <HoldToPeekBox
                  label={`${activePlayerId === 'player1' ? 'P1 ●' : 'P2 ◆'} ${players[activePlayerId].name} 내 비밀 숫자 배치 (길게 눌러 확인)`}
                  hint="거실 훔쳐보기 방지 · 손을 떼면 즉시 블러 처리됩니다"
                  accentColor={
                    activePlayerId === 'player1' ? '#D4A84B' : '#6B8CAE'
                  }
                >
                  <div className="grid grid-cols-7 gap-1.5 text-center">
                    {TUBE_SPECS.map((spec) => {
                      const usedRoundNum =
                        usedSlots[activePlayerId][spec.index] ?? null;
                      const val = arrangements[activePlayerId][spec.index];
                      return (
                        <div
                          key={spec.index}
                          className={`border py-2 ${
                            usedRoundNum !== null ? 'opacity-35' : ''
                          }`}
                          style={{
                            backgroundColor: spec.hex,
                            borderColor: '#283044',
                            color: spec.isLightSurface ? '#0B0D14' : '#F6EEDC',
                          }}
                        >
                          <div className="font-mono text-[10px] opacity-75">
                            {spec.index + 1}번
                          </div>
                          <div className="font-display text-xl font-bold tabular-nums">
                            {usedRoundNum !== null ? `${usedRoundNum}R` : val}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </HoldToPeekBox>
              </div>

              {/* Active Player's 7 Selectable Tubes Hand */}
              <div className="mt-3.5">
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#F6EEDC]">
                    제출할 통 선택 (번호·색상 기준)
                  </span>
                  <span className="font-mono tabular-nums text-[#9F9378]">
                    남은 통:{' '}
                    {7 - Object.keys(usedSlots[activePlayerId]).length} / 7
                  </span>
                </div>

                <div className="grid grid-cols-7 gap-1.5 sm:gap-2.5">
                  {TUBE_SPECS.map((spec) => {
                    const usedRoundNum =
                      usedSlots[activePlayerId][spec.index] ?? null;
                    const val = arrangements[activePlayerId][spec.index];

                    return (
                      <TubeVisual
                        key={spec.index}
                        spec={spec}
                        value={val}
                        hidden={selectedSlot !== spec.index}
                        usedRound={usedRoundNum}
                        selected={selectedSlot === spec.index}
                        accentHex={
                          activePlayerId === 'player1' ? '#D4A84B' : '#93B5D6'
                        }
                        size="compact"
                        onClick={() => {
                          sound.click();
                          setSelectedSlot(spec.index);
                        }}
                      />
                    );
                  })}
                </div>

                {/* Symmetric Monochrome Spectrum Bar */}
                <div
                  aria-hidden="true"
                  className="mt-2.5 h-[3px] w-full rounded-full border border-white/10"
                  style={{
                    background:
                      'linear-gradient(90deg, #111318 0%, #4B5563 18%, #9CA3AF 35%, #FAF7F0 50%, #9CA3AF 65%, #4B5563 82%, #111318 100%)',
                  }}
                />

                <div className="mt-4 flex justify-end">
                  <div className="w-full sm:w-auto sm:min-w-[260px]">
                    <HoldToConfirmButton
                      variant={activePlayerId === 'player1' ? 'gold' : 'steel'}
                      disabled={selectedSlot === null}
                      className="min-h-[56px]"
                      onConfirm={() => {
                        if (selectedSlot === null) return;
                        onSubmitTube(activePlayerId, selectedSlot);
                      }}
                    >
                      <span>
                        {phase === 'turn-first'
                          ? '통 제출 확정 · 기기 넘기기'
                          : '통 제출 확정 · 동시 공개'}
                      </span>
                      <ArrowRight
                        className="h-4 w-4 shrink-0"
                        aria-hidden="true"
                      />
                    </HoldToConfirmButton>
                  </div>
                </div>
              </div>
            </>
          )}

        {/* CASE 2: Simultaneous Reveal & Round Judgment (CountdownRing -> 3D Flip) */}
        {phase === 'round-reveal' && p1Sub && p2Sub && latestRecord && (
          <div className="flex flex-1 flex-col items-center justify-center py-4">
            {countdownActive ? (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <CountdownRing
                  seconds={3}
                  size={168}
                  label={`${round}라운드 숫자 동시 공개`}
                  onTick={(sec) => sound.countdownTick(sec)}
                  onComplete={completeCountdownReveal}
                />
                <button
                  type="button"
                  onClick={completeCountdownReveal}
                  className="mt-5 min-h-[44px] border border-white/15 bg-[#0A0C12] px-5 py-2 text-xs font-semibold text-[#CFC6B4] hover:border-[#D4A84B] hover:text-[#EAC46D]"
                >
                  즉시 공개
                </button>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-center gap-6 sm:gap-12">
                  <ArenaDuelTube
                    playerName={players.player1.name}
                    playerSymbol="P1 ●"
                    playerAccent="#D4A84B"
                    roleLabel={firstMover === 'player1' ? '선공' : '후공'}
                    colorHex={p1Sub.colorHex}
                    colorLabel={p1Sub.colorLabel}
                    isLightSurface={TUBE_SPECS[p1Sub.slotIndex].isLightSurface}
                    value={p1Sub.value}
                    revealed={flipped}
                    isWinner={latestRecord.winnerId === 'player1'}
                    isDraw={latestRecord.winnerId === null}
                  />

                  <div className="font-display text-2xl font-bold italic text-[#D13838]">
                    VS
                  </div>

                  <ArenaDuelTube
                    playerName={players.player2.name}
                    playerSymbol="P2 ◆"
                    playerAccent="#93B5D6"
                    roleLabel={firstMover === 'player2' ? '선공' : '후공'}
                    colorHex={p2Sub.colorHex}
                    colorLabel={p2Sub.colorLabel}
                    isLightSurface={TUBE_SPECS[p2Sub.slotIndex].isLightSurface}
                    value={p2Sub.value}
                    revealed={flipped}
                    isWinner={latestRecord.winnerId === 'player2'}
                    isDraw={latestRecord.winnerId === null}
                  />
                </div>

                <div className="mt-6 w-full max-w-md border border-[#D4A84B]/30 bg-[#0A0C12] px-5 py-4 text-center shadow-[inset_0_1px_0_rgba(255,240,200,0.14)]">
                  {latestRecord.winnerId ? (
                    <p className="font-kr-display text-xl font-black text-[#F6EEDC]">
                      <span
                        style={{
                          color:
                            latestRecord.winnerId === 'player1'
                              ? '#D4A84B'
                              : '#93B5D6',
                        }}
                      >
                        {latestRecord.winnerId === 'player1' ? 'P1 ●' : 'P2 ◆'}{' '}
                        {players[latestRecord.winnerId].name}
                      </span>{' '}
                      라운드 승리 (+1점)
                    </p>
                  ) : (
                    <p className="font-kr-display text-xl font-black text-[#CFC6B4]">
                      동점 무승부 — 양측 0점
                    </p>
                  )}
                  <p className="mt-1 font-mono text-sm tabular-nums text-[#9F9378]">
                    {players.player1.name} {p1Sub.value} : {p2Sub.value}{' '}
                    {players.player2.name}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={onNextRound}
                  className="mt-5 inline-flex min-h-[56px] w-full max-w-sm items-center justify-center gap-2 bg-gradient-to-b from-[#EAC46D] to-[#C89B3C] px-8 py-3 text-base font-bold text-[#0B0D14] shadow-[0_8px_24px_-6px_rgba(212,168,75,0.5)] transition-all hover:brightness-105 whitespace-nowrap"
                >
                  <span>
                    {round < TOTAL_ROUNDS ? '다음 라운드' : '최종 결과 확인'}
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </button>
              </>
            )}
          </div>
        )}

        {/* CASE 3: Tie After 7 Rounds Decision */}
        {phase === 'tie-decision' && (
          <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
            <div className="flex h-14 w-14 items-center justify-center border border-[#D4A84B] bg-[#0A0C12]">
              <Zap className="h-7 w-7 text-[#D4A84B]" aria-hidden="true" />
            </div>
            <p className="mt-4 font-display text-xs tracking-[0.24em] text-[#D4A84B]">
              DRAW AFTER 7 ROUNDS
            </p>
            <h3 className="mt-2 font-kr-display text-3xl font-black text-[#F6EEDC]">
              최종 점수 <CountUpNumber value={scores.player1} /> :{' '}
              <CountUpNumber value={scores.player2} /> 동점!
            </h3>
            <p className="mt-2 max-w-md text-sm text-[#CFC6B4]">
              7라운드 접전 끝에 승부가 가려지지 않았습니다. 단판 서든데스로 즉시
              승자를 결정하거나, 처음부터 재대결을 진행할 수 있습니다.
            </p>

            <div className="mt-7 flex w-full max-w-md flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={onStartSuddenDeath}
                className="inline-flex min-h-[56px] flex-1 items-center justify-center gap-2 bg-gradient-to-b from-[#EAC46D] to-[#C89B3C] px-5 py-3 text-sm font-bold text-[#0B0D14] transition-all hover:brightness-105 whitespace-nowrap"
              >
                <Zap className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>서든데스 (단판 승부)</span>
              </button>

              <button
                type="button"
                onClick={onRematch}
                className="inline-flex min-h-[56px] flex-1 items-center justify-center gap-2 border border-white/15 bg-[#0A0C12] px-5 py-3 text-sm font-bold text-[#F6EEDC] transition-colors hover:border-[#D4A84B] whitespace-nowrap"
              >
                <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>무승부 — 재대결</span>
              </button>
            </div>
          </div>
        )}

        {/* CASE 4: Sudden Death Secret Pick (P1 / P2) */}
        {(phase === 'sudden-death-p1' || phase === 'sudden-death-p2') &&
          activePlayerId && (
            <div className="flex flex-1 flex-col justify-between py-2">
              <div className="border border-[#C0392B]/60 bg-[#C0392B]/10 p-5 text-center">
                <p className="font-display text-xs tracking-[0.22em] text-[#E56B5E]">
                  SUDDEN DEATH · ROUND {suddenDeathRound}
                </p>
                <h3 className="mt-1.5 font-kr-display text-xl font-black text-[#F6EEDC]">
                  <span
                    style={{
                      color:
                        activePlayerId === 'player1' ? '#D4A84B' : '#93B5D6',
                    }}
                  >
                    {activePlayerId === 'player1' ? 'P1 ●' : 'P2 ◆'}{' '}
                    {players[activePlayerId].name}
                  </span>{' '}
                  비밀 숫자 선택 (0~9)
                </h3>
                <p className="mt-1 text-xs text-[#CFC6B4]">
                  단판 심리전! 두 플레이어의 숫자를 동시에 공개해 더 높은 숫자가
                  최종 승리합니다.
                </p>
              </div>

              <div className="mt-5 grid grid-cols-5 gap-2 sm:grid-cols-10">
                {DIGITS.map((d) => {
                  const isSelected = selectedSdValue === d;
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => {
                        sound.click();
                        setSelectedSdValue(d);
                      }}
                      className={`flex min-h-[60px] items-center justify-center border font-display text-xl font-bold tabular-nums transition-colors ${
                        isSelected
                          ? activePlayerId === 'player1'
                            ? 'border-[#D4A84B] bg-[#D4A84B] text-[#0B0D14]'
                            : 'border-[#6B8CAE] bg-[#6B8CAE] text-[#0B0D14]'
                          : 'border-white/10 bg-[#0A0C12] text-[#F6EEDC] hover:border-[#D4A84B]'
                      }`}
                    >
                      {d}
                    </button>
                  );
                })}
              </div>

              <div className="mt-5 flex justify-end">
                <div className="w-full sm:w-auto sm:min-w-[260px]">
                  <HoldToConfirmButton
                    variant={activePlayerId === 'player1' ? 'gold' : 'steel'}
                    disabled={selectedSdValue === null}
                    className="min-h-[56px]"
                    onConfirm={() => {
                      if (selectedSdValue === null) return;
                      onSubmitSuddenDeath(activePlayerId, selectedSdValue);
                    }}
                  >
                    <span>
                      {phase === 'sudden-death-p1'
                        ? '선택 확정 · 기기 넘기기'
                        : '선택 확정 · 최종 공개'}
                    </span>
                    <ArrowRight
                      className="h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                  </HoldToConfirmButton>
                </div>
              </div>
            </div>
          )}

        {/* CASE 5: Sudden Death Reveal */}
        {phase === 'sudden-death-reveal' &&
          suddenDeathP1Value !== null &&
          suddenDeathP2Value !== null && (
            <div className="flex flex-1 flex-col items-center justify-center py-4">
              {countdownActive ? (
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <CountdownRing
                    seconds={3}
                    size={168}
                    label="서든데스 최종 공개"
                    onTick={(sec) => sound.countdownTick(sec)}
                    onComplete={completeCountdownReveal}
                  />
                  <button
                    type="button"
                    onClick={completeCountdownReveal}
                    className="mt-5 min-h-[44px] border border-white/15 bg-[#0A0C12] px-5 py-2 text-xs font-semibold text-[#CFC6B4] hover:border-[#D4A84B] hover:text-[#EAC46D]"
                  >
                    즉시 공개
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-center gap-6 sm:gap-12">
                    <ArenaDuelTube
                      playerName={players.player1.name}
                      playerSymbol="P1 ●"
                      playerAccent="#D4A84B"
                      roleLabel="서든데스"
                      colorHex="#111318"
                      colorLabel="검정"
                      isLightSurface={false}
                      value={suddenDeathP1Value}
                      revealed={flipped}
                      isWinner={sdWinner === 'player1'}
                      isDraw={sdWinner === null}
                    />

                    <div className="font-display text-2xl font-bold italic text-[#C0392B]">
                      VS
                    </div>

                    <ArenaDuelTube
                      playerName={players.player2.name}
                      playerSymbol="P2 ◆"
                      playerAccent="#93B5D6"
                      roleLabel="서든데스"
                      colorHex="#111318"
                      colorLabel="검정"
                      isLightSurface={false}
                      value={suddenDeathP2Value}
                      revealed={flipped}
                      isWinner={sdWinner === 'player2'}
                      isDraw={sdWinner === null}
                    />
                  </div>

                  <div className="mt-6 w-full max-w-md border border-[#D4A84B]/30 bg-[#0A0C12] px-5 py-4 text-center">
                    {sdWinner ? (
                      <p className="font-kr-display text-xl font-black text-[#F6EEDC]">
                        <span
                          style={{
                            color:
                              sdWinner === 'player1' ? '#D4A84B' : '#93B5D6',
                          }}
                        >
                          {sdWinner === 'player1' ? 'P1 ●' : 'P2 ◆'}{' '}
                          {players[sdWinner].name}
                        </span>{' '}
                        서든데스 최종 승리!
                      </p>
                    ) : (
                      <p className="font-kr-display text-xl font-black text-[#E56B5E]">
                        다시 동점! 서든데스 재진행
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={onContinueSuddenDeath}
                    className="mt-5 inline-flex min-h-[56px] w-full max-w-sm items-center justify-center gap-2 bg-gradient-to-b from-[#EAC46D] to-[#C89B3C] px-8 py-3 text-base font-bold text-[#0B0D14] transition-all hover:brightness-105 whitespace-nowrap"
                  >
                    <span>
                      {sdWinner ? '최종 우승 결과 보기' : '서든데스 다시 진행'}
                    </span>
                    <ArrowRight
                      className="h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                  </button>
                </>
              )}
            </div>
          )}
      </div>
    </div>
  );
}