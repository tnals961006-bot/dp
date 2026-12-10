import type { MultiplayerGameEngine } from '../../../multiplayer/engine';
import { otherRole, pendingTurn } from '../../../multiplayer/engine';
import type { PlayerRole } from '../../../multiplayer/types';
import type { PlayerId } from '../../types';
import {
  ALL_ANIMAL_CARD_IDS,
  createInitialPieces,
  executeMove,
  getFirstPlayerForRound,
  getMovablePieceIds,
  getValidMovesForPiece,
} from '../logic';
import type { AnimalCardId, JanggiPiece, RoundWinReason } from '../types';

/** 카드 장기 실시간 멀티플레이 엔진 (3판 2선승, 로컬 버전과 같은 규칙) */
export type CJPhase = 'setup' | 'refill' | 'playing' | 'round-over' | 'finished';
type Pair<T> = { p1: T; p2: T };

export interface CJState {
  phase: CJPhase;
  round: number;
  wins: Pair<number>;
  targetWins: number;
  pieces: JanggiPiece[];
  queues: Pair<AnimalCardId[] | null>;
  used: Pair<AnimalCardId[]>;
  turn: PlayerRole;
  activeCard: AnimalCardId | null;
  lastMove: { owner: PlayerId; from: { r: number; c: number }; to: { r: number; c: number }; captured: boolean } | null;
  outcome: { winner: PlayerRole; reason: RoundWinReason; card: AnimalCardId } | null;
  winner: PlayerRole | null;
  endReason: string | null;
  lastAction: string | null;
}

export type CJAction =
  | { type: 'QUEUE'; queue: AnimalCardId[] }
  | { type: 'MOVE'; pieceId: string; r: number; c: number }
  | { type: 'PASS' }
  | { type: 'NEXT_ROUND' };

export const pidOf = (r: PlayerRole): PlayerId => (r === 'p1' ? 'player1' : 'player2');
const roleOf = (id: PlayerId): PlayerRole => (id === 'player1' ? 'p1' : 'p2');
export const firstOfRound = (round: number): PlayerRole => roleOf(getFirstPlayerForRound(round));

function newRound(s: CJState, round: number): CJState {
  return {
    ...s,
    phase: 'setup',
    round,
    pieces: createInitialPieces(),
    queues: { p1: null, p2: null },
    used: { p1: [], p2: [] },
    turn: firstOfRound(round),
    activeCard: null,
    lastMove: null,
    outcome: null,
    lastAction: null,
  };
}

export function requiredCount(s: CJState, role: PlayerRole): 4 | 5 {
  if (s.phase === 'refill') return 5;
  return firstOfRound(s.round) === role ? 5 : 4;
}

function advance(s: CJState, next: PlayerRole): CJState {
  const q = s.queues[next] ?? [];
  if (q.length === 0) return { ...s, phase: 'refill', turn: next, activeCard: null };
  const [card, ...rest] = q;
  return { ...s, phase: 'playing', turn: next, activeCard: card, queues: { ...s.queues, [next]: rest } };
}

function validQueue(queue: unknown, count: number): queue is AnimalCardId[] {
  return (
    Array.isArray(queue) &&
    queue.length === count &&
    new Set(queue).size === count &&
    queue.every((c) => (ALL_ANIMAL_CARD_IDS as readonly string[]).includes(c))
  );
}

