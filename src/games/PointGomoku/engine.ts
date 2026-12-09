import type {
  PGBidTuple,
  PGBoardSize,
  PGCellOutcome,
  PGCoord,
  PGHostState,
  PGMinBid,
  PGOptions,
  PGPlayer,
  PGPlayerInput,
  PGPrivateState,
  PGProjection,
  PGReducerResult,
  PGRevealSummary,
  PGSlotLabel,
} from './types';

export const INITIAL_TURN_POINTS = 10;
export const TURN_INCOME_POINTS = 10;
export const SLOT_LABELS: readonly PGSlotLabel[] = ['A', 'B', 'C'] as const;

const DIRECTIONS_4: ReadonlyArray<readonly [number, number]> = [
  [0, 1], // horizontal
  [1, 0], // vertical
  [1, 1], // diagonal down-right
  [1, -1], // diagonal down-left
];

const DIRECTIONS_8: ReadonlyArray<readonly [number, number]> = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
];

export function opponentOf(player: PGPlayer): PGPlayer {
  return player === 'p1' ? 'p2' : 'p1';
}

export function createEmptyBoard(size: PGBoardSize): string {
  return '.'.repeat(size * size);
}

export function isInBounds(size: PGBoardSize, r: number, c: number): boolean {
  return (
    Number.isInteger(r) &&
    Number.isInteger(c) &&
    r >= 0 &&
    r < size &&
    c >= 0 &&
    c < size
  );
}

export function getBoardCell(
  board: string,
  size: PGBoardSize,
  r: number,
  c: number
): PGPlayer | null {
  if (!isInBounds(size, r, c)) return null;
  const ch = board[r * size + c];
  if (ch === '1') return 'p1';
  if (ch === '2') return 'p2';
  return null;
}

export function setBoardCell(
  board: string,
  size: PGBoardSize,
  r: number,
  c: number,
  owner: PGPlayer | null
): string {
  if (!isInBounds(size, r, c)) return board;
  const idx = r * size + c;
  const ch = owner === 'p1' ? '1' : owner === 'p2' ? '2' : '.';
  return board.slice(0, idx) + ch + board.slice(idx + 1);
}

export function coordKey(coord: PGCoord): string {
  return `${coord.r},${coord.c}`;
}

export function sameCoord(a: PGCoord, b: PGCoord): boolean {
  return a.r === b.r && a.c === b.c;
}

export function getStarPoints(size: PGBoardSize): PGCoord[] {
  if (size === 19) {
    const pts = [3, 9, 15];
    const coords: PGCoord[] = [];
    for (const r of pts) {
      for (const c of pts) {
        coords.push({ r, c });
      }
    }
    return coords;
  }
  return [
    { r: 3, c: 3 },
    { r: 3, c: 11 },
    { r: 7, c: 7 },
    { r: 11, c: 3 },
    { r: 11, c: 11 },
  ];
}

export function formatCoordLabel(coord: PGCoord, size: PGBoardSize): string {
  // Go column letters (skip 'I' on 19x19 convention, or use A-S)
  const cols = 'ABCDEFGHJKLMNOPQRST';
  const colChar = cols[coord.c] ?? String(coord.c + 1);
  const rowNum = size - coord.r;
  return `${colChar}${rowNum}`;
}

/** Carryover formula: floor(remaining / 2) */
export function computeCarryover(remainingPoints: number): number {
  const safe = Math.max(0, Math.floor(remainingPoints));
  return Math.floor(safe / 2);
}

export function computeNextTurnPoints(remainingPoints: number): number {
  return TURN_INCOME_POINTS + computeCarryover(remainingPoints);
}

export function coinTossStarter(rng: () => number = Math.random): PGPlayer {
  return rng() < 0.5 ? 'p1' : 'p2';
}

export function sortThreeCells(cells: readonly PGCoord[]): PGCoord[] {
  return [...cells].sort((a, b) => (a.r !== b.r ? a.r - b.r : a.c - b.c));
}

