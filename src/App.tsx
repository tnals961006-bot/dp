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
import { initialRoomEntry } from './multiplayer/roomSession';
import { getGameById } from './games/registry';
import type {
  GameId,
  GameResultSnapshot,
  MatchOutcome,
  PlayerId,
  PlayersMap,
  TournamentState,
} from './games/types';
import {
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

  const [entry] = useState(initialRoomEntry);
  const [connectionMode, setConnectionMode] =
    useState<ConnectionMode>(entry.saved || entry.qr ? 'multiplayer' : 'local');
  const [initialQrJoin, setInitialQrJoin] = useState(entry.qr);
  const qrHandledRef = useRef<boolean>(false);

  const roomSync = useRoomSync(entry.saved);
  // In 3-device multiplayer, play synthesized audio ONLY on DISPLAY (phones stay silent)
  const sound = useSound({
    enabled: roomSync.role !== 'p1' && roomSync.role !== 'p2',
  });

  // TV의 공용 QR로 입장할 때는 실제 자리 배정 후 해당 이름을 사용한다.
  useEffect(() => {
    if (qrHandledRef.current || typeof window === 'undefined') return;
    const parsed = initialQrJoin;
    if (!parsed) return;
    qrHandledRef.current = true;

    void roomSync.joinRoomAsPlayer(parsed.roomCode, {
      role: 'auto',
      preferred: parsed.role,
      names: { p1: players.player1.name, p2: players.player2.name },
    }).then((joined) => {
      if (joined) setInitialQrJoin(null);
    });
  }, [initialQrJoin, players.player1.name, players.player2.name, roomSync]);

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
      sound.dramaticReveal();
      const nextTournament = createTournament(selectedGames);
      setTournament(nextTournament);
      setFinalsModalOpen(false);
      setResultSnapshot(null);
      setRuleModalOpen(false);
      setActiveGameId(nextTournament.selectedGames[0]);
      setGameInstanceKey((k) => k + 1);
    },
    [ensureSanitizedNames, sound]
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

  const settledKey = useRef<number | null>(null);
  const handleGameEnd = useCallback(
    (outcome: MatchOutcome) => {
      if (!activeGameId || settledKey.current === gameInstanceKey) return;
      settledKey.current = gameInstanceKey;
      const activeGame = getGameById(activeGameId);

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
    [activeGameId, gameInstanceKey, setPlayers, sound, tournament]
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

  useEffect(() => {
    if (connectionMode === 'local') window.scrollTo(0, 0);
  }, [activeGameId, gameInstanceKey, connectionMode]);

  const activeGame = activeGameId ? getGameById(activeGameId) : null;

  return (
    <>
      {activeGame ? (
        <div inert={curtain.visible || ruleModalOpen || !!resultSnapshot}>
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
        </div>
      ) : (
        <Lobby
          players={players}
          sound={sound}
          connectionMode={connectionMode}
          onChangeConnectionMode={setConnectionMode}
          roomSync={roomSync}
          initialQrJoin={initialQrJoin}
          onUpdateNickname={handleUpdateNickname}
          onResetPieces={handleResetPieces}
          onSelectGame={handleSelectGame}
          onOpenFinalsSetup={() => setFinalsModalOpen(true)}
        />
      )}

      {finalsModalOpen && <FinalsSetupModal
        players={players}
        sound={sound}
        onClose={() => setFinalsModalOpen(false)}
        onStartTournament={handleStartTournament}
      />}

      <RuleModal
        open={ruleModalOpen}
        inFinals={!!tournament}
        game={activeGame}
        onClose={() => {
          sound.playClick();
          setRuleModalOpen(false);
        }}
      />

      <GameResultModal
        result={resultSnapshot}
        tournament={tournament}
        players={players}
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
