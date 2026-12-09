import type { PlayerId } from '../types';
import type {
  Coord,
  Piece,
  TerritoryAnalysis,
  TerritoryRegion,
  WallOwner,
  WallSlot,
} from './types';

export const BOARD_SIZE = 7;

/** Square piece placement turn sequence for balanced opening: P1 -> P2 -> P2 -> P1 */
export const SQUARE_PLACEMENT_ORDER: readonly PlayerId[] = [
  'player1',
  'player2',
  'player2',
  'player1',
];

export function playerToWallOwner(playerId: PlayerId): Exclude<WallOwner, null> {
  return playerId === 'player1' ? 'P1' : 'P2';
}

export function createEmptyHWalls(): WallOwner[][] {
  return Array.from({ length: BOARD_SIZE - 1 }, () =>
    Array.from({ length: BOARD_SIZE }, () => null)
  );
}

export function createEmptyVWalls(): WallOwner[][] {
  return Array.from({ length: BOARD_SIZE }, () =>
    Array.from({ length: BOARD_SIZE - 1 }, () => null)
  );
}

export function createInitialCirclePieces(): Piece[] {
  return [
    { id: 'p1-circle-1', owner: 'player1', shape: 'circle', r: 1, c: 1 },
    { id: 'p1-circle-2', owner: 'player1', shape: 'circle', r: 5, c: 5 },
    { id: 'p2-circle-1', owner: 'player2', shape: 'circle', r: 1, c: 5 },
    { id: 'p2-circle-2', owner: 'player2', shape: 'circle', r: 5, c: 1 },
  ];
}

export function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE;
}

export function getPieceAt(
  pieces: readonly Piece[],
  r: number,
  c: number,
  ignorePieceId?: string
): Piece | undefined {
  return pieces.find(
    (p) => p.r === r && p.c === c && p.id !== ignorePieceId
  );
}

/**
 * Checks whether there is a wall blocking orthogonal movement between two adjacent cells.
 * Out-of-bounds is always considered blocked.
 */
export function isWallBetween(
  r1: number,
  c1: number,
  r2: number,
  c2: number,
  hWalls: readonly (readonly WallOwner[])[],
  vWalls: readonly (readonly WallOwner[])[]
): boolean {
  if (!inBounds(r1, c1) || !inBounds(r2, c2)) {
    return true;
  }
  const dr = r2 - r1;
  const dc = c2 - c1;
  if (Math.abs(dr) + Math.abs(dc) !== 1) {
    return true;
  }
  if (dr === 1) {
    return hWalls[r1][c1] !== null;
  }
  if (dr === -1) {
    return hWalls[r2][c1] !== null;
  }
  if (dc === 1) {
    return vWalls[r1][c1] !== null;
  }
  // dc === -1
  return vWalls[r1][c2] !== null;
}

/**
 * Returns all empty INTERNAL edges adjacent to cell (r, c) where a new wall can be placed.
 * Outer 4 edges of the 7x7 board are permanently closed and never returned.
 */
export function getAvailableWallsAt(
  r: number,
  c: number,
  hWalls: readonly (readonly WallOwner[])[],
  vWalls: readonly (readonly WallOwner[])[]
): WallSlot[] {
  const slots: WallSlot[] = [];

  // Up: horizontal wall between (r-1, c) and (r, c)
  if (r > 0 && hWalls[r - 1][c] === null) {
    slots.push({ orientation: 'h', r: r - 1, c, directionFromPiece: 'up' });
  }
  // Down: horizontal wall between (r, c) and (r+1, c)
  if (r < BOARD_SIZE - 1 && hWalls[r][c] === null) {
    slots.push({ orientation: 'h', r, c, directionFromPiece: 'down' });
  }
  // Left: vertical wall between (r, c-1) and (r, c)
  if (c > 0 && vWalls[r][c - 1] === null) {
    slots.push({ orientation: 'v', r, c: c - 1, directionFromPiece: 'left' });
  }
  // Right: vertical wall between (r, c) and (r, c+1)
  if (c < BOARD_SIZE - 1 && vWalls[r][c] === null) {
    slots.push({ orientation: 'v', r, c, directionFromPiece: 'right' });
  }

  return slots;
}

