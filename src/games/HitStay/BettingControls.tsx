import { useEffect, useState } from 'react';
import { Check, Flag, TrendingUp } from 'lucide-react';
import type { PlayerId, SoundEffects } from '../types';
import { HoldToConfirmButton } from '../../components/common/HoldToConfirmButton';
import { MAX_RAISE_STEP } from './logic';

interface BettingControlsProps {
  actorId: PlayerId;
  actorName: string;
  callAmount: number;
  maxRaise: number;
  sound: SoundEffects;
  onCheckOrCall: () => void;
  onRaise: (raiseAmount: number) => void;
  onFold: () => void;
}

const RAISE_OPTIONS = [1, 2, 3, 4, 5] as const;

export function BettingControls({
  actorId,
  actorName,
  callAmount,
  maxRaise,
  sound,
  onCheckOrCall,
  onRaise,
  onFold,
}: BettingControlsProps) {
  const [selectedRaise, setSelectedRaise] = useState<number>(1);

  useEffect(() => {
    setSelectedRaise((prev) =>
      maxRaise > 0 ? Math.min(Math.max(1, prev), maxRaise) : 1
    );
  }, [maxRaise, actorId]);

  const isP1 = actorId === 'player1';
  const symbol = isP1 ? '●' : '◆';
  const beamVariant = isP1 ? 'gold' : 'steel';
  const effectiveRaise = Math.min(selectedRaise, Math.max(1, maxRaise));
  const totalRaiseCommit = callAmount + effectiveRaise;

  return (
    <div className="border-t border-[#283044] pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2 font-sans text-xs text-[#9CA3AF]">
        <span>
          <strong
            className={`font-kr-display font-bold ${
              isP1 ? 'text-[#EAC46D]' : 'text-[#93B5D6]'
            }`}
          >
            {symbol} {actorName}
          </strong>{' '}
          베팅 선택 (길게 눌러 확정)
        </span>
        <span className="font-display tabular-nums text-[#CBD2E1]">
          {callAmount > 0 ? `콜 필요 ${callAmount}칩` : '추가 콜 없음'}
          {maxRaise > 0
            ? ` · 최대 레이즈 +${maxRaise}칩`
            : ' · 추가 레이즈 불가'}
        </span>
      </div>

      {/* 엄지 조작 베팅 액션 행 (최소 높이 56px) */}
      <div className="mt-3 grid grid-cols-1 gap-2.5 lg:grid-cols-12">
        {/* 체크 / 콜 */}
        <div className="lg:col-span-4">
          <HoldToConfirmButton
            variant={beamVariant}
            className="min-h-[56px]"
            onConfirm={() => {
              sound.click();
              onCheckOrCall();
            }}
          >
            <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {callAmount > 0 ? `콜 (+${callAmount}칩)` : '체크'}
            </span>
          </HoldToConfirmButton>
        </div>

        {/* 레이즈 금액 선택 + 확정 */}
        <div
          className="flex flex-col gap-2 border border-[#2C344A] bg-[#0B0D14] p-2 sm:flex-row sm:items-center lg:col-span-5"
          style={{ boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.12)' }}
        >
          <div
            className="grid flex-1 grid-cols-5 gap-1"
            role="group"
            aria-label="레이즈 칩 선택"
          >
            {RAISE_OPTIONS.map((amt) => {
              const disabled = amt > maxRaise;
              const active = !disabled && selectedRaise === amt;
              return (
                <button
                  key={amt}
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    sound.click();
                    setSelectedRaise(amt);
                  }}
                  className={`min-h-[44px] border font-display text-sm font-bold tabular-nums transition-all disabled:opacity-30 ${
                    active
                      ? 'border-[#EAC46D] bg-gradient-to-b from-[#EAC46D]/25 to-[#C89B3C]/10 text-[#EAC46D]'
                      : 'border-[#283044] bg-[#12151F] text-[#9CA3AF] hover:border-[#4A5268] hover:text-[#F6EEDC]'
                  }`}
                  style={
                    active
                      ? { boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.28)' }
                      : undefined
                  }
                >
                  +{amt}
                </button>
              );
            })}
          </div>

          <div className="shrink-0 sm:w-[172px]">
            <HoldToConfirmButton
              variant="gold"
              disabled={maxRaise < 1}
              className="min-h-[56px]"
              hint={
                maxRaise >= 1
                  ? `총 ${totalRaiseCommit}칩 투입 · 0.6초 길게 누르기`
                  : '추가 레이즈 불가'
              }
              onConfirm={() => {
                if (maxRaise < 1) return;
                sound.playPiece();
                onRaise(Math.min(selectedRaise, maxRaise, MAX_RAISE_STEP));
              }}
            >
              <TrendingUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>레이즈 (+{effectiveRaise}칩)</span>
            </HoldToConfirmButton>
          </div>
        </div>

        {/* 폴드 */}
        <div className="lg:col-span-3">
          <HoldToConfirmButton
            variant="red"
            className="min-h-[56px]"
            onConfirm={() => {
              sound.playLose();
              onFold();
            }}
          >
            <Flag className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>폴드</span>
          </HoldToConfirmButton>
        </div>
      </div>
    </div>
  );
}