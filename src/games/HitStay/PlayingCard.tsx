import { motion } from 'framer-motion';
import { EyeOff } from 'lucide-react';
import type { DeckCard } from './types';

interface PlayingCardProps {
  card: DeckCard;
  showValue: boolean;
  ownerAccent: string;
  compact?: boolean;
}

export function PlayingCard({
  card,
  showValue,
  ownerAccent,
  compact = false,
}: PlayingCardProps) {
  const isPrivate = !card.faceUp;
  const sizeClass = compact
    ? 'h-20 w-14 sm:h-24 sm:w-16'
    : 'h-24 w-16 sm:h-28 sm:w-20';

  return (
    <div
      className={`relative shrink-0 ${sizeClass}`}
      style={{ perspective: '800px' }}
      aria-label={
        showValue
          ? `${isPrivate ? '비공개' : '공개'} 카드 숫자 ${card.value}`
          : '비공개 뒷면 카드'
      }
    >
      <motion.div
        initial={false}
        animate={{ rotateY: showValue ? 180 : 0 }}
        transition={{ duration: 0.52, ease: [0.22, 1, 0.36, 1] }}
        className="relative h-full w-full"
        style={{ transformStyle: 'preserve-3d' }}
      >
        {/* Card Back (Hidden) */}
        <div
          className="absolute inset-0 flex flex-col items-center justify-between border border-[#283044] bg-[#0B0D14] p-2"
          style={{ backfaceVisibility: 'hidden' }}
        >
          <span
            className="h-1 w-6 opacity-50"
            style={{ backgroundColor: ownerAccent }}
          />
          <svg
            viewBox="0 0 28 28"
            className="h-6 w-6 opacity-60"
            fill="none"
            aria-hidden="true"
          >
            <polygon
              points="14,2 25,14 14,26 3,14"
              stroke={ownerAccent}
              strokeWidth="1.4"
            />
            <polygon
              points="14,7 20,14 14,21 8,14"
              fill={ownerAccent}
              fillOpacity="0.22"
            />
          </svg>
          <span className="text-[10px] font-medium text-[#6B7280]">비공개</span>
        </div>

        {/* Card Front (Revealed) */}
        <div
          className="absolute inset-0 flex flex-col items-center justify-between border p-2"
          style={{
            backfaceVisibility: 'hidden',
            transform: 'rotateY(180deg)',
            backgroundColor: isPrivate ? '#141824' : '#1D2232',
            borderColor: isPrivate ? ownerAccent : '#4B5563',
            borderStyle: isPrivate ? 'dashed' : 'solid',
            borderWidth: '1.5px',
          }}
        >
          <div className="flex w-full items-center justify-between font-mono text-[10px]">
            <span style={{ color: ownerAccent }}>{card.value}</span>
            {isPrivate && (
              <EyeOff
                className="h-3 w-3"
                style={{ color: ownerAccent }}
                aria-hidden="true"
              />
            )}
          </div>

          <span className="font-mono text-2xl font-bold tabular-nums text-[#F3F4F6] sm:text-3xl">
            {card.value}
          </span>

          <span
            className="text-[10px] font-semibold"
            style={{ color: isPrivate ? ownerAccent : '#9CA3AF' }}
          >
            {isPrivate ? '비공개' : '공개'}
          </span>
        </div>
      </motion.div>
    </div>
  );
}
