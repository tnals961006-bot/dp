import { motion } from 'framer-motion';
import { Lock } from 'lucide-react';
import type { TubeSlotSpec } from './types';

function getTubeSurfaceGradient(colorKey: TubeSlotSpec['colorKey']): string {
  switch (colorKey) {
    case 'black':
      return 'linear-gradient(180deg, #1E222D 0%, #111318 48%, #090A0E 100%)';
    case 'darkGray':
      return 'linear-gradient(180deg, #566073 0%, #3E4656 50%, #2C323E 100%)';
    case 'lightGray':
      return 'linear-gradient(180deg, #C6CCD6 0%, #9CA3AF 52%, #7D8491 100%)';
    case 'white':
      return 'linear-gradient(180deg, #FAF7F0 0%, #EFECE3 55%, #DDD6C7 100%)';
  }
}

function getDuelSurfaceGradient(colorHex: string, isLightSurface: boolean): string {
  const normalized = colorHex.toUpperCase();
  if (normalized === '#111318') {
    return 'linear-gradient(180deg, #212633 0%, #111318 50%, #08090D 100%)';
  }
  if (normalized === '#4B5563') {
    return 'linear-gradient(180deg, #5A6478 0%, #404859 50%, #2B313D 100%)';
  }
  if (normalized === '#9CA3AF') {
    return 'linear-gradient(180deg, #CBD1DB 0%, #9CA3AF 52%, #7B8290 100%)';
  }
  if (isLightSurface) {
    return 'linear-gradient(180deg, #FAF7F0 0%, #EFECE3 55%, #DDD6C7 100%)';
  }
  return `linear-gradient(180deg, ${colorHex} 0%, #0B0D14 100%)`;
}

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
  const textColor = spec.isLightSurface ? '#0B0D14' : '#F6EEDC';
  const subTextColor = spec.isLightSurface ? '#3F4654' : '#A6AEBF';

  const borderStyle = hasError
    ? '#EF4444'
    : selected
      ? accentHex
      : spec.colorKey === 'black'
        ? '#363E50'
        : spec.colorKey === 'white'
          ? '#D6CEBE'
          : '#283044';

  const heightClass = size === 'compact' ? 'h-24 sm:h-28' : 'h-[106px] sm:h-36';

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
      className={`group relative flex w-full flex-col items-center justify-between overflow-hidden border px-1 py-2 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A84B] ${heightClass} ${
        isUsed
          ? 'opacity-35'
          : selected
            ? '-translate-y-1.5 shadow-[0_10px_22px_-6px_rgba(212,168,75,0.42)]'
            : 'hover:-translate-y-0.5'
      }`}
      style={{
        backgroundColor: spec.hex,
        backgroundImage: getTubeSurfaceGradient(spec.colorKey),
        borderColor: borderStyle,
        borderWidth: selected || hasError ? '2px' : '1px',
        boxShadow: selected
          ? `inset 0 1px 0 rgba(255,248,225,0.38), 0 8px 20px -6px rgba(0,0,0,0.75)`
          : spec.isLightSurface
            ? 'inset 0 1px 0 rgba(255,255,255,0.85)'
            : 'inset 0 1px 0 rgba(255,255,255,0.12)',
      }}
    >
      {/* Metallic Rim Bar */}
      <span
        aria-hidden="true"
        className="h-[3px] w-3/5 rounded-full transition-opacity"
        style={{
          backgroundColor: selected
            ? accentHex
            : spec.isLightSurface
              ? '#6B7280'
              : '#D4A84B',
          opacity: selected ? 1 : 0.65,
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
            className="h-5 w-5 opacity-75"
            style={{ color: textColor }}
            aria-hidden="true"
          />
        ) : value !== null ? (
          <span
            className="font-display text-2xl font-bold tabular-nums leading-none sm:text-3xl"
            style={{ color: textColor }}
          >
            {value}
          </span>
        ) : (
          <span
            className="font-display text-lg font-medium opacity-45"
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
  const faceTextColor = isLightSurface ? '#0B0D14' : '#F6EEDC';
  const faceSubColor = isLightSurface ? '#3F4654' : '#A6AEBF';
  const surfaceGradient = getDuelSurfaceGradient(colorHex, isLightSurface);

  const borderColor = isWinner
    ? '#2ECC71'
    : isDraw
      ? '#9CA3AF'
      : colorHex.toUpperCase() === '#111318'
        ? '#4B5563'
        : playerAccent;

  return (
    <div className="flex flex-col items-center">
      <div className="mb-2 flex items-center gap-1.5 text-xs sm:text-sm">
        <span className="font-kr-display font-bold" style={{ color: playerAccent }}>
          {playerSymbol ? `${playerSymbol} ` : ''}
          {playerName}
        </span>
        <span className="text-[#6B7280]">·</span>
        <span className="text-[#9F9378]">{roleLabel}</span>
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
              backgroundImage: surfaceGradient,
              borderColor:
                colorHex.toUpperCase() === '#111318' ? '#4B5563' : playerAccent,
              boxShadow: isLightSurface
                ? 'inset 0 1px 0 rgba(255,255,255,0.85), 0 12px 24px -8px rgba(0,0,0,0.75)'
                : 'inset 0 1px 0 rgba(255,255,255,0.16), 0 12px 24px -8px rgba(0,0,0,0.75)',
            }}
          >
            <span
              className="h-1 w-12 rounded-full opacity-80"
              style={{ backgroundColor: playerAccent }}
            />
            <div className="flex flex-col items-center gap-1.5">
              <span
                className="font-display text-4xl font-bold"
                style={{ color: faceTextColor }}
              >
                ?
              </span>
              <span
                className="text-[11px] font-semibold tracking-wider"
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
              backgroundImage: surfaceGradient,
              borderColor,
              boxShadow: isWinner
                ? '0 0 32px -4px rgba(46, 204, 113, 0.55), inset 0 1px 0 rgba(255,255,255,0.35)'
                : '0 12px 24px -8px rgba(0,0,0,0.75)',
            }}
          >
            <span
              className="h-1 w-12 rounded-full"
              style={{
                backgroundColor: isWinner ? '#2ECC71' : playerAccent,
              }}
            />
            <div className="flex flex-col items-center">
              <span
                className="font-display text-5xl font-bold tabular-nums leading-none"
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