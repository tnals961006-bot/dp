import { useState } from 'react';
import {
  Trophy,
  RotateCcw,
  Volume2,
  VolumeX,
  ArrowUpRight,
  Pencil,
  EyeOff,
  Users,
  Radio,
} from 'lucide-react';
import { GAMES_REGISTRY } from '../games/registry';
import type { GameId, PlayerId, PlayersMap, SoundEffects } from '../games/types';
import type { ConnectionMode } from '../multiplayer/types';
import type { UseRoomSyncResult } from '../hooks/useRoomSync';
import type { ParsedRoomJoinQuery } from '../utils/qrJoin';
import { BorderBeamCard } from './common/BorderBeamCard';
import { PieceBadge } from './common/PieceBadge';
import { BrandCrest, GameEmblem, GAME_ACCENT } from './common/GameEmblem';
import { MultiplayerHub } from './multiplayer/MultiplayerHub';
import { ScaleControl } from './common/ScaleControl';

interface LobbyProps {
  players: PlayersMap;
  sound: SoundEffects;
  connectionMode: ConnectionMode;
  onChangeConnectionMode: (mode: ConnectionMode) => void;
  roomSync: UseRoomSyncResult;
  initialQrJoin?: ParsedRoomJoinQuery | null;
  onUpdateNickname: (playerId: PlayerId, name: string) => void;
  onResetPieces: () => void;
  onSelectGame: (gameId: GameId) => void;
  onOpenFinalsSetup: () => void;
}

