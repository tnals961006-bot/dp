import type { MultiplayerGameEngine } from '../../../multiplayer/engine';
import { otherRole } from '../../../multiplayer/engine';
import type { PlayerRole } from '../../../multiplayer/types';
import type { PlayerId } from '../../types';
import {
  ANTE_AMOUNT,
  STARTING_CHIPS,
  TOTAL_ROUNDS,
  createShuffledDeck,
  dealInitialHands,
  evaluateHand,
  getCallAmount,
  getMaxRaiseAmount,
  isBettingStreetComplete,
  judgeShowdown,
  rollTargetNumber,
} from '../logic';
import type { DeckCard, ShowdownResult } from '../types';

/** HIT, STAY 실시간 멀티플레이 엔진 (로컬 버전과 같은 규칙) */

export type HSPhase =
  | 'dice-roll'
  | 'betting-1'
  | 'hit-stay'
  | 'betting-2'
  | 'showdown'
  | 'fold-result'
  | 'tie-decision'
  | 'finished';

type Pair<T> = { p1: T; p2: T };

export interface HSState {
  phase: HSPhase;
  round: number;
  chips: Pair<number>;
  pot: number;
  openingChips?: Pair<number>;
  carry: number;
  target: number | null;
  deck: DeckCard[];
  hands: Pair<DeckCard[]>;
  turn: PlayerRole;
  streetBets: Pair<number>;
  acted: Pair<boolean>;
  stayed: Pair<boolean>;
  showdown: ShowdownResult | null;
  fold: { by: PlayerRole; winner: PlayerRole; pot: number; lastRaise?: number; net?: number; decideBy?: number; revealed?: boolean } | null;
  logs: { round: number; target: number; pot: number; winner: PlayerRole | null; summary: string }[];
  lastAction: string | null;
  winner: PlayerRole | null;
  endReason: string | null;
}

export type HSAction =
  | { type: 'ROLL' }
  | { type: 'CALL' }
  | { type: 'RAISE'; amount: number }
  | { type: 'FOLD' }
  | { type: 'SHOW_HAND' | 'KEEP_HAND' | 'EXPIRE_HAND'; round: number }
  | { type: 'HIT' }
  | { type: 'STAY' }
  | { type: 'FINISH_ROUND' }
  | { type: 'SUDDEN' };

const pid = (r: PlayerRole): PlayerId => (r === 'p1' ? 'player1' : 'player2');
const toPid = <T,>(p: Pair<T>): Record<PlayerId, T> => ({ player1: p.p1, player2: p.p2 });
const fromPidRole = (id: PlayerId | null): PlayerRole | null => (id === null ? null : id === 'player1' ? 'p1' : 'p2');

export function firstMoverOf(round: number): PlayerRole {
  return round % 2 === 1 ? 'p1' : 'p2';
}

function isBetting(p: HSPhase): p is 'betting-1' | 'betting-2' {
  return p === 'betting-1' || p === 'betting-2';
}

function enterShowdown(s: HSState, chips: Pair<number>, pot: number): HSState {
  const first = firstMoverOf(s.round);
  const isFinalCandidate = s.round >= TOTAL_ROUNDS || chips.p1 === 0 || chips.p2 === 0;
  const result = judgeShowdown(s.hands.p1, s.hands.p2, s.target!, pot, pid(first), isFinalCandidate);
  const w = fromPidRole(result.winnerId);
  return {
    ...s,
    phase: 'showdown',
    pot,
    showdown: result,
    chips: { p1: chips.p1 + result.p1Award, p2: chips.p2 + result.p2Award },
    carry: result.carryOverNextRound,
    logs: [
      ...s.logs,
      {
        round: s.round,
        target: s.target!,
        pot,
        winner: w,
        summary: `${result.p1Summary.sum} vs ${result.p2Summary.sum} · ${w ? `팟 ${pot}칩` : '팟 반분'}`,
      },
    ],
  };
}

export function callAmountFor(s: HSState, role: PlayerRole): number {
  return getCallAmount(pid(role), toPid(s.streetBets), toPid(s.chips));
}
export function maxRaiseFor(s: HSState, role: PlayerRole): number {
  return getMaxRaiseAmount(pid(role), toPid(s.streetBets), toPid(s.chips));
}

