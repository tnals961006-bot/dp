import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Dice5,
  Eraser,
  EyeOff,
  RotateCcw,
} from 'lucide-react';
import type { PlayerProfile, SoundEffects } from '../types';
import { BorderBeamCard } from '../../components/common/BorderBeamCard';
import { CountUpNumber } from '../../components/common/CountUpNumber';
import { HoldToConfirmButton } from '../../components/common/HoldToConfirmButton';
import {
  DIGITS,
  MAX_DUPLICATE_COUNT,
  MAX_TOTAL_SUM,
  TUBE_SPECS,
  createEmptyArrangement,
  generateRandomArrangement,
  validateArrangement,
} from './logic';
import type { TubeArrangement } from './types';
import { TubeVisual } from './TubeVisual';

interface SetupPhaseProps {
  player: PlayerProfile;
  stepNumber: 1 | 2;
  sound: SoundEffects;
  onComplete: (arrangement: number[]) => void;
}

export function SetupPhase({
  player,
  stepNumber,
  sound,
  onComplete,
}: SetupPhaseProps) {
  const [arrangement, setArrangement] = useState<TubeArrangement>(() =>
    createEmptyArrangement()
  );
  const [activeSlot, setActiveSlot] = useState<number>(0);

  const isPlayer1 = player.id === 'player1';
  const accentHex = isPlayer1 ? '#D4A84B' : '#93B5D6';
  const symbol = isPlayer1 ? 'P1 ●' : 'P2 ◆';
  const beamVariant = isPlayer1 ? 'gold' : 'steel';

  const validation = useMemo(
    () => validateArrangement(arrangement),
    [arrangement]
  );

  const handlePlaceDigit = (digit: number) => {
    sound.click();
    setArrangement((prev) => {
      const next = [...prev];
      next[activeSlot] = digit;
      const nextEmptyAfter = next.findIndex(
        (v, idx) => idx > activeSlot && v === null
      );
      if (nextEmptyAfter !== -1) {
        setActiveSlot(nextEmptyAfter);
      } else {
        const firstEmpty = next.findIndex((v) => v === null);
        if (firstEmpty !== -1) {
          setActiveSlot(firstEmpty);
        } else if (activeSlot < next.length - 1) {
          setActiveSlot(activeSlot + 1);
        }
      }
      return next;
    });
  };

  const handleSelectSlot = (index: number) => {
    sound.click();
    setActiveSlot(index);
  };

  const handleClearActiveSlot = () => {
    sound.click();
    setArrangement((prev) => {
      const next = [...prev];
      next[activeSlot] = null;
      return next;
    });
  };

  const handleRandomFill = () => {
    sound.click();
    const randomArr = generateRandomArrangement();
    setArrangement(randomArr);
    setActiveSlot(0);
  };

  const handleReset = () => {
    sound.click();
    setArrangement(createEmptyArrangement());
    setActiveSlot(0);
  };

  const handleSubmit = () => {
    if (!validation.isValid) return;
    sound.playPiece();
    onComplete(arrangement as number[]);
  };

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-between gap-4">
      {/* Top Setup Header */}
      <BorderBeamCard
        active
        variant={beamVariant}
        innerClassName="p-4 sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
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
                {symbol} · SETUP {stepNumber} / 2
              </span>
              <span aria-hidden="true">·</span>
              <span>상대방은 화면을 보지 마세요</span>
            </div>
            <h2 className="mt-1 text-xl font-bold text-[#F3F4F6] sm:text-2xl">
              <span style={{ color: accentHex }}>
                {symbol} {player.name}
              </span>{' '}
              비밀 숫자 배치
            </h2>
          </div>

          <div className="flex items-center gap-3">
            <div className="border border-[#283044] bg-[#0B0D14] px-4 py-2 text-right">
              <div className="text-[11px] text-[#8B93A7]">선택 숫자 합계</div>
              <div
                data-testid="setup-sum-readout"
                className={`font-mono text-2xl font-bold tabular-nums ${
                  validation.isSumValid ? 'text-[#2ECC71]' : 'text-[#EF4444]'
                }`}
              >
                <CountUpNumber value={validation.sum} /> / {MAX_TOTAL_SUM}
              </div>
            </div>
          </div>
        </div>

        {/* 7 Gradient Tubes Row */}
        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between text-xs text-[#8B93A7]">
            <span>낮은 숫자 (왼쪽) → 높은 숫자 (오른쪽)</span>
            <span className="font-mono tabular-nums">
              선택 칸: {activeSlot + 1}번 ({TUBE_SPECS[activeSlot].label})
            </span>
          </div>

          <div className="grid grid-cols-7 gap-1.5 sm:gap-2.5">
            {TUBE_SPECS.map((spec) => {
              const hasOrderError =
                validation.ascendingViolationIndices.includes(spec.index);
              const val = arrangement[spec.index];
              const hasDupError =
                val !== null && validation.overusedDigits.includes(val);

              return (
                <div
                  key={spec.index}
                  className="flex flex-col items-center gap-1"
                >
                  <span className="font-mono text-[10px] tabular-nums text-[#6B7280]">
                    {spec.index + 1}
                  </span>
                  <TubeVisual
                    spec={spec}
                    value={val}
                    selected={activeSlot === spec.index}
                    hasError={hasOrderError || hasDupError}
                    accentHex={accentHex}
                    onClick={() => handleSelectSlot(spec.index)}
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* Real-Time 3 Constraint Validation Indicators */}
        <div
          aria-label="배치 제약 조건 검증"
          className="mt-4 grid grid-cols-1 gap-2 border-t border-[#283044] pt-4 sm:grid-cols-3"
        >
          {/* Rule 1: Ascending */}
          <div
            className={`flex items-center gap-2 border px-3 py-2 text-xs font-medium ${
              !validation.isAscendingValid
                ? 'border-[#C0392B] bg-[#C0392B]/15 text-[#FCA5A5]'
                : validation.isComplete
                  ? 'border-[#2ECC71]/40 bg-[#2ECC71]/10 text-[#6EE7A0]'
                  : 'border-[#283044] bg-[#0B0D14] text-[#B4BCCF]'
            }`}
          >
            {validation.isAscendingValid ? (
              <CheckCircle2
                className={`h-4 w-4 shrink-0 ${
                  validation.isComplete ? 'text-[#2ECC71]' : 'text-[#6B7280]'
                }`}
                aria-hidden="true"
              />
            ) : (
              <AlertCircle
                className="h-4 w-4 shrink-0 text-[#EF4444]"
                aria-hidden="true"
              />
            )}
            <span>
              {validation.isAscendingValid
                ? '1. 왼쪽→오른쪽 오름차순 (동일 숫자 허용)'
                : '오름차순 위반: 왼쪽 숫자가 더 클 수 없습니다'}
            </span>
          </div>

          {/* Rule 2: Sum <= 30 */}
          <div
            className={`flex items-center gap-2 border px-3 py-2 text-xs font-medium ${
              !validation.isSumValid
                ? 'border-[#C0392B] bg-[#C0392B]/15 text-[#FCA5A5]'
                : validation.isComplete
                  ? 'border-[#2ECC71]/40 bg-[#2ECC71]/10 text-[#6EE7A0]'
                  : 'border-[#283044] bg-[#0B0D14] text-[#B4BCCF]'
            }`}
          >
            {validation.isSumValid ? (
              <CheckCircle2
                className={`h-4 w-4 shrink-0 ${
                  validation.isComplete ? 'text-[#2ECC71]' : 'text-[#6B7280]'
                }`}
                aria-hidden="true"
              />
            ) : (
              <AlertCircle
                className="h-4 w-4 shrink-0 text-[#EF4444]"
                aria-hidden="true"
              />
            )}
            <span>
              {validation.isSumValid
                ? `2. 숫자 총합 30 이하 (${validation.sum} / 30)`
                : `총합 초과: ${validation.sum} / 30 (30 이하로 맞추세요)`}
            </span>
          </div>

          {/* Rule 3: Max 2 per digit */}
          <div
            className={`flex items-center gap-2 border px-3 py-2 text-xs font-medium ${
              !validation.isDuplicateValid
                ? 'border-[#C0392B] bg-[#C0392B]/15 text-[#FCA5A5]'
                : validation.isComplete
                  ? 'border-[#2ECC71]/40 bg-[#2ECC71]/10 text-[#6EE7A0]'
                  : 'border-[#283044] bg-[#0B0D14] text-[#B4BCCF]'
            }`}
          >
            {validation.isDuplicateValid ? (
              <CheckCircle2
                className={`h-4 w-4 shrink-0 ${
                  validation.isComplete ? 'text-[#2ECC71]' : 'text-[#6B7280]'
                }`}
                aria-hidden="true"
              />
            ) : (
              <AlertCircle
                className="h-4 w-4 shrink-0 text-[#EF4444]"
                aria-hidden="true"
              />
            )}
            <span>
              {validation.isDuplicateValid
                ? '3. 같은 숫자 최대 2개까지 사용'
                : `중복 초과: 숫자 ${validation.overusedDigits.join(', ')} (최대 2개)`}
            </span>
          </div>
        </div>
      </BorderBeamCard>

      {/* Number Cube Palette (0~9 x 2 cubes each) */}
      <div className="border border-[#283044] bg-[#141824] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-semibold text-[#B4BCCF]">
            숫자 큐브 선택 (0~9 각 2개 보유)
          </div>
          <button
            type="button"
            onClick={handleClearActiveSlot}
            disabled={arrangement[activeSlot] === null}
            className="inline-flex min-h-[38px] items-center gap-1.5 border border-[#283044] bg-[#0B0D14] px-3 py-1 text-xs text-[#B4BCCF] transition-colors hover:border-[#4A5268] hover:text-[#F3F4F6] disabled:opacity-40 whitespace-nowrap"
          >
            <Eraser className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>선택 칸 비우기</span>
          </button>
        </div>

        <div className="mt-3 grid grid-cols-5 gap-2 sm:grid-cols-10">
          {DIGITS.map((digit) => {
            const used = validation.digitCounts[digit] ?? 0;
            const remaining = MAX_DUPLICATE_COUNT - used;
            const isOverused = remaining < 0;
            const isDepleted = remaining === 0;

            return (
              <button
                key={digit}
                type="button"
                onClick={() => handlePlaceDigit(digit)}
                aria-label={`숫자 ${digit} 큐브 (사용 ${used} / ${MAX_DUPLICATE_COUNT})`}
                className={`flex min-h-[60px] flex-col items-center justify-center border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A84B] ${
                  isOverused
                    ? 'border-[#C0392B] bg-[#C0392B]/20 text-[#FCA5A5]'
                    : isDepleted
                      ? 'border-[#283044] bg-[#0B0D14]/60 text-[#6B7280] hover:border-[#C0392B]/70'
                      : 'border-[#283044] bg-[#0B0D14] text-[#F3F4F6] hover:border-[#D4A84B]'
                }`}
              >
                <span className="font-mono text-xl font-bold tabular-nums">
                  {digit}
                </span>
                <span
                  className={`mt-0.5 font-mono text-[10px] tabular-nums ${
                    isOverused
                      ? 'font-bold text-[#EF4444]'
                      : isDepleted
                        ? 'text-[#6B7280]'
                        : 'text-[#8B93A7]'
                  }`}
                >
                  {isOverused ? '초과' : `${remaining}/${MAX_DUPLICATE_COUNT}`}
                </span>
              </button>
            );
          })}
        </div>

        {/* Bottom Thumb-Friendly Convenience & HoldToConfirm Bar (>= 56px) */}
        <div className="mt-5 flex flex-col gap-2.5 border-t border-[#283044] pt-4 sm:flex-row sm:items-stretch sm:justify-between">
          <div className="flex items-stretch gap-2">
            <button
              type="button"
              onClick={handleRandomFill}
              className="inline-flex min-h-[56px] flex-1 items-center justify-center gap-2 border border-[#283044] bg-[#0B0D14] px-4 py-2 text-xs font-semibold text-[#F3F4F6] transition-colors hover:border-[#D4A84B] hover:text-[#D4A84B] sm:flex-initial sm:text-sm whitespace-nowrap"
            >
              <Dice5
                className="h-4 w-4 shrink-0 text-[#D4A84B]"
                aria-hidden="true"
              />
              <span>랜덤 추천 배치</span>
            </button>

            <button
              type="button"
              onClick={handleReset}
              className="inline-flex min-h-[56px] items-center justify-center gap-1.5 border border-[#283044] bg-[#0B0D14] px-4 py-2 text-xs font-medium text-[#B4BCCF] transition-colors hover:border-[#C0392B] hover:text-[#E56B5E] sm:text-sm whitespace-nowrap"
            >
              <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>초기화</span>
            </button>
          </div>

          <div className="sm:min-w-[260px]">
            <HoldToConfirmButton
              variant={beamVariant}
              disabled={!validation.isValid}
              className="min-h-[56px]"
              onConfirm={handleSubmit}
            >
              <span>
                {symbol} {player.name} 배치 완료
              </span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </HoldToConfirmButton>
          </div>
        </div>
      </div>
    </div>
  );
}