/**
 * Checks if at least one consecutive 3-empty-cell line exists in any of 4 directions.
 * If false at turn start, the game immediately ends in a draw.
 */
export function hasAnyValidThreeLine(board: string, size: PGBoardSize): boolean {
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (getBoardCell(board, size, r, c) !== null) continue;
      for (const [dr, dc] of DIRECTIONS_4) {
        const r1 = r + dr;
        const c1 = c + dc;
        const r2 = r + dr * 2;
        const c2 = c + dc * 2;
        if (
          isInBounds(size, r1, c1) &&
          isInBounds(size, r2, c2) &&
          getBoardCell(board, size, r1, c1) === null &&
          getBoardCell(board, size, r2, c2) === null
        ) {
          return true;
        }
      }
    }
  }
  return false;
}

/**
 * Given the 1st selected empty cell, returns all 8-directional adjacent empty cells
 * that can still be completed into a valid 3-in-a-row empty line
 * (either with the 1st cell in the middle OR with the 2nd cell in the middle).
 */
export function getSecondCellCandidates(
  board: string,
  size: PGBoardSize,
  first: PGCoord
): PGCoord[] {
  if (!isInBounds(size, first.r, first.c)) return [];
  if (getBoardCell(board, size, first.r, first.c) !== null) return [];

  const result: PGCoord[] = [];
  for (const [dr, dc] of DIRECTIONS_8) {
    const r1 = first.r + dr;
    const c1 = first.c + dc;
    if (!isInBounds(size, r1, c1)) continue;
    if (getBoardCell(board, size, r1, c1) !== null) continue;

    // Check if at least one collinear end is empty (before first OR after second)
    const beforeR = first.r - dr;
    const beforeC = first.c - dc;
    const afterR = r1 + dr;
    const afterC = c1 + dc;

    const canBefore =
      isInBounds(size, beforeR, beforeC) &&
      getBoardCell(board, size, beforeR, beforeC) === null;
    const canAfter =
      isInBounds(size, afterR, afterC) &&
      getBoardCell(board, size, afterR, afterC) === null;

    if (canBefore || canAfter) {
      result.push({ r: r1, c: c1 });
    }
  }
  return result;
}

/**
 * Given 1st and 2nd adjacent empty cells, returns ALL valid collinear 3rd-cell endpoints
 * (up to 2 cells: before first so first is middle, and/or after second so second is middle).
 */
export function getThirdCellCandidates(
  board: string,
  size: PGBoardSize,
  first: PGCoord,
  second: PGCoord
): PGCoord[] {
  const dr = second.r - first.r;
  const dc = second.c - first.c;
  if (Math.max(Math.abs(dr), Math.abs(dc)) !== 1) return [];
  if (
    !isInBounds(size, first.r, first.c) ||
    !isInBounds(size, second.r, second.c) ||
    getBoardCell(board, size, first.r, first.c) !== null ||
    getBoardCell(board, size, second.r, second.c) !== null
  ) {
    return [];
  }

  const candidates: PGCoord[] = [];
  const before = { r: first.r - dr, c: first.c - dc };
  const after = { r: second.r + dr, c: second.c + dc };

  if (
    isInBounds(size, before.r, before.c) &&
    getBoardCell(board, size, before.r, before.c) === null
  ) {
    candidates.push(before);
  }
  if (
    isInBounds(size, after.r, after.c) &&
    getBoardCell(board, size, after.r, after.c) === null
  ) {
    candidates.push(after);
  }
  return candidates;
}

