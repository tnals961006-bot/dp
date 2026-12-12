import type { GameId } from '../games/types';

export type ConnectionMode = 'local' | 'multiplayer';

export type PlayerRole = 'p1' | 'p2';

export type RoomRole = 'display' | PlayerRole;

export type RoomScreenStage = 'lobby' | 'game' | 'result';

export interface PresenceRecord {
  name: string;
  connected: boolean;
  lastSeen: number;
}

export interface RoomPresenceMap {
  display?: PresenceRecord | null;
  p1?: PresenceRecord | null;
  p2?: PresenceRecord | null;
}

export interface PlayerInputMessage {
  sessionId?: number;
  inputId: string;
  type: string;
  payload: Record<string, unknown>;
  round: number;
  ts: number;
}

export interface PrivateErrorNotice {
  id: string;
  message: string;
  ts: number;
}

export interface NumericActionBounds {
  field: string;
  min: number;
  max: number;
  label: string;
}

export interface PrivatePlayerState {
  revision?: number;
  seriesViewJson?: string;
  sessionId?: number;
  canAct: boolean;
  prompt: string;
  allowedActions: string[];
  secretLabel?: string | null;
  secretValue?: unknown;
  numericBounds?: NumericActionBounds | null;
  error?: PrivateErrorNotice | null;
  /** 실시간 게임 엔진의 내 비밀 화면 데이터 (JSON 문자열) */
  gameViewJson?: string | null;
  updatedAt: number;
}

export interface PublicRoomState {
  revision?: number;
  simultaneous?: boolean;
  exitRequest?: { by: PlayerRole; id: string } | null;
  momentJson?: string | null;
  seriesViewJson?: string;
  sessionId?: number;
  roomCode: string;
  stage: RoomScreenStage;
  selectedGame: GameId | null;
  round: number;
  phase: string;
  turn: PlayerRole | 'both' | null;
  names: { p1: string; p2: string };
  pieces: { p1: number; p2: number };
  scores: { p1: number; p2: number };
  statusBanner: string;
  lastActionLog: string | null;
  winnerRole?: PlayerRole | null;
  gamePublic?: Record<string, unknown> | null;
  /** 실시간 게임 엔진의 공용 화면 데이터 (JSON 문자열) */
  gameViewJson?: string | null;
  updatedAt: number;
}

export interface HostAuthoritativeState {
  nextHider?: PlayerRole;
  /** TV만 접근 가능한 밴·픽 원본. 각 화면에는 투영한 값만 전송한다. */
  seriesJson?: string;
  roomCode: string;
  createdAt: number;
  stage: RoomScreenStage;
  selectedGame: GameId | null;
  round: number;
  phase: string;
  turn: PlayerRole | 'both' | null;
  lastInputId: { p1: string | null; p2: string | null };
  secretData: Record<string, unknown>;
  publicSnapshot: PublicRoomState;
  privateSnapshots: {
    p1: PrivatePlayerState;
    p2: PrivatePlayerState;
  };
}

export interface SavedRoomSession {
  uid: string;
  createdAt: number;
  roomCode: string;
  role: RoomRole;
  playerName: string;
}

export interface InputValidationOutcome {
  status: 'accepted' | 'duplicate' | 'invalid';
  reason?: string;
}
