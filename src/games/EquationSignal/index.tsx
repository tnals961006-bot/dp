import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Crown,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import type { GameModuleProps, PlayerId } from '../types';
import { getOpponentId } from '../../utils/tournament';
import { BorderBeamCard } from '../../components/common/BorderBeamCard';
import { CountUpNumber } from '../../components/common/CountUpNumber';
import { HoldToPeekBox } from '../../components/common/HoldToPeekBox';
import { fireConfetti } from '../../utils/confetti';
import { vibrateTurnArrival } from '../../utils/haptics';
import {
  EQUATION_LENGTH,
  computeKeypadStates,
  evaluateGuess,
  normalizeKeyboardChar,
  validateEquation,
} from './logic';
import type { EquationSignalPhase, GuessEntry } from './types';
import { EquationRow } from './EquationRow';
import { VirtualKeypad } from './VirtualKeypad';
import { OptionsScreen, SecretSetupPhase } from './SecretSetupPhase';

export function EquationSignalGame({
  players,
  sound,
  onGameEnd,
  onRequestCurtain,
}: GameModuleProps) {
  const [phase, setPhase] = useState<EquationSignalPhase>('options');
  const [lastChanceEnabled, setLastChanceEnabled] = useState<boolean>(true);
  const [secrets, setSecrets] = useState<Record<PlayerId, string>>({
    player1: '',
    player2: '',
  });
  const [guesses, setGuesses] = useState<Record<PlayerId, GuessEntry[]>>({
    player1: [],
    player2: [],
  });
  const [turnPlayer, setTurnPlayer] = useState<PlayerId>('player1');
  const [viewingBoard, setViewingBoard] = useState<PlayerId>('player1');
  const [currentInput, setCurrentInput] = useState<string>('');
  const [inputError, setInputError] = useState<string | null>(null);
  const [p1SolvedAwaitingLastChance, setP1SolvedAwaitingLastChance] =
    useState<boolean>(false);
  const [winnerId, setWinnerId] = useState<PlayerId | null>(null);
  const [resetKey, setResetKey] = useState<number>(0);

  // Vibrate on turn arrival during playing phase
  useEffect(() => {
    if (phase === 'playing') {
      vibrateTurnArrival();
    }
  }, [phase, turnPlayer]);

  // Fire victory confetti + fanfare when entering reveal-summary with a winner
  useEffect(() => {
    if (phase === 'reveal-summary' && winnerId) {
      fireConfetti(winnerId === 'player1' ? 'p1' : 'p2', true);
      sound.gameVictory();
    }
  }, [phase, sound, winnerId]);

  const handleStartSetup = useCallback(() => {
    setPhase('setup-p1');
    sound.playCurtain();
    onRequestCurtain(
      'player1',
      `${players.player1.name}의 9칸 비밀 정답 수식을 설정합니다.`
    );
  }, [onRequestCurtain, players.player1.name, sound]);

  const handleP1SecretConfirmed = useCallback(
    (eq: string) => {
      setSecrets((prev) => ({ ...prev, player1: eq }));
      setPhase('setup-p2');
      sound.playCurtain();
      onRequestCurtain(
        'player2',
        `${players.player2.name}의 9칸 비밀 정답 수식을 설정합니다.`
      );
    },
    [onRequestCurtain, players.player2.name, sound]
  );

  const handleP2SecretConfirmed = useCallback((eq: string) => {
    setSecrets((prev) => ({ ...prev, player2: eq }));
    setGuesses({ player1: [], player2: [] });
    setTurnPlayer('player1');
    setViewingBoard('player1');
    setCurrentInput('');
    setInputError(null);
    setP1SolvedAwaitingLastChance(false);
    setWinnerId(null);
    setPhase('playing');
  }, []);

  const activeKeyStates = useMemo(
    () => computeKeypadStates(guesses[turnPlayer]),
    [guesses, turnPlayer]
  );

  const handleSubmitGuess = useCallback(() => {
    if (phase !== 'playing') return;
    const validation = validateEquation(currentInput);
    if (!validation.valid) {
      sound.playLose();
      setInputError(validation.error ?? '유효한 9칸 수식이 아닙니다.');
      return;
    }

    const oppId = getOpponentId(turnPlayer);
    const signals = evaluateGuess(currentInput, secrets[oppId]);
    const isSolved = signals.every((s) => s === 'green');

    const entry: GuessEntry = {
      guess: currentInput,
      signals,
      isSolved,
    };

    setGuesses((prev) => ({
      ...prev,
      [turnPlayer]: [...prev[turnPlayer], entry],
    }));
    setCurrentInput('');
    setInputError(null);

    if (isSolved) {
      sound.reveal();
    } else {
      sound.cardFlip();
    }

    // Outcome resolution (UNCHANGED rule logic)
    if (turnPlayer === 'player1') {
      if (isSolved) {
        if (lastChanceEnabled) {
          setP1SolvedAwaitingLastChance(true);
          setTurnPlayer('player2');
          setViewingBoard('player2');
          sound.countdownTick(1);
          return;
        }
        setWinnerId('player1');
        setPhase('reveal-summary');
        return;
      }

      setTurnPlayer('player2');
      setViewingBoard('player2');
      return;
    }

    if (p1SolvedAwaitingLastChance) {
      if (isSolved) {
        setWinnerId(null);
        setPhase('draw-summary');
        return;
      }
      setWinnerId('player1');
      setPhase('reveal-summary');
      return;
    }

    if (isSolved) {
      setWinnerId('player2');
      setPhase('reveal-summary');
      return;
    }

    setTurnPlayer('player1');
    setViewingBoard('player1');
  }, [
    currentInput,
    lastChanceEnabled,
    p1SolvedAwaitingLastChance,
    phase,
    secrets,
    sound,
    turnPlayer,
  ]);

  // Keyboard support during deduction
  useEffect(() => {
    if (phase !== 'playing') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (document.querySelector('[role="dialog"]')) return;
      if (e.key === 'Backspace') {
        e.preventDefault();
        setInputError(null);
        setCurrentInput((prev) => prev.slice(0, -1));
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        handleSubmitGuess();
        return;
      }
      const norm = normalizeKeyboardChar(e.key);
      if (norm && currentInput.length < EQUATION_LENGTH) {
        e.preventDefault();
        setInputError(null);
        setCurrentInput((prev) => prev + norm);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentInput.length, handleSubmitGuess, phase]);

  const handleConfirmMatchEnd = useCallback(() => {
    if (!winnerId) return;
    const loserId = getOpponentId(winnerId);
    const turnsTaken = guesses[winnerId].length;
    setPhase('finished');
    onGameEnd({
      winnerId,
      loserId,
      reason: `${turnsTaken}턴 만에 상대 수식 해독 성공`,
    });
  }, [guesses, onGameEnd, winnerId]);

  const handleRematch = useCallback(() => {
    sound.click();
    setSecrets({ player1: '', player2: '' });
    setGuesses({ player1: [], player2: [] });
    setCurrentInput('');
    setInputError(null);
    setP1SolvedAwaitingLastChance(false);
    setWinnerId(null);
    setResetKey((k) => k + 1);
    setPhase('options');
  }, [sound]);

  if (phase === 'options') {
    return (
      <OptionsScreen
        players={players}
        lastChanceEnabled={lastChanceEnabled}
        sound={sound}
        onToggleLastChance={() => setLastChanceEnabled((v) => !v)}
        onStartSetup={handleStartSetup}
      />
    );
  }

  if (phase === 'setup-p1') {
    return (
      <SecretSetupPhase
        key={`p1-${resetKey}`}
        player={players.player1}
        stepNumber={1}
        sound={sound}
        onConfirmSecret={handleP1SecretConfirmed}
      />
    );
  }

  if (phase === 'setup-p2') {
    return (
      <SecretSetupPhase
        key={`p2-${resetKey}`}
        player={players.player2}
        stepNumber={2}
        sound={sound}
        onConfirmSecret={handleP2SecretConfirmed}
      />
    );
  }

  // Reveal Answers & Final Verdict (Win or Draw)
  if (phase === 'reveal-summary' || phase === 'draw-summary') {
    const isDraw = phase === 'draw-summary';
    const winnerAccent = winnerId === 'player1' ? '#D4A84B' : '#93B5D6';
    const winnerSymbol = winnerId === 'player1' ? 'P1 ●' : 'P2 ◆';

    return (
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center py-4">
        <BorderBeamCard
          active
          variant={isDraw ? 'gold' : winnerId === 'player1' ? 'gold' : 'steel'}
          className="w-full"
          innerClassName="p-6 sm:p-8"
        >
          <div className="text-center">
            <div
              className="mx-auto flex h-16 w-16 items-center justify-center border bg-[#0B0D14]"
              style={{ borderColor: isDraw ? '#D4A84B' : winnerAccent }}
            >
              <Crown
                className="h-8 w-8"
                style={{ color: isDraw ? '#D4A84B' : winnerAccent }}
                aria-hidden="true"
              />
            </div>

            <p className="mt-4 font-display text-xs tracking-[0.24em] text-[#8B93A7]">
              {isDraw ? 'SIMULTANEOUS SOLVE · DRAW' : 'EQUATION CRACKED'}
            </p>

            <h2 className="mt-2 text-3xl font-bold text-[#F3F4F6]">
              {isDraw ? (
                '동시 해독 무승부!'
              ) : (
                <>
                  <span style={{ color: winnerAccent }}>
                    {winnerSymbol} {winnerId ? players[winnerId].name : ''}
                  </span>{' '}
                  해독 성공!
                </>
              )}
            </h2>

            <p className="mt-1.5 text-sm text-[#B4BCCF]">
              {isDraw
                ? '후공이 마지막 동점 기회에서 극적으로 정답을 맞혔습니다! 양측의 비밀 수식을 공개합니다.'
                : '양 플레이어가 숨겨 둔 9칸 비밀 정답 수식이 모두 공개되었습니다.'}
            </p>
          </div>

          {/* Both Secret Equations Revealed */}
          <div className="mt-6 space-y-4 border-y border-[#283044] py-5">
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-bold text-[#D4A84B]">
                  P1 ● {players.player1.name}의 비밀 정답 수식
                </span>
                <span className="font-mono tabular-nums text-[#8B93A7]">
                  P2 ◆ {players.player2.name} 추리{' '}
                  <CountUpNumber value={guesses.player2.length} suffix="회" />
                </span>
              </div>
              <EquationRow
                value={secrets.player1}
                signals={Array(EQUATION_LENGTH).fill('green')}
                compact
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-bold text-[#93B5D6]">
                  P2 ◆ {players.player2.name}의 비밀 정답 수식
                </span>
                <span className="font-mono tabular-nums text-[#8B93A7]">
                  P1 ● {players.player1.name} 추리{' '}
                  <CountUpNumber value={guesses.player1.length} suffix="회" />
                </span>
              </div>
              <EquationRow
                value={secrets.player2}
                signals={Array(EQUATION_LENGTH).fill('green')}
                compact
              />
            </div>
          </div>

          <div className="mt-6 flex justify-center">
            {isDraw ? (
              <button
                type="button"
                onClick={handleRematch}
                className="inline-flex min-h-[56px] w-full max-w-sm items-center justify-center gap-2 bg-[#D4A84B] px-8 py-3 text-base font-bold text-[#0B0D14] transition-colors hover:bg-[#EAC46D] whitespace-nowrap"
              >
                <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>무승부 — 새 수식으로 재대결</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleConfirmMatchEnd}
                className="inline-flex min-h-[56px] w-full max-w-sm items-center justify-center gap-2 bg-[#D4A84B] px-8 py-3 text-base font-bold text-[#0B0D14] transition-colors hover:bg-[#EAC46D] whitespace-nowrap"
              >
                <span>최종 결과 확인</span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
            )}
          </div>
        </BorderBeamCard>
      </div>
    );
  }

  // PLAYING PHASE (Deduction)
  const isP1Turn = turnPlayer === 'player1';
  const turnAccent = isP1Turn ? '#D4A84B' : '#93B5D6';
  const turnSymbol = isP1Turn ? 'P1 ●' : 'P2 ◆';
  const turnVariant = isP1Turn ? 'gold' : 'steel';

  const viewedGuesses = guesses[viewingBoard];
  const isViewingOwnBoard = viewingBoard === turnPlayer;
  const liveFullCheck =
    currentInput.length === EQUATION_LENGTH
      ? validateEquation(currentInput)
      : null;
  const displayedError =
    inputError ??
    (liveFullCheck && !liveFullCheck.valid
      ? (liveFullCheck.error ?? null)
      : null);

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-between gap-3.5 px-1">
      {/* Top Board Switcher Tabs with BorderBeamCard on Active Player */}
      <div
        role="tablist"
        aria-label="추리 보드 전환"
        className="grid grid-cols-2 gap-3"
      >
        {(['player1', 'player2'] as const).map((pid) => {
          const isSelected = viewingBoard === pid;
          const isCurrentTurn = turnPlayer === pid;
          const accent = pid === 'player1' ? '#D4A84B' : '#93B5D6';
          const sym = pid === 'player1' ? 'P1 ●' : 'P2 ◆';

          return (
            <BorderBeamCard
              key={pid}
              active={isCurrentTurn}
              variant={pid === 'player1' ? 'gold' : 'steel'}
            >
              <button
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => {
                  sound.click();
                  setViewingBoard(pid);
                }}
                className={`flex min-h-[54px] w-full items-center justify-between gap-2 px-4 py-2.5 text-left transition-colors ${
                  isSelected
                    ? 'bg-[#0B0D14]/65 text-[#F3F4F6]'
                    : 'bg-transparent text-[#8B93A7] hover:text-[#F3F4F6]'
                }`}
              >
                <div className="min-w-0">
                  <div
                    className="truncate text-sm font-bold"
                    style={{ color: isSelected || isCurrentTurn ? accent : undefined }}
                  >
                    {sym} {players[pid].name}
                  </div>
                  <div className="text-[11px] text-[#8B93A7]">
                    {isCurrentTurn ? '현재 추리 차례' : '추리 보드 보기'}
                  </div>
                </div>

                <div className="shrink-0 text-right font-mono">
                  <div
                    className="text-xl font-bold"
                    style={{ color: accent }}
                  >
                    <CountUpNumber value={guesses[pid].length} />
                  </div>
                  <div className="text-[10px] text-[#8B93A7]">시도</div>
                </div>
              </button>
            </BorderBeamCard>
          );
        })}
      </div>

      {/* Anti-Peeking HoldToPeekBox for Active Player's Secret Target Equation */}
      <HoldToPeekBox
        label={`${turnSymbol} ${players[turnPlayer].name} 내 정답 수식 (길게 눌러 확인)`}
        hint="거실 훔쳐보기 방지 · 손을 떼면 즉시 가려집니다"
        accentColor={turnAccent}
      >
        <div className="py-1 text-center">
          <p className="text-[11px] text-[#8B93A7]">
            {turnSymbol} {players[turnPlayer].name}의 비밀 정답 수식
          </p>
          <p
            className="mt-1 font-mono text-2xl font-bold tracking-[0.18em] tabular-nums"
            style={{ color: turnAccent }}
          >
            {secrets[turnPlayer]}
          </p>
        </div>
      </HoldToPeekBox>

      {/* Last-Chance Alert Banner */}
      {p1SolvedAwaitingLastChance && (
        <div
          role="status"
          className="flex items-center gap-2.5 border border-[#EAB308] bg-[#EAB308]/15 px-4 py-2.5 text-xs font-semibold text-[#FDE047] sm:text-sm"
        >
          <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            선공 P1 ● {players.player1.name} 정답 해독! P2 ◆{' '}
            {players.player2.name}에게 마지막 동점 추리 기회 1회가 주어집니다.
          </span>
        </div>
      )}

      {/* Deduction History Board */}
      <div className="flex flex-1 flex-col justify-between border border-[#283044] bg-[#141824] p-4 sm:p-5">
        <div>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[#F3F4F6]">
              <span
                style={{
                  color: viewingBoard === 'player1' ? '#D4A84B' : '#93B5D6',
                }}
              >
                {viewingBoard === 'player1' ? 'P1 ●' : 'P2 ◆'}{' '}
                {players[viewingBoard].name}
              </span>
              이(가) {players[getOpponentId(viewingBoard)].name}의 정답을 추리한
              기록
            </span>

            <div className="flex items-center gap-3 text-[11px] text-[#8B93A7]">
              <span className="inline-flex items-center gap-1">
                <span className="inline-block h-2.5 w-2.5 bg-[#22C55E]" />
                일치
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="inline-block h-2.5 w-2.5 bg-[#EAB308]" />
                위치다름
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="inline-block h-2.5 w-2.5 bg-[#EF4444]" />
                없음
              </span>
            </div>
          </div>

          <div className="max-h-[260px] space-y-2 overflow-y-auto pr-0.5 sm:max-h-[300px]">
            {viewedGuesses.length === 0 ? (
              <div className="border border-dashed border-[#283044] bg-[#0B0D14]/60 py-7 text-center text-xs text-[#6B7280]">
                아직 제출된 추리 수식이 없습니다. 아래 키패드로 첫 9칸 수식을
                입력해 보세요.
              </div>
            ) : (
              viewedGuesses.map((entry, idx) => (
                <EquationRow
                  key={`${entry.guess}-${idx}`}
                  value={entry.guess}
                  signals={entry.signals}
                  turnLabel={`${idx + 1}`}
                  compact
                />
              ))
            )}
          </div>
        </div>

        {/* Active Turn Input Row */}
        <div className="mt-4 border-t border-[#283044] pt-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold" style={{ color: turnAccent }}>
              현재 차례: {turnSymbol} {players[turnPlayer].name} 추리 입력
            </span>
            {!isViewingOwnBoard && (
              <button
                type="button"
                onClick={() => {
                  sound.click();
                  setViewingBoard(turnPlayer);
                }}
                className="text-xs font-semibold text-[#D4A84B] underline underline-offset-2"
              >
                내 추리 보드로 돌아가기
              </button>
            )}
          </div>

          <EquationRow
            value={currentInput}
            accentHex={turnAccent}
            hasError={Boolean(displayedError)}
            isActiveInput
            turnLabel={`${guesses[turnPlayer].length + 1}`}
          />

          {displayedError && (
            <div
              role="alert"
              className="mt-2.5 flex items-center gap-2 border border-[#C0392B] bg-[#C0392B]/15 px-3 py-2 text-xs font-semibold text-[#FCA5A5]"
            >
              <AlertCircle
                className="h-4 w-4 shrink-0 text-[#EF4444]"
                aria-hidden="true"
              />
              <span>{displayedError}</span>
            </div>
          )}
        </div>
      </div>

      {/* Bottom 16-Key Virtual Keypad with Auto Clue Coloring & HoldToConfirm */}
      <VirtualKeypad
        keyStates={activeKeyStates}
        accentHex={turnAccent}
        holdVariant={turnVariant}
        submitLabel="추리 제출"
        canSubmit={currentInput.length === EQUATION_LENGTH}
        canBackspace={currentInput.length > 0}
        onChar={(ch) => {
          if (currentInput.length >= EQUATION_LENGTH) return;
          sound.click();
          setInputError(null);
          if (!isViewingOwnBoard) setViewingBoard(turnPlayer);
          setCurrentInput((prev) => prev + ch);
        }}
        onBackspace={() => {
          if (currentInput.length === 0) return;
          sound.click();
          setInputError(null);
          setCurrentInput((prev) => prev.slice(0, -1));
        }}
        onClear={() => {
          sound.click();
          setInputError(null);
          setCurrentInput('');
        }}
        onSubmit={handleSubmitGuess}
      />
    </div>
  );
}
