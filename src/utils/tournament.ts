import type {
  GameId,
  MatchOutcome,
  PlayerId,
  PlayersMap,
  TournamentState,
} from '../games/types';

export const PLAYER_COLORS: Record<PlayerId, string> = {
  player1: '#D4AF37',
  player2: '#38BDF8',
};

export const DEFAULT_PLAYERS: PlayersMap = {
  player1: {
    id: 'player1',
    name: '플레이어 1',
    pieces: 0,
    color: PLAYER_COLORS.player1,
  },
  player2: {
    id: 'player2',
    name: '플레이어 2',
    pieces: 0,
    color: PLAYER_COLORS.player2,
  },
};

export const DEFAULT_PENALTY = '설거지 담당';

export const PENALTY_PRESETS: readonly string[] = [
  '설거지 담당',
  '야식 쏘기',
  '커피 한 잔 사기',
  '어깨 안마 10분',
];

export const MATCH_WIN_PIECES = 1;
export const TOURNAMENT_BONUS_PIECES = 3;
export const TOURNAMENT_GAME_COUNT = 3;
export const TOURNAMENT_WINS_NEEDED = 2;

export function getOpponentId(playerId: PlayerId): PlayerId {
  return playerId === 'player1' ? 'player2' : 'player1';
}

export function sanitizeNickname(raw: string, playerId: PlayerId): string {
  const trimmed = raw.trim().slice(0, 12);
  if (trimmed.length === 0) {
    return DEFAULT_PLAYERS[playerId].name;
  }
  return trimmed;
}

export function sanitizePenalty(raw: string): string {
  return raw.trim().slice(0, 40);
}

export function awardPieces(
  players: PlayersMap,
  winnerId: PlayerId,
  amount: number
): PlayersMap {
  if (amount <= 0) {
    return players;
  }
  return {
    ...players,
    [winnerId]: {
      ...players[winnerId],
      pieces: players[winnerId].pieces + amount,
    },
  };
}

export function resetAllPieces(players: PlayersMap): PlayersMap {
  return {
    player1: { ...players.player1, pieces: 0 },
    player2: { ...players.player2, pieces: 0 },
  };
}

export function toggleTournamentSelection(
  currentSelection: GameId[],
  gameId: GameId
): GameId[] {
  const existingIndex = currentSelection.indexOf(gameId);
  if (existingIndex !== -1) {
    return currentSelection.filter((id) => id !== gameId);
  }
  if (currentSelection.length >= TOURNAMENT_GAME_COUNT) {
    return currentSelection;
  }
  return [...currentSelection, gameId];
}

export function createTournament(selectedGames: GameId[]): TournamentState {
  if (selectedGames.length !== TOURNAMENT_GAME_COUNT) {
    throw new Error(`결승전은 정확히 ${TOURNAMENT_GAME_COUNT}개의 게임을 선택해야 합니다.`);
  }
  return {
    active: true,
    selectedGames: [...selectedGames],
    currentRoundIndex: 0,
    wins: { player1: 0, player2: 0 },
    history: [],
    championId: null,
  };
}

export interface TournamentStepResult {
  nextTournament: TournamentState;
  matchPieces: number;
  bonusPieces: number;
  totalAwarded: number;
  isSeriesOver: boolean;
}

export function recordTournamentMatchResult(
  tournament: TournamentState,
  outcome: MatchOutcome
): TournamentStepResult {
  if (!tournament.active || tournament.championId !== null) {
    return {
      nextTournament: tournament,
      matchPieces: 0,
      bonusPieces: 0,
      totalAwarded: 0,
      isSeriesOver: true,
    };
  }

  const currentGameId = tournament.selectedGames[tournament.currentRoundIndex];
  const updatedWins: Record<PlayerId, number> = {
    ...tournament.wins,
    [outcome.winnerId]: tournament.wins[outcome.winnerId] + 1,
  };

  const hasClinched = updatedWins[outcome.winnerId] >= TOURNAMENT_WINS_NEEDED;
  const isFinalScheduledRound =
    tournament.currentRoundIndex >= tournament.selectedGames.length - 1;
  const isSeriesOver = hasClinched || isFinalScheduledRound;

  const championId: PlayerId | null = isSeriesOver ? outcome.winnerId : null;
  const matchPieces = MATCH_WIN_PIECES;
  const bonusPieces = championId !== null ? TOURNAMENT_BONUS_PIECES : 0;

  const nextTournament: TournamentState = {
    ...tournament,
    wins: updatedWins,
    history: [
      ...tournament.history,
      {
        gameId: currentGameId,
        winnerId: outcome.winnerId,
        reason: outcome.reason,
      },
    ],
    championId,
  };

  return {
    nextTournament,
    matchPieces,
    bonusPieces,
    totalAwarded: matchPieces + bonusPieces,
    isSeriesOver,
  };
}

export function advanceTournamentRound(tournament: TournamentState): TournamentState {
  if (!tournament.active || tournament.championId !== null) {
    return tournament;
  }
  const nextIndex = Math.min(
    tournament.currentRoundIndex + 1,
    tournament.selectedGames.length - 1
  );
  return {
    ...tournament,
    currentRoundIndex: nextIndex,
  };
}