export const hitStayEngine: MultiplayerGameEngine<HSState, HSAction> = {
  id: 'hit-stay',

  init() {
    return {
      phase: 'dice-roll',
      round: 1,
      chips: { p1: STARTING_CHIPS, p2: STARTING_CHIPS },
      pot: 0,
      carry: 0,
      target: null,
      deck: [],
      hands: { p1: [], p2: [] },
      turn: 'p1',
      streetBets: { p1: 0, p2: 0 },
      acted: { p1: false, p2: false },
      stayed: { p1: false, p2: false },
      showdown: null,
      fold: null,
      logs: [],
      lastAction: null,
      winner: null,
      endReason: null,
    };
  },

  apply(s, actor, action, rng = Math.random, now = Date.now()) {
    switch (action.type) {
      case 'ROLL': {
        if (s.phase !== 'dice-roll') return { error: '지금은 주사위를 굴릴 수 없습니다.' };
        const first = firstMoverOf(s.round);
        if (actor !== 'display' && actor !== first) return { error: '선공이 주사위를 굴립니다.' };
        const target = rollTargetNumber(rng);
        const { p1Hand, p2Hand, remainingDeck } = dealInitialHands(createShuffledDeck(rng));
        const a1 = Math.min(ANTE_AMOUNT, s.chips.p1);
        const a2 = Math.min(ANTE_AMOUNT, s.chips.p2);
        return {
          state: {
            ...s,
            phase: 'betting-1',
            target,
            deck: remainingDeck,
            hands: { p1: p1Hand, p2: p2Hand },
            openingChips: s.chips,
            chips: { p1: s.chips.p1 - a1, p2: s.chips.p2 - a2 },
            pot: s.carry + a1 + a2,
            carry: 0,
            turn: first,
            streetBets: { p1: 0, p2: 0 },
            acted: { p1: false, p2: false },
            stayed: { p1: false, p2: false },
            showdown: null,
            fold: null,
            lastAction: `한계 숫자 ${target}! 참가비 ${ANTE_AMOUNT}칩씩 내고 카드 3장 배분`,
          },
        };
      }

      case 'CALL':
      case 'RAISE':
      case 'FOLD': {
        if (!isBetting(s.phase)) return { error: '베팅 단계가 아닙니다.' };
        if (actor !== s.turn) return { error: '상대 차례입니다.' };
        const opp = otherRole(actor);
        if (action.type === 'FOLD') {
          const pot = s.pot;
          const net = s.openingChips ? s.chips[opp] + pot - s.openingChips[opp] : undefined;
          return {
            state: {
              ...s,
              phase: 'fold-result',
              chips: { ...s.chips, [opp]: s.chips[opp] + pot },
              fold: { by: actor, winner: opp, pot, net, decideBy: now + 8000, lastRaise: Math.max(0, s.streetBets[opp] - s.streetBets[actor]) },
              logs: [...s.logs, { round: s.round, target: s.target ?? 0, pot, winner: opp, summary: `폴드 · 팟 ${pot}칩${net == null ? '' : ' · 순이익 +' + net + '칩'}` }],
              lastAction: '폴드!',
            },
          };
        }
        const callAmt = callAmountFor(s, actor);
        let commit = callAmt;
        let raised = 0;
        if (action.type === 'RAISE') {
          const max = maxRaiseFor(s, actor);
          raised = Math.min(Math.floor(Number(action.amount)), max);
          if (!Number.isFinite(raised) || raised <= 0) return { error: '레이즈할 수 없습니다.' };
          commit += raised;
        }
        const chips = { ...s.chips, [actor]: s.chips[actor] - commit };
        const pot = s.pot + commit;
        const streetBets = { ...s.streetBets, [actor]: s.streetBets[actor] + commit };
        const acted = { ...s.acted, [actor]: true };
        const label =
          action.type === 'RAISE' ? `+${raised}칩 레이즈` : callAmt > 0 ? `콜 (${callAmt}칩)` : '체크';
        if (action.type === 'CALL' && isBettingStreetComplete(toPid(streetBets), toPid(acted), toPid(chips))) {
          if (s.phase === 'betting-1') {
            return {
              state: {
                ...s,
                chips,
                pot,
                streetBets,
                acted,
                phase: 'hit-stay',
                turn: firstMoverOf(s.round),
                stayed: { p1: false, p2: false },
                lastAction: label,
              },
            };
          }
          return { state: { ...enterShowdown({ ...s, streetBets, acted }, chips, pot), lastAction: label } };
        }
        return { state: { ...s, chips, pot, streetBets, acted, turn: opp, lastAction: label } };
      }

      case 'HIT': {
        if (s.phase !== 'hit-stay') return { error: '히트/스테이 단계가 아닙니다.' };
        if (actor !== s.turn) return { error: '상대 차례입니다.' };
        if (s.stayed[actor]) return { error: '이미 스테이했습니다.' };
        if (s.deck.length === 0) return { error: '덱에 카드가 없습니다.' };
        const card = { ...s.deck[0], faceUp: true };
        const opp = otherRole(actor);
        return {
          state: {
            ...s,
            deck: s.deck.slice(1),
            hands: { ...s.hands, [actor]: [...s.hands[actor], card] },
            turn: s.stayed[opp] ? actor : opp,
            lastAction: `HIT! (${card.value})`,
          },
        };
      }

      case 'STAY': {
        if (s.phase !== 'hit-stay') return { error: '히트/스테이 단계가 아닙니다.' };
        if (actor !== s.turn) return { error: '상대 차례입니다.' };
        if (s.stayed[actor]) return { error: '이미 스테이했습니다.' };
        const stayed = { ...s.stayed, [actor]: true };
        const opp = otherRole(actor);
        if (!stayed[opp]) return { state: { ...s, stayed, turn: opp, lastAction: 'STAY' } };
        if (s.chips.p1 === 0 || s.chips.p2 === 0) {
          return { state: { ...enterShowdown({ ...s, stayed }, s.chips, s.pot), lastAction: 'STAY' } };
        }
        return {
          state: {
            ...s,
            stayed,
            phase: 'betting-2',
            turn: firstMoverOf(s.round),
            streetBets: { p1: 0, p2: 0 },
            acted: { p1: false, p2: false },
            lastAction: 'STAY · 2차 베팅 시작',
          },
        };
      }

      case 'SHOW_HAND':
      case 'KEEP_HAND':
      case 'EXPIRE_HAND': {
        const f = s.fold;
        if (s.phase !== 'fold-result' || !f?.decideBy || f.revealed != null || action.round !== s.round)
          return { error: '이미 공개 여부가 결정됐습니다.' };
        const expired = now >= f.decideBy;
        if (action.type === 'EXPIRE_HAND' ? actor !== 'display' || !expired : f.winner !== actor)
          return { error: '이번 라운드의 승자만 결정할 수 있습니다.' };
        // 늦게 도착한 공개 명령도 비공개로 확정한다. 칩은 폴드 시점에 이미 정산했다.
        const revealed = !expired && action.type === 'SHOW_HAND';
        return { state: { ...s, fold: { ...f, revealed, decideBy: undefined } } };
      }

      case 'FINISH_ROUND': {
        if (s.fold?.decideBy) return { error: '승자가 패 공개 여부를 정하고 있습니다.' };
        if (s.phase !== 'showdown' && s.phase !== 'fold-result') return { error: '라운드가 끝나지 않았습니다.' };
        const bankrupt = s.chips.p1 <= 0 || s.chips.p2 <= 0;
        if (bankrupt || s.round >= TOTAL_ROUNDS) {
          if (s.chips.p1 !== s.chips.p2) {
            const w: PlayerRole = s.chips.p1 > s.chips.p2 ? 'p1' : 'p2';
            return {
              state: {
                ...s,
                phase: 'finished',
                winner: w,
                endReason: bankrupt
                  ? `상대 파산 승리 (최종 칩 ${s.chips.p1} : ${s.chips.p2})`
                  : `최종 칩 ${s.chips.p1} : ${s.chips.p2}`,
              },
            };
          }
          return { state: { ...s, phase: 'tie-decision' } };
        }
        return { state: nextRound(s) };
      }

      case 'SUDDEN': {
        if (s.phase !== 'tie-decision') return { error: '서든데스를 시작할 수 없습니다.' };
        return { state: nextRound(s) };
      }

      default:
        return { error: '알 수 없는 행동입니다.' };
    }
  },

  publicView(s) {
    const revealAll = !!s.showdown;
    // 저장된 이전 경기의 카드 ID도 공용 화면에 전달하지 않는다.
    const cardsPublic = (role: PlayerRole) =>
      s.hands[role].map((c, index) => ({
        id: `${s.round}-${role}-${index}`,
        faceUp: c.faceUp || revealAll || !!(s.fold?.revealed && s.fold.winner === role),
        value: c.faceUp || revealAll || (s.fold?.revealed && s.fold.winner === role) ? c.value : null,
      }));
    return {
      phase: s.phase,
      round: s.round,
      totalRounds: TOTAL_ROUNDS,
      isSuddenDeath: s.round > TOTAL_ROUNDS,
      firstMover: firstMoverOf(s.round),
      chips: s.chips,
      pot: s.pot,
      carry: s.carry,
      target: s.target,
      deckCount: s.deck.length,
      turn: isBetting(s.phase) || s.phase === 'hit-stay' ? s.turn : null,
      streetBets: s.streetBets,
      stayed: s.stayed,
      hands: { p1: cardsPublic('p1'), p2: cardsPublic('p2') },
      showdown: s.showdown,
      fold: s.fold,
      logs: s.logs,
      lastAction: s.lastAction,
      winner: s.winner,
      endReason: s.endReason,
    };
  },

  privateView(s, role) {
    const myTurn = s.turn === role;
    const hand = s.hands[role];
    return {
      role,
      hand: hand.map((c, index) => ({ id: `${s.round}-${role}-${index}`, value: c.value,
        faceUp: c.faceUp || !!s.showdown || !!(s.fold?.revealed && s.fold.winner === role) })),
      sum: s.target !== null ? evaluateHand(hand, s.target).sum : hand.reduce((a, c) => a + c.value, 0),
      bust: s.target !== null ? evaluateHand(hand, s.target).isBust : false,
      callAmount: isBetting(s.phase) && myTurn ? callAmountFor(s, role) : 0,
      maxRaise: isBetting(s.phase) && myTurn ? maxRaiseFor(s, role) : 0,
      canHit: s.phase === 'hit-stay' && myTurn && !s.stayed[role] && s.deck.length > 0,
    };
  },

  outcome(s) {
    return s.winner ? { winner: s.winner, summary: s.endReason ?? '' } : null;
  },

  banner(s, names) {
    const first = firstMoverOf(s.round);
    const sd = s.round > TOTAL_ROUNDS ? ' (서든데스)' : '';
    switch (s.phase) {
      case 'dice-roll':
        return `${s.round}라운드${sd} · 선공 ${names[first]}이(가) 주사위를 굴리세요`;
      case 'betting-1':
        return `${s.round}라운드 1차 베팅 · ${names[s.turn]} 차례`;
      case 'hit-stay':
        return `${s.round}라운드 HIT / STAY · ${names[s.turn]} 차례`;
      case 'betting-2':
        return `${s.round}라운드 2차 베팅 · ${names[s.turn]} 차례`;
      case 'showdown':
        return `${s.round}라운드 쇼다운!`;
      case 'fold-result':
        return s.fold?.decideBy ? `${names[s.fold.winner]}님이 패 공개 여부를 정하고 있습니다`
          : `${names[s.fold!.by]} 폴드 · ${names[s.fold!.winner]} 팟 ${s.fold!.pot}칩 획득`;
      case 'tie-decision':
        return `칩 ${s.chips.p1} : ${s.chips.p2} 동점 — 서든데스 라운드로 승부`;
      case 'finished':
        return s.winner ? `${names[s.winner]} 승리!` : '경기 종료';
    }
  },

  scores(s) {
    return s.chips;
  },

  turn(s) {
    if (s.fold?.decideBy) return s.fold.winner;
    if (isBetting(s.phase) || s.phase === 'hit-stay') return s.turn;
    if (s.phase === 'dice-roll') return firstMoverOf(s.round);
    return null;
  },
};

function nextRound(s: HSState): HSState {
  return {
    ...s,
    round: s.round + 1,
    phase: 'dice-roll',
    target: null,
    pot: 0,
    hands: { p1: [], p2: [] },
    showdown: null,
    fold: null,
    lastAction: null,
  };
}
