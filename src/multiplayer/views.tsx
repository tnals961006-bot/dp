import { lazy, Suspense, type ComponentType } from 'react';
import type { GameId, SoundEffects } from '../games/types';
import type { PlayerRole } from './types';

/** 공용 화면(TV)용 게임 화면 */
export interface EngineDisplayProps {
  view: any;
  names: { p1: string; p2: string };
  sound: SoundEffects;
  onAction: (action: unknown) => void;
}

/** 각자 폰용 게임 컨트롤러 */
export interface EnginePhoneProps {
  role: PlayerRole;
  view: any;
  publicView: any;
  names: { p1: string; p2: string };
  sound: SoundEffects;
  send: (action: unknown) => void;
}

const DISPLAYS: Partial<Record<GameId, ComponentType<EngineDisplayProps>>> = {
  gradation: lazy(() => import('../games/Gradation/mp/GradationDisplay').then((m) => ({ default: m.GradationDisplay }))),
  'hit-stay': lazy(() => import('../games/HitStay/mp/HitStayDisplay').then((m) => ({ default: m.HitStayDisplay }))),
  'point-omok': lazy(() => import('../games/PointGomoku/mp/PointGomokuMpViews').then((m) => ({ default: m.PointGomokuMpDisplay }))),
  'formula-light': lazy(() => import('../games/EquationSignal/mp/EquationMpViews').then((m) => ({ default: m.EquationMpDisplay }))),
  'card-janggi': lazy(() => import('../games/CardJanggi/mp/CardJanggiMpViews').then((m) => ({ default: m.CardJanggiMpDisplay }))),
  'wall-baduk': lazy(() => import('../games/WallGo2/mp/WallGoMpViews').then((m) => ({ default: m.WallGoMpDisplay }))),
};

const PHONES: Partial<Record<GameId, ComponentType<EnginePhoneProps>>> = {
  gradation: lazy(() => import('../games/Gradation/mp/GradationPhone').then((m) => ({ default: m.GradationPhone }))),
  'hit-stay': lazy(() => import('../games/HitStay/mp/HitStayPhone').then((m) => ({ default: m.HitStayPhone }))),
  'point-omok': lazy(() => import('../games/PointGomoku/mp/PointGomokuMpViews').then((m) => ({ default: m.PointGomokuMpPhone }))),
  'formula-light': lazy(() => import('../games/EquationSignal/mp/EquationMpViews').then((m) => ({ default: m.EquationMpPhone }))),
  'card-janggi': lazy(() => import('../games/CardJanggi/mp/CardJanggiMpViews').then((m) => ({ default: m.CardJanggiMpPhone }))),
  'wall-baduk': lazy(() => import('../games/WallGo2/mp/WallGoMpViews').then((m) => ({ default: m.WallGoMpPhone }))),
};

const Loading = () => (
  <div className="flex flex-1 items-center justify-center py-16" role="status">
    <span className="font-display text-sm tracking-[0.3em] text-[#D4A84B] animate-pulse">LOADING</span>
  </div>
);

export function EngineDisplay({ gameId, ...props }: EngineDisplayProps & { gameId: GameId }) {
  const C = DISPLAYS[gameId];
  if (!C) return null;
  return (
    <Suspense fallback={<Loading />}>
      <C {...props} />
    </Suspense>
  );
}

export function EnginePhone({ gameId, ...props }: EnginePhoneProps & { gameId: GameId }) {
  const C = PHONES[gameId];
  if (!C) return null;
  return (
    <Suspense fallback={<Loading />}>
      <C {...props} />
    </Suspense>
  );
}

export const P_STYLE = {
  p1: { symbol: 'P1 ●', accent: '#D4A84B', text: '#EAC46D', variant: 'gold' as const },
  p2: { symbol: 'P2 ◆', accent: '#6B8CAE', text: '#93B5D6', variant: 'steel' as const },
};
