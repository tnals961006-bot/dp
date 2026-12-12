import { useEffect } from 'react';
import { motion } from 'framer-motion';
import { Crown, ArrowRight, RotateCcw, Home } from 'lucide-react';
import type { GameResultSnapshot, PlayersMap, TournamentState } from '../../games/types';
import { getGameById } from '../../games/registry';
import { fireConfetti } from '../../utils/confetti';
import { BorderBeamCard } from './BorderBeamCard';
import { CountUpNumber } from './CountUpNumber';
import { PieceBadge } from './PieceBadge';

interface GameResultModalProps {
  tournament: TournamentState | null;
  result: GameResultSnapshot | null;
  players: PlayersMap;
  onPlayAgain: () => void;
  onNextTournamentRound: () => void;
  onReturnLobby: () => void;
}

export function GameResultModal({
  result,
  tournament,
  players,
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
  const isP1Winner = winner.id === 'player1';
  const winnerAccent = isP1Winner ? '#D4A84B' : '#5DA2E8';
  const winnerTextHex = isP1Winner ? '#EAC46D' : '#93B5D6';
  const winnerSymbol = isP1Winner ? '●' : '◆';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="game-result-title"
      data-testid="game-result-modal"
      className="fixed inset-0 z-40 flex overflow-y-auto bg-[#05070B]/88 p-4 backdrop-blur-sm sm:p-6"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.28, ease: 'easeOut' }}
        className="m-auto w-full max-w-lg"
      >
        <BorderBeamCard
          active
          variant={isP1Winner ? 'gold' : 'steel'}
          innerClassName="p-4 sm:p-7"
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

            <p className="mt-4 font-sans text-xs font-semibold text-[#EAC46D]">
              {result.isTournamentFinished
                ? '결승전 최종 결과'
                : result.isTournamentMatch
                  ? `결승전 ${result.tournamentRoundNumber ?? 1}세트`
                  : '경기 결과'}
            </p>

            <h2
              id="game-result-title"
              className="font-kr-display mt-2 text-balance text-2xl font-bold text-[#F6EEDC] sm:text-3xl"
            >
              <span
                className="mr-1.5 text-base align-middle"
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
          <div className="mt-4 grid grid-cols-2 gap-2 border-y border-[#283044] py-3">
            <div className="flex flex-col items-center justify-center border border-[#283044] bg-[#0B0D14] px-2 py-3 text-center">
              <span className="text-xs text-[#8B93A7]">획득 피스</span>
              <div className="mt-1.5">
                <PieceBadge
                  count={result.piecesAwarded + result.tournamentBonusPieces}
                  variant="gold"
                  size="md"
                  showSign
                  label={`획득 피스 +${result.piecesAwarded + result.tournamentBonusPieces}`}
                />
              </div>
              {result.tournamentBonusPieces > 0 && (
                <span className="mt-1 font-sans text-xs font-medium tabular-nums text-[#EAC46D]">
                  세트 승리 +{result.piecesAwarded}<br/>우승 보너스 +
                  {result.tournamentBonusPieces}
                </span>
              )}
            </div>

            <div className="flex flex-col items-center justify-center border border-[#283044] bg-[#0B0D14] px-2 py-3 text-center">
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
              <div className="mt-1 flex w-full flex-col items-center text-xs leading-5">
                <span className="max-w-full truncate text-[#EAC46D]">● {players.player1.name}</span>
                <span className="max-w-full truncate text-[#93B5D6]">◆ {players.player2.name}</span>
              </div>
            </div>
          </div>


          {tournament && <ol className="mt-3 space-y-1 text-sm">
            {tournament.selectedGames.map((id, i) => {
              const record = tournament.history[i];
              const next = !tournament.championId && i === tournament.history.length;
              return <li key={id} className="flex items-center gap-3 bg-black/20 px-3 py-2">
                <span className="shrink-0 text-[#aaaebd]">{i+1}세트</span>
                <b className="shrink-0">{getGameById(id).title}</b>
                <span className="ml-auto truncate" style={{color: record?.winnerId === 'player2' ? '#afd3f9' : '#e7c682'}}>
                  {record ? players[record.winnerId].name + ' 승' : next ? '다음 경기' : tournament.championId ? '미진행' : '대기'}
                </span>
              </li>;
            })}
          </ol>}
          {!tournament && result.scoreSummary && <p className="mt-3 text-center text-sm">{result.scoreSummary}</p>}
          {/* Actions */}
          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
            {result.isTournamentMatch && !result.isTournamentFinished ? (
              <button
                type="button"
                onClick={onNextTournamentRound}
                className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 bg-[#D4A84B] px-5 py-3 text-sm font-bold text-[#0B0D14] transition-colors hover:bg-[#EAC46D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A84B] whitespace-nowrap"
              >
                <span>다음 세트 시작</span>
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
