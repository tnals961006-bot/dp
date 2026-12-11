import type { DecisiveMoment } from '../utils/decisiveMomentBuilders';
import type { GameId } from '../games/types';
import type { EngineOutcome } from './engine';
import type { PlayerRole } from './types';

import { TOURNAMENT_BONUS_PIECES } from '../utils/tournament';

export const SERIES_GAMES: readonly GameId[] = [
  'gradation', 'hit-stay', 'point-omok', 'formula-light', 'card-janggi', 'wall-baduk',
];
export type SeriesPhase = 'draft-ban' | 'ban-reveal' | 'draft-pick' | 'lineup-reveal'
  | 'in-game' | 'set-result' | 'series-finished';
type Pair<T> = Record<PlayerRole, T>;
export interface SeriesSlot {
  moment?: DecisiveMoment;
  gameId: GameId;
  pickedBy: PlayerRole | 'both' | 'random';
  winner: PlayerRole | null;
  summary: string | null;
  draws: number;
}
interface SeriesBase {
  id: string;
  finishedAt?: number;
  bonus?: number;
  phase: SeriesPhase;
  wins: Pair<number>;
  currentSetIndex: number;
  lineup: SeriesSlot[];
  seriesWinner: PlayerRole | null;
  /** 다음 전환의 TV 시각. 새로고침 시에도 같은 시각에서 이어진다. */
  deadline: number | null;
  counting: boolean;
}
export interface SeriesHostState extends SeriesBase {
  profiles?: Partial<Pair<string>>;
  bans: Pair<GameId | null>;
  picks: Pair<GameId | null>;
}
export interface SeriesPublicView extends SeriesBase {
  banSubmitted: Pair<boolean>;
  pickSubmitted: Pair<boolean>;
  revealedBans: Pair<GameId> | null;
}
export interface SeriesPrivateView {
  myBan: GameId | null;
  myPick: GameId | null;
  canAct: boolean;
  availableForPick: GameId[];
}
export type SeriesAction =
  | { type: 'SERIES'; command: 'OPEN' | 'START_SET' | 'RESET' | 'LOBBY' }
  | { type: 'SERIES'; command: 'SUBMIT_BAN' | 'SUBMIT_PICK'; gameId: GameId; profile?: string };

export function createSeries(id: string): SeriesHostState {
  return {
    id, phase: 'draft-ban', wins: { p1: 0, p2: 0 }, currentSetIndex: 0,
    bans: { p1: null, p2: null }, picks: { p1: null, p2: null },
    lineup: [], seriesWinner: null, deadline: null, counting: false,
  };
}

// 허용 목록으로 투영한다. 공개 전에는 남은 후보 목록으로도 상대의 밴을 역산할 수 없다.
export function projectSeriesPublic(s: SeriesHostState): SeriesPublicView {
  const { id, phase, wins, currentSetIndex, lineup, seriesWinner, deadline, counting } = s;
  const bansOpen = phase !== 'draft-ban' && !(phase === 'ban-reveal' && counting);
  return {
    id, phase, wins, currentSetIndex, seriesWinner, deadline, counting,
    finishedAt: s.finishedAt, bonus: s.bonus,
    banSubmitted: { p1: !!s.bans.p1, p2: !!s.bans.p2 },
    pickSubmitted: { p1: !!s.picks.p1, p2: !!s.picks.p2 },
    revealedBans: bansOpen && s.bans.p1 && s.bans.p2 ? { p1: s.bans.p1, p2: s.bans.p2 } : null,
    lineup: counting ? [] : lineup,
  };
}

export function projectSeriesPrivate(s: SeriesHostState, role: PlayerRole): SeriesPrivateView {
  const myBan = s.bans[role];
  const myPick = s.picks[role];
  const canAct = s.deadline === null && (s.phase === 'draft-ban' ? !myBan
    : s.phase === 'draft-pick' ? !myPick : s.phase !== 'in-game');
  return {
    myBan, myPick, canAct,
    availableForPick: s.phase === 'draft-pick'
      ? SERIES_GAMES.filter(id => !Object.values(s.bans).includes(id)) : [],
  };
}

