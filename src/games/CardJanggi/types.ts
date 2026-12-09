import type { PlayerId } from '../types';

export type AnimalCardId = 'mouse' | 'zebra' | 'baboon' | 'elephant' | 'giraffe';

export type MatchMode = 'bo3' | 'single';

export type PieceRole = 'king' | 'pawn';

export interface Coord {
  r: number;
  c: number;
}

export interface JanggiPiece {
  id: string;
  owner: PlayerId;
  role: PieceRole;
  r: number;
  c: number;
}

export interface AnimalCardDef {
  id: AnimalCardId;
  name: string;
  englishName: string;
  summary: string;
  /** Highlighted target offsets (dr, dc) relative to center (2, 2) on a 5x5 mini diagram */
  diagramTargets: readonly [number, number][];
  /** Optional intermediate step markers that must be empty (for elephant 2-step & giraffe) */
  diagramPathBlockedDots?: readonly [number, number][];
  /** Whether the card can jump over pieces */
  canJump?: boolean;
}

export type RoundWinReason = 'capture-king' | 'reach-goal';

export interface MoveExecutionResult {
  nextPieces: JanggiPiece[];
  capturedPiece: JanggiPiece | null;
  roundWinner: PlayerId | null;
  winReason: RoundWinReason | null;
}

export type CardJanggiPhase =
  | 'options'
  | 'setup-first'
  | 'setup-second'
  | 'refill-setup'
  | 'playing'
  | 'round-over'
  | 'finished';
