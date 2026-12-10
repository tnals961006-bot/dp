import { useId } from 'react';
import type { GameId } from '../../games/types';
import { GAME_ICON_BODIES, GAME_ICON_VIEWBOX, type GameIconKey } from './gameIcons';

interface GameEmblemProps {
  gameId: GameId;
  accent?: string;
  className?: string;
}

/** 게임별 포인트 색 (금색 메탈 테두리 안쪽에 은은하게 들어가는 조명색) */
const GAME_ACCENT: Record<GameId, string> = {
  gradation: '#E5E7EB',
  'hit-stay': '#E5534B',
  'formula-light': '#2ECC71',
  'wall-baduk': '#93B5D6',
  'card-janggi': '#F0B44C',
  'point-omok': '#B79CFF',
};

const OUTER_HEX = '32,2.5 57.5,17 57.5,47 32,61.5 6.5,47 6.5,17';
const INNER_HEX = '32,8.5 52.3,20.2 52.3,43.8 32,55.5 11.7,43.8 11.7,20.2';

function useGradientIds() {
  const raw = useId().replace(/[^a-zA-Z0-9]/g, '');
  return { metal: `hdpMetal${raw}`, glow: `hdpGlow${raw}`, edge: `hdpEdge${raw}` };
}

/**
 * 방송 미션 패널 느낌의 육각 금속 엠블럼.
 * 아이콘 원본: game-icons.net (CC BY 3.0)
 */
function MetalHexEmblem({
  icon,
  accent,
  className,
  iconScale = 0.58,
}: {
  icon: GameIconKey;
  accent: string;
  className: string;
  iconScale?: number;
}) {
  const ids = useGradientIds();
  const iconSize = 64 * iconScale;
  const offset = (64 - iconSize) / 2;
  const body = GAME_ICON_BODIES[icon].replaceAll('currentColor', `url(#${ids.metal})`);

  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={ids.metal} x1="0" y1="0" x2="0.35" y2="1">
          <stop offset="0" stopColor="#FFF1C2" />
          <stop offset="0.45" stopColor="#E3B85C" />
          <stop offset="0.75" stopColor="#B88A33" />
          <stop offset="1" stopColor="#7A5A1E" />
        </linearGradient>
        <linearGradient id={ids.edge} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F7DE9A" />
          <stop offset="0.5" stopColor="#9C7428" />
          <stop offset="1" stopColor="#E9C76F" />
        </linearGradient>
        <radialGradient id={ids.glow} cx="0.5" cy="0.45" r="0.6">
          <stop offset="0" stopColor={accent} stopOpacity="0.32" />
          <stop offset="0.7" stopColor={accent} stopOpacity="0.06" />
          <stop offset="1" stopColor={accent} stopOpacity="0" />
        </radialGradient>
      </defs>
      <polygon points={OUTER_HEX} fill="#090B11" stroke={`url(#${ids.edge})`} strokeWidth="2.2" strokeLinejoin="round" />
      <polygon points={INNER_HEX} fill={`url(#${ids.glow})`} stroke={accent} strokeOpacity="0.45" strokeWidth="0.9" />
      <svg x={offset} y={offset} width={iconSize} height={iconSize} viewBox={GAME_ICON_VIEWBOX}>
        <g dangerouslySetInnerHTML={{ __html: body }} />
      </svg>
    </svg>
  );
}

export function GameEmblem({ gameId, accent, className = 'h-10 w-10' }: GameEmblemProps) {
  return <MetalHexEmblem icon={gameId} accent={accent ?? GAME_ACCENT[gameId]} className={className} />;
}

export function BrandCrest({ className = 'h-8 w-8' }: { className?: string }) {
  return <MetalHexEmblem icon="brand" accent="#C0392B" className={className} iconScale={0.62} />;
}

export { GAME_ACCENT };
