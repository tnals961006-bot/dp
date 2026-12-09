import { CornerDownLeft, Delete, RotateCcw } from 'lucide-react';
import { HoldToConfirmButton } from '../../components/common/HoldToConfirmButton';
import { DIGIT_CHARS, OPERATOR_CHARS } from './logic';
import type { KeyColorState } from './types';

interface VirtualKeypadProps {
  keyStates?: Record<string, KeyColorState>;
  accentHex?: string;
  holdVariant?: 'gold' | 'steel';
  submitLabel?: string;
  canSubmit: boolean;
  canBackspace: boolean;
  onChar: (ch: string) => void;
  onBackspace: () => void;
  onClear: () => void;
  onSubmit: () => void;
}

function getKeyStyle(state: KeyColorState | undefined): {
  bg: string;
  border: string;
  text: string;
} {
  switch (state) {
    case 'green':
      return { bg: '#22C55E', border: '#22C55E', text: '#052E16' };
    case 'yellow':
      return { bg: '#EAB308', border: '#EAB308', text: '#0B0D14' };
    case 'red':
      return {
        bg: 'rgba(239, 68, 68, 0.16)',
        border: 'rgba(239, 68, 68, 0.55)',
        text: '#FCA5A5',
      };
    default:
      return { bg: '#0B0D14', border: '#283044', text: '#F3F4F6' };
  }
}

export function VirtualKeypad({
  keyStates,
  holdVariant = 'gold',
  submitLabel = '제출',
  canSubmit,
  canBackspace,
  onChar,
  onBackspace,
  onClear,
  onSubmit,
}: VirtualKeypadProps) {
  return (
    <div className="space-y-2 border border-[#283044] bg-[#141824] p-3 sm:p-4">
      {/* Row 1: Digits 0~9 */}
      <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10">
        {DIGIT_CHARS.map((ch) => {
          const st = getKeyStyle(keyStates?.[ch]);
          return (
            <button
              key={ch}
              type="button"
              onClick={() => onChar(ch)}
              aria-label={`키 ${ch}`}
              className="flex min-h-[48px] items-center justify-center border font-mono text-lg font-bold tabular-nums transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A84B]"
              style={{
                backgroundColor: st.bg,
                borderColor: st.border,
                color: st.text,
              }}
            >
              {ch}
            </button>
          );
        })}
      </div>

      {/* Row 2: Operators + - × ÷ = ^ */}
      <div className="grid grid-cols-6 gap-1.5">
        {OPERATOR_CHARS.map((op) => {
          const st = getKeyStyle(keyStates?.[op]);
          return (
            <button
              key={op}
              type="button"
              onClick={() => onChar(op)}
              aria-label={`연산자 ${op}`}
              className="flex min-h-[48px] items-center justify-center border font-mono text-lg font-bold transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A84B]"
              style={{
                backgroundColor: st.bg,
                borderColor: st.border,
                color: st.text,
              }}
            >
              {op}
            </button>
          );
        })}
      </div>

      {/* Row 3: Thumb-Friendly Bottom Controls (>= 56px) with HoldToConfirmButton */}
      <div className="grid grid-cols-12 gap-1.5 pt-1">
        <button
          type="button"
          disabled={!canBackspace}
          onClick={onClear}
          className="col-span-3 inline-flex min-h-[56px] items-center justify-center gap-1.5 border border-[#283044] bg-[#0B0D14] px-2 text-xs font-medium text-[#B4BCCF] transition-colors hover:border-[#4A5268] hover:text-[#F3F4F6] disabled:opacity-40 whitespace-nowrap"
        >
          <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>비우기</span>
        </button>

        <button
          type="button"
          disabled={!canBackspace}
          onClick={onBackspace}
          aria-label="지우기"
          className="col-span-3 inline-flex min-h-[56px] items-center justify-center gap-1.5 border border-[#283044] bg-[#0B0D14] px-2 text-xs font-semibold text-[#F3F4F6] transition-colors hover:border-[#D4A84B] disabled:opacity-40 sm:text-sm whitespace-nowrap"
        >
          <Delete className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>지우기</span>
        </button>

        <div className="col-span-6">
          <HoldToConfirmButton
            variant={holdVariant}
            disabled={!canSubmit}
            className="min-h-[56px]"
            onConfirm={onSubmit}
          >
            <span>{submitLabel}</span>
            <CornerDownLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          </HoldToConfirmButton>
        </div>
      </div>
    </div>
  );
}
