import type { MultiplayerGameEngine } from '../../../multiplayer/engine';
import { otherRole, pendingTurn } from '../../../multiplayer/engine';
import type { PlayerRole } from '../../../multiplayer/types';
import { blackTubeChoices, blackTubeWinner, TOTAL_ROUNDS, TUBE_SPECS, validateArrangement } from '../logic';

/** 그라데이션 실시간 멀티플레이 엔진 */

export type GradPhase =
  | 'setup' // 두 사람이 동시에 각자 폰에서 비밀 배치
  | 'turn-first'
  | 'turn-second'
  | 'round-reveal'
  | 'tie-decision'
  | 'sd-commit' // 검정 통 읽기
  | 'sd-reveal'
  | 'finished';

export interface GradPick {
  role: PlayerRole;
  slot: number;
  value: number;
}

export interface GradRoundRecord {
  round: number;
  first: PlayerRole;
  p1: GradPick;
  p2: GradPick;
  winner: PlayerRole | null;
}

export interface BlackDuel {
  hider: PlayerRole;
  choices: [number, number];
}

export interface GradState {
  phase: GradPhase;
  round: number;
  nextHider?: PlayerRole;
  revealUntil?: number;
  arrangements: { p1: number[] | null; p2: number[] | null };
  /** 사용한 통: slot -> 사용 라운드 */
  used: { p1: Record<string, number>; p2: Record<string, number> };
  scores: { p1: number; p2: number };
  firstPick: GradPick | null;
  secondPick: GradPick | null;
  history: GradRoundRecord[];
  // 구버전에서 이미 연장전에 들어간 방은 당시 규칙으로 마친다.
  sd: { round: number; p1: number | null; p2: number | null; duel?: BlackDuel };
  winner: PlayerRole | null;
  endReason: string | null;
}

export type GradAction =
  | { type: 'SETUP'; arrangement: number[] }
  | { type: 'PICK'; slot: number }
  | { type: 'NEXT' | 'END_REVEAL' }
  | { type: 'START_SD' }
  | { type: 'SD_PICK'; value: number }
  | { type: 'SD_NEXT' };

export function firstMoverOf(round: number): PlayerRole {
  return round % 2 === 1 ? 'p1' : 'p2';
}

export function currentMover(s: GradState): PlayerRole | null {
  if (s.phase === 'turn-first') return firstMoverOf(s.round);
  if (s.phase === 'turn-second') return otherRole(firstMoverOf(s.round));
  return null;
}

function judge(a: number, b: number): PlayerRole | null {
  if (a > b) return 'p1';
  if (b > a) return 'p2';
  return null;
}

export function clinchingPlayer(scores: GradState['scores'], round: number): PlayerRole | null {
  const remaining = TOTAL_ROUNDS - round;
  const gap = scores.p1 - scores.p2;
  if (Math.abs(gap) > remaining + 1 || gap === 0) return null;
  return Math.abs(gap) + 1 > remaining ? (gap > 0 ? 'p1' : 'p2') : null;
}

