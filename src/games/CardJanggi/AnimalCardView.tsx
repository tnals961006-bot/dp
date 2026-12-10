import { ANIMAL_CARDS } from './logic';
import type { AnimalCardId } from './types';

interface MovementDiagramProps {
  cardId: AnimalCardId;
  accentHex?: string;
  size?: 'xs' | 'sm' | 'md';
}

export function MovementDiagram({
  cardId,
  accentHex = '#EAC46D',
  size = 'md',
}: MovementDiagramProps) {
  const def = ANIMAL_CARDS[cardId];
  const targetSet = new Set(
    def.diagramTargets.map(([dr, dc]) => `${2 + dr},${2 + dc}`)
  );
  const pathDotSet = new Set(
    (def.diagramPathBlockedDots ?? []).map(([dr, dc]) => `${2 + dr},${2 + dc}`)
  );

  const dimClass =
    size === 'xs'
      ? 'h-9 w-9'
      : size === 'sm'
        ? 'h-12 w-12'
        : 'h-16 w-16';

  return (
    <svg
      viewBox="0 0 50 50"
      className={`shrink-0 ${dimClass}`}
      aria-hidden="true"
    >
      {Array.from({ length: 5 }).map((_, r) =>
        Array.from({ length: 5 }).map((__, c) => {
          const isCenter = r === 2 && c === 2;
          const isTarget = targetSet.has(`${r},${c}`);
          const isPathDot = pathDotSet.has(`${r},${c}`);
          const x = c * 10 + 0.8;
          const y = r * 10 + 0.8;

          return (
            <g key={`${r}-${c}`}>
              <rect
                x={x}
                y={y}
                width="8.4"
                height="8.4"
                rx="1"
                fill={
                  isCenter
                    ? '#F6EEDC'
                    : isTarget
                      ? accentHex
                      : '#10141F'
                }
                fillOpacity={isTarget ? 0.9 : 1}
                stroke={
                  isCenter
                    ? '#FFF8E1'
                    : isTarget
                      ? accentHex
                      : 'rgba(212, 168, 75, 0.24)'
                }
                strokeWidth="0.7"
              />
              {isCenter && (
                <circle cx={x + 4.2} cy={y + 4.2} r="2.1" fill="#0B0D14" />
              )}
              {isPathDot && !isTarget && (
                <circle
                  cx={x + 4.2}
                  cy={y + 4.2}
                  r="1.2"
                  fill="#7B8499"
                />
              )}
            </g>
          );
        })
      )}
    </svg>
  );
}

interface AnimalCardTileProps {
  cardId: AnimalCardId;
  accentHex: string;
  orderNumber?: number | null;
  disabled?: boolean;
  onClick?: () => void;
}

export function AnimalCardTile({
  cardId,
  accentHex,
  orderNumber = null,
  disabled = false,
  onClick,
}: AnimalCardTileProps) {
  const def = ANIMAL_CARDS[cardId];
  const isPicked = orderNumber !== null;

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-label={`${def.name} 카드 (${def.summary})${isPicked ? `, ${orderNumber}번 배치됨` : ''}`}
      data-card-option={cardId}
      className={`relative flex min-h-[118px] flex-col items-center justify-between gap-2 border p-3 text-center transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EAC46D] ${
        isPicked
          ? '-translate-y-0.5 bg-[#0B0D14]'
          : disabled
            ? 'cursor-not-allowed border-[#283044] bg-[#0B0D14]/45 opacity-45'
            : 'cursor-pointer border-[#2C344A] bg-[#10131D] hover:-translate-y-0.5 hover:border-[#D4A84B]/70'
      }`}
      style={{
        backgroundImage: isPicked
          ? 'linear-gradient(180deg, #1A1F2E 0%, #0C0E16 100%)'
          : 'linear-gradient(180deg, #161B28 0%, #0E111A 100%)',
        borderColor: isPicked ? accentHex : undefined,
        borderWidth: isPicked ? '1.5px' : '1px',
        boxShadow: isPicked
          ? `inset 0 1px 0 rgba(255, 240, 200, 0.28), 0 8px 20px -8px rgba(0, 0, 0, 0.8)`
          : 'inset 0 1px 0 rgba(255, 240, 200, 0.14)',
      }}
    >
      {/* 상단 금속 림 바 */}
      <span
        aria-hidden="true"
        className="h-[2.5px] w-1/2 rounded-full transition-opacity"
        style={{
          backgroundColor: accentHex,
          opacity: isPicked ? 1 : 0.45,
        }}
      />

      {isPicked && (
        <span
          className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center font-display text-xs font-bold tabular-nums text-[#0B0D14]"
          style={{
            backgroundColor: accentHex,
            boxShadow: 'inset 0 1px 0 rgba(255, 248, 225, 0.45)',
          }}
        >
          {orderNumber}
        </span>
      )}

      <MovementDiagram cardId={cardId} accentHex={accentHex} size="md" />

      <div className="min-w-0">
        <p className="font-kr-display text-sm font-bold text-[#F6EEDC]">
          {def.name}
        </p>
        <p className="mt-0.5 font-sans text-[11px] leading-snug text-[#9CA3AF]">
          {def.summary}
        </p>
      </div>
    </button>
  );
}