export function seriesInputError(s: SeriesHostState | null, role: PlayerRole, a: SeriesAction): string | null {
  const invalid = '지금은 해당 동작을 할 수 없어요.';
  if (!s) return a.command === 'OPEN' ? null : invalid;
  if (s.deadline !== null) return 'TV에서 결과를 공개하고 있어요.';
  switch (a.command) {
    case 'SUBMIT_BAN':
    case 'SUBMIT_PICK': {
      const ban = a.command === 'SUBMIT_BAN';
      if (s.phase !== (ban ? 'draft-ban' : 'draft-pick')) return invalid;
      if ((ban ? s.bans : s.picks)[role]) return '이미 선택을 확정했어요.';
      if (!SERIES_GAMES.includes(a.gameId)) return '잘못된 종목이에요.';
      if (!ban && Object.values(s.bans).includes(a.gameId)) return '제외된 종목이에요.';
      return null;
    }
    case 'START_SET':
      return (s.phase === 'lineup-reveal' || s.phase === 'set-result') && s.lineup[s.currentSetIndex]
        ? null : invalid;
    case 'RESET':
      return s.phase === 'series-finished' ? null : invalid;
    case 'LOBBY':
      return s.phase === 'series-finished' || (s.phase === 'draft-ban' && !s.bans.p1 && !s.bans.p2)
        ? null : invalid;
    default:
      return invalid;
  }
}

export function submitChoice(s: SeriesHostState, role: PlayerRole, gameId: GameId, now: number): SeriesHostState {
  const ban = s.phase === 'draft-ban';
  const key = ban ? 'bans' : 'picks';
  const choices = { ...s[key], [role]: gameId };
  const next = { ...s, [key]: choices };
  if (!choices.p1 || !choices.p2) return next;
  return { ...next, phase: ban ? 'ban-reveal' : 'lineup-reveal', counting: true, deadline: now + 3000 };
}

function drawLineup(s: SeriesHostState, rng: () => number): SeriesSlot[] {
  const { p1, p2 } = s.picks;
  if (!p1 || !p2) throw new Error('두 사람의 픽이 필요합니다.');
  const pool = SERIES_GAMES.filter(id => !Object.values(s.bans).includes(id) && id !== p1 && id !== p2);
  const slot = (gameId: GameId, pickedBy: SeriesSlot['pickedBy']): SeriesSlot =>
    ({ gameId, pickedBy, winner: null, summary: null, draws: 0 });
  const slots = p1 === p2 ? [slot(p1, 'both')] : [slot(p1, 'p1'), slot(p2, 'p2')];
  while (slots.length < 3) {
    const [id] = pool.splice(Math.floor(rng() * pool.length), 1);
    slots.push(slot(id, 'random'));
  }
  return slots;
}

// 타이머 만료와 승패 정산은 입력으로 받지 않는다. TV가 현재 단계에서 한 번만 실행한다.
export function advanceSeries(s: SeriesHostState, now: number, rng = Math.random): SeriesHostState {
  if (s.deadline === null || now < s.deadline) return s;
  if (s.counting) {
    return s.phase === 'ban-reveal'
      ? { ...s, counting: false, deadline: now + 2500 }
      : { ...s, counting: false, lineup: drawLineup(s, rng), deadline: now + 1800 };
  }
  return { ...s, deadline: null, phase: s.phase === 'ban-reveal' ? 'draft-pick' : s.phase };
}

export function finishSet(s: SeriesHostState, result: EngineOutcome | 'draw', now: number, moment?: DecisiveMoment | null): SeriesHostState {
  if (s.phase !== 'in-game') return s;
  const wins = { ...s.wins };
  const i = s.currentSetIndex;
  const slot = { ...s.lineup[i] };
  if (result === 'draw') {
    slot.draws++;
    slot.summary = '무승부';
  } else {
    slot.winner = result.winner;
    slot.summary = result.summary;
    if (moment && moment.gameId === slot.gameId) slot.moment = moment;
    wins[result.winner]++;
  }
  const seriesWinner = slot.winner && wins[slot.winner] === 2 ? slot.winner : null;
  return {
    ...s, wins, seriesWinner, ...(seriesWinner ? { finishedAt: now, bonus: TOURNAMENT_BONUS_PIECES } : {}), phase: seriesWinner ? 'series-finished' : 'set-result',
    lineup: s.lineup.map((v, n) => n === i ? slot : v),
    currentSetIndex: seriesWinner || !slot.winner ? i : i + 1,
    // 판정은 즉시 저장하고 마지막 수와 정답을 볼 시간을 준다.
    deadline: now + 3000,
  };
}

export function showingLastMove(s: SeriesPublicView): boolean {
  return (s.phase === 'set-result' || s.phase === 'series-finished') && s.deadline !== null;
}
