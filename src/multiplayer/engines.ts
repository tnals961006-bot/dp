import type { GameId } from '../games/types';
import type { MultiplayerGameEngine } from './engine';
import { gradationEngine } from '../games/Gradation/mp/engine';
import { hitStayEngine } from '../games/HitStay/mp/engine';
import { pointGomokuEngine } from '../games/PointGomoku/mp/engine';
import { equationEngine } from '../games/EquationSignal/mp/engine';
import { cardJanggiEngine } from '../games/CardJanggi/mp/engine';
import { wallGoEngine } from '../games/WallGo2/mp/engine';

/** 실시간 멀티플레이를 지원하는 게임 엔진 목록 (게임이 추가될 때마다 여기에 등록) */
export const MULTIPLAYER_ENGINES: Partial<Record<GameId, MultiplayerGameEngine<any, any>>> = {
  gradation: gradationEngine,
  'hit-stay': hitStayEngine,
  'point-omok': pointGomokuEngine,
  'formula-light': equationEngine,
  'card-janggi': cardJanggiEngine,
  'wall-baduk': wallGoEngine,
};

export function getEngine(gameId: GameId | null | undefined): MultiplayerGameEngine<any, any> | null {
  if (!gameId) return null;
  return MULTIPLAYER_ENGINES[gameId] ?? null;
}

export function isMultiplayerReady(gameId: GameId): boolean {
  return Boolean(MULTIPLAYER_ENGINES[gameId]);
}