/** Authoritative validation for 3 consecutive collinear empty cells */
export function validateThreeCells(
  board: string,
  size: PGBoardSize,
  rawCells: unknown
): { valid: true; cells: PGCoord[] } | { valid: false; reason: string } {
  if (!Array.isArray(rawCells) || rawCells.length !== 3) {
    return { valid: false, reason: '연속된 빈 칸 3개를 정확히 선택해야 합니다.' };
  }

  const parsed: PGCoord[] = [];
  for (const item of rawCells) {
    if (
      !item ||
      typeof item !== 'object' ||
      typeof (item as PGCoord).r !== 'number' ||
      typeof (item as PGCoord).c !== 'number'
    ) {
      return { valid: false, reason: '선택한 좌표 형식이 올바르지 않습니다.' };
    }
    const { r, c } = item as PGCoord;
    if (!isInBounds(size, r, c)) {
      return { valid: false, reason: '보드 범위를 벗어난 좌표가 포함되어 있습니다.' };
    }
    if (getBoardCell(board, size, r, c) !== null) {
      return { valid: false, reason: '이미 돌이 놓인 칸은 선택할 수 없습니다.' };
    }
    parsed.push({ r, c });
  }

  // Ensure all 3 coordinates are distinct
  const uniqueKeys = new Set(parsed.map(coordKey));
  if (uniqueKeys.size !== 3) {
    return { valid: false, reason: '서로 다른 3개의 빈 칸을 선택해야 합니다.' };
  }

  const sorted = sortThreeCells(parsed);
  const dr1 = sorted[1].r - sorted[0].r;
  const dc1 = sorted[1].c - sorted[0].c;
  const dr2 = sorted[2].r - sorted[1].r;
  const dc2 = sorted[2].c - sorted[1].c;

  if (
    dr1 !== dr2 ||
    dc1 !== dc2 ||
    Math.max(Math.abs(dr1), Math.abs(dc1)) !== 1
  ) {
    return {
      valid: false,
      reason: '가로·세로·대각선 중 한 방향으로 연속된 3칸만 지정할 수 있습니다.',
    };
  }

  return { valid: true, cells: sorted };
}

/** Dual-validated bid checker used by both client UI and DISPLAY host */
export function validateBid(
  rawBids: unknown,
  availablePoints: number,
  minBid: PGMinBid
): { valid: true; bids: PGBidTuple } | { valid: false; reason: string } {
  if (!Array.isArray(rawBids) || rawBids.length !== 3) {
    return { valid: false, reason: 'A, B, C 세 칸의 입찰 포인트를 모두 입력해야 합니다.' };
  }

  const tuple: number[] = [];
  for (let i = 0; i < 3; i++) {
    const val = rawBids[i];
    if (typeof val !== 'number' || !Number.isFinite(val) || !Number.isInteger(val)) {
      return {
        valid: false,
        reason: `${SLOT_LABELS[i]} 구역의 입찰값은 정수여야 합니다.`,
      };
    }
    if (val < 0) {
      return {
        valid: false,
        reason: `${SLOT_LABELS[i]} 구역에는 음수 포인트를 걸 수 없습니다.`,
      };
    }
    if (val < minBid) {
      return {
        valid: false,
        reason: `칸당 최소 ${minBid}P 이상 입찰해야 합니다. (${SLOT_LABELS[i]} 구역 확인)`,
      };
    }
    tuple.push(val);
  }

  const total = tuple[0] + tuple[1] + tuple[2];
  if (total > availablePoints) {
    return {
      valid: false,
      reason: `총 입찰 포인트(${total}P)가 보유 포인트(${availablePoints}P)를 초과했습니다.`,
    };
  }

  return { valid: true, bids: [tuple[0], tuple[1], tuple[2]] };
}

/**
 * Finds all maximal contiguous stone runs of EXACTLY length 5 for `player`.
 * Overlines (6 or more stones in a row, 장목) are strictly excluded!
 */
