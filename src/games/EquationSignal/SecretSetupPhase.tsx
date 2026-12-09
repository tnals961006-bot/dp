import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Dice5,
  EyeOff,
  Scale,
} from 'lucide-react';
import type { PlayerProfile, SoundEffects } from '../types';
import { BorderBeamCard } from '../../components/common/BorderBeamCard';
import {
  EQUATION_LENGTH,
  generateRandomEquation,
  normalizeKeyboardChar,
  validateEquation,
} from './logic';
import { EquationRow } from './EquationRow';
import { VirtualKeypad } from './VirtualKeypad';

interface OptionsScreenProps {
  players: { player1: PlayerProfile; player2: PlayerProfile };
  lastChanceEnabled: boolean;
  sound: SoundEffects;
  onToggleLastChance: () => void;
  onStartSetup: () => void;
}

export function OptionsScreen({
  players,
  lastChanceEnabled,
  sound,
  onToggleLastChance,
  onStartSetup,
}: OptionsScreenProps) {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center py-4">
      <BorderBeamCard active variant="gold" className="w-full" innerClassName="p-6 sm:p-8">
        <p className="font-display text-xs tracking-[0.24em] text-[#D4A84B]">
          EQUATION SIGNAL · 9-CELL DEDUCTION
        </p>
        <h2 className="mt-2 text-2xl font-bold text-[#F3F4F6] sm:text-3xl">
          수식 신호등 경기 설정
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-[#B4BCCF]">
          두 플레이어가 각자 9칸짜리 비밀 수식을 설정하고, 초록·노랑·빨강 신호등
          단서로 상대의 수식을 먼저 해독하면 승리합니다.
        </p>

        {/* Last-Chance Option Toggle */}
        <div className="mt-6 flex items-center justify-between gap-4 border border-[#283044] bg-[#0B0D14] p-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-sm font-bold text-[#F3F4F6]">
              <Scale
                className="h-4 w-4 shrink-0 text-[#D4A84B]"
                aria-hidden="true"
              />
              <span>후공 마지막 동점 기회</span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#8B93A7]">
              선공(P1 ● {players.player1.name})이 먼저 정답을 맞히더라도, 후공(P2
              ◆ {players.player2.name})에게 같은 턴 수의 마지막 추리 기회를 1회
              부여합니다. (둘 다 맞히면 무승부)
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={lastChanceEnabled}
            aria-label="후공 마지막 동점 기회 토글"
            onClick={() => {
              sound.click();
              onToggleLastChance();
            }}
            className={`relative inline-flex h-8 w-14 shrink-0 items-center border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A84B] ${
              lastChanceEnabled
                ? 'border-[#2ECC71] bg-[#2ECC71]/25'
                : 'border-[#283044] bg-[#141824]'
            }`}
          >
            <span
              className={`inline-block h-6 w-6 transition-transform ${
                lastChanceEnabled
                  ? 'translate-x-7 bg-[#2ECC71]'
                  : 'translate-x-1 bg-[#6B7280]'
              }`}
            />
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            sound.click();
            onStartSetup();
          }}
          className="mt-6 inline-flex min-h-[56px] w-full items-center justify-center gap-2 bg-[#D4A84B] px-6 py-3 text-base font-bold text-[#0B0D14] transition-colors hover:bg-[#EAC46D] whitespace-nowrap"
        >
          <span>P1 ● {players.player1.name} 비밀 정답 입력 시작</span>
          <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
        </button>
      </BorderBeamCard>
    </div>
  );
}

interface SecretSetupPhaseProps {
  player: PlayerProfile;
  stepNumber: 1 | 2;
  sound: SoundEffects;
  onConfirmSecret: (equation: string) => void;
}

