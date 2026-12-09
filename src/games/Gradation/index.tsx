import { useCallback, useState } from 'react';
import type { GameModuleProps, PlayerId } from '../types';
import { getOpponentId } from '../../utils/tournament';
import {
  TOTAL_ROUNDS,
  TUBE_SPECS,
  determineMatchWinner,
  getFirstMoverForRound,
  getSecondMoverForRound,
  judgeRound,
} from './logic';
import type { GradationPhase, RoundRecord, SubmittedTube } from './types';
import { SetupPhase } from './SetupPhase';
import { BattlePhase } from './BattlePhase';

export function GradationGame({
  players,
  sound,
  onGameEnd,
  onRequestCurtain,
}: GameModuleProps) {
  const [phase, setPhase] = useState<GradationPhase>('setup-p1');
  const [setupResetKey, setSetupResetKey] = useState<number>(0);
  const [arrangements, setArrangements] = useState<Record<PlayerId, number[]>>({
    player1: [],
    player2: [],
  });
  const [usedSlots, setUsedSlots] = useState<
    Record<PlayerId, Record<number, number>>
  >({
    player1: {},
    player2: {},
  });
  const [round, setRound] = useState<number>(1);
  const [scores, setScores] = useState<Record<PlayerId, number>>({
    player1: 0,
    player2: 0,
  });
  const [firstSubmission, setFirstSubmission] = useState<SubmittedTube | null>(
    null
  );
  const [secondSubmission, setSecondSubmission] =
    useState<SubmittedTube | null>(null);
  const [history, setHistory] = useState<RoundRecord[]>([]);

  // Sudden death tie-breaker state
  const [suddenDeathRound, setSuddenDeathRound] = useState<number>(1);
  const [suddenDeathP1Value, setSuddenDeathP1Value] = useState<number | null>(
    null
  );
  const [suddenDeathP2Value, setSuddenDeathP2Value] = useState<number | null>(
    null
  );

  const firstMover = getFirstMoverForRound(round);
  const secondMover = getSecondMoverForRound(round);

  const handleP1SetupComplete = useCallback(
    (nums: number[]) => {
      setArrangements((prev) => ({ ...prev, player1: nums }));
      sound.playCurtain();
      setPhase('setup-p2');
      onRequestCurtain(
        'player2',
        `${players.player2.name}의 비밀 숫자 배치 차례입니다.`
      );
    },
    [onRequestCurtain, players.player2.name, sound]
  );

  const handleP2SetupComplete = useCallback(
    (nums: number[]) => {
      setArrangements((prev) => ({ ...prev, player2: nums }));
      sound.playCurtain();
      setRound(1);
      setPhase('turn-first');
      onRequestCurtain(
        'player1',
        `1라운드 선공(${players.player1.name}) 차례입니다.`
      );
    },
    [onRequestCurtain, players.player1.name, sound]
  );

  const handleSubmitTube = useCallback(
    (playerId: PlayerId, slotIndex: number) => {
      const spec = TUBE_SPECS[slotIndex];
      const value = arrangements[playerId][slotIndex];
      const submission: SubmittedTube = {
        playerId,
        slotIndex,
        colorKey: spec.colorKey,
        colorHex: spec.hex,
        colorLabel: spec.label,
        value,
      };

      setUsedSlots((prev) => ({
        ...prev,
        [playerId]: {
          ...prev[playerId],
          [slotIndex]: round,
        },
      }));

      if (phase === 'turn-first') {
        setFirstSubmission(submission);
        setSecondSubmission(null);
        sound.playCurtain();
        setPhase('turn-second');
        onRequestCurtain(
          secondMover,
          `${round}라운드 후공(${players[secondMover].name}) 차례입니다. 선공의 통 색깔을 확인하고 대응하세요.`
        );
        return;
      }

      if (phase === 'turn-second' && firstSubmission) {
        setSecondSubmission(submission);
        const p1Sub =
          firstSubmission.playerId === 'player1' ? firstSubmission : submission;
        const p2Sub =
          firstSubmission.playerId === 'player2' ? firstSubmission : submission;

        const winnerId = judgeRound(p1Sub.value, p2Sub.value);

        if (winnerId) {
          sound.playPiece();
          setScores((prev) => ({
            ...prev,
            [winnerId]: prev[winnerId] + 1,
          }));
        } else {
          sound.playClick();
        }

        const record: RoundRecord = {
          round,
          firstMover,
          player1: p1Sub,
          player2: p2Sub,
          winnerId,
        };

        setHistory((prev) => [...prev, record]);
        setPhase('round-reveal');
      }
    },
    [
      arrangements,
      firstMover,
      firstSubmission,
      onRequestCurtain,
      phase,
      players,
      round,
      secondMover,
      sound,
    ]
  );

  const handleNextRound = useCallback(() => {
    if (round < TOTAL_ROUNDS) {
      const nextRound = round + 1;
      const nextFirst = getFirstMoverForRound(nextRound);
      setRound(nextRound);
      setFirstSubmission(null);
      setSecondSubmission(null);
      setPhase('turn-first');
      sound.playCurtain();
      onRequestCurtain(
        nextFirst,
        `${nextRound}라운드 선공(${players[nextFirst].name}) 차례입니다.`
      );
      return;
    }

    const winnerId = determineMatchWinner(scores);
    if (winnerId) {
      setPhase('finished');
      onGameEnd({
        winnerId,
        loserId: getOpponentId(winnerId),
        reason: `최종 점수 ${scores.player1} : ${scores.player2}`,
      });
    } else {
      sound.playTimer();
      setPhase('tie-decision');
    }
  }, [onGameEnd, onRequestCurtain, players, round, scores, sound]);

  const handleStartSuddenDeath = useCallback(() => {
    setSuddenDeathRound(1);
    setSuddenDeathP1Value(null);
    setSuddenDeathP2Value(null);
    setPhase('sudden-death-p1');
    sound.playCurtain();
    onRequestCurtain(
      'player1',
      `서든데스 1차전 — ${players.player1.name}의 비밀 숫자 선택`
    );
  }, [onRequestCurtain, players.player1.name, sound]);

  const handleSubmitSuddenDeath = useCallback(
    (playerId: PlayerId, value: number) => {
      if (playerId === 'player1') {
        setSuddenDeathP1Value(value);
        setPhase('sudden-death-p2');
        sound.playCurtain();
        onRequestCurtain(
          'player2',
          `서든데스 ${suddenDeathRound}차전 — ${players.player2.name}의 비밀 숫자 선택`
        );
        return;
      }

      setSuddenDeathP2Value(value);
      sound.playPiece();
      setPhase('sudden-death-reveal');
    },
    [onRequestCurtain, players.player2.name, sound, suddenDeathRound]
  );

  const handleContinueSuddenDeath = useCallback(() => {
    if (suddenDeathP1Value === null || suddenDeathP2Value === null) return;
    const sdWinner = judgeRound(suddenDeathP1Value, suddenDeathP2Value);
    if (sdWinner) {
      setPhase('finished');
      onGameEnd({
        winnerId: sdWinner,
        loserId: getOpponentId(sdWinner),
        reason: `서든데스 승리 (${suddenDeathP1Value} vs ${suddenDeathP2Value}, 정규 ${scores.player1}:${scores.player2})`,
      });
      return;
    }

    const nextSd = suddenDeathRound + 1;
    setSuddenDeathRound(nextSd);
    setSuddenDeathP1Value(null);
    setSuddenDeathP2Value(null);
    setPhase('sudden-death-p1');
    sound.playCurtain();
    onRequestCurtain(
      'player1',
      `서든데스 ${nextSd}차전 — ${players.player1.name}의 비밀 숫자 선택`
    );
  }, [
    onGameEnd,
    onRequestCurtain,
    players.player1.name,
    scores.player1,
    scores.player2,
    sound,
    suddenDeathP1Value,
    suddenDeathP2Value,
    suddenDeathRound,
  ]);

  const handleRematch = useCallback(() => {
    sound.playClick();
    setArrangements({ player1: [], player2: [] });
    setUsedSlots({ player1: {}, player2: {} });
    setRound(1);
    setScores({ player1: 0, player2: 0 });
    setFirstSubmission(null);
    setSecondSubmission(null);
    setHistory([]);
    setSuddenDeathRound(1);
    setSuddenDeathP1Value(null);
    setSuddenDeathP2Value(null);
    setSetupResetKey((k) => k + 1);
    setPhase('setup-p1');
  }, [sound]);

  if (phase === 'setup-p1') {
    return (
      <SetupPhase
        key={`p1-${setupResetKey}`}
        player={players.player1}
        stepNumber={1}
        sound={sound}
        onComplete={handleP1SetupComplete}
      />
    );
  }

  if (phase === 'setup-p2') {
    return (
      <SetupPhase
        key={`p2-${setupResetKey}`}
        player={players.player2}
        stepNumber={2}
        sound={sound}
        onComplete={handleP2SetupComplete}
      />
    );
  }

  return (
    <BattlePhase
      phase={phase}
      round={round}
      firstMover={firstMover}
      secondMover={secondMover}
      players={players}
      arrangements={arrangements}
      usedSlots={usedSlots}
      scores={scores}
      firstSubmission={firstSubmission}
      secondSubmission={secondSubmission}
      history={history}
      suddenDeathRound={suddenDeathRound}
      suddenDeathP1Value={suddenDeathP1Value}
      suddenDeathP2Value={suddenDeathP2Value}
      sound={sound}
      onSubmitTube={handleSubmitTube}
      onNextRound={handleNextRound}
      onStartSuddenDeath={handleStartSuddenDeath}
      onRematch={handleRematch}
      onSubmitSuddenDeath={handleSubmitSuddenDeath}
      onContinueSuddenDeath={handleContinueSuddenDeath}
    />
  );
}
