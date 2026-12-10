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
    <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-between gap-3 pb-24 sm:gap-4 sm:pb-4">
      {/* Top Setup Header & 7 Symmetric Tubes */}
      <BorderBeamCard
        active
        variant={beamVariant}
        innerClassName="p-3.5 sm:p-5"
      >
        <div className="flex items-center justify-between gap-2.5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#9F9378] sm:text-xs">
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
              <span className="truncate">상대방은 화면을 보지 마세요</span>
            </div>
            <h2 className="mt-1 break-keep font-kr-display text-lg font-black text-[#F6EEDC] sm:text-2xl">
              <span style={{ color: accentHex }}>
                {symbol} {player.name}
              </span>{' '}
              비밀 숫자 배치
            </h2>
          </div>

          <div className="shrink-0 border border-[#D4A84B]/30 bg-[#0A0C12] px-3 py-1.5 text-right sm:px-4 sm:py-2">
            <div className="text-[10px] text-[#9F9378] sm:text-[11px]">
              선택 숫자 합계
            </div>
            <div
              data-testid="setup-sum-readout"
              className={`font-display text-xl font-bold tabular-nums leading-tight sm:text-2xl ${
                validation.isSumValid ? 'text-[#2ECC71]' : 'text-[#EF4444]'
              }`}
            >
              <CountUpNumber value={validation.sum} /> / {MAX_TOTAL_SUM}
            </div>
          </div>
        </div>

        {/* 7 Gradient Tubes Row */}
        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between text-[11px] text-[#9F9378] sm:text-xs">
            <span>낮은 숫자 (왼쪽) → 높은 숫자 (오른쪽)</span>
            <span className="font-mono font-medium tabular-nums text-[#CFC6B4]">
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
                  <span className="font-mono text-[10px] font-semibold tabular-nums text-[#8C8578]">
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

          {/* Symmetric Monochrome Spectrum Guide Bar */}
          <div aria-hidden="true" className="mt-2.5">
            <div
              className="h-[3px] w-full rounded-full border border-white/10"
              style={{
                background:
                  'linear-gradient(90deg, #111318 0%, #4B5563 18%, #9CA3AF 35%, #FAF7F0 50%, #9CA3AF 65%, #4B5563 82%, #111318 100%)',
              }}
            />
          </div>
        </div>

        {/* Compact Real-Time 3 Constraint Validation Strip */}
        <div
          aria-label="배치 제약 조건 검증"
          className="mt-3.5 grid grid-cols-1 gap-1.5 border-t border-white/10 pt-3 sm:grid-cols-3 sm:gap-2"
        >
          {/* Rule 1: Ascending */}
          <div
            className={`flex items-center gap-1.5 border px-2.5 py-1.5 text-[11px] font-medium sm:text-xs ${
              !validation.isAscendingValid
                ? 'border-[#C0392B] bg-[#C0392B]/15 text-[#FCA5A5]'
                : validation.isComplete
                  ? 'border-[#2ECC71]/40 bg-[#2ECC71]/10 text-[#6EE7A0]'
                  : 'border-[#283044] bg-[#0B0D14] text-[#B4BCCF]'
            }`}
          >
            {validation.isAscendingValid ? (
              <CheckCircle2
                className={`h-3.5 w-3.5 shrink-0 ${
                  validation.isComplete ? 'text-[#2ECC71]' : 'text-[#6B7280]'
                }`}
                aria-hidden="true"
              />
            ) : (
              <AlertCircle
                className="h-3.5 w-3.5 shrink-0 text-[#EF4444]"
                aria-hidden="true"
              />
            )}
            <span className="truncate">
              {validation.isAscendingValid
                ? '1. 오름차순 배치 (동일 숫자 허용)'
                : '오름차순 위반: 왼쪽 숫자가 더 큼'}
            </span>
          </div>

          {/* Rule 2: Sum <= 30 */}
          <div
            className={`flex items-center gap-1.5 border px-2.5 py-1.5 text-[11px] font-medium sm:text-xs ${
              !validation.isSumValid
                ? 'border-[#C0392B] bg-[#C0392B]/15 text-[#FCA5A5]'
                : validation.isComplete
                  ? 'border-[#2ECC71]/40 bg-[#2ECC71]/10 text-[#6EE7A0]'
                  : 'border-[#283044] bg-[#0B0D14] text-[#B4BCCF]'
            }`}
          >
            {validation.isSumValid ? (
              <CheckCircle2
                className={`h-3.5 w-3.5 shrink-0 ${
                  validation.isComplete ? 'text-[#2ECC71]' : 'text-[#6B7280]'
                }`}
                aria-hidden="true"
              />
            ) : (
              <AlertCircle
                className="h-3.5 w-3.5 shrink-0 text-[#EF4444]"
                aria-hidden="true"
              />
            )}
            <span className="truncate">
              {validation.isSumValid
                ? `2. 숫자 총합 30 이하 (${validation.sum} / 30)`
                : `총합 초과: ${validation.sum} / 30`}
            </span>
          </div>

          {/* Rule 3: Max 2 per digit */}
          <div
            className={`flex items-center gap-1.5 border px-2.5 py-1.5 text-[11px] font-medium sm:text-xs ${
              !validation.isDuplicateValid
                ? 'border-[#C0392B] bg-[#C0392B]/15 text-[#FCA5A5]'
                : validation.isComplete
                  ? 'border-[#2ECC71]/40 bg-[#2ECC71]/10 text-[#6EE7A0]'
                  : 'border-[#283044] bg-[#0B0D14] text-[#B4BCCF]'
            }`}
          >
            {validation.isDuplicateValid ? (
              <CheckCircle2
                className={`h-3.5 w-3.5 shrink-0 ${
                  validation.isComplete ? 'text-[#2ECC71]' : 'text-[#6B7280]'
                }`}
                aria-hidden="true"
              />
            ) : (
              <AlertCircle
                className="h-3.5 w-3.5 shrink-0 text-[#EF4444]"
                aria-hidden="true"
              />
            )}
            <span className="truncate">
              {validation.isDuplicateValid
                ? '3. 같은 숫자 최대 2개까지 사용'
                : `중복 초과: ${validation.overusedDigits.join(', ')} (최대 2개)`}
            </span>
          </div>
        </div>
      </BorderBeamCard>

      {/* Number Cube Palette (0~9 x 2 cubes each) */}
      <div className="border border-white/10 bg-gradient-to-b from-[#151823] to-[#0E1119] p-3.5 shadow-[inset_0_1px_0_rgba(255,240,200,0.08)] sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs font-semibold text-[#CFC6B4]">
            숫자 큐브 선택 (0~9 각 2개 보유)
          </div>
          <button
            type="button"
            onClick={handleClearActiveSlot}
            disabled={arrangement[activeSlot] === null}
            className="inline-flex min-h-[34px] items-center gap-1.5 border border-white/10 bg-[#0B0D14] px-2.5 py-1 text-xs text-[#CFC6B4] transition-colors hover:border-[#D4A84B] hover:text-[#F6EEDC] disabled:opacity-40 whitespace-nowrap"
          >
            <Eraser className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>선택 칸 비우기</span>
          </button>
        </div>

        <div className="mt-2.5 grid grid-cols-5 gap-1.5 sm:grid-cols-10 sm:gap-2">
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
                className={`flex min-h-[54px] flex-col items-center justify-center border transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A84B] sm:min-h-[60px] ${
                  isOverused
                    ? 'border-[#C0392B] bg-[#C0392B]/20 text-[#FCA5A5]'
                    : isDepleted
                      ? 'border-white/5 bg-[#090B10] text-[#5B6273] hover:border-[#C0392B]/70'
                      : 'border-white/10 bg-[#0B0D14] text-[#F6EEDC] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] hover:border-[#D4A84B] hover:bg-[#161923]'
                }`}
              >
                <span className="font-display text-xl font-bold tabular-nums leading-none sm:text-2xl">
                  {digit}
                </span>
                <span
                  className={`mt-1 font-mono text-[10px] tabular-nums ${
                    isOverused
                      ? 'font-bold text-[#EF4444]'
                      : isDepleted
                        ? 'text-[#5B6273]'
                        : 'text-[#9F9378]'
                  }`}
                >
                  {isOverused ? '초과' : `${remaining}/${MAX_DUPLICATE_COUNT}`}
                </span>
              </button>
            );
          })}
        </div>

        {/* Bottom Thumb-Friendly Convenience & HoldToConfirm Bar (>= 56px) */}
        <div className="mt-4 flex flex-col gap-2 border-t border-white/10 pt-3.5 sm:flex-row sm:items-stretch sm:justify-between">
          <div className="flex items-stretch gap-2">
            <button
              type="button"
              onClick={handleRandomFill}
              className="inline-flex min-h-[54px] flex-1 items-center justify-center gap-1.5 border border-white/10 bg-[#0B0D14] px-3.5 py-2 text-xs font-semibold text-[#F6EEDC] transition-colors hover:border-[#D4A84B] hover:text-[#EAC46D] sm:flex-initial sm:text-sm whitespace-nowrap"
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
              className="inline-flex min-h-[54px] items-center justify-center gap-1.5 border border-white/10 bg-[#0B0D14] px-3.5 py-2 text-xs font-medium text-[#9F9378] transition-colors hover:border-[#C0392B] hover:text-[#E56B5E] sm:text-sm whitespace-nowrap"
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