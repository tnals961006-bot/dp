import type { GameId } from '../games/types';
import type { PlayerRole } from './types';

/**
 * 실시간 멀티플레이 공통 엔진 규약
 *
 * - 공용 화면(DISPLAY)이 게임 상태 전체를 들고 규칙을 판정합니다 (호스트 권한).
 * - 폰은 행동(action)만 보내고, 자기 비밀 정보(privateView)만 받습니다.
 * - 공용 화면에는 모두가 봐도 되는 정보(publicView)만 그립니다.
 * - Firebase RTDB가 배열/ null을 변형하지 않도록 상태·뷰·행동은 모두 JSON 문자열로 주고받습니다.
 */
export type ActorRole = PlayerRole | 'display';

export type EngineApplyResult<S> = { state: S; log?: string } | { error: string };

export interface EngineOutcome {
  winner: PlayerRole;
  summary: string;
}

export interface MultiplayerGameEngine<S = unknown, A = unknown> {
  id: GameId;
  init(names: { p1: string; p2: string }, rng?: () => number): S;
  apply(state: S, actor: ActorRole, action: A, rng?: () => number, now?: number): EngineApplyResult<S>;
  publicView(state: S): unknown;
  privateView(state: S, role: PlayerRole): unknown;
  outcome(state: S): EngineOutcome | null;
  banner(state: S, names: { p1: string; p2: string }): string;
  scores(state: S): { p1: number; p2: number };
  turn(state: S): PlayerRole | 'both' | null;
}

export function pendingTurn(p1Done: boolean, p2Done: boolean): PlayerRole | 'both' | null {
  if (p1Done) return p2Done ? null : 'p2';
  return p2Done ? 'p1' : 'both';
}

export function otherRole(role: PlayerRole): PlayerRole {
  return role === 'p1' ? 'p2' : 'p1';
}

export function safeParse<T>(json: unknown): T | null {
  if (typeof json !== 'string' || json.length === 0) return null;
  try {
    return JSON.parse(json) as T;
  } catch {
    return null;
  }
}