export function findExactFiveLines(
  board: string,
  size: PGBoardSize,
  player: PGPlayer
): PGCoord[][] {
  const exactFives: PGCoord[][] = [];

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (getBoardCell(board, size, r, c) !== player) continue;

      for (const [dr, dc] of DIRECTIONS_4) {
        const prevR = r - dr;
        const prevC = c - dc;
        // Only start at the beginning of a maximal run
        if (
          isInBounds(size, prevR, prevC) &&
          getBoardCell(board, size, prevR, prevC) === player
        ) {
          continue;
        }

        const run: PGCoord[] = [{ r, c }];
        let nr = r + dr;
        let nc = c + dc;
        while (
          isInBounds(size, nr, nc) &&
          getBoardCell(board, size, nr, nc) === player
        ) {
          run.push({ r: nr, c: nc });
          nr += dr;
          nc += dc;
        }

        // Strict exact-5 check: 6+ (장목) is NOT a win
        if (run.length === 5) {
          exactFives.push(run);
        }
      }
    }
  }

  return exactFives;
}

/**
 * Evaluates board victory immediately after 3 stones are placed.
 * If BOTH players simultaneously complete an exact 5-in-a-row, the turn's secondPlayer wins!
 */
export function evaluateBoardVictory(
  board: string,
  size: PGBoardSize,
  secondPlayer: PGPlayer
): { winner: PGPlayer | null; winningLine: PGCoord[]; simultaneous: boolean } {
  const p1Lines = findExactFiveLines(board, size, 'p1');
  const p2Lines = findExactFiveLines(board, size, 'p2');

  if (p1Lines.length > 0 && p2Lines.length > 0) {
    return {
      winner: secondPlayer,
      winningLine: secondPlayer === 'p1' ? p1Lines[0] : p2Lines[0],
      simultaneous: true,
    };
  }
  if (p1Lines.length > 0) {
    return { winner: 'p1', winningLine: p1Lines[0], simultaneous: false };
  }
  if (p2Lines.length > 0) {
    return { winner: 'p2', winningLine: p2Lines[0], simultaneous: false };
  }
  return { winner: null, winningLine: [], simultaneous: false };
}

export function createInitialPointGomokuState(
  options: PGOptions = { boardSize: 19, minBid: 0 },
  rng: () => number = Math.random
): PGHostState {
  const starter = coinTossStarter(rng);
  return {
    options: {
      boardSize: options.boardSize === 15 ? 15 : 19,
      minBid: options.minBid === 1 ? 1 : 0,
    },
    board: createEmptyBoard(options.boardSize === 15 ? 15 : 19),
    phase: 'coin-toss',
    turnNumber: 1,
    coinTossWinner: starter,
    firstPlayer: starter,
    secondPlayer: opponentOf(starter),
    points: {
      p1: INITIAL_TURN_POINTS,
      p2: INITIAL_TURN_POINTS,
    },
    selectedCells: null,
    secretBids: { p1: null, p2: null },
    currentReveal: null,
    lastPlacedCells: [],
    lastInputId: { p1: null, p2: null },
    winner: null,
    winningLine: [],
    winReason: null,
  };
}

/** Transitions from coin-toss animation into Turn 1 Step A (select-cells) */
export function startFirstTurnAfterCoinToss(hostState: PGHostState): PGHostState {
  if (hostState.phase !== 'coin-toss') return hostState;
  return {
    ...hostState,
    phase: 'select-cells',
  };
}

/**
 * Transitions from Step C (reveal) to next turn's Step A (select-cells),
 * swapping firstPlayer/secondPlayer, applying +10 + floor(remaining/2),
 * and immediately declaring a draw if no 3 consecutive empty cells exist.
 */
