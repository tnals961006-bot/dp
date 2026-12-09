import { ANIMAL_CARDS } from './logic';
import type { AnimalCardId } from './types';

interface MovementDiagramProps {
  cardId: AnimalCardId;
  accentHex?: string;
  size?: 'xs' | 'sm' | 'md';
}

export function MovementDiagram({
  cardId,
  accentHex = '#D4AF37',
  size = 'md',
}: MovementDiagramProps) {
  const def = ANIMAL_CARDS[cardId];
  const targetSet = new Set(def.diagramTargets.map(([dr, dc]) => `${2 + dr},${2 + dc}`));
  const pathDotSet = new Set(
    (def.diagramPathBlockedDots ?? []).map(([dr, dc]) => `${2 + dr},${2 + dc}`)
  );

  const dimClass =
    size === 'xs'
      ? 'h-8 w-8'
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
                rx="1.2"
                fill={
                  isCenter
                    ? '#F3F4F6'
                    : isTarget
                      ? accentHex
                      : '#141822'
                }
                fillOpacity={isTarget ? 0.88 : 1}
                stroke={isCenter ? '#FFFFFF' : '#2A2F3D'}
                strokeWidth="0.7"
              />
              {isCenter && (
                <circle cx={x + 4.2} cy={y + 4.2} r="2.1" fill="#0B0D12" />
              )}
              {isPathDot && !isTarget && (
                <circle
                  cx={x + 4.2}
                  cy={y + 4.2}
                  r="1.15"
                  fill="#6B7280"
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
      className={`relative flex flex-col items-center gap-2 border p-3 text-center transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] ${
        isPicked
          ? 'bg-[#0B0D12]'
          : disabled
            ? 'cursor-not-allowed border-[#2A2F3D] bg-[#0B0D12]/40 opacity-45'
            : 'cursor-pointer border-[#2A2F3D] bg-[#11151E] hover:border-[#525D78] hover:bg-[#181D2B]'
      }`}
      style={{
        borderColor: isPicked ? accentHex : undefined,
        boxShadow: isPicked ? `inset 0 0 0 1px ${accentHex}` : undefined,
      }}
    >
      {isPicked && (
        <span
          className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center font-mono text-xs font-bold text-[#0B0D12]"
          style={{ backgroundColor: accentHex }}
        >
          {orderNumber}
        </span>
      )}

      <MovementDiagram cardId={cardId} accentHex={accentHex} size="md" />

      <div className="min-w-0">
        <p className="text-sm font-bold text-[#F3F4F6]">{def.name}</p>
        <p className="mt-0.5 text-[11px] leading-snug text-[#8B93A7]">
          {def.summary}
        </p>
      </div>
    </button>
  );
}
