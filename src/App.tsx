import { useCallback, useEffect, useRef, useState } from 'react';
import { Lobby } from './components/Lobby';
import { GameShell } from './components/GameShell';
import { FinalsSetupModal } from './components/FinalsSetupModal';
import { PrivacyCurtain } from './components/common/PrivacyCurtain';
import { RuleModal } from './components/common/RuleModal';
import { GameResultModal } from './components/common/GameResultModal';
import { useLocalStorage } from './hooks/useLocalStorage';
import { useSound } from './hooks/useSound';
import { useRoomSync } from './hooks/useRoomSync';
import type { ConnectionMode } from './multiplayer/types';
import {
  parseRoomJoinQuery,
  type ParsedRoomJoinQuery,
} from './utils/qrJoin';
import { getGameById } from './games/registry';
import { appendMatchHistory, type MatchHistoryEntry } from './utils/matchHistory';
import type {
  GameId,
  GameResultSnapshot,
  MatchOutcome,
  PlayerId,
  PlayersMap,
  TournamentState,
} from './games/types';
import {
  DEFAULT_PENALTY,
  DEFAULT_PLAYERS,
  MATCH_WIN_PIECES,
  advanceTournamentRound,
  awardPieces,
  createTournament,
  recordTournamentMatchResult,
  resetAllPieces,
  sanitizeNickname,
} from './utils/tournament';

interface CurtainState {
  visible: boolean;
  playerId: PlayerId;
  note?: string;
  onConfirmed?: () => void;
}

