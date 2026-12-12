import type { ComponentType } from 'react';

export type PlayerId = 'player1' | 'player2';

export type GameId =
  | 'gradation'
  | 'hit-stay'
  | 'formula-light'
  | 'wall-baduk'
  | 'card-janggi'
  | 'point-omok';

export interface PlayerProfile {
  id: PlayerId;
  name: string;
  pieces: number;
  color: string;
}

export type PlayersMap = Record<PlayerId, PlayerProfile>;

export interface GameRuleSection {
  heading: string;
  items: string[];
}

export interface GameRules {
  summary: string;
  setup: string;
  sections: GameRuleSection[];
  winCondition: string;
}

export interface MatchOutcome {
  winnerId: PlayerId;
  loserId: PlayerId;
  reason?: string;
  scoreSummary?: string;
}

export interface SoundEffects {
  audioReady?: boolean;
  lockAction: () => void;
  heartbeatTick: (seconds:number) => void;
  dramaticReveal: () => void;
  isMuted: boolean;
  toggleMute: () => void;
  playClick: () => void;
  playTimer: () => void;
  playWin: () => void;
  playLose: () => void;
  playCurtain: () => void;
  playPiece: () => void;
  /** Upgraded synthesized SFX (Web Audio API, no external files) */
  click: () => void;
  cardFlip: () => void;
  countdownTick: (remainingSeconds?: number) => void;
  reveal: () => void;
  roundWin: () => void;
  gameVictory: () => void;
}

export interface GameModuleProps {
  inFinals?: boolean;
  game: GameDefinition;
  players: PlayersMap;
  sound: SoundEffects;
  onGameEnd: (outcome: MatchOutcome) => void;
  onRequestCurtain: (nextPlayerId: PlayerId, note?: string, onConfirmed?: () => void) => void;
}

export interface GameDefinition {
  id: GameId;
  order: number;
  title: string;
  englishTitle: string;
  category: string;
  duration: string;
  tagline: string;
  implemented: boolean;
  hiddenInfo: boolean;
  rules: GameRules;
  component: ComponentType<GameModuleProps>;
}

export interface TournamentMatchRecord {
  gameId: GameId;
  winnerId: PlayerId;
  reason?: string;
}

export interface TournamentState {
  active: boolean;
  selectedGames: GameId[];
  currentRoundIndex: number;
  wins: Record<PlayerId, number>;
  history: TournamentMatchRecord[];
  championId: PlayerId | null;
}

export interface GameResultSnapshot {
  gameId: GameId;
  gameTitle: string;
  winnerId: PlayerId;
  loserId: PlayerId;
  piecesAwarded: number;
  tournamentBonusPieces: number;
  isTournamentMatch: boolean;
  isTournamentFinished: boolean;
  tournamentRoundNumber?: number;
  tournamentWins?: Record<PlayerId, number>;
  reason?: string;
  scoreSummary?: string;
}