export function SecretSetupPhase({
  player,
  stepNumber,
  sound,
  onConfirmSecret,
}: SecretSetupPhaseProps) {
  const [input, setInput] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isP1 = player.id === 'player1';
  const accentHex = isP1 ? '#D4A84B' : '#93B5D6';
  const symbol = isP1 ? 'P1 ●' : 'P2 ◆';
  const beamVariant = isP1 ? 'gold' : 'steel';

  const validation =
    input.length === EQUATION_LENGTH ? validateEquation(input) : null;

  const handleChar = (ch: string) => {
    if (input.length >= EQUATION_LENGTH) return;
    sound.click();
    setErrorMessage(null);
    setInput((prev) => prev + ch);
  };

  const handleBackspace = () => {
    if (input.length === 0) return;
    sound.click();
    setErrorMessage(null);
    setInput((prev) => prev.slice(0, -1));
  };

  const handleClear = () => {
    sound.click();
    setErrorMessage(null);
    setInput('');
  };

  const handleRandom = () => {
    sound.click();
    setErrorMessage(null);
    setInput(generateRandomEquation());
  };

  const handleSubmit = () => {
    const check = validateEquation(input);
    if (!check.valid) {
      sound.playLose();
      setErrorMessage(check.error ?? '유효하지 않은 수식입니다.');
      return;
    }
    sound.playPiece();
    onConfirmSecret(input);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (document.querySelector('[role="dialog"]')) return;
      if (e.key === 'Backspace') {
        e.preventDefault();
        setErrorMessage(null);
        setInput((prev) => prev.slice(0, -1));
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        const check = validateEquation(input);
        if (!check.valid) {
          setErrorMessage(check.error ?? '유효하지 않은 수식입니다.');
        } else {
          onConfirmSecret(input);
        }
        return;
      }
      const norm = normalizeKeyboardChar(e.key);
      if (norm && input.length < EQUATION_LENGTH) {
        e.preventDefault();
        setErrorMessage(null);
        setInput((prev) => prev + norm);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [input, onConfirmSecret]);

  const activeError =
    errorMessage ??
    (validation && !validation.valid ? (validation.error ?? null) : null);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-between gap-4">
      <BorderBeamCard active variant={beamVariant} innerClassName="p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs text-[#8B93A7]">
              <EyeOff
                className="h-3.5 w-3.5 shrink-0"
                style={{ color: accentHex }}
                aria-hidden="true"
              />
              <span
                className="font-mono font-semibold"
                style={{ color: accentHex }}
              >
                {symbol} · SECRET SETUP {stepNumber} / 2
              </span>
              <span aria-hidden="true">·</span>
              <span>상대방은 화면을 보지 마세요</span>
            </div>
            <h2 className="mt-1 text-xl font-bold text-[#F3F4F6] sm:text-2xl">
              <span style={{ color: accentHex }}>
                {symbol} {player.name}
              </span>{' '}
              9칸 정답 수식 설정
            </h2>
            <p className="mt-0.5 text-xs text-[#8B93A7]">
              수학적으로 성립하는 정확히 9칸짜리 수식을 입력하세요 (예:
              2^3+1=3×3, 100-25=75, 2×3=6=1+5)
            </p>
          </div>

          <button
            type="button"
            onClick={handleRandom}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 border border-[#283044] bg-[#0B0D14] px-3.5 py-2 text-xs font-semibold text-[#F3F4F6] transition-colors hover:border-[#D4A84B] hover:text-[#D4A84B] whitespace-nowrap"
          >
            <Dice5
              className="h-4 w-4 shrink-0 text-[#D4A84B]"
              aria-hidden="true"
            />
            <span>랜덤 수식 생성</span>
          </button>
        </div>

        {/* 9-cell Input Display */}
        <div className="mt-5">
          <EquationRow
            value={input}
            accentHex={accentHex}
            hasError={Boolean(activeError)}
            isActiveInput
          />
        </div>

        {/* Live Validation Feedback */}
        <div className="mt-3 min-h-[40px]">
          {activeError ? (
            <div
              role="alert"
              className="flex items-center gap-2 border border-[#C0392B] bg-[#C0392B]/15 px-3.5 py-2 text-xs font-semibold text-[#FCA5A5]"
            >
              <AlertCircle
                className="h-4 w-4 shrink-0 text-[#EF4444]"
                aria-hidden="true"
              />
              <span>{activeError}</span>
            </div>
          ) : validation?.valid ? (
            <div className="flex items-center gap-2 border border-[#2ECC71]/45 bg-[#2ECC71]/12 px-3.5 py-2 text-xs font-semibold text-[#6EE7A0]">
              <CheckCircle2
                className="h-4 w-4 shrink-0 text-[#2ECC71]"
                aria-hidden="true"
              />
              <span>
                유효한 9칸 수식입니다! 아래 버튼을 길게 눌러 정답을 확정하세요.
              </span>
            </div>
          ) : (
            <div className="flex items-center justify-between border border-[#283044] bg-[#0B0D14] px-3.5 py-2 text-xs text-[#8B93A7]">
              <span>
                연산 우선순위: 거듭제곱(^) → 곱셈·나눗셈(×, ÷) → 덧셈·뺄셈(+, -)
              </span>
              <span className="font-mono tabular-nums">
                {input.length} / {EQUATION_LENGTH}
              </span>
            </div>
          )}
        </div>
      </BorderBeamCard>

      <VirtualKeypad
        accentHex={accentHex}
        holdVariant={beamVariant}
        submitLabel={`${symbol} 정답 확정`}
        canSubmit={input.length === EQUATION_LENGTH}
        canBackspace={input.length > 0}
        onChar={handleChar}
        onBackspace={handleBackspace}
        onClear={handleClear}
        onSubmit={handleSubmit}
      />
    </div>
  );
}