export default function App() {
  const [players, setPlayers] = useLocalStorage<PlayersMap>(
    'hdp_players',
    DEFAULT_PLAYERS
  );
  const [penalty, setPenalty] = useLocalStorage<string>(
    'hdp_prison_penalty',
    DEFAULT_PENALTY
  );

  const [matchHistory, setMatchHistory] = useLocalStorage<MatchHistoryEntry[]>(
    'hdp_match_history',
    []
  );

  const [activeGameId, setActiveGameId] = useState<GameId | null>(null);
  const [gameInstanceKey, setGameInstanceKey] = useState<number>(0);
  const [tournament, setTournament] = useState<TournamentState | null>(null);
  const [finalsModalOpen, setFinalsModalOpen] = useState<boolean>(false);
  const [ruleModalOpen, setRuleModalOpen] = useState<boolean>(false);
  const [resultSnapshot, setResultSnapshot] =
    useState<GameResultSnapshot | null>(null);
  const [curtain, setCurtain] = useState<CurtainState>({
    visible: false,
    playerId: 'player1',
  });

  const [connectionMode, setConnectionMode] =
    useState<ConnectionMode>('local');
  const [initialQrJoin, setInitialQrJoin] =
    useState<ParsedRoomJoinQuery | null>(null);
  const qrHandledRef = useRef<boolean>(false);

  const roomSync = useRoomSync();
  // In 3-device multiplayer, play synthesized audio ONLY on DISPLAY (phones stay silent)
  const sound = useSound({
    enabled: roomSync.role !== 'p1' && roomSync.role !== 'p2',
  });

  // Detect StandbyME QR auto-join query (?room=XXXX&role=p1|p2) on initial load
  useEffect(() => {
    if (qrHandledRef.current || typeof window === 'undefined') return;
    const parsed = parseRoomJoinQuery(window.location.search);
    if (!parsed) return;
    qrHandledRef.current = true;

    setInitialQrJoin(parsed);
    setConnectionMode('multiplayer');

    const defaultName =
      parsed.role === 'p1' ? players.player1.name : players.player2.name;
    void roomSync.joinRoomAsPlayer(parsed.roomCode, parsed.role, defaultName);

    // Clean address bar query cleanly after capturing room & role
    try {
      window.history.replaceState({}, '', window.location.pathname);
    } catch {
      // Ignore history API restrictions in sandboxed iframes
    }
  }, [players.player1.name, players.player2.name, roomSync]);

  // Auto-open multiplayer view when an active room session recovers after refresh
  useEffect(() => {
    if (roomSync.roomCode && roomSync.role) {
      setConnectionMode('multiplayer');
    }
  }, [roomSync.role, roomSync.roomCode]);

  useEffect(() => {
    document.body.dataset.state = resultSnapshot
      ? 'gameover'
      : activeGameId
        ? 'playing'
        : 'lobby';
  }, [activeGameId, resultSnapshot]);

  const handleUpdateNickname = useCallback(
    (playerId: PlayerId, rawName: string) => {
      setPlayers((prev) => ({
        ...prev,
        [playerId]: {
          ...prev[playerId],
          name: rawName,
        },
      }));
    },
    [setPlayers]
  );

  const ensureSanitizedNames = useCallback(() => {
    setPlayers((prev) => ({
      player1: {
        ...prev.player1,
        name: sanitizeNickname(prev.player1.name, 'player1'),
      },
      player2: {
        ...prev.player2,
        name: sanitizeNickname(prev.player2.name, 'player2'),
      },
    }));
  }, [setPlayers]);

  const handleResetPieces = useCallback(() => {
    setPlayers((prev) => resetAllPieces(prev));
  }, [setPlayers]);

  const handleSelectGame = useCallback(
    (gameId: GameId) => {
      ensureSanitizedNames();
      setTournament(null);
      setResultSnapshot(null);
      setRuleModalOpen(false);
      setActiveGameId(gameId);
      setGameInstanceKey((k) => k + 1);
    },
    [ensureSanitizedNames]
  );

  const handleStartTournament = useCallback(
    (selectedGames: GameId[]) => {
      ensureSanitizedNames();
      const nextTournament = createTournament(selectedGames);
      setTournament(nextTournament);
      setFinalsModalOpen(false);
      setResultSnapshot(null);
      setRuleModalOpen(false);
      setActiveGameId(nextTournament.selectedGames[0]);
      setGameInstanceKey((k) => k + 1);
    },
    [ensureSanitizedNames]
  );

  const handleRequestCurtain = useCallback(
    (nextPlayerId: PlayerId, note?: string, onConfirmed?: () => void) => {
      setCurtain({
        visible: true,
        playerId: nextPlayerId,
        note,
        onConfirmed,
      });
    },
    []
  );

  const handleConfirmCurtain = useCallback(() => {
    sound.playClick();
    const callback = curtain.onConfirmed;
    setCurtain((prev) => ({ ...prev, visible: false, onConfirmed: undefined }));
    if (callback) {
      callback();
    }
  }, [curtain.onConfirmed, sound]);

  const handleGameEnd = useCallback(
    (outcome: MatchOutcome) => {
      if (!activeGameId) return;
      const activeGame = getGameById(activeGameId);

      setMatchHistory((prev) =>
        appendMatchHistory(Array.isArray(prev) ? prev : [], {
          gameId: activeGame.id,
          winnerId: outcome.winnerId,
          winnerName: players[outcome.winnerId].name,
          scoreSummary: outcome.scoreSummary,
          isFinals: Boolean(tournament?.active),
          playedAt: Date.now(),
        })
      );

      if (tournament?.active) {
        const step = recordTournamentMatchResult(tournament, outcome);
        setTournament(step.nextTournament);
        setPlayers((prev) =>
          awardPieces(prev, outcome.winnerId, step.totalAwarded)
        );

        if (step.isSeriesOver) {
          sound.gameVictory();
        } else {
          sound.roundWin();
        }
        if (step.totalAwarded > 0) {
          sound.playPiece();
        }

        setResultSnapshot({
          gameId: activeGame.id,
          gameTitle: activeGame.title,
          winnerId: outcome.winnerId,
          loserId: outcome.loserId,
          piecesAwarded: step.matchPieces,
          tournamentBonusPieces: step.bonusPieces,
          isTournamentMatch: true,
          isTournamentFinished: step.isSeriesOver,
          tournamentRoundNumber: tournament.currentRoundIndex + 1,
          tournamentWins: step.nextTournament.wins,
          reason: outcome.reason,
          scoreSummary: outcome.scoreSummary,
        });
        return;
      }

      setPlayers((prev) =>
        awardPieces(prev, outcome.winnerId, MATCH_WIN_PIECES)
      );
      sound.gameVictory();
      sound.playPiece();

      setResultSnapshot({
        gameId: activeGame.id,
        gameTitle: activeGame.title,
        winnerId: outcome.winnerId,
        loserId: outcome.loserId,
        piecesAwarded: MATCH_WIN_PIECES,
        tournamentBonusPieces: 0,
        isTournamentMatch: false,
        isTournamentFinished: false,
        reason: outcome.reason,
        scoreSummary: outcome.scoreSummary,
      });
    },
    [activeGameId, players, setMatchHistory, setPlayers, sound, tournament]
  );

  const handleNextTournamentRound = useCallback(() => {
    sound.playClick();
    if (!tournament) return;
    const advanced = advanceTournamentRound(tournament);
    setTournament(advanced);
    setResultSnapshot(null);
    setActiveGameId(advanced.selectedGames[advanced.currentRoundIndex]);
    setGameInstanceKey((k) => k + 1);
  }, [sound, tournament]);

  const handlePlayAgain = useCallback(() => {
    sound.playClick();
    setResultSnapshot(null);
    setGameInstanceKey((k) => k + 1);
  }, [sound]);

  const handleReturnLobby = useCallback(() => {
    sound.playClick();
    setResultSnapshot(null);
    setRuleModalOpen(false);
    setCurtain((prev) => ({ ...prev, visible: false, onConfirmed: undefined }));
    setTournament(null);
    setActiveGameId(null);
  }, [sound]);

  const activeGame = activeGameId ? getGameById(activeGameId) : null;

  return (
    <>
      {activeGame ? (
        <GameShell
          game={activeGame}
          gameInstanceKey={gameInstanceKey}
          players={players}
          sound={sound}
          tournament={tournament}
          onOpenRules={() => setRuleModalOpen(true)}
          onExitLobby={handleReturnLobby}
          onGameEnd={handleGameEnd}
          onRequestCurtain={handleRequestCurtain}
        />
      ) : (
        <Lobby
          players={players}
          penalty={penalty}
          sound={sound}
          connectionMode={connectionMode}
          onChangeConnectionMode={setConnectionMode}
          roomSync={roomSync}
          initialQrJoin={initialQrJoin}
          onUpdateNickname={handleUpdateNickname}
          onResetPieces={handleResetPieces}
          onUpdatePenalty={setPenalty}
          onSelectGame={handleSelectGame}
          onOpenFinalsSetup={() => setFinalsModalOpen(true)}
          matchHistory={matchHistory}
          onClearHistory={() => setMatchHistory([])}
        />
      )}

      <FinalsSetupModal
        open={finalsModalOpen}
        sound={sound}
        onClose={() => setFinalsModalOpen(false)}
        onStartTournament={handleStartTournament}
      />

      <RuleModal
        open={ruleModalOpen}
        game={activeGame}
        onClose={() => {
          sound.playClick();
          setRuleModalOpen(false);
        }}
      />

      <GameResultModal
        result={resultSnapshot}
        players={players}
        penalty={penalty}
        onPlayAgain={handlePlayAgain}
        onNextTournamentRound={handleNextTournamentRound}
        onReturnLobby={handleReturnLobby}
      />

      <PrivacyCurtain
        visible={curtain.visible}
        player={players[curtain.playerId]}
        note={curtain.note}
        onConfirm={handleConfirmCurtain}
      />
    </>
  );
}
