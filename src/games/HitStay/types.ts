import type { PlayerId } from '../types';

export interface DeckCard {
  id: string;
  value: number;
  faceUp: boolean;
}

export type HitStayPhase =
  | 'dice-roll'
  | 'betting-1'
  | 'hit-stay'
  | 'betting-2'
  | 'showdown'
  | 'fold-result'
  | 'tie-decision'
  | 'finished';

export type ShowdownOutcomeType =
  | 'closer-to-target'
  | 'opponent-bust'
  | 'more-cards'
  | 'both-bust-split'
  | 'exact-tie-split';

export interface PlayerHandSummary {
  sum: number;
  cardCount: number;
  isBust: boolean;
  margin: number; // target - sum (negative if bust)
}

export interface ShowdownResult {
  winnerId: PlayerId | null;
  reasonType: ShowdownOutcomeType;
  reasonLabel: string;
  p1Summary: PlayerHandSummary;
  p2Summary: PlayerHandSummary;
  p1Award: number;
  p2Award: number;
  carryOverNextRound: number;
  oddReturnedToFirstMover: boolean;
}

export interface RoundLogEntry {
  round: number;
  target: number;
  pot: number;
  winnerId: PlayerId | null;
  summary: string;
}