export function advanceToNextTurn(hostState: PGHostState): PGHostState {
  if (hostState.phase !== 'reveal' || !hostState.currentReveal) {
    return hostState;
  }

  const nextFirst = hostState.secondPlayer;
  const nextSecond = hostState.firstPlayer;
  const nextPoints: Record<PGPlayer, number> = {
    p1: hostState.currentReveal.nextTurnPoints.p1,
    p2: hostState.currentReveal.nextTurnPoints.p2,
  };

  // Draw check at start of new turn: must have at least one consecutive 3-empty-cell line
  if (!hasAnyValidThreeLine(hostState.board, hostState.options.boardSize)) {
    return {
      ...hostState,
      phase: 'finished',
      turnNumber: hostState.turnNumber + 1,
      firstPlayer: nextFirst,
      secondPlayer: nextSecond,
      points: nextPoints,
      selectedCells: null,
      secretBids: { p1: null, p2: null },
      winner: 'draw',
      winningLine: [],
      winReason:
        '바둑판에 가로·세로·대각선으로 연속된 빈 칸 3개를 지정할 수 있는 자리가 없어 무승부로 종료되었습니다.',
    };
  }

  return {
    ...hostState,
    phase: 'select-cells',
    turnNumber: hostState.turnNumber + 1,
    firstPlayer: nextFirst,
    secondPlayer: nextSecond,
    points: nextPoints,
    selectedCells: null,
    secretBids: { p1: null, p2: null },
    currentReveal: null,
  };
}

/**
 * Authoritative reducer(hostState, player, input) with inputId deduplication and strict validation.
 * NEVER deletes inputs; tracks processed inputId via hostState.lastInputId[player].
 */
