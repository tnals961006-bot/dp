import type { MultiplayerGameEngine } from '../../../multiplayer/engine';
import { otherRole } from '../../../multiplayer/engine';
import type { PlayerRole } from '../../../multiplayer/types';
import type { PlayerId } from '../../types';
import {
  SQUARE_PLACEMENT_ORDER,
  analyzeTerritories,
  applyWallPlacement,
  createEmptyHWalls,
  createEmptyVWalls,
  createInitialCirclePieces,
  getAvailableWallsAt,
  getPieceAt,
  getValidMovesForPiece,
  hasAnyLegalMove,
} from '../logic';
import type { Piece, TerritoryAnalysis, WallOwner, WallOrientation } from '../types';

/** 벽바둑Ⅱ 실시간 멀티플레이 엔진 (로컬 버전과 같은 규칙) */
export type WGPhase = 'placement' | 'move' | 'wall' | 'draw' | 'finished';

export interface WGState {
  phase: WGPhase;
  placementStep: number;
  pieces: Piece[];
  hWalls: WallOwner[][];
  vWalls: WallOwner[][];
  turn: PlayerRole;
  moved: { pieceId: string; prevR: number; prevC: number } | null;
  lastTurn: { owner: PlayerId; from: { r: number; c: number }; to: { r: number; c: number }; wall: { orientation: WallOrientation; r: number; c: number } } | null;
  analysis: TerritoryAnalysis | null;
  wallCount: number;
  winner: PlayerRole | null;
  endReason: string | null;
}

export type WGAction =
  | { type: 'PLACE'; r: number; c: number }
  | { type: 'MOVE'; pieceId: string; r: number; c: number }
  | { type: 'UNDO' }
  | { type: 'WALL'; orientation: WallOrientation; r: number; c: number }
  | { type: 'REMATCH' };

export const pidOf = (r: PlayerRole): PlayerId => (r === 'p1' ? 'player1' : 'player2');
const roleOf = (id: PlayerId): PlayerRole => (id === 'player1' ? 'p1' : 'p2');

function fresh(): WGState {
  return {
    phase: 'placement',
    placementStep: 0,
    pieces: createInitialCirclePieces(),
    hWalls: createEmptyHWalls(),
    vWalls: createEmptyVWalls(),
    turn: 'p1',
    moved: null,
    lastTurn: null,
    analysis: null,
    wallCount: 0,
    winner: null,
    endReason: null,
  };
}

export function placementOwner(s: WGState): PlayerRole | null {
  const id = SQUARE_PLACEMENT_ORDER[s.placementStep];
  return id ? roleOf(id) : null;
}

function finish(s: WGState, analysis: TerritoryAnalysis): WGState {
  if (analysis.p1Score === analysis.p2Score) {
    return { ...s, analysis, phase: 'draw', endReason: `영토 ${analysis.p1Score} : ${analysis.p2Score} 동점` };
  }
  const w: PlayerRole = analysis.p1Score > analysis.p2Score ? 'p1' : 'p2';
  return {
    ...s,
    analysis,
    phase: 'finished',
    winner: w,
    endReason: `영토 ${Math.max(analysis.p1Score, analysis.p2Score)}칸 vs ${Math.min(analysis.p1Score, analysis.p2Score)}칸 (벽 ${s.wallCount}개)`,
  };
}

