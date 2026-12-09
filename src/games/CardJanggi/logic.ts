import type { PlayerId } from '../types';
import type {
  AnimalCardDef,
  AnimalCardId,
  Coord,
  JanggiPiece,
  MoveExecutionResult,
} from './types';

export const BOARD_ROWS = 6;
export const BOARD_COLS = 5;

export const ALL_ANIMAL_CARD_IDS: readonly AnimalCardId[] = [
  'mouse',
  'zebra',
  'baboon',
  'elephant',
  'giraffe',
];

export const ANIMAL_CARDS: Record<AnimalCardId, AnimalCardDef> = {
  mouse: {
    id: 'mouse',
    name: '쥐',
    englishName: 'MOUSE',
    summary: '상하좌우 1칸',
    diagramTargets: [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ],
  },
  zebra: {
    id: 'zebra',
    name: '얼룩말',
    englishName: 'ZEBRA',
    summary: '날 일(日)자 8방향 점프',
    canJump: true,
    diagramTargets: [
      [-2, -1],
      [-2, 1],
      [-1, -2],
      [-1, 2],
      [1, -2],
      [1, 2],
      [2, -1],
      [2, 1],
    ],
  },
  baboon: {
    id: 'baboon',
    name: '개코원숭이',
    englishName: 'BABOON',
    summary: '주변 8방향 1칸',
    diagramTargets: [
      [-1, -1],
      [-1, 0],
      [-1, 1],
      [0, -1],
      [0, 1],
      [1, -1],
      [1, 0],
      [1, 1],
    ],
  },
  elephant: {
    id: 'elephant',
    name: '코끼리',
    englishName: 'ELEPHANT',
    summary: '대각선 1~2칸 (중간 막힘)',
    diagramTargets: [
      [-1, -1],
      [-1, 1],
      [1, -1],
      [1, 1],
      [-2, -2],
      [-2, 2],
      [2, -2],
      [2, 2],
    ],
  },
  giraffe: {
    id: 'giraffe',
    name: '기린',
    englishName: 'GIRAFFE',
    summary: '상하좌우 정확히 2칸 (중간 막힘)',
    diagramTargets: [
      [-2, 0],
      [2, 0],
      [0, -2],
      [0, 2],
    ],
    diagramPathBlockedDots: [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ],
  },
};

/** Round 1: P1, Round 2: P2, Round 3: P1 */
export function getFirstPlayerForRound(roundNumber: number): PlayerId {
  return roundNumber % 2 === 1 ? 'player1' : 'player2';
}

/** Opponent's initial King coordinate that wins the round if your King reaches it */
export function getGoalCoordForPlayer(playerId: PlayerId): Coord {
  return playerId === 'player1' ? { r: 0, c: 2 } : { r: 5, c: 2 };
}

export function createInitialPieces(): JanggiPiece[] {
  return [
    // Player 2 (Top · Steel Blue)
    { id: 'p2-king', owner: 'player2', role: 'king', r: 0, c: 2 },
    { id: 'p2-pawn-1', owner: 'player2', role: 'pawn', r: 0, c: 1 },
    { id: 'p2-pawn-2', owner: 'player2', role: 'pawn', r: 0, c: 3 },
    { id: 'p2-pawn-3', owner: 'player2', role: 'pawn', r: 1, c: 2 },
    // Player 1 (Bottom · Gold)
    { id: 'p1-king', owner: 'player1', role: 'king', r: 5, c: 2 },
    { id: 'p1-pawn-1', owner: 'player1', role: 'pawn', r: 5, c: 1 },
    { id: 'p1-pawn-2', owner: 'player1', role: 'pawn', r: 5, c: 3 },
    { id: 'p1-pawn-3', owner: 'player1', role: 'pawn', r: 4, c: 2 },
  ];
}

export function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < BOARD_ROWS && c >= 0 && c < BOARD_COLS;
}

export function getPieceAt(
  pieces: readonly JanggiPiece[],
  r: number,
  c: number
): JanggiPiece | undefined {
  return pieces.find((p) => p.r === r && p.c === c);
}

/**
 * Computes all legal destination cells for a piece using a given AnimalCardId (absolute coordinates):
 * - mouse: orthogonal 1 step
 * - zebra: knight L-jump (±2, ±1) / (±1, ±2), ignores intervening pieces
 * - baboon: 8-way 1 step
 * - elephant: diagonal 1 or 2 steps; 2-step is blocked if intermediate 1st diagonal cell has ANY piece
 * - giraffe: orthogonal strictly 2 steps; blocked if intermediate 1st orthogonal cell has ANY piece
 * - Cannot land on own piece; landing on opponent piece captures it.
 */