export function reducer(
  hostState: PGHostState,
  player: PGPlayer,
  input: PGPlayerInput
): PGReducerResult {
  if (!input || typeof input.inputId !== 'string' || !input.inputId.trim()) {
    return {
      nextState: hostState,
      error: '유효하지 않은 입력 식별자(inputId)입니다.',
    };
  }

  // Deduplication: ignore already-processed inputId
  if (hostState.lastInputId[player] === input.inputId) {
    return { nextState: hostState, duplicate: true };
  }

  const nextLastInputId = {
    ...hostState.lastInputId,
    [player]: input.inputId,
  };

  if (input.round !== hostState.turnNumber) {
    return {
      nextState: { ...hostState, lastInputId: nextLastInputId },
      error: `턴 번호가 일치하지 않습니다. (현재 ${hostState.turnNumber}턴)`,
    };
  }

  if (hostState.phase === 'finished') {
    return {
      nextState: { ...hostState, lastInputId: nextLastInputId },
      error: '이미 종료된 경기입니다.',
    };
  }

  // Step A: First player confirms 3 consecutive empty cells
  if (input.type === 'PG_CONFIRM_CELLS') {
    if (hostState.phase !== 'select-cells') {
      return {
        nextState: { ...hostState, lastInputId: nextLastInputId },
        error: '현재는 3칸 지정 단계가 아닙니다.',
      };
    }
    if (player !== hostState.firstPlayer) {
      return {
        nextState: { ...hostState, lastInputId: nextLastInputId },
        error: '이번 턴의 선공만 연속 3칸을 지정할 수 있습니다.',
      };
    }

    const check = validateThreeCells(
      hostState.board,
      hostState.options.boardSize,
      input.payload?.cells
    );
    if (!check.valid) {
      return {
        nextState: { ...hostState, lastInputId: nextLastInputId },
        error: check.reason,
      };
    }

    return {
      nextState: {
        ...hostState,
        phase: 'bidding',
        selectedCells: check.cells,
        secretBids: { p1: null, p2: null },
        currentReveal: null,
        lastInputId: nextLastInputId,
      },
    };
  }

  // Step B: Simultaneous secret bidding for A, B, C
  if (input.type === 'PG_SUBMIT_BID') {
    if (hostState.phase !== 'bidding' || !hostState.selectedCells) {
      return {
        nextState: { ...hostState, lastInputId: nextLastInputId },
        error: '현재는 비밀 입찰 단계가 아닙니다.',
      };
    }
    if (hostState.secretBids[player] !== null) {
      return {
        nextState: { ...hostState, lastInputId: nextLastInputId },
        error: '이미 이번 턴 입찰을 확정했습니다. 수정할 수 없습니다.',
      };
    }

    const bidCheck = validateBid(
      input.payload?.bids,
      hostState.points[player],
      hostState.options.minBid
    );
    if (!bidCheck.valid) {
      return {
        nextState: { ...hostState, lastInputId: nextLastInputId },
        error: bidCheck.reason,
      };
    }

    const nextSecretBids = {
      ...hostState.secretBids,
      [player]: bidCheck.bids,
    };

    // Wait until both players have submitted
    if (!nextSecretBids.p1 || !nextSecretBids.p2) {
      return {
        nextState: {
          ...hostState,
          secretBids: nextSecretBids,
          lastInputId: nextLastInputId,
        },
      };
    }

    // Both submitted -> Step C: resolve bids, place stones, evaluate exact-5 win!
    const p1Bids = nextSecretBids.p1;
    const p2Bids = nextSecretBids.p2;
    let nextBoard = hostState.board;
    const cellOutcomes: PGCellOutcome[] = [];

    for (let i = 0; i < 3; i++) {
      const coord = hostState.selectedCells[i];
      const p1Bid = p1Bids[i];
      const p2Bid = p2Bids[i];
      const wasTie = p1Bid === p2Bid;
      const cellWinner: PGPlayer = wasTie
        ? hostState.secondPlayer
        : p1Bid > p2Bid
          ? 'p1'
          : 'p2';

      nextBoard = setBoardCell(
        nextBoard,
        hostState.options.boardSize,
        coord.r,
        coord.c,
        cellWinner
      );

      cellOutcomes.push({
        label: SLOT_LABELS[i],
        coord,
        p1Bid,
        p2Bid,
        winner: cellWinner,
        wasTie,
      });
    }

    const spentP1 = p1Bids[0] + p1Bids[1] + p1Bids[2];
    const spentP2 = p2Bids[0] + p2Bids[1] + p2Bids[2];
    const remP1 = hostState.points.p1 - spentP1;
    const remP2 = hostState.points.p2 - spentP2;
    const carryP1 = computeCarryover(remP1);
    const carryP2 = computeCarryover(remP2);

    const revealSummary: PGRevealSummary = {
      turnNumber: hostState.turnNumber,
      firstPlayer: hostState.firstPlayer,
      secondPlayer: hostState.secondPlayer,
      cells: cellOutcomes,
      spent: { p1: spentP1, p2: spentP2 },
      remaining: { p1: remP1, p2: remP2 },
      carryover: { p1: carryP1, p2: carryP2 },
      nextTurnPoints: {
        p1: computeNextTurnPoints(remP1),
        p2: computeNextTurnPoints(remP2),
      },
    };

    const victory = evaluateBoardVictory(
      nextBoard,
      hostState.options.boardSize,
      hostState.secondPlayer
    );

    if (victory.winner) {
      const winReason = victory.simultaneous
        ? '양측이 같은 턴에 동시에 정확히 5목을 완성하여 이번 턴 후공이 승리했습니다!'
        : '정확히 5목을 먼저 완성해 승리했습니다! (6목 이상 장목 불인정)';
      return {
        nextState: {
          ...hostState,
          board: nextBoard,
          phase: 'finished',
          secretBids: nextSecretBids,
          currentReveal: revealSummary,
          lastPlacedCells: [...hostState.selectedCells],
          lastInputId: nextLastInputId,
          winner: victory.winner,
          winningLine: victory.winningLine,
          winReason,
        },
      };
    }

    return {
      nextState: {
        ...hostState,
        board: nextBoard,
        phase: 'reveal',
        secretBids: nextSecretBids,
        currentReveal: revealSummary,
        lastPlacedCells: [...hostState.selectedCells],
        lastInputId: nextLastInputId,
      },
    };
  }

  return {
    nextState: { ...hostState, lastInputId: nextLastInputId },
    error: '지원하지 않는 포인트 오목 액션입니다.',
  };
}