export function Lobby({
  players,
  sound,
  connectionMode,
  onChangeConnectionMode,
  roomSync,
  initialQrJoin = null,
  onUpdateNickname,
  onResetPieces,
  onSelectGame,
  onOpenFinalsSetup,
}: LobbyProps) {
  const [confirmingReset, setConfirmingReset] = useState(false);
  const isInActiveRoom = Boolean(roomSync.roomCode && roomSync.role);

  return (
    <div className="flex min-h-dvh flex-col text-[#F3F4F6]">
      {/* Compact Game Shell Top Bar */}
      <header className="border-b border-[#283044] bg-[#0B0D14]/90 backdrop-blur-sm">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-2 px-4 py-3 sm:gap-4 sm:px-6 sm:py-3.5">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <BrandCrest className="h-7 w-7 shrink-0 sm:h-8 sm:w-8" />
            <span className="truncate font-display text-sm font-bold tracking-[0.08em] text-[#F3F4F6] sm:text-lg sm:tracking-[0.14em]">
              HOME DEVIL&apos;S PLAN
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0 sm:gap-2.5">
            <ScaleControl onClick={() => sound.click()} />
            <button
              type="button"
              onClick={() => sound.toggleMute()}
              aria-label={sound.isMuted ? '효과음 켜기' : '효과음 끄기'}
              title={sound.isMuted ? '효과음 켜기' : '효과음 끄기'}
              className="flex h-10 w-10 items-center justify-center border border-[#283044] bg-[#141824] text-[#B4BCCF] transition-colors hover:border-[#D4A84B] hover:text-[#F3F4F6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A84B]"
            >
              {sound.isMuted ? (
                <VolumeX className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Volume2 className="h-4 w-4 text-[#D4A84B]" aria-hidden="true" />
              )}
            </button>

            {connectionMode === 'local' && (
              <button
                type="button"
                onClick={() => {
                  sound.click();
                  onOpenFinalsSetup();
                }}
                aria-label="결승전 3판 2선승 모드 열기"
                className="inline-flex h-10 items-center gap-1.5 bg-[#D4A84B] px-3 text-xs font-bold text-[#0B0D14] transition-colors hover:bg-[#EAC46D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A84B] sm:gap-2 sm:px-5 sm:text-sm whitespace-nowrap shrink-0"
              >
                <Trophy className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="sm:hidden">결승전</span>
                <span className="hidden sm:inline">결승전 3판 2선승</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-between gap-5 px-4 py-4 sm:gap-6 sm:px-6 sm:py-6">
        {/* Connection Mode Switcher Tabs (hidden while actively inside a multiplayer room) */}
        {!isInActiveRoom && (
          <div
            role="tablist"
            aria-label="접속 모드 선택"
            className="grid grid-cols-1 gap-2 border border-[#283044] bg-[#141824] p-1.5 sm:grid-cols-2"
          >
            <button
              type="button"
              role="tab"
              id="mode-tab-local"
              aria-selected={connectionMode === 'local'}
              onClick={() => {
                sound.click();
                onChangeConnectionMode('local');
              }}
              className={`flex min-h-[46px] items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A84B] sm:text-sm ${
                connectionMode === 'local'
                  ? 'border border-[#D4A84B] bg-[#0B0D14] text-[#D4A84B]'
                  : 'border border-transparent text-[#B4BCCF] hover:text-[#F3F4F6]'
              }`}
            >
              <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>1기기 같이하기 (패스 앤 플레이)</span>
            </button>

            <button
              type="button"
              role="tab"
              id="mode-tab-multiplayer"
              aria-selected={connectionMode === 'multiplayer'}
              onClick={() => {
                sound.click();
                onChangeConnectionMode('multiplayer');
              }}
              className={`flex min-h-[46px] items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A84B] sm:text-sm ${
                connectionMode === 'multiplayer'
                  ? 'border border-[#6B8CAE] bg-[#0B0D14] text-[#93B5D6]'
                  : 'border border-transparent text-[#B4BCCF] hover:text-[#F3F4F6]'
              }`}
            >
              <Radio className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>실시간 멀티플레이 (스탠바이미 + 각자 폰)</span>
            </button>
          </div>
        )}

        {connectionMode === 'multiplayer' ? (
          <MultiplayerHub
            players={players}
            sound={sound}
            roomSync={roomSync}
            initialQrJoin={initialQrJoin}
            onSwitchToLocalMode={() => onChangeConnectionMode('local')}
          />
        ) : (
          <>
            {/* Top Row: Players Scoreboard */}
            <section
              aria-label="플레이어 현황"
              className="grid grid-cols-1 gap-4"
            >
              {/* Player Piece Scoreboard with Luxury BorderBeamCard */}
              <BorderBeamCard
                active
                variant="gold"
                innerClassName="flex flex-col justify-between p-4 sm:p-5"
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h1 className="text-base font-bold text-[#F3F4F6] sm:text-lg">
                      플레이어 피스 현황판
                    </h1>
                    <p className="mt-0.5 text-xs text-[#8B93A7]">
                      닉네임을 눌러 바로 수정할 수 있으며 누적 피스는 자동 저장됩니다
                    </p>
                  </div>

                  {confirmingReset ? (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          sound.click();
                          onResetPieces();
                          setConfirmingReset(false);
                        }}
                        className="h-9 bg-[#C0392B] px-3 text-xs font-bold text-white transition-colors hover:bg-[#D64536] whitespace-nowrap"
                      >
                        정말 초기화
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          sound.click();
                          setConfirmingReset(false);
                        }}
                        className="h-9 border border-[#283044] bg-[#0B0D14] px-3 text-xs text-[#B4BCCF] hover:text-[#F3F4F6] whitespace-nowrap"
                      >
                        취소
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        sound.click();
                        setConfirmingReset(true);
                      }}
                      className="inline-flex h-9 items-center gap-1.5 border border-[#283044] bg-[#0B0D14] px-3 text-xs font-medium text-[#B4BCCF] transition-colors hover:border-[#C0392B] hover:text-[#E56B5E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A84B] whitespace-nowrap shrink-0"
                    >
                      <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>피스 초기화</span>
                    </button>
                  )}
                </div>

                <div className="mt-3.5 grid grid-cols-2 gap-2.5 sm:mt-4 sm:gap-3">
                  {(['player1', 'player2'] as const).map((playerId) => {
                    const player = players[playerId];
                    const isP1 = playerId === 'player1';
                    const accent = isP1 ? '#D4A84B' : '#93B5D6';
                    return (
                      <div
                        key={playerId}
                        className="flex min-w-0 flex-col justify-between border border-[#283044] bg-[#0B0D14] p-3 sm:p-4"
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <label
                            htmlFor={`nickname-${playerId}`}
                            className="truncate font-mono text-[10px] font-semibold tracking-wider sm:text-[11px]"
                            style={{ color: accent }}
                          >
                            {isP1 ? 'P1 ● · GOLD' : 'P2 ◆ · STEEL'}
                          </label>
                          <Pencil
                            className="h-3 w-3 shrink-0 text-[#6B7280] sm:h-3.5 sm:w-3.5"
                            aria-hidden="true"
                          />
                        </div>

                        <input
                          id={`nickname-${playerId}`}
                          type="text"
                          value={player.name}
                          maxLength={12}
                          onChange={(event) =>
                            onUpdateNickname(playerId, event.target.value)
                          }
                          aria-label={isP1 ? '플레이어 1 닉네임' : '플레이어 2 닉네임'}
                          className="mt-1.5 w-full border-b border-[#283044] bg-transparent pb-1.5 text-sm font-bold text-[#F3F4F6] transition-colors focus:border-[#D4A84B] focus:outline-none sm:mt-2 sm:text-base"
                        />

                        <div className="mt-2.5 flex items-center justify-between gap-1 pt-0.5 sm:mt-3 sm:pt-1">
                          <span className="hidden text-xs text-[#8B93A7] sm:inline">
                            보유 피스
                          </span>
                          <PieceBadge
                            count={player.pieces}
                            variant={isP1 ? 'gold' : 'steel'}
                            size="md"
                            label={`${player.name} 보유 피스 ${player.pieces}개`}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </BorderBeamCard>

            </section>

            {/* Bottom Section: 6-Game Selection Grid */}
            <section aria-labelledby="game-collection-heading" className="flex-1">
              <div className="mb-3.5 flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h2
                    id="game-collection-heading"
                    className="text-base font-bold text-[#F3F4F6] sm:text-lg"
                  >
                    메인 매치 컬렉션
                  </h2>
                </div>
                <p className="text-xs text-[#8B93A7]">
                  6종 두뇌 게임 · 승리 시 +1 피스 · 결승 우승 보너스 +3 피스
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                {GAMES_REGISTRY.map((game) => (
                  <button
                    key={game.id}
                    type="button"
                    onClick={() => {
                      sound.click();
                      onSelectGame(game.id);
                    }}
                    className="hdp-match-card group relative flex flex-col justify-between overflow-hidden border border-[#283044] bg-[#141824] p-5 text-left transition-all duration-300 hover:-translate-y-0.5 hover:border-[#D4A84B] hover:shadow-[0_10px_30px_rgba(212,168,75,0.12)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A84B]"
                    style={{ ['--hdp-accent' as string]: GAME_ACCENT[game.id] }}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <GameEmblem
                          gameId={game.id}
                          className="h-14 w-14 shrink-0 drop-shadow-[0_4px_10px_rgba(0,0,0,0.55)] transition-transform duration-300 group-hover:scale-105"
                        />

                        <div className="flex flex-col items-end gap-1.5 text-xs">
                          <span className="font-display text-[10px] font-semibold tracking-[0.28em] text-[#8B93A7]">
                            MAIN MATCH
                          </span>
                          <span className="font-display text-2xl font-bold leading-none tabular-nums text-[#D4A84B]/80 transition-colors group-hover:text-[#EAC46D]">
                            {String(game.order).padStart(2, '0')}
                          </span>
                          {!game.implemented && (
                            <span className="border border-[#283044] bg-[#0B0D14] px-2 py-0.5 text-[11px] font-medium text-[#D4A84B]">
                              준비 중
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="mt-4">
                        <div className="flex items-baseline justify-between gap-2">
                          <h3 className="text-lg font-bold text-[#F3F4F6] transition-colors group-hover:text-[#D4A84B]">
                            {game.title}
                          </h3>
                          <span className="font-display text-[11px] tracking-[0.14em] text-[#6B7280]">
                            {game.englishTitle}
                          </span>
                        </div>
                        <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#B4BCCF]">
                          {game.tagline}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-[#283044] pt-3 text-xs text-[#8B93A7]">
                      <div className="flex items-center gap-1.5">
                        <span>{game.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{game.duration}</span>
                        {game.hiddenInfo && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 text-[#B4BCCF]">
                              <EyeOff className="h-3 w-3 shrink-0" aria-hidden="true" />
                              가림막
                            </span>
                          </>
                        )}
                      </div>

                      <ArrowUpRight
                        className="h-4 w-4 shrink-0 text-[#6B7280] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#D4A84B]"
                        aria-hidden="true"
                      />
                    </div>
                  </button>
                ))}
              </div>
            </section>
          </>
        )}
      </main>

      <footer className="mx-auto w-full max-w-6xl px-4 pb-5 text-center text-[11px] text-[#6B7280] sm:px-6">
        게임 아이콘:{' '}
        <a
          href="https://game-icons.net"
          target="_blank"
          rel="noreferrer"
          className="underline decoration-dotted hover:text-[#B4BCCF]"
        >
          game-icons.net
        </a>{' '}
        (Delapouite, Lorc · CC BY 3.0)
        <span className="ml-2 text-[#4B5563]">· v12.09 실시간 멀티플레이 6종</span>
      </footer>
    </div>
  );
}
