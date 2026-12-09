import type { PlayerId } from '../types';
import type {
  DeckCard,
  PlayerHandSummary,
  ShowdownOutcomeType,
  ShowdownResult,
} from './types';

/**
 * HIT, STAY 덱 구성 상수 (총 28장)
 * 밸런스 조정 시 이 배열의 value / count만 수정하면 전체 게임에 자동 반영됩니다.
 */
export const DECK_CONFIG: ReadonlyArray<{ value: number; count: number }> = [
  { value: 0, count: 4 },
  { value: 1, count: 6 },
  { value: 2, count: 6 },
  { value: 3, count: 5 },
  { value: 4, count: 4 },
  { value: 5, count: 3 },
];

export const STARTING_CHIPS = 30;
export const TOTAL_ROUNDS = 5;
export const ANTE_AMOUNT = 1;
export const MAX_RAISE_STEP = 5;
export const TARGET_MIN = 5;
export const TARGET_MAX = 12;

export function createShuffledDeck(
  rng: () => number = Math.random
): DeckCard[] {
  const cards: DeckCard[] = [];
  let seq = 0;
  for (const entry of DECK_CONFIG) {
    for (let i = 0; i < entry.count; i += 1) {
      seq += 1;
      cards.push({
        id: `c-${entry.value}-${seq}`,
        value: entry.value,
        faceUp: false,
      });
    }
  }

  // Fisher-Yates shuffle
  for (let i = cards.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = cards[i];
    cards[i] = cards[j];
    cards[j] = tmp;
  }

  return cards;
}

export function rollTargetNumber(rng: () => number = Math.random): number {
  const span = TARGET_MAX - TARGET_MIN + 1; // 8 faces (5..12)
  return TARGET_MIN + Math.floor(rng() * span);
}

export function getFirstMoverForRound(round: number): PlayerId {
  return round % 2 === 1 ? 'player1' : 'player2';
}

export function getSecondMoverForRound(round: number): PlayerId {
  return round % 2 === 1 ? 'player2' : 'player1';
}

export function dealInitialHands(deck: DeckCard[]): {
  p1Hand: DeckCard[];
  p2Hand: DeckCard[];
  remainingDeck: DeckCard[];
} {
  if (deck.length < 6) {
    throw new Error('초기 배분에 필요한 카드가 부족합니다.');
  }

  const p1Hand: DeckCard[] = [
    { ...deck[0], faceUp: true },
    { ...deck[1], faceUp: false },
    { ...deck[2], faceUp: false },
  ];
  const p2Hand: DeckCard[] = [
    { ...deck[3], faceUp: true },
    { ...deck[4], faceUp: false },
    { ...deck[5], faceUp: false },
  ];

  return {
    p1Hand,
    p2Hand,
    remainingDeck: deck.slice(6),
  };
}

export function evaluateHand(
  hand: readonly DeckCard[],
  target: number
): PlayerHandSummary {
  const sum = hand.reduce((acc, card) => acc + card.value, 0);
  const margin = target - sum;
  return {
    sum,
    cardCount: hand.length,
    isBust: sum > target,
    margin,
  };
}

export function getCallAmount(
  actorId: PlayerId,
  streetBets: Record<PlayerId, number>,
  chips: Record<PlayerId, number>
): number {
  const oppId: PlayerId = actorId === 'player1' ? 'player2' : 'player1';
  const diff = Math.max(0, streetBets[oppId] - streetBets[actorId]);
  return Math.min(diff, chips[actorId]);
}

export function getMaxRaiseAmount(
  actorId: PlayerId,
  streetBets: Record<PlayerId, number>,
  chips: Record<PlayerId, number>
): number {
  const oppId: PlayerId = actorId === 'player1' ? 'player2' : 'player1';
  const rawDiff = Math.max(0, streetBets[oppId] - streetBets[actorId]);
  const actorAfterCall = chips[actorId] - rawDiff;
  if (actorAfterCall <= 0 || chips[oppId] <= 0) {
    return 0;
  }
  return Math.min(MAX_RAISE_STEP, actorAfterCall, chips[oppId]);
}

