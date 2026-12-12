import type { PlayerId } from '../types';

export type TubeColorKey = 'black' | 'darkGray' | 'lightGray' | 'white';

export interface TubeSlotSpec {
  index: number;
  colorKey: TubeColorKey;
  hex: string;
  label: string;
  isLightSurface: boolean;
}

export type TubeArrangement = (number | null)[];

export interface ArrangementValidation {
  isComplete: boolean;
  sum: number;
  maxSum: number;
  isAscendingValid: boolean;
  ascendingViolationIndices: number[];
  isSumValid: boolean;
  isDuplicateValid: boolean;
  overusedDigits: number[];
  digitCounts: Record<number, number>;
  isValid: boolean;
}

export interface SubmittedTube {
  playerId: PlayerId;
  slotIndex: number;
  colorKey: TubeColorKey;
  colorHex: string;
  colorLabel: string;
  value: number;
}

export interface RoundRecord {
  round: number;
  firstMover: PlayerId;
  player1: SubmittedTube;
  player2: SubmittedTube;
  winnerId: PlayerId | null;
}

export type GradationPhase =
  | 'setup-p1'
  | 'setup-p2'
  | 'turn-first'
  | 'turn-second'
  | 'round-reveal'
  | 'tie-decision'
  | 'sudden-death-hide'
  | 'sudden-death-guess'
  | 'sudden-death-reveal'
  | 'finished';
