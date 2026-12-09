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
  const symbol = isP1 ? 'P1 ●' : 'P2 ◆';
  const beamVariant = isP1 ? 'gold' : 'steel';

  return (
    <div className="border-t border-[#283044] pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#8B93A7]">
        <span>
          <strong className={isP1 ? 'text-[#D4A84B]' : 'text-[#93B5D6]'}>
            {symbol} {actorName}
          </strong>{' '}
          베팅 액션 선택 (길게 눌러 확정)
        </span>
        <span className="font-mono tabular-nums">
          {callAmount > 0 ? `콜 필요: ${callAmount}칩` : '추가 콜 금액 없음'}
          {maxRaise > 0
            ? ` · 최대 레이즈 +${maxRaise}칩`
            : ' · 추가 레이즈 불가'}
        </span>
      </div>

      {/* Main Action Row (>= 56px thumb-friendly HoldToConfirmButtons) */}
      <div className="mt-3 grid grid-cols-1 gap-2.5 lg:grid-cols-12">
        {/* Check / Call */}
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
              {callAmount > 0 ? `콜 (+${callAmount}칩)` : '체크 (0칩)'}
            </span>
          </HoldToConfirmButton>
        </div>

        {/* Raise Selector + HoldToConfirm Button */}
        <div className="flex flex-col gap-2 border border-[#283044] bg-[#0B0D14] p-2 sm:flex-row sm:items-center lg:col-span-5">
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
                  className={`min-h-[44px] border font-mono text-xs font-bold tabular-nums transition-colors disabled:opacity-30 ${
                    active
                      ? 'border-[#D4A84B] bg-[#D4A84B]/20 text-[#D4A84B]'
                      : 'border-[#283044] bg-[#141824] text-[#B4BCCF] hover:border-[#4A5268]'
                  }`}
                >
                  +{amt}
                </button>
              );
            })}
          </div>

          <div className="sm:w-[164px] shrink-0">
            <HoldToConfirmButton
              variant="gold"
              disabled={maxRaise < 1}
              className="min-h-[56px]"
              onConfirm={() => {
                if (maxRaise < 1) return;
                sound.playPiece();
                onRaise(Math.min(selectedRaise, maxRaise, MAX_RAISE_STEP));
              }}
            >
              <TrendingUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                레이즈 (+{Math.min(selectedRaise, Math.max(1, maxRaise))}칩)
              </span>
            </HoldToConfirmButton>
          </div>
        </div>

        {/* Fold (Red HoldToConfirm to prevent accidental taps) */}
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
            <span>폴드 (포기)</span>
          </HoldToConfirmButton>
        </div>
      </div>
    </div>
  );
}