export function isBettingStreetComplete(
  streetBets: Record<PlayerId, number>,
  acted: Record<PlayerId, boolean>,
  chips: Record<PlayerId, number>
): boolean {
  if (!acted.player1 || !acted.player2) {
    return false;
  }
  if (streetBets.player1 === streetBets.player2) {
    return true;
  }
  // If one side called all-in with fewer chips, the street also concludes
  return chips.player1 === 0 || chips.player2 === 0;
}

export function judgeShowdown(
  p1Hand: readonly DeckCard[],
  p2Hand: readonly DeckCard[],
  target: number,
  pot: number,
  firstMover: PlayerId,
  isPotentialFinalRound: boolean
): ShowdownResult {
  const p1Summary = evaluateHand(p1Hand, target);
  const p2Summary = evaluateHand(p2Hand, target);

  let winnerId: PlayerId | null = null;
  let reasonType: ShowdownOutcomeType;
  let reasonLabel: string;

  if (p1Summary.isBust && p2Summary.isBust) {
    winnerId = null;
    reasonType = 'both-bust-split';
    reasonLabel = '양측 모두 버스트 — 팟 반분';
  } else if (!p1Summary.isBust && p2Summary.isBust) {
    winnerId = 'player1';
    reasonType = 'opponent-bust';
    reasonLabel = '상대 버스트로 승리';
  } else if (p1Summary.isBust && !p2Summary.isBust) {
    winnerId = 'player2';
    reasonType = 'opponent-bust';
    reasonLabel = '상대 버스트로 승리';
  } else if (p1Summary.sum > p2Summary.sum) {
    winnerId = 'player1';
    reasonType = 'closer-to-target';
    reasonLabel = `한계 숫자(${target})에 더 근접하여 승리`;
  } else if (p2Summary.sum > p1Summary.sum) {
    winnerId = 'player2';
    reasonType = 'closer-to-target';
    reasonLabel = `한계 숫자(${target})에 더 근접하여 승리`;
  } else if (p1Summary.cardCount > p2Summary.cardCount) {
    winnerId = 'player1';
    reasonType = 'more-cards';
    reasonLabel = `동일 합계(${p1Summary.sum}) · 보유 카드 장수 우세 (${p1Summary.cardCount}장 vs ${p2Summary.cardCount}장)`;
  } else if (p2Summary.cardCount > p1Summary.cardCount) {
    winnerId = 'player2';
    reasonType = 'more-cards';
    reasonLabel = `동일 합계(${p2Summary.sum}) · 보유 카드 장수 우세 (${p2Summary.cardCount}장 vs ${p1Summary.cardCount}장)`;
  } else {
    winnerId = null;
    reasonType = 'exact-tie-split';
    reasonLabel = `합계(${p1Summary.sum}) 및 카드 장수(${p1Summary.cardCount}장) 모두 동일 — 팟 반분`;
  }

  if (winnerId === 'player1') {
    return {
      winnerId,
      reasonType,
      reasonLabel,
      p1Summary,
      p2Summary,
      p1Award: pot,
      p2Award: 0,
      carryOverNextRound: 0,
      oddReturnedToFirstMover: false,
    };
  }

  if (winnerId === 'player2') {
    return {
      winnerId,
      reasonType,
      reasonLabel,
      p1Summary,
      p2Summary,
      p1Award: 0,
      p2Award: pot,
      carryOverNextRound: 0,
      oddReturnedToFirstMover: false,
    };
  }

  // Split pot handling
  const half = Math.floor(pot / 2);
  const remainder = pot % 2;

  if (remainder === 1 && isPotentialFinalRound) {
    return {
      winnerId: null,
      reasonType,
      reasonLabel,
      p1Summary,
      p2Summary,
      p1Award: half + (firstMover === 'player1' ? 1 : 0),
      p2Award: half + (firstMover === 'player2' ? 1 : 0),
      carryOverNextRound: 0,
      oddReturnedToFirstMover: true,
    };
  }

  return {
    winnerId: null,
    reasonType,
    reasonLabel,
    p1Summary,
    p2Summary,
    p1Award: half,
    p2Award: half,
    carryOverNextRound: remainder,
    oddReturnedToFirstMover: false,
  };
}
