export type PGPlayer = 'p1' | 'p2';
export type PGBoardSize = 15 | 19;
export type PGMinBid = 0 | 1;
export type PGSlotLabel = 'A' | 'B' | 'C';

export interface PGCoord {
  r: number;
  c: number;
}

export interface PGOptions {
  boardSize: PGBoardSize;
  minBid: PGMinBid;
}

export type PGPhase =
  | 'coin-toss'
  | 'select-cells'
  | 'bidding'
  | 'reveal'
  | 'finished';

export type PGBidTuple = [number, number, number];

export interface PGCellOutcome {
  label: PGSlotLabel;
  coord: PGCoord;
  p1Bid: number;
  p2Bid: number;
  winner: PGPlayer;
  wasTie: boolean;
}

export interface PGRevealSummary {
  turnNumber: number;
  firstPlayer: PGPlayer;
  secondPlayer: PGPlayer;
  cells: PGCellOutcome[];
  spent: Record<PGPlayer, number>;
  remaining: Record<PGPlayer, number>;
  carryover: Record<PGPlayer, number>;
  nextTurnPoints: Record<PGPlayer, number>;
}

export interface PGHostState {
  options: PGOptions;
  /** Compact RTDB-safe board string of length boardSize*boardSize: '.' | '1' | '2' */
  board: string;
  phase: PGPhase;
  turnNumber: number;
  coinTossWinner: PGPlayer;
  firstPlayer: PGPlayer;
  secondPlayer: PGPlayer;
  /** Current turn available points (turn 1 = 10; turn N = 10 + floor(prevRemaining / 2)) */
  points: Record<PGPlayer, number>;
  /** Confirmed 3 consecutive cells for the active turn (A, B, C) */
  selectedCells: PGCoord[] | null;
  /** Secret bids stored ONLY inside hostState — never exposed in publicState until reveal */
  secretBids: {
    p1: PGBidTuple | null;
    p2: PGBidTuple | null;
  };
  /** Set once both players submit bids (Step C reveal) */
  currentReveal: PGRevealSummary | null;
  /** Stones placed in the latest reveal for board highlight */
  lastPlacedCells: PGCoord[];
  /** Deduplication tracking per player (inputs are never deleted) */
  lastInputId: {
    p1: string | null;
    p2: string | null;
  };
  /** Final match result */
  winner: PGPlayer | 'draw' | null;
  winningLine: PGCoord[];
  winReason: string | null;
}

export type PGInputType = 'PG_CONFIRM_CELLS' | 'PG_SUBMIT_BID';

export interface PGPlayerInput {
  inputId: string;
  type: PGInputType | string;
  payload: Record<string, unknown>;
  round: number;
  ts?: number;
}

export interface PGReducerResult {
  nextState: PGHostState;
  duplicate?: boolean;
  error?: string;
}

export type PGRevealStep = 'countdown' | 'bids' | 'stones' | 'line';

export interface PGPublicState {
  revealStep?: PGRevealStep;
  options: PGOptions;
  board: string;
  phase: PGPhase;
  turnNumber: number;
  coinTossWinner: PGPlayer;
  firstPlayer: PGPlayer;
  secondPlayer: PGPlayer;
  points: Record<PGPlayer, number>;
  selectedCells: PGCoord[] | null;
  /** Publicly exposes ONLY completion flags during bidding — never amounts or carryover */
  bidSubmitted: Record<PGPlayer, boolean>;
  /** Populated ONLY in reveal / finished phases */
  currentReveal: PGRevealSummary | null;
  lastPlacedCells: PGCoord[];
  winner: PGPlayer | 'draw' | null;
  winningLine: PGCoord[];
  winReason: string | null;
}

export interface PGPrivateState {
  role: PGPlayer;
  canAct: boolean;
  prompt: string;
  allowedActions: PGInputType[];
  availablePoints: number;
  /** Player's own locked bid for the current turn (never opponent's) */
  mySubmittedBid: PGBidTuple | null;
}

export interface PGProjection {
  publicState: PGPublicState;
  private: Record<PGPlayer, PGPrivateState>;
}
