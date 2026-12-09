import type { GameId, PlayerId } from '../games/types';

export interface MatchHistoryEntry {
  id: string;
  gameId: GameId;
  winnerId: PlayerId;
  /** 기록 당시 닉네임 (닉네임을 바꿔도 과거 기록은 그대로) */
  winnerName: string;
  scoreSummary?: string;
  isFinals: boolean;
  playedAt: number;
}

export const MATCH_HISTORY_LIMIT = 50;

export function appendMatchHistory(
  history: readonly MatchHistoryEntry[],
  entry: Omit<MatchHistoryEntry, 'id'>
): MatchHistoryEntry[] {
  const id = `${entry.playedAt}-${Math.random().toString(36).slice(2, 7)}`;
  return [{ ...entry, id }, ...history].slice(0, MATCH_HISTORY_LIMIT);
}

export interface HistorySummary {
  wins: Record<PlayerId, number>;
  byGame: Partial<Record<GameId, Record<PlayerId, number>>>;
  streak: { playerId: PlayerId; count: number } | null;
}

export function summarizeHistory(history: readonly MatchHistoryEntry[]): HistorySummary {
  const wins: Record<PlayerId, number> = { player1: 0, player2: 0 };
  const byGame: HistorySummary['byGame'] = {};
  for (const h of history) {
    wins[h.winnerId] += 1;
    const rec = byGame[h.gameId] ?? { player1: 0, player2: 0 };
    rec[h.winnerId] += 1;
    byGame[h.gameId] = rec;
  }
  let streak: HistorySummary['streak'] = null;
  if (history.length > 0) {
    const first = history[0].winnerId;
    let count = 0;
    for (const h of history) {
      if (h.winnerId !== first) break;
      count += 1;
    }
    streak = { playerId: first, count };
  }
  return { wins, byGame, streak };
}