export const wallGoEngine: MultiplayerGameEngine<WGState, WGAction> = {
  id: 'wall-baduk',
  init: fresh,

  apply(s, actor, action) {
    if (action.type === 'REMATCH') {
      if (s.phase !== 'draw') return { error: '동점일 때만 다시 할 수 있습니다.' };
      return { state: fresh() };
    }
    if (actor === 'display') return { error: '폰에서만 할 수 있습니다.' };

    if (action.type === 'PLACE') {
      if (s.phase !== 'placement') return { error: '배치 단계가 아닙니다.' };
      const owner = placementOwner(s);
      if (owner !== actor) return { error: '상대가 배치할 차례입니다.' };
      if (getPieceAt(s.pieces, action.r, action.c) || action.r < 0 || action.c < 0 || action.r > 6 || action.c > 6) {
        return { error: '빈 칸에만 놓을 수 있습니다.' };
      }
      const n = s.pieces.filter((p) => p.owner === pidOf(actor) && p.shape === 'square').length;
      const pieces = [...s.pieces, { id: `${pidOf(actor)}-square-${n + 1}`, owner: pidOf(actor), shape: 'square' as const, r: action.r, c: action.c }];
      const step = s.placementStep + 1;
      if (step >= SQUARE_PLACEMENT_ORDER.length) return { state: { ...s, pieces, placementStep: step, phase: 'move', turn: 'p1' } };
      return { state: { ...s, pieces, placementStep: step } };
    }

    if (action.type === 'MOVE') {
      if (s.phase !== 'move') return { error: '말을 움직일 단계가 아닙니다.' };
      if (actor !== s.turn) return { error: '상대 차례입니다.' };
      const piece = s.pieces.find((p) => p.id === action.pieceId);
      if (!piece || piece.owner !== pidOf(actor)) return { error: '내 말이 아닙니다.' };
      const moves = getValidMovesForPiece(piece, s.pieces, s.hWalls, s.vWalls);
      if (!moves.some((m) => m.r === action.r && m.c === action.c)) return { error: '갈 수 없는 칸입니다.' };
      return {
        state: {
          ...s,
          pieces: s.pieces.map((p) => (p.id === piece.id ? { ...p, r: action.r, c: action.c } : p)),
          moved: { pieceId: piece.id, prevR: piece.r, prevC: piece.c },
          phase: 'wall',
        },
      };
    }

    if (action.type === 'UNDO') {
      if (s.phase !== 'wall' || !s.moved || actor !== s.turn) return { error: '되돌릴 수 없습니다.' };
      const m = s.moved;
      return {
        state: { ...s, pieces: s.pieces.map((p) => (p.id === m.pieceId ? { ...p, r: m.prevR, c: m.prevC } : p)), moved: null, phase: 'move' },
      };
    }

    // WALL
    if (s.phase !== 'wall' || !s.moved) return { error: '벽을 세울 단계가 아닙니다.' };
    if (actor !== s.turn) return { error: '상대 차례입니다.' };
    const piece = s.pieces.find((p) => p.id === s.moved!.pieceId)!;
    const slots = getAvailableWallsAt(piece.r, piece.c, s.hWalls, s.vWalls);
    const slot = slots.find((w) => w.orientation === action.orientation && w.r === action.r && w.c === action.c);
    if (!slot) return { error: '그 자리에는 벽을 세울 수 없습니다.' };
    const { hWalls, vWalls } = applyWallPlacement(slot, pidOf(actor), s.hWalls, s.vWalls);
    const base: WGState = {
      ...s,
      hWalls,
      vWalls,
      wallCount: s.wallCount + 1,
      lastTurn: {
        owner: pidOf(actor),
        from: { r: s.moved.prevR, c: s.moved.prevC },
        to: { r: piece.r, c: piece.c },
        wall: { orientation: slot.orientation, r: slot.r, c: slot.c },
      },
      moved: null,
    };
    const analysis = analyzeTerritories(base.pieces, hWalls, vWalls);
    if (analysis.isSeparated) return { state: finish(base, analysis) };
    const next = otherRole(actor);
    if (!hasAnyLegalMove(pidOf(next), base.pieces, hWalls, vWalls)) {
      if (!hasAnyLegalMove(pidOf(actor), base.pieces, hWalls, vWalls)) return { state: finish(base, analysis) };
      return { state: { ...base, phase: 'move', turn: actor } };
    }
    return { state: { ...base, phase: 'move', turn: next } };
  },

  publicView(s) {
    return {
      phase: s.phase,
      placementOwner: placementOwner(s),
      pieces: s.pieces,
      hWalls: s.hWalls,
      vWalls: s.vWalls,
      turn: s.phase === 'move' || s.phase === 'wall' ? s.turn : null,
      movedPieceId: s.moved?.pieceId ?? null,
      lastTurn: s.lastTurn,
      analysis: s.analysis,
      wallCount: s.wallCount,
      winner: s.winner,
      endReason: s.endReason,
    };
  },

  privateView(s, role) {
    return { role };
  },

  outcome(s) {
    return s.winner ? { winner: s.winner, summary: s.endReason ?? '' } : null;
  },

  banner(s, names) {
    switch (s.phase) {
      case 'placement': {
        const o = placementOwner(s);
        return o ? `사각 말 배치 · ${names[o]} 차례 (${s.placementStep + 1}/4)` : '배치 완료';
      }
      case 'move':
        return `${names[s.turn]}이(가) 폰에서 말을 움직이는 중`;
      case 'wall':
        return `${names[s.turn]}이(가) 폰에서 벽을 세우는 중`;
      case 'draw':
        return '영토 동점! 다시 할 수 있습니다';
      case 'finished':
        return s.winner ? `${names[s.winner]} 승리!` : '경기 종료';
    }
  },

  scores(s) {
    return { p1: s.analysis?.p1Score ?? 0, p2: s.analysis?.p2Score ?? 0 };
  },

  turn(s) {
    if (s.phase === 'placement') return placementOwner(s);
    if (s.phase === 'move' || s.phase === 'wall') return s.turn;
    return null;
  },
};
