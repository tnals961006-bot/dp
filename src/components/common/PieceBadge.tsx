import { useId } from 'react';
import { CountUpNumber } from './CountUpNumber';

interface PieceBadgeProps {
  count: number;
  variant?: 'gold' | 'steel' | 'emerald';
  size?: 'sm' | 'md' | 'lg';
  showSign?: boolean;
  label?: string;
}

const VARIANT_STYLES: Record<
  NonNullable<PieceBadgeProps['variant']>,
  { stroke: string; fill: string; text: string; inner: string }
> = {
  gold: {
    stroke: '#D4A84B',
    fill: 'rgba(212, 168, 75, 0.16)',
    text: 'text-[#D4A84B]',
    inner: '#F2D675',
  },
  steel: {
    stroke: '#6B8CAE',
    fill: 'rgba(107, 140, 174, 0.18)',
    text: 'text-[#93B5D6]',
    inner: '#B8D0E8',
  },
  emerald: {
    stroke: '#2ECC71',
    fill: 'rgba(46, 204, 113, 0.16)',
    text: 'text-[#2ECC71]',
    inner: '#6EE7A0',
  },
};

const SIZE_STYLES: Record<
  NonNullable<PieceBadgeProps['size']>,
  { icon: number; text: string; gap: string }
> = {
  sm: { icon: 18, text: 'text-sm font-semibold', gap: 'gap-1.5' },
  md: { icon: 24, text: 'text-xl font-bold', gap: 'gap-2' },
  lg: { icon: 32, text: 'text-3xl font-bold', gap: 'gap-2.5' },
};

export function PieceBadge({
  count,
  variant = 'gold',
  size = 'md',
  showSign = false,
  label,
}: PieceBadgeProps) {
  const palette = VARIANT_STYLES[variant];
  const dims = SIZE_STYLES[size];
  const formatted = showSign && count > 0 ? `+${count}` : `${count}`;
  const gradId = `hdpPiece${useId().replace(/[^a-zA-Z0-9]/g, '')}`;

  return (
    <span
      className={`inline-flex items-center ${dims.gap} whitespace-nowrap shrink-0`}
      aria-label={label ?? `피스 ${formatted}개`}
    >
      <svg
        width={dims.icon}
        height={dims.icon}
        viewBox="0 0 28 28"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0.4" y2="1">
            <stop offset="0" stopColor={palette.inner} stopOpacity="0.55" />
            <stop offset="0.55" stopColor={palette.stroke} stopOpacity="0.28" />
            <stop offset="1" stopColor={palette.stroke} stopOpacity="0.08" />
          </linearGradient>
        </defs>
        <polygon
          points="14,2 25,8.2 25,19.8 14,26 3,19.8 3,8.2"
          fill={`url(#${gradId})`}
          stroke={palette.stroke}
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <polygon
          points="14,6.5 21,10.5 21,17.5 14,21.5 7,17.5 7,10.5"
          fill="none"
          stroke={palette.inner}
          strokeWidth="1"
          strokeOpacity="0.65"
        />
        <circle cx="14" cy="14" r="2.2" fill={palette.stroke} />
      </svg>
      <CountUpNumber
        value={count}
        showSign={showSign}
        className={`tracking-tight ${dims.text} ${palette.text}`}
      />
      <span className="text-xs font-medium text-[#8B93A7]">PIECE</span>
    </span>
  );
}