export const gradationEngine: MultiplayerGameEngine<GradState, GradAction> = {
  id: 'gradation',

  init() {
    return {
      phase: 'setup',
      round: 1,
      arrangements: { p1: null, p2: null },
      used: { p1: {}, p2: {} },
      scores: { p1: 0, p2: 0 },
      firstPick: null,
      secondPick: null,
      history: [],
      sd: { round: 1, p1: null, p2: null },
      winner: null,
      endReason: null,
    };
  },

  apply(s, actor, action, rng = Math.random, now = Date.now()) {
    if (s.revealUntil != null) {
      if (actor === 'display' && action.type === 'END_REVEAL' && now >= s.revealUntil)
        return { state: { ...s, revealUntil: undefined } };
      return { error: '두 통의 숫자를 공개하고 있습니다.' };
    }
    switch (action.type) {
      case 'SETUP': {
        if (actor === 'display') return { error: '폰에서만 배치할 수 있습니다.' };
        if (s.phase !== 'setup') return { error: '배치 단계가 아닙니다.' };
        if (s.arrangements[actor]) return { error: '이미 배치를 확정했습니다.' };
        const arr = action.arrangement;
        if (!Array.isArray(arr) || arr.length !== TUBE_SPECS.length || arr.some((v) => !Number.isInteger(v) || v < 0 || v > 9)) {
          return { error: '배치 형식이 올바르지 않습니다.' };
        }
        if (!validateArrangement(arr).isValid) return { error: '규칙에 맞지 않는 배치입니다.' };
        const arrangements = { ...s.arrangements, [actor]: [...arr] };
        const both = arrangements.p1 && arrangements.p2;
        return {
          state: { ...s, arrangements, phase: both ? 'turn-first' : 'setup' },
          log: both ? '두 사람 모두 배치 완료! 1라운드 시작' : '배치 완료',
        };
      }

      case 'PICK': {
        if (actor === 'display') return { error: '폰에서만 통을 낼 수 있습니다.' };
        const mover = currentMover(s);
        if (!mover) return { error: '지금은 통을 낼 수 없습니다.' };
        if (mover !== actor) return { error: '상대 차례입니다.' };
        const slot = action.slot;
        if (!Number.isInteger(slot) || slot < 0 || slot >= TUBE_SPECS.length) return { error: '없는 통입니다.' };
        if (s.used[actor][String(slot)] !== undefined) return { error: '이미 낸 통입니다.' };
        const value = s.arrangements[actor]![slot];
        const pick: GradPick = { role: actor, slot, value };
        const used = { ...s.used, [actor]: { ...s.used[actor], [String(slot)]: s.round } };

        if (s.phase === 'turn-first') {
          return { state: { ...s, used, firstPick: pick, secondPick: null, phase: 'turn-second' }, log: '선공이 통을 냈습니다' };
        }
        const first = s.firstPick!;
        const p1 = first.role === 'p1' ? first : pick;
        const p2 = first.role === 'p2' ? first : pick;
        const winner = judge(p1.value, p2.value);
        const scores = { ...s.scores };
        if (winner) scores[winner] += 1;
        return {
          state: {
            ...s,
            used,
            secondPick: pick,
            scores,
            history: [...s.history, { round: s.round, first: first.role, p1, p2, winner }],
            phase: 'round-reveal', revealUntil: now + 1200,
          },
          log: `${s.round}라운드 공개`,
        };
      }

      case 'NEXT': {
        if (s.phase !== 'round-reveal') return { error: '다음 라운드로 넘어갈 수 없습니다.' };
        if (s.round < TOTAL_ROUNDS) {
          return { state: { ...s, round: s.round + 1, firstPick: null, secondPick: null, phase: 'turn-first' } };
        }
        const w = judge(s.scores.p1, s.scores.p2);
        if (w) {
          return {
            state: { ...s, phase: 'finished', winner: w, endReason: `최종 점수 ${s.scores.p1} : ${s.scores.p2}` },
          };
        }
        // 실제로 사용한 양 끝 검정 통의 숫자는 정규전이 끝나면 모두 공개되어 있다.
        const hider = s.nextHider ?? (rng() < 0.5 ? 'p1' : 'p2');
        const row = s.arrangements[hider]!;
        const duel: BlackDuel = { hider, choices: blackTubeChoices(row) };
        return { state: { ...s, phase: 'tie-decision', sd: { ...s.sd, duel } } };
      }

      case 'START_SD': {
        if (s.phase !== 'tie-decision') return { error: '서든데스를 시작할 수 없습니다.' };
        return { state: { ...s, phase: 'sd-commit' } };
      }

      case 'SD_PICK': {
        if (actor === 'display') return { error: '폰에서만 낼 수 있습니다.' };
        if (s.phase !== 'sd-commit') return { error: '서든데스 입력 단계가 아닙니다.' };
        if (s.sd[actor] !== null) return { error: '이미 제출했습니다.' };
        const v = action.value;
        const duel = s.sd.duel;
        if (duel) {
          if (actor !== duel.hider && s.sd[duel.hider] === null) {
            return { error: '상대가 먼저 검정 통을 고릅니다.' };
          }
          if (!duel.choices.includes(v)) return { error: '검정 통 두 개 중 하나를 고르세요.' };
        }
        if (!Number.isInteger(v) || v < 0 || v > 9) return { error: '0~9 사이 숫자를 고르세요.' };
        const sd = { ...s.sd, [actor]: v };
        const both = sd.p1 !== null && sd.p2 !== null;
        return { state: { ...s, sd, phase: both ? 'sd-reveal' : 'sd-commit', revealUntil: both ? now + 1200 : undefined } };
      }

      case 'SD_NEXT': {
        if (s.phase !== 'sd-reveal') return { error: '아직 공개 전입니다.' };
        if (s.sd.duel) {
          const { hider } = s.sd.duel;
          const guessed = s.sd.p1 === s.sd.p2;
          return {
            state: {
              ...s,
              phase: 'finished',
              winner: blackTubeWinner(hider, otherRole(hider), s.sd[hider]!, s.sd[otherRole(hider)]!),
              endReason: `검정 통 ${s.sd[hider]} · ${guessed ? '추리 성공' : '숨기기 성공'} (정규 ${s.scores.p1}:${s.scores.p2})`,
            },
          };
        }
        const w = judge(s.sd.p1!, s.sd.p2!);
        if (w) {
          return {
            state: {
              ...s,
              phase: 'finished',
              winner: w,
              endReason: `서든데스 승리 (${s.sd.p1} vs ${s.sd.p2}, 정규 ${s.scores.p1}:${s.scores.p2})`,
            },
          };
        }
        return { state: { ...s, phase: 'sd-commit', sd: { round: s.sd.round + 1, p1: null, p2: null } } };
      }

      default:
        return { error: '알 수 없는 행동입니다.' };
    }
  },

  publicView(s) {
    const revealCurrent = s.phase === 'round-reveal';
    const pickPublic = (p: GradPick | null) =>
      p && {
        role: p.role,
        colorKey: TUBE_SPECS[p.slot].colorKey,
        ...(revealCurrent ? { slot: p.slot } : {}),
        value: revealCurrent ? p.value : null,
      };
    // 사용 표시만으로도 같은 색 두 통을 구별할 수 있다. 후공이 제출할 때까지 보류한다.
    const used = { p1: { ...s.used.p1 }, p2: { ...s.used.p2 } };
    if (s.phase === 'turn-second' && s.firstPick) {
      delete used[s.firstPick.role][String(s.firstPick.slot)];
    }
    return {
      phase: s.phase,
      round: s.round,
      totalRounds: TOTAL_ROUNDS,
      revealing: !!s.revealUntil,
      firstMover: firstMoverOf(s.round),
      mover: currentMover(s),
      setupDone: { p1: s.arrangements.p1 !== null, p2: s.arrangements.p2 !== null },
      used,
      scores: s.scores,
      firstPick: pickPublic(s.firstPick),
      secondPick: pickPublic(s.secondPick),
      history: s.history,
      sd: {
        round: s.sd.round,
        duel: s.sd.duel,
        submitted: { p1: s.sd.p1 !== null, p2: s.sd.p2 !== null },
        values: s.phase === 'sd-reveal' || s.phase === 'finished' ? { p1: s.sd.p1, p2: s.sd.p2 } : null,
      },
      winner: s.winner,
      endReason: s.endReason,
      // 경기가 끝나면 서로의 배치를 공개
      revealedArrangements: s.phase === 'finished' ? s.arrangements : null,
    };
  },

  privateView(s, role) {
    return {
      role,
      arrangement: s.arrangements[role],
      used: s.used[role],
      sdSubmitted: s.sd[role],
    };
  },

  outcome(s) {
    return s.winner ? { winner: s.winner, summary: s.endReason ?? '' } : null;
  },

  banner(s, names) {
    const leader = clinchingPlayer(s.scores, s.round);
    if (leader && (s.phase === 'turn-first' || s.phase === 'turn-second')) {
      return `${names[leader]}님이 이번 라운드를 이기면 승리가 확정됩니다`;
    }
    switch (s.phase) {
      case 'setup': {
        const waiting = (['p1', 'p2'] as const).filter((r) => !s.arrangements[r]).map((r) => names[r]);
        return `각자 폰에서 7개 통에 비밀 숫자를 배치하세요 · 대기: ${waiting.join(', ')}`;
      }
      case 'turn-first':
        return `${s.round}라운드 · 선공 ${names[firstMoverOf(s.round)]}이(가) 폰에서 통을 고르는 중`;
      case 'turn-second':
        return `${s.round}라운드 · 후공 ${names[otherRole(firstMoverOf(s.round))]}이(가) 대응할 통을 고르는 중`;
      case 'round-reveal':
        return `${s.round}라운드 결과 공개!`;
      case 'tie-decision':
        return `최종 ${s.scores.p1} : ${s.scores.p2} 동점 — 서든데스로 승부를 가립니다`;
      case 'sd-commit':
        if (s.sd.duel) {
          const { hider } = s.sd.duel;
          return s.sd[hider] === null
            ? `${names[hider]} 님이 검정 통을 고르고 있습니다`
            : `${names[otherRole(hider)]} 님이 숨긴 숫자를 추리합니다`;
        }
        return `서든데스 ${s.sd.round}차전 · 각자 폰에서 0~9 비밀 숫자를 내세요`;
      case 'sd-reveal':
        return `서든데스 ${s.sd.round}차전 공개!`;
      case 'finished':
        return s.winner ? `${names[s.winner]} 승리!` : '경기 종료';
    }
  },

  scores(s) {
    return s.scores;
  },

  turn(s) {
    if (s.phase === 'sd-commit') {
      if (!s.sd.duel) return pendingTurn(s.sd.p1 !== null, s.sd.p2 !== null);
      const { hider } = s.sd.duel;
      return s.sd[hider] === null ? hider : otherRole(hider);
    }
    if (s.phase === 'setup') return pendingTurn(s.arrangements.p1 !== null, s.arrangements.p2 !== null);
    return currentMover(s);
  },
};
