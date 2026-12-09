import type { PieceShape } from './types';
import type { PlayerId } from '../types';

interface PieceTokenProps {
  owner: PlayerId;
  shape: PieceShape;
  isSelected?: boolean;
  isActiveMoved?: boolean;
  isSelectable?: boolean;
  compact?: boolean;
}

export function PieceToken({
  owner,
  shape,
  isSelected = false,
  isActiveMoved = false,
  isSelectable = false,
  compact = false,
}: PieceTokenProps) {
  const isP1 = owner === 'player1';
  const accent = isP1 ? '#D4AF37' : '#38BDF8';
  const fillBg = isP1 ? '#29220E' : '#0E2436';
  const ringBg = isP1 ? '#D4AF37' : '#38BDF8';

  const sizeClass = compact ? 'h-5 w-5' : 'h-[72%] w-[72%]';
  const shapeClass = shape === 'circle' ? 'rounded-full' : 'rounded-[5px]';

  const stateClass = isSelected
    ? 'scale-105 ring-2 ring-[#F8FAFC] shadow-[0_0_16px_rgba(255,255,255,0.35)]'
    : isActiveMoved
      ? 'scale-105 ring-2 ring-[#2ECC71] shadow-[0_0_14px_rgba(46,204,113,0.4)]'
      : isSelectable
        ? 'group-hover:scale-105'
        : '';

  return (
    <div
      className={`relative flex items-center justify-center border-2 transition-transform duration-150 ${sizeClass} ${shapeClass} ${stateClass}`}
      style={{
        borderColor: ringBg,
        backgroundColor: fillBg,
        boxShadow:
          isSelected || isActiveMoved
            ? undefined
            : `inset 0 0 0 2px rgba(11, 13, 18, 0.7), 0 2px 6px rgba(0, 0, 0, 0.55)`,
      }}
      aria-hidden="true"
    >
      {shape === 'circle' ? (
        <svg
          viewBox="0 0 24 24"
          className={compact ? 'h-3 w-3' : 'h-[54%] w-[54%]'}
          fill="none"
        >
          <circle
            cx="12"
            cy="12"
            r="7.5"
            stroke={accent}
            strokeWidth="2.2"
            strokeOpacity="0.9"
          />
          <path
            d="M9 15V9H15"
            stroke={accent}
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      ) : (
        <svg
          viewBox="0 0 24 24"
          className={compact ? 'h-3 w-3' : 'h-[54%] w-[54%]'}
          fill="none"
        >
          <rect
            x="4.5"
            y="4.5"
            width="15"
            height="15"
            rx="1.5"
            stroke={accent}
            strokeWidth="2.1"
            strokeOpacity="0.85"
          />
          <path
            d="M12 7.5V16.5M7.5 12H16.5"
            stroke={accent}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </svg>
      )}
    </div>
  );
}
