import { Suspense, useState } from 'react';
import { HelpCircle, Home, Trophy, Volume2, VolumeX } from 'lucide-react';
import type {
  GameDefinition,
  MatchOutcome,
  PlayerId,
  PlayersMap,
  SoundEffects,
  TournamentState,
} from '../games/types';
import { getGameById } from '../games/registry';
import { PieceBadge } from './common/PieceBadge';
import { GameEmblem } from './common/GameEmblem';
import { useWakeLock } from '../hooks/useWakeLock';

interface GameShellProps {
  game: GameDefinition;
  gameInstanceKey: number;
  players: PlayersMap;
  sound: SoundEffects;
  tournament: TournamentState | null;
  onOpenRules: () => void;
  onExitLobby: () => void;
  onGameEnd: (outcome: MatchOutcome) => void;
  onRequestCurtain: (
    nextPlayerId: PlayerId,
    note?: string,
    onConfirmed?: () => void
  ) => void;
}

export function GameShell({
  game,
  gameInstanceKey,
  players,
  sound,
  tournament,
  onOpenRules,
  onExitLobby,
  onGameEnd,
  onRequestCurtain,
}: GameShellProps) {
  const [confirmingExit, setConfirmingExit] = useState(false);
  // 패스 앤 플레이 중 화면이 꺼져 흐름이 끊기지 않도록 화면 켜짐 유지
  useWakeLock(true);
  const ActiveGameComponent = game.component;

  const handleLobbyClick = () => {
    sound.playClick();
    if (tournament?.active && tournament.championId === null && !confirmingExit) {
      setConfirmingExit(true);
      return;
    }
    setConfirmingExit(false);
    onExitLobby();
  };

  return (
    <div className="flex min-h-dvh flex-col text-[#F3F4F6]">
      {/* Fixed Game Top HUD Bar */}
      <header className="sticky top-0 z-30 border-b border-[#283044] bg-[#141824]/95 backdrop-blur-sm">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          {/* Left: Game Identity */}
          <div className="flex min-w-0 items-center gap-3">
            <GameEmblem gameId={game.id} className="h-10 w-10 shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-base font-bold text-[#F3F4F6] sm:text-lg">
                  {game.title}
                </h1>
                <span className="hidden font-display text-xs tracking-[0.16em] text-[#8B93A7] sm:inline">
                  {game.englishTitle}
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs text-[#8B93A7]">
                <span className="truncate text-[#D4A84B]">
                  P1 ● {players.player1.name}
                </span>
                <span className="font-mono tabular-nums text-[#D4A84B]">
                  {players.player1.pieces}
                </span>
                <span aria-hidden="true">·</span>
                <span className="truncate text-[#93B5D6]">
                  P2 ◆ {players.player2.name}
                </span>
                <span className="font-mono tabular-nums text-[#93B5D6]">
                  {players.player2.pieces}
                </span>
              </div>
            </div>
          </div>

          {/* Right: Fixed [Sound], [? 규칙], [로비로] Controls */}
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => sound.toggleMute()}
              aria-label={sound.isMuted ? '효과음 켜기' : '효과음 끄기'}
              title={sound.isMuted ? '효과음 켜기' : '효과음 끄기'}
              className="flex h-10 w-10 items-center justify-center border border-[#2A2F3D] bg-[#0B0D12] text-[#B4BCCF] transition-colors hover:border-[#D4AF37] hover:text-[#F3F4F6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
            >
              {sound.isMuted ? (
                <VolumeX className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Volume2 className="h-4 w-4 text-[#D4AF37]" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onOpenRules();
              }}
              className="inline-flex h-10 items-center gap-1.5 border border-[#2A2F3D] bg-[#0B0D12] px-2.5 text-xs font-semibold text-[#F3F4F6] transition-colors hover:border-[#D4AF37] hover:text-[#D4AF37] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] sm:px-3.5 sm:text-sm whitespace-nowrap shrink-0"
            >
              <HelpCircle className="h-4 w-4 shrink-0 text-[#D4AF37]" aria-hidden="true" />
              <span>규칙</span>
            </button>

            {confirmingExit ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleLobbyClick}
                  className="inline-flex h-10 items-center gap-1 bg-[#C0392B] px-2.5 text-xs font-bold text-white transition-colors hover:bg-[#D64536] sm:px-3 whitespace-nowrap shrink-0"
                >
                  결승 중단
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setConfirmingExit(false);
                  }}
                  className="inline-flex h-10 items-center border border-[#2A2F3D] bg-[#0B0D12] px-2.5 text-xs text-[#B4BCCF] hover:text-[#F3F4F6] whitespace-nowrap shrink-0"
                >
                  취소
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleLobbyClick}
                className="inline-flex h-10 items-center gap-1.5 border border-[#2A2F3D] bg-[#0B0D12] px-2.5 text-xs font-semibold text-[#F3F4F6] transition-colors hover:border-[#D4AF37] hover:text-[#D4AF37] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] sm:px-3.5 sm:text-sm whitespace-nowrap shrink-0"
              >
                <Home className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>로비로</span>
              </button>
            )}
          </div>
        </div>

        {/* Finals Best-of-3 Series Progress Strip */}
        {tournament?.active && (
          <div className="border-t border-[#2A2F3D] bg-[#0B0D12]">
            <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs sm:px-6">
              <div className="flex items-center gap-2">
                <Trophy className="h-3.5 w-3.5 shrink-0 text-[#D4AF37]" aria-hidden="true" />
                <span className="font-semibold text-[#D4AF37]">
                  결승전 {tournament.currentRoundIndex + 1} / {tournament.selectedGames.length}차전
                </span>
                <span aria-hidden="true" className="text-[#4A5268]">
                  ·
                </span>
                <div className="hidden items-center gap-2 text-[#8B93A7] md:flex">
                  {tournament.selectedGames.map((gId, idx) => {
                    const gDef = getGameById(gId);
                    const isCurrent = idx === tournament.currentRoundIndex;
                    const record = tournament.history[idx];
                    return (
                      <span
                        key={`${gId}-${idx}`}
                        className={
                          isCurrent
                            ? 'font-semibold text-[#F3F4F6]'
                            : record
                              ? 'text-[#6B7280] line-through'
                              : 'text-[#6B7280]'
                        }
                      >
                        {idx + 1}. {gDef.title}
                      </span>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center gap-3 font-mono tabular-nums">
                <span className="text-[#D4A84B]">
                  P1 ● {players.player1.name} {tournament.wins.player1}
                </span>
                <span className="text-[#6B7280]">:</span>
                <span className="text-[#93B5D6]">
                  {tournament.wins.player2} P2 ◆ {players.player2.name}
                </span>
                <span className="hidden sm:inline-flex">
                  <PieceBadge count={3} variant="emerald" size="sm" showSign />
                </span>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Main Playable Module Area */}
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-5 sm:px-6 sm:py-6">
        <Suspense
          fallback={
            <div className="flex flex-1 items-center justify-center py-24" role="status">
              <span className="font-display text-sm tracking-[0.3em] text-[#D4A84B] animate-pulse">
                LOADING
              </span>
            </div>
          }
        >
          <ActiveGameComponent
            key={`${game.id}-${gameInstanceKey}`}
            game={game}
            players={players}
            sound={sound}
            onGameEnd={onGameEnd}
            onRequestCurtain={onRequestCurtain}
          />
        </Suspense>
      </main>
    </div>
  );
}
