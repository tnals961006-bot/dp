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
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center py-4 pb-24 sm:pb-4">
      <div className="hdp-goldline w-full">
        <div
          className="bg-[#10131D] p-6 sm:p-8"
          style={{
            backgroundImage:
              'radial-gradient(70% 55% at 50% 0%, rgba(212, 168, 75, 0.14), transparent 70%), linear-gradient(180deg, #131723 0%, #0B0D14 100%)',
            boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.22)',
          }}
        >
          <p className="font-sans text-xs font-semibold tracking-wider text-[#EAC46D]">
            9칸 수식 추리 대결
          </p>
          <h2 className="font-kr-display mt-2 text-2xl font-bold text-[#F6EEDC] sm:text-3xl">
            수식 신호등 경기 설정
          </h2>
          <p className="mt-2 font-sans text-sm leading-relaxed text-[#CBD2E1]">
            두 참가자가 각자 9칸 비밀 수식을 설정하고, 초록·노랑·빨강 신호
            단서로 상대의 수식을 먼저 해독하면 승리합니다.
          </p>

          {/* 후공 마지막 동점 기회 토글 (초록색 배제 -> 금색 마감) */}
          <div
            className="mt-6 flex items-center justify-between gap-4 border border-[#2C344A] bg-[#0B0D14] p-4"
            style={{ boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.12)' }}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2 font-sans text-sm font-bold text-[#F6EEDC]">
                <Scale
                  className="h-4 w-4 shrink-0 text-[#EAC46D]"
                  aria-hidden="true"
                />
                <span>후공 마지막 동점 기회</span>
              </div>
              <p className="mt-1 font-sans text-xs leading-relaxed text-[#9CA3AF]">
                선공(
                <span className="font-semibold text-[#EAC46D]">
                  ● {players.player1.name}
                </span>
                )이 먼저 정답을 맞히더라도, 후공(
                <span className="font-semibold text-[#93B5D6]">
                  ◆ {players.player2.name}
                </span>
                )에게 같은 턴 수의 마지막 추리 기회를 1회 부여합니다.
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
              className={`relative inline-flex h-8 w-14 shrink-0 items-center border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EAC46D] ${
                lastChanceEnabled
                  ? 'border-[#EAC46D] bg-[#D4A84B]/25'
                  : 'border-[#283044] bg-[#141824]'
              }`}
              style={
                lastChanceEnabled
                  ? { boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.25)' }
                  : undefined
              }
            >
              <span
                className={`inline-block h-6 w-6 transition-transform ${
                  lastChanceEnabled
                    ? 'translate-x-7 bg-gradient-to-b from-[#EAC46D] to-[#C89B3C]'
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
            className="mt-6 inline-flex min-h-[56px] w-full items-center justify-center gap-2 bg-gradient-to-b from-[#EAC46D] to-[#C89B3C] px-6 py-3 font-sans text-base font-bold text-[#0B0D14] transition-all hover:brightness-105 whitespace-nowrap"
            style={{
              boxShadow:
                'inset 0 1px 0 rgba(255, 248, 225, 0.5), 0 10px 24px -8px rgba(212, 168, 75, 0.45)',
            }}
          >
            <span>● {players.player1.name} 비밀 정답 입력 시작</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </button>
        </div>
      </div>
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
  const accentHex = isP1 ? '#EAC46D' : '#93B5D6';
  const symbol = isP1 ? '●' : '◆';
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
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-between gap-4 pb-24 sm:pb-4">
      <BorderBeamCard active variant={beamVariant} innerClassName="p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 font-sans text-xs text-[#9CA3AF]">
              <EyeOff
                className="h-3.5 w-3.5 shrink-0"
                style={{ color: accentHex }}
                aria-hidden="true"
              />
              <span className="font-semibold" style={{ color: accentHex }}>
                {symbol} 비밀 수식 설정 {stepNumber} / 2
              </span>
              <span aria-hidden="true">·</span>
              <span>상대방은 화면을 보지 마세요</span>
            </div>
            <h2 className="font-kr-display mt-1.5 text-xl font-bold text-[#F6EEDC] sm:text-2xl">
              <span style={{ color: accentHex }}>
                {symbol} {player.name}
              </span>{' '}
              9칸 정답 수식 설정
            </h2>
            <p className="mt-1 font-sans text-xs text-[#9CA3AF]">
              수학적으로 성립하는 정확히 9칸짜리 수식을 입력하세요 (예:
              2^3+1=3×3, 100-25=75, 2×3=6=1+5)
            </p>
          </div>

          <button
            type="button"
            onClick={handleRandom}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 border border-[#D4A84B]/55 bg-[#0B0D14] px-3.5 py-2 font-sans text-xs font-semibold text-[#EAC46D] transition-colors hover:border-[#EAC46D] hover:bg-[#161B28] whitespace-nowrap"
            style={{ boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.16)' }}
          >
            <Dice5
              className="h-4 w-4 shrink-0 text-[#EAC46D]"
              aria-hidden="true"
            />
            <span>랜덤 수식 생성</span>
          </button>
        </div>

        {/* 9칸 입력 표시줄 */}
        <div className="mt-5">
          <EquationRow
            value={input}
            accentHex={accentHex}
            hasError={Boolean(activeError)}
            isActiveInput
          />
        </div>

        {/* 실시간 수식 검증 피드백 (초록색 배제 -> 플레이어 금색/파란색 적용) */}
        <div className="mt-3 min-h-[40px]">
          {activeError ? (
            <div
              role="alert"
              className="flex items-center gap-2 border border-[#D13838] bg-[#D13838]/15 px-3.5 py-2 font-sans text-xs font-semibold text-[#FCA5A5]"
            >
              <AlertCircle
                className="h-4 w-4 shrink-0 text-[#D13838]"
                aria-hidden="true"
              />
              <span>{activeError}</span>
            </div>
          ) : validation?.valid ? (
            <div
              className="flex items-center gap-2 border px-3.5 py-2 font-sans text-xs font-semibold"
              style={{
                borderColor: accentHex,
                backgroundColor: isP1
                  ? 'rgba(212, 168, 75, 0.12)'
                  : 'rgba(147, 181, 214, 0.12)',
                color: accentHex,
                boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.18)',
              }}
            >
              <CheckCircle2
                className="h-4 w-4 shrink-0"
                style={{ color: accentHex }}
                aria-hidden="true"
              />
              <span>
                유효한 9칸 수식입니다. 아래 버튼을 길게 눌러 정답을 확정하세요.
              </span>
            </div>
          ) : (
            <div
              className="flex items-center justify-between border border-[#283044] bg-[#0B0D14] px-3.5 py-2 font-sans text-xs text-[#9CA3AF]"
              style={{ boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.1)' }}
            >
              <span>
                연산 우선순위: 거듭제곱(^) → 곱셈·나눗셈(×, ÷) → 덧셈·뺄셈(+, -)
              </span>
              <span className="shrink-0 whitespace-nowrap pl-2 font-display text-sm font-bold tabular-nums text-[#F6EEDC]">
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