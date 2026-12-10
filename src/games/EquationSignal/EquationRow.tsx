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
  {
    bg: string;
    gradient: string;
    border: string;
    text: string;
    label: string;
  }
> = {
  green: {
    bg: '#2FA36B',
    gradient: 'linear-gradient(180deg, #39B67A 0%, #2FA36B 55%, #238354 100%)',
    border: '#49C98B',
    text: '#061E13',
    label: '초록(위치·문자 일치)',
  },
  yellow: {
    bg: '#E0B43A',
    gradient: 'linear-gradient(180deg, #ECC34D 0%, #E0B43A 55%, #C39825 100%)',
    border: '#F2CE63',
    text: '#0B0D14',
    label: '노랑(문자 포함·위치 불일치)',
  },
  red: {
    bg: '#C9413F',
    gradient: 'linear-gradient(180deg, #D6514F 0%, #C9413F 55%, #A5302E 100%)',
    border: '#E16563',
    text: '#F6EEDC',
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
    ? 'h-10 sm:h-11 text-lg sm:text-xl'
    : 'h-12 sm:h-14 text-xl sm:text-2xl';

  return (
    <div className="flex items-center gap-2">
      {turnLabel && (
        <span className="w-6 shrink-0 text-right font-display text-xs font-bold tabular-nums text-[#8B93A7]">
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
            const opCls = /[0-9]/.test(ch) ? 'font-display' : 'font-sans text-[1.15em]';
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
                className={`flex items-center justify-center border ${opCls} font-bold tabular-nums leading-none ${cellHeight}`}
                style={{
                  backgroundColor: st.bg,
                  backgroundImage: st.gradient,
                  borderColor: st.border,
                  color: st.text,
                  boxShadow:
                    'inset 0 1px 0 rgba(255, 248, 225, 0.32), 0 4px 12px -4px rgba(0, 0, 0, 0.65)',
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
              className={`flex items-center justify-center border ${ch && !/[0-9]/.test(ch) ? 'font-sans' : 'font-display'} font-bold tabular-nums leading-none transition-colors ${cellHeight} ${
                ch
                  ? 'bg-[#171C2B] text-[#F6EEDC]'
                  : 'bg-[#0B0D14] text-[#4A5268]'
              }`}
              style={{
                backgroundImage: ch
                  ? 'linear-gradient(180deg, #1E2436 0%, #121622 100%)'
                  : undefined,
                borderColor: hasError
                  ? '#D13838'
                  : isCursor
                    ? accentHex
                    : ch
                      ? '#3A4359'
                      : '#283044',
                borderWidth: isCursor || hasError ? '1.5px' : '1px',
                boxShadow: isCursor
                  ? `inset 0 1px 0 rgba(255, 240, 200, 0.24), 0 0 14px -4px ${accentHex}`
                  : ch
                    ? 'inset 0 1px 0 rgba(255, 240, 200, 0.14)'
                    : 'inset 0 1px 0 rgba(255, 240, 200, 0.06)',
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