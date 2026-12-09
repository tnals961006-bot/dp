import { useEffect } from 'react';
import { motion } from 'framer-motion';
import { Crown, Flame, ArrowRight, RotateCcw, Home } from 'lucide-react';
import type { GameResultSnapshot, PlayersMap } from '../../games/types';
import { fireConfetti } from '../../utils/confetti';
import { BorderBeamCard } from './BorderBeamCard';
import { CountUpNumber } from './CountUpNumber';
import { PieceBadge } from './PieceBadge';

interface GameResultModalProps {
  result: GameResultSnapshot | null;
  players: PlayersMap;
  penalty: string;
  onPlayAgain: () => void;
  onNextTournamentRound: () => void;
  onReturnLobby: () => void;
}

export function GameResultModal({
  result,
  players,
  penalty,
  onPlayAgain,
  onNextTournamentRound,
  onReturnLobby,
}: GameResultModalProps) {
  useEffect(() => {
    if (!result) return;
    const winnerRole = result.winnerId === 'player1' ? 'p1' : 'p2';
    fireConfetti(winnerRole, result.isTournamentFinished);
  }, [result]);

  if (!result) {
    return null;
  }

  const winner = players[result.winnerId];
  const loser = players[result.loserId];
  const isP1Winner = winner.id === 'player1';
  const winnerAccent = isP1Winner ? '#D4A84B' : '#6B8CAE';
  const winnerTextHex = isP1Winner ? '#D4A84B' : '#93B5D6';
  const winnerSymbol = isP1Winner ? 'P1 ●' : 'P2 ◆';
  const loserSymbol = loser.id === 'player1' ? 'P1 ●' : 'P2 ◆';
  const showPenaltyVerdict =
    !result.isTournamentMatch || result.isTournamentFinished;
  const activePenaltyText =
    penalty.trim().length > 0 ? penalty.trim() : '설정된 벌칙 없음';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="game-result-title"
      data-testid="game-result-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#05070B]/88 p-4 backdrop-blur-sm sm:p-6"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.28, ease: 'easeOut' }}
        className="w-full max-w-lg"
      >
        <BorderBeamCard
          active
          variant={isP1Winner ? 'gold' : 'steel'}
          innerClassName="p-6 sm:p-8"
        >
          <div className="text-center">
            <div
              className="mx-auto flex h-14 w-14 items-center justify-center border bg-[#0B0D14]"
              style={{ borderColor: winnerAccent }}
            >
              <Crown
                className="h-7 w-7"
                style={{ color: winnerAccent }}
                aria-hidden="true"
              />
            </div>

            <p className="mt-4 font-display text-xs tracking-[0.24em] text-[#8B93A7]">
              {result.isTournamentFinished
                ? 'FINALS CHAMPION'
                : result.isTournamentMatch
                  ? `FINALS MATCH ${result.tournamentRoundNumber ?? 1} / 3`
                  : 'MATCH RESULT'}
            </p>

            <h2
              id="game-result-title"
              className="mt-2 text-balance text-2xl font-bold text-[#F3F4F6] sm:text-3xl"
            >
              <span
                className="mr-1.5 font-mono text-base align-middle"
                style={{ color: winnerTextHex }}
              >
                {winnerSymbol}
              </span>
              <span style={{ color: winnerTextHex }}>{winner.name}</span>{' '}
              {result.isTournamentFinished ? '최종 우승' : '승리'}
            </h2>

            <p className="mt-1.5 text-sm text-[#8B93A7] break-keep">
              {result.gameTitle}
              {result.reason ? ` · ${result.reason}` : ''}
            </p>
          </div>

          {/* Piece Reward & Tournament Score */}
          <div className="mt-6 grid grid-cols-1 gap-3 border-y border-[#283044] py-5 sm:grid-cols-2">
            <div className="flex flex-col items-center justify-center border border-[#283044] bg-[#0B0D14] px-4 py-3.5 text-center">
              <span className="text-xs text-[#8B93A7]">획득 피스</span>
              <div className="mt-1.5">
                <PieceBadge
                  count={result.piecesAwarded + result.tournamentBonusPieces}
                  variant="emerald"
                  size="md"
                  showSign
                  label={`획득 피스 +${result.piecesAwarded + result.tournamentBonusPieces}`}
                />
              </div>
              {result.tournamentBonusPieces > 0 && (
                <span className="mt-1 font-mono text-xs font-medium tabular-nums text-[#D4A84B]">
                  승리 +{result.piecesAwarded} · 결승 우승 보너스 +
                  {result.tournamentBonusPieces}
                </span>
              )}
            </div>

            <div className="flex flex-col items-center justify-center border border-[#283044] bg-[#0B0D14] px-4 py-3.5 text-center">
              <span className="text-xs text-[#8B93A7]">
                {result.isTournamentMatch ? '결승전 스코어' : '현재 누적 피스'}
              </span>
              {result.isTournamentMatch && result.tournamentWins ? (
                <div className="mt-1.5 flex items-center gap-3 text-2xl font-bold">
                  <CountUpNumber
                    value={result.tournamentWins.player1}
                    className="text-[#D4A84B]"
                  />
                  <span className="text-sm text-[#6B7280]">:</span>
                  <CountUpNumber
                    value={result.tournamentWins.player2}
                    className="text-[#93B5D6]"
                  />
                </div>
              ) : (
                <div className="mt-1.5 flex items-center gap-3 text-xl font-bold">
                  <CountUpNumber
                    value={players.player1.pieces}
                    className="text-[#D4A84B]"
                  />
                  <span className="text-xs text-[#6B7280]">vs</span>
                  <CountUpNumber
                    value={players.player2.pieces}
                    className="text-[#93B5D6]"
                  />
                </div>
              )}
              <span className="mt-1 text-xs text-[#8B93A7]">
                P1 ● {players.player1.name} · P2 ◆ {players.player2.name}
              </span>
            </div>
          </div>

          {/* Prison Penalty Banner */}
          <div
            className={`mt-5 border p-4 ${
              showPenaltyVerdict
                ? 'border-[#C0392B]/70 bg-[#C0392B]/14'
                : 'border-[#283044] bg-[#0B0D14]'
            }`}
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-[#E56B5E]">
              <Flame
                className="h-4 w-4 shrink-0 text-[#C0392B]"
                aria-hidden="true"
              />
              <span>
                {showPenaltyVerdict
                  ? `감옥동 벌칙 확정 — 패자: ${loserSymbol} ${loser.name}`
                  : '오늘의 감옥동 벌칙 (결승 최종 패자에게 적용)'}
              </span>
            </div>
            <p className="mt-1.5 text-base font-bold text-[#F3F4F6]">
              {activePenaltyText}
            </p>
          </div>

          {/* Actions */}
          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
            {result.isTournamentMatch && !result.isTournamentFinished ? (
              <button
                type="button"
                onClick={onNextTournamentRound}
                className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 bg-[#D4A84B] px-5 py-3 text-sm font-bold text-[#0B0D14] transition-colors hover:bg-[#EAC46D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A84B] whitespace-nowrap"
              >
                <span>다음 결승 라운드 진행</span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
            ) : (
              <>
                {!result.isTournamentMatch && (
                  <button
                    type="button"
                    onClick={onPlayAgain}
                    className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 bg-[#D4A84B] px-5 py-3 text-sm font-bold text-[#0B0D14] transition-colors hover:bg-[#EAC46D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A84B] whitespace-nowrap"
                  >
                    <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>한 판 더 하기</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onReturnLobby}
                  className={`inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 px-5 py-3 text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A84B] whitespace-nowrap ${
                    result.isTournamentFinished
                      ? 'bg-[#D4A84B] text-[#0B0D14] hover:bg-[#EAC46D]'
                      : 'border border-[#283044] bg-[#0B0D14] text-[#F3F4F6] hover:border-[#D4A84B]'
                  }`}
                >
                  <Home className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>로비로 돌아가기</span>
                </button>
              </>
            )}
          </div>
        </BorderBeamCard>
      </motion.div>
    </div>
  );
}