const CARDINAL_DIRS: readonly [number, number][] = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

/**
 * Computes all legal destination cells for a given piece:
 * - Square piece (□): 0 steps (stay), or 1-2 steps in a straight orthogonal line.
 * - Circle piece (○): 0 steps (stay), 1 step orthogonal, or 1 step orthogonal + 90-degree turn 1 step (NO straight 2-step).
 * - Cannot cross walls or pass through / land on any other piece.
 * - Softlock prevention: destination cell MUST have at least 1 empty adjacent internal edge for wall placement.
 */
export function getValidMovesForPiece(
  piece: Piece,
  pieces: readonly Piece[],
  hWalls: readonly (readonly WallOwner[])[],
  vWalls: readonly (readonly WallOwner[])[]
): Coord[] {
  const seen = new Set<string>();
  const candidates: Coord[] = [];

  const addCandidate = (r: number, c: number) => {
    const key = `${r},${c}`;
    if (seen.has(key)) return;
    seen.add(key);
    candidates.push({ r, c });
  };

  // 0-step stay in place
  addCandidate(piece.r, piece.c);

  for (const [dr, dc] of CARDINAL_DIRS) {
    const r1 = piece.r + dr;
    const c1 = piece.c + dc;

    if (!inBounds(r1, c1)) continue;
    if (isWallBetween(piece.r, piece.c, r1, c1, hWalls, vWalls)) continue;
    if (getPieceAt(pieces, r1, c1, piece.id)) continue;

    // 1-step orthogonal is valid for both circle and square
    addCandidate(r1, c1);

    if (piece.shape === 'square') {
      // Straight 2nd step only
      const r2 = r1 + dr;
      const c2 = c1 + dc;
      if (
        inBounds(r2, c2) &&
        !isWallBetween(r1, c1, r2, c2, hWalls, vWalls) &&
        !getPieceAt(pieces, r2, c2, piece.id)
      ) {
        addCandidate(r2, c2);
      }
    } else {
      // Circle: 90-degree turn ONLY from (r1, c1)
      const perpDirs: readonly [number, number][] = [
        [-dc, dr],
        [dc, -dr],
      ];
      for (const [pdr, pdc] of perpDirs) {
        const r2 = r1 + pdr;
        const c2 = c1 + pdc;
        if (
          inBounds(r2, c2) &&
          !isWallBetween(r1, c1, r2, c2, hWalls, vWalls) &&
          !getPieceAt(pieces, r2, c2, piece.id)
        ) {
          addCandidate(r2, c2);
        }
      }
    }
  }

  // Softlock prevention: keep only destinations with >= 1 open internal wall edge
  return candidates.filter(
    (coord) => getAvailableWallsAt(coord.r, coord.c, hWalls, vWalls).length > 0
  );
}

export function hasAnyLegalMove(
  playerId: PlayerId,
  pieces: readonly Piece[],
  hWalls: readonly (readonly WallOwner[])[],
  vWalls: readonly (readonly WallOwner[])[]
): boolean {
  return pieces
    .filter((p) => p.owner === playerId)
    .some((p) => getValidMovesForPiece(p, pieces, hWalls, vWalls).length > 0);
}

export function cloneWallGrid(grid: readonly (readonly WallOwner[])[]): WallOwner[][] {
  return grid.map((row) => [...row]);
}

export function applyWallPlacement(
  slot: WallSlot,
  owner: PlayerId,
  hWalls: readonly (readonly WallOwner[])[],
  vWalls: readonly (readonly WallOwner[])[]
): { hWalls: WallOwner[][]; vWalls: WallOwner[][] } {
  const nextH = cloneWallGrid(hWalls);
  const nextV = cloneWallGrid(vWalls);
  const wallMark = playerToWallOwner(owner);

  if (slot.orientation === 'h') {
    nextH[slot.r][slot.c] = wallMark;
  } else {
    nextV[slot.r][slot.c] = wallMark;
  }

  return { hWalls: nextH, vWalls: nextV };
}