export const cardJanggiEngine: MultiplayerGameEngine<CJState, CJAction> = {
  id: 'card-janggi',

  init() {
    return newRound(
      {
        phase: 'setup',
        round: 1,
        wins: { p1: 0, p2: 0 },
        targetWins: 2,
        pieces: [],
        queues: { p1: null, p2: null },
        used: { p1: [], p2: [] },
        turn: 'p1',
        activeCard: null,
        lastMove: null,
        outcome: null,
        winner: null,
        endReason: null,
        lastAction: null,
      },
      1
    );
  },

  apply(s, actor, action) {
    if (action.type === 'NEXT_ROUND') {
      if (s.phase !== 'round-over') return { error: '라운드가 끝나지 않았습니다.' };
      return { state: newRound(s, s.round + 1) };
    }
    if (actor === 'display') return { error: '폰에서만 할 수 있습니다.' };

    if (action.type === 'QUEUE') {
      if (s.phase === 'setup') {
        if (s.queues[actor]) return { error: '이미 배치했습니다.' };
        if (!validQueue(action.queue, requiredCount(s, actor))) return { error: '카드 배치가 올바르지 않습니다.' };
        const queues = { ...s.queues, [actor]: [...action.queue] };
        if (!queues.p1 || !queues.p2) return { state: { ...s, queues } };
        const first = firstOfRound(s.round);
        return { state: advance({ ...s, queues }, first), log: '두 사람 배치 완료 · 대결 시작' };
      }
      if (s.phase === 'refill') {
        if (actor !== s.turn) return { error: '상대가 재배치하는 중입니다.' };
        if (!validQueue(action.queue, 5)) return { error: '5장 모두 순서대로 배치하세요.' };
        const [card, ...rest] = action.queue;
        return {
          state: { ...s, phase: 'playing', activeCard: card, queues: { ...s.queues, [actor]: rest }, used: { ...s.used, [actor]: [] } },
        };
      }
      return { error: '배치 단계가 아닙니다.' };
    }

    if (s.phase !== 'playing' || !s.activeCard) return { error: '대결 중이 아닙니다.' };
    if (actor !== s.turn) return { error: '상대 차례입니다.' };
    const movable = getMovablePieceIds(pidOf(actor), s.activeCard, s.pieces);

    if (action.type === 'PASS') {
      if (movable.length > 0) return { error: '움직일 수 있는 말이 있습니다.' };
      const used = { ...s.used, [actor]: [...s.used[actor], s.activeCard] };
      return { state: { ...advance({ ...s, used }, otherRole(actor)), lastAction: '움직일 말이 없어 패스' } };
    }

    // MOVE
    const piece = s.pieces.find((p) => p.id === action.pieceId);
    if (!piece || piece.owner !== pidOf(actor) || !movable.includes(piece.id)) return { error: '움직일 수 없는 말입니다.' };
    const moves = getValidMovesForPiece(piece, s.activeCard, s.pieces);
    if (!moves.some((m) => m.r === action.r && m.c === action.c)) return { error: '갈 수 없는 칸입니다.' };
    const res = executeMove(s.pieces, piece.id, action.r, action.c);
    const used = { ...s.used, [actor]: [...s.used[actor], s.activeCard] };
    const lastMove = { owner: pidOf(actor), from: { r: piece.r, c: piece.c }, to: { r: action.r, c: action.c }, captured: res.capturedPiece !== null };
    const base = { ...s, pieces: res.nextPieces, used, lastMove, lastAction: res.capturedPiece ? '포획!' : '이동' };
    if (res.roundWinner && res.winReason) {
      const w = roleOf(res.roundWinner);
      const wins = { ...s.wins, [w]: s.wins[w] + 1 };
      const outcome = { winner: w, reason: res.winReason, card: s.activeCard };
      const reasonText = res.winReason === 'capture-king' ? '상대 큰 말(王) 포획 승리' : '상대 본진(王) 입성 승리';
      if (wins[w] >= s.targetWins) {
        return {
          state: { ...base, wins, outcome, activeCard: null, phase: 'finished', winner: w, endReason: `${s.round}라운드 ${reasonText} (${wins.p1}승 vs ${wins.p2}승)` },
        };
      }
      return { state: { ...base, wins, outcome, activeCard: null, phase: 'round-over' } };
    }
    return { state: advance(base, otherRole(actor)) };
  },

  publicView(s) {
    return {
      phase: s.phase,
      round: s.round,
      wins: s.wins,
      targetWins: s.targetWins,
      pieces: s.pieces,
      turn: s.phase === 'playing' || s.phase === 'refill' ? s.turn : null,
      firstPlayer: firstOfRound(s.round),
      activeCard: s.activeCard,
      remaining: { p1: s.queues.p1?.length ?? 0, p2: s.queues.p2?.length ?? 0 },
      used: s.used,
      setupDone: { p1: s.queues.p1 !== null, p2: s.queues.p2 !== null },
      lastMove: s.lastMove,
      outcome: s.outcome,
      winner: s.winner,
      endReason: s.endReason,
      lastAction: s.lastAction,
    };
  },

  privateView(s, role) {
    const needSetup = (s.phase === 'setup' && s.queues[role] === null) || (s.phase === 'refill' && s.turn === role);
    return {
      role,
      queue: s.queues[role] ?? [],
      needSetup,
      requiredCount: needSetup ? requiredCount(s, role) : null,
    };
  },

  outcome(s) {
    return s.winner ? { winner: s.winner, summary: s.endReason ?? '' } : null;
  },

  banner(s, names) {
    switch (s.phase) {
      case 'setup':
        return `${s.round}라운드 · 각자 폰에서 행마 카드 순서를 비밀로 정하세요 (선공 5장 · 후공 4장)`;
      case 'refill':
        return `${names[s.turn]}의 카드 소진 · 5장 다시 비밀 배치 중`;
      case 'playing':
        return `${s.round}라운드 · ${names[s.turn]} 차례`;
      case 'round-over':
        return `${s.round}라운드 ${names[s.outcome!.winner]} 승리!`;
      case 'finished':
        return s.winner ? `${names[s.winner]} 최종 승리!` : '경기 종료';
    }
  },

  scores(s) {
    return s.wins;
  },

  turn(s) {
    if (s.phase === 'setup') return pendingTurn(s.queues.p1 !== null, s.queues.p2 !== null);
    if (s.phase === 'playing' || s.phase === 'refill') return s.turn;
    return null;
  },
};
