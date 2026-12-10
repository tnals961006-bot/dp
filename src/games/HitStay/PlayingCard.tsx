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
    ? 'h-[86px] w-[58px] sm:h-24 sm:w-16'
    : 'h-24 w-16 sm:h-[116px] sm:w-20';

  return (
    <div
      className={`relative shrink-0 ${sizeClass}`}
      style={{ perspective: '900px' }}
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
        {/* 카드 뒷면 (비공개) */}
        <div
          className="absolute inset-0 flex flex-col items-center justify-between border border-[#2C344A] p-2"
          style={{
            backfaceVisibility: 'hidden',
            backgroundImage:
              'linear-gradient(165deg, #171C2B 0%, #0E111A 55%, #090B10 100%)',
            boxShadow:
              'inset 0 1px 0 rgba(255, 240, 200, 0.16), 0 8px 18px -6px rgba(0, 0, 0, 0.75)',
          }}
        >
          <span
            aria-hidden="true"
            className="h-[2.5px] w-7 rounded-full opacity-75"
            style={{ backgroundColor: ownerAccent }}
          />

          <div className="relative flex items-center justify-center">
            <svg
              viewBox="0 0 32 32"
              className="h-7 w-7 opacity-80"
              fill="none"
              aria-hidden="true"
            >
              <polygon
                points="16,2 29,16 16,30 3,16"
                stroke={ownerAccent}
                strokeWidth="1.3"
              />
              <polygon
                points="16,8 23,16 16,24 9,16"
                fill={ownerAccent}
                fillOpacity="0.18"
                stroke={ownerAccent}
                strokeOpacity="0.55"
                strokeWidth="0.9"
              />
            </svg>
          </div>

          <span className="font-sans text-[10px] font-medium tracking-tight text-[#7B8499]">
            비공개
          </span>
        </div>

        {/* 카드 앞면 (숫자 공개) */}
        <div
          className="absolute inset-0 flex flex-col items-center justify-between border p-2"
          style={{
            backfaceVisibility: 'hidden',
            transform: 'rotateY(180deg)',
            backgroundImage: isPrivate
              ? 'linear-gradient(170deg, #1B2030 0%, #111520 58%, #0B0D14 100%)'
              : 'linear-gradient(170deg, #252B3D 0%, #161B28 58%, #0E1119 100%)',
            borderColor: isPrivate ? ownerAccent : 'rgba(212, 168, 75, 0.45)',
            borderWidth: isPrivate ? '1.5px' : '1px',
            boxShadow: isPrivate
              ? `inset 0 1px 0 rgba(255, 240, 200, 0.24), 0 10px 20px -8px rgba(0, 0, 0, 0.8)`
              : 'inset 0 1px 0 rgba(255, 240, 200, 0.22), 0 10px 20px -8px rgba(0, 0, 0, 0.75)',
          }}
        >
          {/* 상단 인덱스 & 비공개 표시 */}
          <div className="flex w-full items-center justify-between">
            <span
              className="font-display text-xs font-bold tabular-nums leading-none"
              style={{ color: isPrivate ? ownerAccent : '#EAC46D' }}
            >
              {card.value}
            </span>
            {isPrivate ? (
              <EyeOff
                className="h-3 w-3 shrink-0"
                style={{ color: ownerAccent }}
                aria-hidden="true"
              />
            ) : (
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rotate-45 bg-[#D4A84B]/60"
              />
            )}
          </div>

          {/* 중앙 대형 숫자 */}
          <span className="font-display text-2xl font-bold tabular-nums leading-none text-[#F6EEDC] sm:text-3xl">
            {card.value}
          </span>

          {/* 하단 상태 라벨 */}
          <span
            className="font-sans text-[10px] font-semibold tracking-tight"
            style={{ color: isPrivate ? ownerAccent : '#A6AEBF' }}
          >
            {isPrivate ? '비공개' : '공개'}
          </span>
        </div>
      </motion.div>
    </div>
  );
}