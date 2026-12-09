import type { PlayerId } from '../types';

export type WallOwner = null | 'P1' | 'P2';

export type PieceShape = 'circle' | 'square';

export interface Coord {
  r: number;
  c: number;
}

export interface Piece {
  id: string;
  owner: PlayerId;
  shape: PieceShape;
  r: number;
  c: number;
}

export type WallOrientation = 'h' | 'v';

export interface WallSlot {
  orientation: WallOrientation;
  /** For 'h': 0..5 (between r and r+1). For 'v': 0..6. */
  r: number;
  /** For 'h': 0..6. For 'v': 0..5 (between c and c+1). */
  c: number;
  directionFromPiece?: 'up' | 'down' | 'left' | 'right';
}

export interface TerritoryRegion {
  id: number;
  cells: Coord[];
  size: number;
  hasP1: boolean;
  hasP2: boolean;
  owner: 'player1' | 'player2' | 'contested' | 'neutral';
  /** Representative cell inside the region for placing its area badge */
  labelCell: Coord;
}

export interface TerritoryAnalysis {
  regions: TerritoryRegion[];
  /** Lookup [r][c] -> region id */
  cellRegionMap: number[][];
  isSeparated: boolean;
  p1Score: number;
  p2Score: number;
  neutralScore: number;
}

export type WallGoPhase =
  | 'placement'
  | 'select-piece'
  | 'place-wall'
  | 'territory-reveal'
  | 'finished';
