import { motion } from 'framer-motion';
import { EQUATION_LENGTH } from './logic';
import type { SignalColor } from './types';

interface EquationRowProps {
  value: string;
  signals?: SignalColor[];
  accentHex?: string;
  hasError?: boolean;
  isActiveInput?: boolean;
  turnLabel?: string;
  compact?: boolean;
}

const SIGNAL_STYLES: Record<
  SignalColor,
  { bg: string; border: string; text: string; label: string }
> = {
  green: {
    bg: '#22C55E',
    border: '#22C55E',
    text: '#052E16',
    label: '초록(위치·문자 일치)',
  },
  yellow: {
    bg: '#EAB308',
    border: '#EAB308',
    text: '#0B0D14',
    label: '노랑(문자 포함·위치 불일치)',
  },
  red: {
    bg: '#EF4444',
    border: '#EF4444',
    text: '#FFFFFF',
    label: '빨강(미포함)',
  },
};

export function EquationRow({
  value,
  signals,
  accentHex = '#D4A84B',
  hasError = false,
  isActiveInput = false,
  turnLabel,
  compact = false,
}: EquationRowProps) {
  const cellHeight = compact
    ? 'h-9 sm:h-11 text-base sm:text-lg'
    : 'h-12 sm:h-14 text-lg sm:text-2xl';

  return (
    <div className="flex items-center gap-2">
      {turnLabel && (
        <span className="w-6 shrink-0 text-right font-mono text-[11px] font-semibold tabular-nums text-[#6B7280]">
          {turnLabel}
        </span>
      )}
      <div
        className="grid flex-1 grid-cols-9 gap-1 sm:gap-1.5"
        style={{ perspective: 800 }}
      >
        {Array.from({ length: EQUATION_LENGTH }).map((_, idx) => {
          const ch = value[idx] ?? '';
          const sig = signals?.[idx];
          const isCursor =
            isActiveInput &&
            ((idx === value.length && value.length < EQUATION_LENGTH) ||
              (idx === EQUATION_LENGTH - 1 &&
                value.length === EQUATION_LENGTH));

          if (sig) {
            const st = SIGNAL_STYLES[sig];
            return (
              <motion.div
                key={idx}
                initial={{ rotateX: -90, opacity: 0 }}
                animate={{ rotateX: 0, opacity: 1 }}
                transition={{
                  duration: 0.34,
                  delay: idx * 0.045,
                  ease: [0.22, 1, 0.36, 1],
                }}
                aria-label={`${idx + 1}번 칸 ${ch} ${st.label}`}
                className={`flex items-center justify-center border font-mono font-bold tabular-nums ${cellHeight}`}
                style={{
                  backgroundColor: st.bg,
                  borderColor: st.border,
                  color: st.text,
                  transformStyle: 'preserve-3d',
                }}
              >
                {ch}
              </motion.div>
            );
          }

          return (
            <div
              key={idx}
              className={`flex items-center justify-center border font-mono font-bold tabular-nums transition-colors ${cellHeight} ${
                ch
                  ? 'bg-[#1D2232] text-[#F3F4F6]'
                  : 'bg-[#0B0D14] text-[#4A5268]'
              }`}
              style={{
                borderColor: hasError
                  ? '#EF4444'
                  : isCursor
                    ? accentHex
                    : ch
                      ? '#3A4152'
                      : '#283044',
                borderWidth: isCursor || hasError ? '2px' : '1px',
              }}
            >
              {ch || (isCursor ? '_' : '')}
            </div>
          );
        })}
      </div>
    </div>
  );
}
