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
  const strokeColor = isP1 ? '#EAC46D' : '#93B5D6';
  const borderColor = isP1 ? '#D4A84B' : '#5DA2E8';
  const surfaceGradient = isP1
    ? 'linear-gradient(160deg, #2C2312 0%, #17120A 58%, #0C0A06 100%)'
    : 'linear-gradient(160deg, #152538 0%, #0D1724 58%, #080D14 100%)';

  const sizeClass = compact ? 'h-5 w-5' : 'h-[72%] w-[72%]';
  const shapeClass = shape === 'circle' ? 'rounded-full' : 'rounded-[4px]';

  const stateClass = isSelected
    ? 'scale-105 ring-2 ring-[#F6EEDC]'
    : isActiveMoved
      ? 'scale-105 ring-2'
      : isSelectable
        ? 'group-hover:scale-105'
        : '';

  const dynamicShadow = isSelected
    ? isP1
      ? 'inset 0 1px 0 rgba(255, 240, 200, 0.4), 0 0 18px rgba(234, 196, 109, 0.5)'
      : 'inset 0 1px 0 rgba(201, 226, 250, 0.4), 0 0 18px rgba(147, 181, 214, 0.5)'
    : isActiveMoved
      ? isP1
        ? 'inset 0 1px 0 rgba(255, 240, 200, 0.35), 0 0 16px rgba(212, 168, 75, 0.45)'
        : 'inset 0 1px 0 rgba(201, 226, 250, 0.35), 0 0 16px rgba(93, 162, 232, 0.45)'
      : isP1
        ? 'inset 0 1px 0 rgba(255, 240, 200, 0.28), 0 4px 10px rgba(0, 0, 0, 0.65)'
        : 'inset 0 1px 0 rgba(201, 226, 250, 0.26), 0 4px 10px rgba(0, 0, 0, 0.65)';

  return (
    <div
      className={`relative flex items-center justify-center border-[1.5px] transition-transform duration-150 ${sizeClass} ${shapeClass} ${stateClass}`}
      style={{
        borderColor,
        backgroundImage: surfaceGradient,
        boxShadow: dynamicShadow,
        ['--tw-ring-color' as string]: isActiveMoved ? strokeColor : undefined,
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
            stroke={strokeColor}
            strokeWidth="2.1"
            strokeOpacity="0.95"
          />
          <path
            d="M9 15V9H15"
            stroke={strokeColor}
            strokeWidth="2.1"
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
            stroke={strokeColor}
            strokeWidth="2.1"
            strokeOpacity="0.92"
          />
          <path
            d="M12 7.5V16.5M7.5 12H16.5"
            stroke={strokeColor}
            strokeWidth="2.1"
            strokeLinecap="round"
          />
        </svg>
      )}
    </div>
  );
}
