import { motion } from 'framer-motion';
import { Lock } from 'lucide-react';
import type { TubeSlotSpec } from './types';

interface TubeVisualProps {
  spec: TubeSlotSpec;
  value: number | null;
  hidden?: boolean;
  selected?: boolean;
  usedRound?: number | null;
  hasError?: boolean;
  disabled?: boolean;
  accentHex?: string;
  size?: 'compact' | 'normal';
  onClick?: () => void;
  ariaLabel?: string;
}

export function TubeVisual({
  spec,
  value,
  hidden = false,
  selected = false,
  usedRound = null,
  hasError = false,
  disabled = false,
  accentHex = '#D4A84B',
  size = 'normal',
  onClick,
  ariaLabel,
}: TubeVisualProps) {
  const isUsed = usedRound !== null;
  const textColor = spec.isLightSurface ? '#0B0D14' : '#F3F4F6';
  const subTextColor = spec.isLightSurface ? '#374151' : '#9CA3AF';

  const borderStyle = hasError
    ? '#EF4444'
    : selected
      ? accentHex
      : spec.colorKey === 'black'
        ? '#3A4152'
        : '#283044';

  const heightClass = size === 'compact' ? 'h-24 sm:h-28' : 'h-28 sm:h-36';

  return (
    <button
      type="button"
      disabled={disabled || isUsed}
      onClick={onClick}
      aria-pressed={selected}
      aria-label={
        ariaLabel ??
        `${spec.index + 1}번 ${spec.label} 통${
          isUsed
            ? ` (${usedRound}라운드 사용됨)`
            : value !== null && !hidden
              ? ` 숫자 ${value}`
              : ' 비어 있음'
        }`
      }
      className={`group relative flex w-full flex-col items-center justify-between border px-1 py-2 transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A84B] ${heightClass} ${
        isUsed
          ? 'opacity-35'
          : selected
            ? '-translate-y-1.5 shadow-lg'
            : 'hover:-translate-y-0.5'
      }`}
      style={{
        backgroundColor: spec.hex,
        borderColor: borderStyle,
        borderWidth: selected || hasError ? '2px' : '1px',
      }}
    >
      {/* Metallic Rim Bar */}
      <span
        aria-hidden="true"
        className="h-1 w-3/5 opacity-60"
        style={{
          backgroundColor: spec.isLightSurface ? '#6B7280' : '#D4A84B',
        }}
      />

      {/* Center Numeral or Sealed State */}
      <div className="flex flex-1 items-center justify-center">
        {isUsed ? (
          <span
            className="font-mono text-[11px] font-bold tabular-nums"
            style={{ color: subTextColor }}
          >
            {usedRound}R
          </span>
        ) : hidden ? (
          <Lock
            className="h-5 w-5 opacity-70"
            style={{ color: textColor }}
            aria-hidden="true"
          />
        ) : value !== null ? (
          <span
            className="font-mono text-2xl font-bold tabular-nums sm:text-3xl"
            style={{ color: textColor }}
          >
            {value}
          </span>
        ) : (
          <span
            className="font-mono text-lg font-medium opacity-45"
            style={{ color: textColor }}
          >
            +
          </span>
        )}
      </div>

      {/* Bottom Color Label */}
      <span
        className="truncate text-[10px] font-semibold tracking-tight sm:text-[11px]"
        style={{ color: subTextColor }}
      >
        {spec.label}
      </span>
    </button>
  );
}

interface ArenaDuelTubeProps {
  playerName: string;
  playerSymbol?: string;
  playerAccent: string;
  roleLabel: string;
  colorHex: string;
  colorLabel: string;
  isLightSurface: boolean;
  value: number | null;
  revealed: boolean;
  isWinner?: boolean;
  isDraw?: boolean;
}

export function ArenaDuelTube({
  playerName,
  playerSymbol,
  playerAccent,
  roleLabel,
  colorHex,
  colorLabel,
  isLightSurface,
  value,
  revealed,
  isWinner = false,
  isDraw = false,
}: ArenaDuelTubeProps) {
  const faceTextColor = isLightSurface ? '#0B0D14' : '#F3F4F6';
  const faceSubColor = isLightSurface ? '#374151' : '#9CA3AF';
  const borderColor = isWinner
    ? '#2ECC71'
    : isDraw
      ? '#9CA3AF'
      : colorHex === '#111318'
        ? '#4B5563'
        : playerAccent;

  return (
    <div className="flex flex-col items-center">
      <div className="mb-2 flex items-center gap-1.5 text-xs sm:text-sm">
        <span className="font-bold" style={{ color: playerAccent }}>
          {playerSymbol ? `${playerSymbol} ` : ''}
          {playerName}
        </span>
        <span className="text-[#6B7280]">·</span>
        <span className="text-[#8B93A7]">{roleLabel}</span>
      </div>

      {/* 3D Perspective Container powered by framer-motion */}
      <div
        className="relative h-44 w-32 sm:h-48 sm:w-36"
        style={{ perspective: '1000px' }}
      >
        <motion.div
          initial={false}
          animate={{ rotateY: revealed ? 180 : 0 }}
          transition={{ duration: 0.58, ease: [0.22, 1, 0.36, 1] }}
          className="relative h-full w-full"
          style={{ transformStyle: 'preserve-3d' }}
        >
          {/* Front Face (Hidden / Sealed — shows ONLY tube color) */}
          <div
            className="absolute inset-0 flex flex-col items-center justify-between border-2 p-3"
            style={{
              backfaceVisibility: 'hidden',
              backgroundColor: colorHex,
              borderColor:
                colorHex === '#111318' ? '#4B5563' : playerAccent,
            }}
          >
            <span
              className="h-1.5 w-12 opacity-75"
              style={{ backgroundColor: playerAccent }}
            />
            <div className="flex flex-col items-center gap-1.5">
              <span
                className="font-mono text-4xl font-bold"
                style={{ color: faceTextColor }}
              >
                ?
              </span>
              <span
                className="text-[11px] font-semibold"
                style={{ color: faceSubColor }}
              >
                비공개
              </span>
            </div>
            <span
              className="text-xs font-bold"
              style={{ color: faceTextColor }}
            >
              {colorLabel} 통
            </span>
          </div>

          {/* Back Face (Revealed Number) */}
          <div
            className="absolute inset-0 flex flex-col items-center justify-between border-2 p-3"
            style={{
              backfaceVisibility: 'hidden',
              transform: 'rotateY(180deg)',
              backgroundColor: colorHex,
              borderColor,
              boxShadow: isWinner
                ? '0 0 28px -4px rgba(46, 204, 113, 0.55)'
                : undefined,
            }}
          >
            <span
              className="h-1.5 w-12"
              style={{
                backgroundColor: isWinner ? '#2ECC71' : playerAccent,
              }}
            />
            <div className="flex flex-col items-center">
              <span
                className="font-mono text-5xl font-bold tabular-nums"
                style={{ color: faceTextColor }}
              >
                {value !== null ? value : '-'}
              </span>
            </div>
            <span
              className="text-xs font-bold"
              style={{ color: faceSubColor }}
            >
              {colorLabel} 통
            </span>
          </div>
        </motion.div>
      </div>

      {revealed && (
        <div className="mt-2.5 h-6 text-sm font-bold">
          {isWinner ? (
            <span className="text-[#2ECC71]">+1점 승리</span>
          ) : isDraw ? (
            <span className="text-[#9CA3AF]">무승부 (0점)</span>
          ) : (
            <span className="text-[#6B7280]">패배</span>
          )}
        </div>
      )}
    </div>
  );
}