/**
 * Picks a clean interior cell for displaying the territory's cell count badge:
 * prefers an empty cell closest to the region's geometric centroid so badges never overlap pieces.
 */
function pickLabelCell(cells: readonly Coord[], pieces: readonly Piece[]): Coord {
  const avgR = cells.reduce((sum, cell) => sum + cell.r, 0) / cells.length;
  const avgC = cells.reduce((sum, cell) => sum + cell.c, 0) / cells.length;

  const emptyCells = cells.filter((cell) => !getPieceAt(pieces, cell.r, cell.c));
  const pool = emptyCells.length > 0 ? emptyCells : cells;

  let best = pool[0];
  let bestDist = Infinity;
  for (const cell of pool) {
    const dist = Math.hypot(cell.r - avgR, cell.c - avgC);
    if (dist < bestDist) {
      bestDist = dist;
      best = cell;
    }
  }
  return best;
}

/**
 * BFS connected-component territory analyzer:
 * - Partitions all 49 cells by wall boundaries.
 * - Game terminates immediately iff no region contains both P1 and P2 pieces.
 * - Each region containing only P1 pieces adds its cell count ONCE to p1Score (even if 2+ P1 pieces share it).
 * - Each region containing only P2 pieces adds its cell count ONCE to p2Score.
 * - Empty regions without any piece are neutral (0 points).
 */
export function analyzeTerritories(
  pieces: readonly Piece[],
  hWalls: readonly (readonly WallOwner[])[],
  vWalls: readonly (readonly WallOwner[])[]
): TerritoryAnalysis {
  const cellRegionMap: number[][] = Array.from({ length: BOARD_SIZE }, () =>
    Array.from({ length: BOARD_SIZE }, () => -1)
  );
  const regions: TerritoryRegion[] = [];

  for (let startR = 0; startR < BOARD_SIZE; startR++) {
    for (let startC = 0; startC < BOARD_SIZE; startC++) {
      if (cellRegionMap[startR][startC] !== -1) continue;

      const regionId = regions.length;
      const queue: Coord[] = [{ r: startR, c: startC }];
      cellRegionMap[startR][startC] = regionId;
      const cells: Coord[] = [];
      let hasP1 = false;
      let hasP2 = false;

      let head = 0;
      while (head < queue.length) {
        const curr = queue[head++];
        cells.push(curr);

        const occupant = getPieceAt(pieces, curr.r, curr.c);
        if (occupant?.owner === 'player1') hasP1 = true;
        if (occupant?.owner === 'player2') hasP2 = true;

        for (const [dr, dc] of CARDINAL_DIRS) {
          const nr = curr.r + dr;
          const nc = curr.c + dc;
          if (!inBounds(nr, nc)) continue;
          if (cellRegionMap[nr][nc] !== -1) continue;
          if (isWallBetween(curr.r, curr.c, nr, nc, hWalls, vWalls)) continue;

          cellRegionMap[nr][nc] = regionId;
          queue.push({ r: nr, c: nc });
        }
      }

      let owner: TerritoryRegion['owner'] = 'neutral';
      if (hasP1 && hasP2) {
        owner = 'contested';
      } else if (hasP1) {
        owner = 'player1';
      } else if (hasP2) {
        owner = 'player2';
      }

      regions.push({
        id: regionId,
        cells,
        size: cells.length,
        hasP1,
        hasP2,
        owner,
        labelCell: pickLabelCell(cells, pieces),
      });
    }
  }

  let p1Score = 0;
  let p2Score = 0;
  let neutralScore = 0;
  let isSeparated = true;

  for (const region of regions) {
    if (region.owner === 'contested') {
      isSeparated = false;
    } else if (region.owner === 'player1') {
      p1Score += region.size;
    } else if (region.owner === 'player2') {
      p2Score += region.size;
    } else {
      neutralScore += region.size;
    }
  }

  return {
    regions,
    cellRegionMap,
    isSeparated,
    p1Score,
    p2Score,
    neutralScore,
  };
}