/**
 * Projects authoritative hostState into strictly isolated publicState + private.{p1,p2}.
 * CRITICAL SECURITY INVARIANT:
 * During `bidding`, `publicState.currentReveal` is strictly `null` and NO secret bid amounts,
 * remaining points, or projected next-turn carryover values are exposed publicly!
 */
export function project(hostState: PGHostState): PGProjection {
  const isRevealed =
    hostState.phase === 'reveal' || hostState.phase === 'finished';

  const publicState = {
    options: hostState.options,
    board: hostState.board,
    phase: hostState.phase,
    turnNumber: hostState.turnNumber,
    coinTossWinner: hostState.coinTossWinner,
    firstPlayer: hostState.firstPlayer,
    secondPlayer: hostState.secondPlayer,
    points: { ...hostState.points },
    selectedCells: hostState.selectedCells
      ? hostState.selectedCells.map((c) => ({ ...c }))
      : null,
    bidSubmitted: {
      p1: hostState.secretBids.p1 !== null,
      p2: hostState.secretBids.p2 !== null,
    },
    currentReveal: isRevealed ? hostState.currentReveal : null,
    lastPlacedCells: hostState.lastPlacedCells.map((c) => ({ ...c })),
    winner: hostState.winner,
    winningLine: hostState.winningLine.map((c) => ({ ...c })),
    winReason: hostState.winReason,
  };

  const buildPrivate = (role: PGPlayer): PGPrivateState => {
    const myBid = hostState.secretBids[role];

    if (hostState.phase === 'coin-toss') {
      return {
        role,
        canAct: false,
        prompt: '공용 화면에서 1턴 선공 코인토스 결과를 확인 중입니다.',
        allowedActions: [],
        availablePoints: hostState.points[role],
        mySubmittedBid: null,
      };
    }

    if (hostState.phase === 'select-cells') {
      const isFirst = role === hostState.firstPlayer;
      return {
        role,
        canAct: isFirst,
        prompt: isFirst
          ? `${hostState.turnNumber}턴 선공입니다. 바둑판에서 연속된 빈 칸 3개(A·B·C)를 지정해 확정하세요.`
          : '선공이 이번 턴의 연속 3칸(A·B·C)을 고르고 있습니다. 잠시 기다려 주세요.',
        allowedActions: isFirst ? ['PG_CONFIRM_CELLS'] : [],
        availablePoints: hostState.points[role],
        mySubmittedBid: null,
      };
    }

    if (hostState.phase === 'bidding') {
      const alreadyBid = myBid !== null;
      return {
        role,
        canAct: !alreadyBid,
        prompt: alreadyBid
          ? '입찰이 확정되었습니다. 상대방이 입찰을 마치면 공용 화면에서 동시 공개됩니다.'
          : `보유 포인트 ${hostState.points[role]}P 한도 내에서 A·B·C 세 칸에 비밀 입찰하세요. (칸당 최소 ${hostState.options.minBid}P)`,
        allowedActions: alreadyBid ? [] : ['PG_SUBMIT_BID'],
        availablePoints: hostState.points[role],
        mySubmittedBid: myBid ? ([...myBid] as PGBidTuple) : null,
      };
    }

    if (hostState.phase === 'reveal') {
      return {
        role,
        canAct: false,
        prompt: '공용 화면에서 입찰 결과와 착수된 돌, 다음 턴 이월 포인트를 확인하세요.',
        allowedActions: [],
        availablePoints: hostState.points[role],
        mySubmittedBid: myBid ? ([...myBid] as PGBidTuple) : null,
      };
    }

    return {
      role,
      canAct: false,
      prompt: '경기가 종료되었습니다. 공용 화면에서 최종 결과를 확인하세요.',
      allowedActions: [],
      availablePoints: hostState.points[role],
      mySubmittedBid: myBid ? ([...myBid] as PGBidTuple) : null,
    };
  };

  return {
    publicState,
    private: {
      p1: buildPrivate('p1'),
      p2: buildPrivate('p2'),
    },
  };
}
