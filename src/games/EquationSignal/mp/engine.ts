import type { MultiplayerGameEngine } from '../../../multiplayer/engine';
import { otherRole, pendingTurn } from '../../../multiplayer/engine';
import type { PlayerRole } from '../../../multiplayer/types';
import { computeKeypadStates, evaluateGuess, validateEquation } from '../logic';
import type { GuessEntry } from '../types';

/** 수식 신호등 실시간 멀티플레이 엔진 (로컬 버전과 같은 규칙, '마지막 기회' 켜짐) */
export type EQPhase = 'setup' | 'playing' | 'finished' | 'draw';

export interface EQState {
  phase: EQPhase;
  secrets: { p1: string | null; p2: string | null };
  guesses: { p1: GuessEntry[]; p2: GuessEntry[] };
  turn: PlayerRole;
  lastChance: boolean;
  awaitingLastChance: boolean;
  winner: PlayerRole | null;
  endReason: string | null;
}

export type EQAction = { type: 'SECRET'; equation: string } | { type: 'GUESS'; guess: string } | { type: 'REMATCH' };

function fresh(): EQState {
  return {
    phase: 'setup',
    secrets: { p1: null, p2: null },
    guesses: { p1: [], p2: [] },
    turn: 'p1',
    lastChance: true,
    awaitingLastChance: false,
    winner: null,
    endReason: null,
  };
}

export const equationEngine: MultiplayerGameEngine<EQState, EQAction> = {
  id: 'formula-light',
  init: fresh,

  apply(s, actor, action) {
    if (action.type === 'REMATCH') {
      if (s.phase !== 'draw') return { error: '무승부일 때만 다시 할 수 있습니다.' };
      return { state: fresh() };
    }
    if (actor === 'display') return { error: '폰에서만 할 수 있습니다.' };
    if (action.type === 'SECRET') {
      if (s.phase !== 'setup') return { error: '설정 단계가 아닙니다.' };
      if (s.secrets[actor]) return { error: '이미 설정했습니다.' };
      const eq = String(action.equation ?? '');
      const v = validateEquation(eq);
      if (!v.valid) return { error: v.error ?? '올바른 9칸 수식이 아닙니다.' };
      const secrets = { ...s.secrets, [actor]: eq };
      return { state: { ...s, secrets, phase: secrets.p1 && secrets.p2 ? 'playing' : 'setup' } };
    }
    // GUESS
    if (s.phase !== 'playing') return { error: '추리 단계가 아닙니다.' };
    if (actor !== s.turn) return { error: '상대 차례입니다.' };
    const guess = String(action.guess ?? '');
    const v = validateEquation(guess);
    if (!v.valid) return { error: v.error ?? '올바른 9칸 수식이 아닙니다.' };
    const opp = otherRole(actor);
    const signals = evaluateGuess(guess, s.secrets[opp]!);
    const isSolved = signals.every((x) => x === 'green');
    const guesses = { ...s.guesses, [actor]: [...s.guesses[actor], { guess, signals, isSolved }] };
    const base = { ...s, guesses };
    const n = guesses[actor].length;
    if (actor === 'p1') {
      if (isSolved) {
        if (s.lastChance) return { state: { ...base, awaitingLastChance: true, turn: 'p2' }, log: '● 정답 해독 · ◆ 마지막 기회' };
        return { state: { ...base, phase: 'finished', winner: 'p1', endReason: `${n}번째 추리에서 정답` } };
      }
      return { state: { ...base, turn: 'p2' } };
    }
    if (s.awaitingLastChance) {
      if (isSolved) return { state: { ...base, phase: 'draw', endReason: '두 사람 모두 같은 턴에 정답 — 무승부' } };
      return { state: { ...base, phase: 'finished', winner: 'p1', endReason: `${guesses.p1.length}번째 추리에서 정답 (◆ 마지막 기회 실패)` } };
    }
    if (isSolved) return { state: { ...base, phase: 'finished', winner: 'p2', endReason: `${n}번째 추리에서 정답` } };
    return { state: { ...base, turn: 'p1' } };
  },

  publicView(s) {
    const reveal = s.phase === 'finished' || s.phase === 'draw';
    return {
      phase: s.phase,
      turn: s.phase === 'playing' ? s.turn : null,
      setupDone: { p1: !!s.secrets.p1, p2: !!s.secrets.p2 },
      guesses: s.guesses,
      awaitingLastChance: s.awaitingLastChance,
      winner: s.winner,
      endReason: s.endReason,
      secrets: reveal ? s.secrets : null,
    };
  },

  privateView(s, role) {
    return {
      role,
      secret: s.secrets[role],
      keyStates: computeKeypadStates(s.guesses[role]),
    };
  },

  outcome(s) {
    return s.winner ? { winner: s.winner, summary: s.endReason ?? '' } : null;
  },

  banner(s, names) {
    switch (s.phase) {
      case 'setup':
        return '각자 폰에서 9칸 비밀 정답 수식을 정하세요';
      case 'playing':
        return s.awaitingLastChance
          ? `${names.p1} 정답! ${names.p2}의 마지막 기회`
          : `${names[s.turn]}이(가) 폰에서 상대 수식을 추리하는 중`;
      case 'draw':
        return '무승부! 폰에서 다음 경기를 고를 수 있습니다';
      case 'finished':
        return s.winner ? `${names[s.winner]} 승리!` : '경기 종료';
    }
  },

  scores(s) {
    return { p1: s.guesses.p1.length, p2: s.guesses.p2.length };
  },

  turn(s) {
    if (s.phase === 'setup') return pendingTurn(s.secrets.p1 !== null, s.secrets.p2 !== null);
    if (s.phase === 'playing') return s.turn;
    return null;
  },
};
