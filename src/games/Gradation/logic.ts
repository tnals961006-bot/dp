import type { PlayerId } from '../types';
import type {
  ArrangementValidation,
  TubeArrangement,
  TubeSlotSpec,
} from './types';

export const TOTAL_TUBES = 7;
export const TOTAL_ROUNDS = 7;
export const MAX_TOTAL_SUM = 30;
export const MAX_DUPLICATE_COUNT = 2;
export const DIGITS: readonly number[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

// 이전 버전에서 저장한 화면에는 색상 대신 slot만 있을 수 있다.
export function publicTubeSpec(pick: { colorKey?: string; slot?: number }): TubeSlotSpec {
  return TUBE_SPECS.find((spec) => spec.colorKey === pick.colorKey) ?? TUBE_SPECS[pick.slot ?? 0];
}

export const TUBE_SPECS: readonly TubeSlotSpec[] = [
  {
    index: 0,
    colorKey: 'black',
    hex: '#111318',
    label: '검정',
    isLightSurface: false,
  },
  {
    index: 1,
    colorKey: 'darkGray',
    hex: '#4B5563',
    label: '진회색',
    isLightSurface: false,
  },
  {
    index: 2,
    colorKey: 'lightGray',
    hex: '#9CA3AF',
    label: '연회색',
    isLightSurface: true,
  },
  {
    index: 3,
    colorKey: 'white',
    hex: '#F3F4F6',
    label: '흰색',
    isLightSurface: true,
  },
  {
    index: 4,
    colorKey: 'lightGray',
    hex: '#9CA3AF',
    label: '연회색',
    isLightSurface: true,
  },
  {
    index: 5,
    colorKey: 'darkGray',
    hex: '#4B5563',
    label: '진회색',
    isLightSurface: false,
  },
  {
    index: 6,
    colorKey: 'black',
    hex: '#111318',
    label: '검정',
    isLightSurface: false,
  },
];

export function createEmptyArrangement(): TubeArrangement {
  return Array.from({ length: TOTAL_TUBES }, () => null);
}

export function validateArrangement(
  arrangement: TubeArrangement
): ArrangementValidation {
  const digitCounts: Record<number, number> = {};
  for (const d of DIGITS) {
    digitCounts[d] = 0;
  }

  let sum = 0;
  let filledCount = 0;

  for (const val of arrangement) {
    if (val !== null) {
      filledCount += 1;
      sum += val;
      digitCounts[val] = (digitCounts[val] ?? 0) + 1;
    }
  }

  const overusedDigits = DIGITS.filter(
    (d) => digitCounts[d] > MAX_DUPLICATE_COUNT
  );

  // Check ascending constraint across all placed non-null values in left-to-right order
  const ascendingViolationSet = new Set<number>();
  let lastPlacedIndex = -1;
  let lastPlacedValue = -1;

  for (let i = 0; i < arrangement.length; i += 1) {
    const val = arrangement[i];
    if (val === null) continue;
    if (lastPlacedIndex !== -1 && val < lastPlacedValue) {
      ascendingViolationSet.add(lastPlacedIndex);
      ascendingViolationSet.add(i);
    }
    lastPlacedIndex = i;
    lastPlacedValue = val;
  }

  const ascendingViolationIndices = Array.from(ascendingViolationSet).sort(
    (a, b) => a - b
  );
  const isAscendingValid = ascendingViolationIndices.length === 0;
  const isSumValid = sum <= MAX_TOTAL_SUM;
  const isDuplicateValid = overusedDigits.length === 0;
  const isComplete = filledCount === TOTAL_TUBES;

  return {
    isComplete,
    sum,
    maxSum: MAX_TOTAL_SUM,
    isAscendingValid,
    ascendingViolationIndices,
    isSumValid,
    isDuplicateValid,
    overusedDigits,
    digitCounts,
    isValid:
      isComplete && isAscendingValid && isSumValid && isDuplicateValid,
  };
}

export function generateRandomArrangement(
  rng: () => number = Math.random
): number[] {
  // Construct a pool of 20 cubes (0..9 twice) and sample 7 valid ones with sum in [18..30]
  const fullDeck: number[] = [];
  for (const d of DIGITS) {
    fullDeck.push(d, d);
  }

  for (let attempt = 0; attempt < 200; attempt += 1) {
    const deck = [...fullDeck];
    const picked: number[] = [];
    for (let i = 0; i < TOTAL_TUBES; i += 1) {
      const idx = Math.floor(rng() * deck.length);
      picked.push(deck[idx]);
      deck.splice(idx, 1);
    }
    picked.sort((a, b) => a - b);
    const total = picked.reduce((acc, v) => acc + v, 0);
    if (total >= 20 && total <= MAX_TOTAL_SUM) {
      return picked;
    }
  }

  // Deterministic valid strategic fallback
  return [0, 1, 3, 4, 6, 8, 8];
}

export function getFirstMoverForRound(round: number): PlayerId {
  return round % 2 === 1 ? 'player1' : 'player2';
}

export function getSecondMoverForRound(round: number): PlayerId {
  return round % 2 === 1 ? 'player2' : 'player1';
}

export function judgeRound(
  p1Value: number,
  p2Value: number
): PlayerId | null {
  if (p1Value > p2Value) return 'player1';
  if (p2Value > p1Value) return 'player2';
  return null;
}

export function determineMatchWinner(
  scores: Record<PlayerId, number>
): PlayerId | null {
  if (scores.player1 > scores.player2) return 'player1';
  if (scores.player2 > scores.player1) return 'player2';
  return null;
}

/** 정규전에서 이미 공개한 두 검정 통으로 단 한 번만 심리전을 한다. */
export function blackTubeChoices(row: number[]): [number, number] {
  return [row[0], row[TOTAL_TUBES - 1]];
}

export function blackTubeWinner<T extends string>(
  hider: T, guesser: T, hidden: number, guess: number
): T {
  return hidden === guess ? guesser : hider;
}
