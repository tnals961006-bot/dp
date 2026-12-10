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
  gradient?: string;
  border: string;
  text: string;
  highlight: string;
} {
  switch (state) {
    case 'green':
      return {
        bg: '#2FA36B',
        gradient:
          'linear-gradient(180deg, #39B67A 0%, #2FA36B 55%, #238354 100%)',
        border: '#49C98B',
        text: '#061E13',
        highlight: 'rgba(255, 248, 225, 0.34)',
      };
    case 'yellow':
      return {
        bg: '#E0B43A',
        gradient:
          'linear-gradient(180deg, #ECC34D 0%, #E0B43A 55%, #C39825 100%)',
        border: '#F2CE63',
        text: '#0B0D14',
        highlight: 'rgba(255, 248, 225, 0.38)',
      };
    case 'red':
      return {
        bg: 'rgba(201, 65, 63, 0.18)',
        border: 'rgba(201, 65, 63, 0.55)',
        text: '#F4A9A8',
        highlight: 'rgba(255, 240, 200, 0.08)',
      };
    default:
      return {
        bg: '#0E111A',
        gradient: 'linear-gradient(180deg, #161B28 0%, #0C0E16 100%)',
        border: '#2C344A',
        text: '#F6EEDC',
        highlight: 'rgba(255, 240, 200, 0.14)',
      };
  }
}

export function VirtualKeypad({
  keyStates,
  holdVariant = 'gold',
  submitLabel = '추리 제출',
  canSubmit,
  canBackspace,
  onChar,
  onBackspace,
  onClear,
  onSubmit,
}: VirtualKeypadProps) {
  return (
    <div
      className="space-y-2 border border-[#2C344A] bg-[#10131D] p-3 sm:p-4"
      style={{
        backgroundImage:
          'linear-gradient(180deg, rgba(255,240,200,0.03) 0%, transparent 32%)',
        boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.16)',
      }}
    >
      {/* 1행: 숫자 0~9 */}
      <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10">
        {DIGIT_CHARS.map((ch) => {
          const st = getKeyStyle(keyStates?.[ch]);
          return (
            <button
              key={ch}
              type="button"
              onClick={() => onChar(ch)}
              aria-label={`키 ${ch}`}
              className="flex min-h-[46px] items-center justify-center border font-display text-lg font-bold tabular-nums transition-all hover:brightness-110 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EAC46D] sm:min-h-[50px] sm:text-xl"
              style={{
                backgroundColor: st.bg,
                backgroundImage: st.gradient,
                borderColor: st.border,
                color: st.text,
                boxShadow: `inset 0 1px 0 ${st.highlight}`,
              }}
            >
              {ch}
            </button>
          );
        })}
      </div>

      {/* 2행: 연산자 + - × ÷ = ^ */}
      <div className="grid grid-cols-6 gap-1.5">
        {OPERATOR_CHARS.map((op) => {
          const st = getKeyStyle(keyStates?.[op]);
          return (
            <button
              key={op}
              type="button"
              onClick={() => onChar(op)}
              aria-label={`연산자 ${op}`}
              className="flex min-h-[46px] items-center justify-center border font-sans text-2xl font-semibold transition-all hover:brightness-110 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EAC46D] sm:min-h-[50px]"
              style={{
                backgroundColor: st.bg,
                backgroundImage: st.gradient,
                borderColor: st.border,
                color: st.text,
                boxShadow: `inset 0 1px 0 ${st.highlight}`,
              }}
            >
              {op}
            </button>
          );
        })}
      </div>

      {/* 3행: 비우기 / 지우기 / 길게 눌러 확정 */}
      <div className="grid grid-cols-12 gap-1.5 pt-1">
        <button
          type="button"
          disabled={!canBackspace}
          onClick={onClear}
          className="col-span-3 inline-flex min-h-[56px] items-center justify-center gap-1.5 border border-[#2C344A] bg-[#0B0D14] px-2 font-sans text-xs font-medium text-[#CBD2E1] transition-colors hover:border-[#D4A84B]/60 hover:text-[#F6EEDC] disabled:opacity-40 whitespace-nowrap"
          style={{ boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.12)' }}
        >
          <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>비우기</span>
        </button>

        <button
          type="button"
          disabled={!canBackspace}
          onClick={onBackspace}
          aria-label="지우기"
          className="col-span-3 inline-flex min-h-[56px] items-center justify-center gap-1.5 border border-[#2C344A] bg-[#0B0D14] px-2 font-sans text-xs font-semibold text-[#F6EEDC] transition-colors hover:border-[#EAC46D] disabled:opacity-40 sm:text-sm whitespace-nowrap"
          style={{ boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.12)' }}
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