export function getValidMovesForPiece(
  piece: JanggiPiece,
  cardId: AnimalCardId,
  pieces: readonly JanggiPiece[]
): Coord[] {
  const moves: Coord[] = [];

  const canLand = (r: number, c: number): boolean => {
    if (!inBounds(r, c)) return false;
    const occ = getPieceAt(pieces, r, c);
    return !occ || occ.owner !== piece.owner;
  };

  if (cardId === 'mouse' || cardId === 'zebra' || cardId === 'baboon') {
    for (const [dr, dc] of ANIMAL_CARDS[cardId].diagramTargets) {
      const nr = piece.r + dr;
      const nc = piece.c + dc;
      if (canLand(nr, nc)) {
        moves.push({ r: nr, c: nc });
      }
    }
    return moves;
  }

  if (cardId === 'elephant') {
    const diagDirs: readonly [number, number][] = [
      [-1, -1],
      [-1, 1],
      [1, -1],
      [1, 1],
    ];
    for (const [dr, dc] of diagDirs) {
      const r1 = piece.r + dr;
      const c1 = piece.c + dc;
      if (!inBounds(r1, c1)) continue;

      const midPiece = getPieceAt(pieces, r1, c1);
      if (!midPiece) {
        // 1-step empty -> can land here AND check 2-step
        moves.push({ r: r1, c: c1 });
        const r2 = piece.r + dr * 2;
        const c2 = piece.c + dc * 2;
        if (canLand(r2, c2)) {
          moves.push({ r: r2, c: c2 });
        }
      } else if (midPiece.owner !== piece.owner) {
        // Enemy on 1st diagonal cell: can capture at 1 step, CANNOT pass through to 2nd step
        moves.push({ r: r1, c: c1 });
      }
      // Friendly piece on 1st diagonal cell: blocks both 1-step and 2-step
    }
    return moves;
  }

  // giraffe: orthogonal strictly 2 steps, intermediate 1st cell MUST be completely empty
  const orthoDirs: readonly [number, number][] = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  for (const [dr, dc] of orthoDirs) {
    const r1 = piece.r + dr;
    const c1 = piece.c + dc;
    const r2 = piece.r + dr * 2;
    const c2 = piece.c + dc * 2;
    if (!inBounds(r2, c2)) continue;
    // Blocked by EITHER friendly or enemy piece on intermediate cell (r1, c1)
    if (getPieceAt(pieces, r1, c1)) continue;
    if (canLand(r2, c2)) {
      moves.push({ r: r2, c: c2 });
    }
  }

  return moves;
}

export function getMovablePieceIds(
  owner: PlayerId,
  cardId: AnimalCardId,
  pieces: readonly JanggiPiece[]
): string[] {
  return pieces
    .filter(
      (p) =>
        p.owner === owner &&
        getValidMovesForPiece(p, cardId, pieces).length > 0
    )
    .map((p) => p.id);
}

export function executeMove(
  pieces: readonly JanggiPiece[],
  pieceId: string,
  destR: number,
  destC: number
): MoveExecutionResult {
  const movingPiece = pieces.find((p) => p.id === pieceId);
  if (!movingPiece) {
    throw new Error(`Piece not found: ${pieceId}`);
  }

  const targetPiece = getPieceAt(pieces, destR, destC) ?? null;
  const capturedPiece =
    targetPiece && targetPiece.owner !== movingPiece.owner ? targetPiece : null;

  const nextPieces = pieces
    .filter((p) => !capturedPiece || p.id !== capturedPiece.id)
    .map((p) => (p.id === pieceId ? { ...p, r: destR, c: destC } : p));

  // Victory Check 1: Captured opponent's King (큰 말)
  if (capturedPiece && capturedPiece.role === 'king') {
    return {
      nextPieces,
      capturedPiece,
      roundWinner: movingPiece.owner,
      winReason: 'capture-king',
    };
  }

  // Victory Check 2: Moving King reached opponent's initial King square
  const goal = getGoalCoordForPlayer(movingPiece.owner);
  if (movingPiece.role === 'king' && destR === goal.r && destC === goal.c) {
    return {
      nextPieces,
      capturedPiece,
      roundWinner: movingPiece.owner,
      winReason: 'reach-goal',
    };
  }

  return {
    nextPieces,
    capturedPiece,
    roundWinner: null,
    winReason: null,
  };
}

export function generateRandomQueue(count: 4 | 5): AnimalCardId[] {
  const pool: AnimalCardId[] = [...ALL_ANIMAL_CARD_IDS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}
