import { useState } from 'react';
import {
  Trophy,
  Flame,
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
import { PENALTY_PRESETS } from '../utils/tournament';
import { BorderBeamCard } from './common/BorderBeamCard';
import { PieceBadge } from './common/PieceBadge';
import { BrandCrest, GameEmblem } from './common/GameEmblem';
import { MultiplayerHub } from './multiplayer/MultiplayerHub';
import { MatchHistoryPanel } from './MatchHistoryPanel';
import type { MatchHistoryEntry } from '../utils/matchHistory';

interface LobbyProps {
  players: PlayersMap;
  penalty: string;
  sound: SoundEffects;
  connectionMode: ConnectionMode;
  onChangeConnectionMode: (mode: ConnectionMode) => void;
  roomSync: UseRoomSyncResult;
  initialQrJoin?: ParsedRoomJoinQuery | null;
  onUpdateNickname: (playerId: PlayerId, name: string) => void;
  onResetPieces: () => void;
  onUpdatePenalty: (penalty: string) => void;
  onSelectGame: (gameId: GameId) => void;
  onOpenFinalsSetup: () => void;
  matchHistory?: readonly MatchHistoryEntry[];
  onClearHistory?: () => void;
}

export function Lobby({
  players,
  penalty,
  sound,
  connectionMode,
  onChangeConnectionMode,
  roomSync,
  initialQrJoin = null,
  onUpdateNickname,
  onResetPieces,
  onUpdatePenalty,
  onSelectGame,
  onOpenFinalsSetup,
  matchHistory = [],
  onClearHistory,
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
            penalty={penalty}
            sound={sound}
            roomSync={roomSync}
            initialQrJoin={initialQrJoin}
            onSwitchToLocalMode={() => onChangeConnectionMode('local')}
          />
        ) : (
          <>
            {/* Top Row: Players Scoreboard & Prison Penalty */}
            <section
              aria-label="플레이어 현황 및 감옥동 벌칙"
              className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-stretch"
            >
              {/* Player Piece Scoreboard with Luxury BorderBeamCard */}
              <BorderBeamCard
                active
                variant="gold"
                className="lg:col-span-7"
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

              {/* Prison Penalty Input Panel */}
              <div className="flex flex-col justify-between border border-[#283044] bg-[#141824] p-5 lg:col-span-5">
                <div>
                  <div className="flex items-center gap-2">
                    <Flame
                      className="h-4 w-4 shrink-0 text-[#C0392B]"
                      aria-hidden="true"
                    />
                    <label
                      htmlFor="prison-penalty-input"
                      className="text-base font-bold text-[#F3F4F6] sm:text-lg"
                    >
                      오늘의 감옥동 벌칙
                    </label>
                  </div>
                  <p className="mt-0.5 text-xs text-[#8B93A7]">
                    게임 종료 시 패자에게 확정되는 내기 벌칙을 입력하세요
                  </p>

                  <input
                    id="prison-penalty-input"
                    type="text"
                    value={penalty}
                    maxLength={40}
                    placeholder="예: 설거지, 야식 쏘기, 커피 사기"
                    onChange={(event) => onUpdatePenalty(event.target.value)}
                    className="mt-3.5 min-h-[46px] w-full border border-[#283044] bg-[#0B0D14] px-3.5 py-2.5 text-sm font-medium text-[#F3F4F6] placeholder:text-[#6B7280] transition-colors focus:border-[#C0392B] focus:outline-none"
                  />
                </div>

                <div className="mt-4">
                  <div className="text-[11px] font-medium text-[#8B93A7]">
                    빠른 선택
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {PENALTY_PRESETS.map((preset) => {
                      const isActive = penalty === preset;
                      return (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => {
                            sound.click();
                            onUpdatePenalty(preset);
                          }}
                          className={`min-h-[36px] border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A84B] whitespace-nowrap ${
                            isActive
                              ? 'border-[#C0392B] bg-[#C0392B]/20 text-[#F3F4F6]'
                              : 'border-[#283044] bg-[#0B0D14] text-[#B4BCCF] hover:border-[#4A5268] hover:text-[#F3F4F6]'
                          }`}
                        >
                          {preset}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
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
                    className="group flex flex-col justify-between border border-[#283044] bg-[#141824] p-5 text-left transition-colors hover:border-[#D4A84B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A84B]"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex h-12 w-12 items-center justify-center border border-[#283044] bg-[#0B0D14] transition-colors group-hover:border-[#D4A84B]/60">
                          <GameEmblem gameId={game.id} className="h-8 w-8" />
                        </div>

                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-mono tabular-nums text-[#6B7280]">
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

            <MatchHistoryPanel
              history={matchHistory}
              players={players}
              sound={sound}
              onClear={() => onClearHistory?.()}
            />
          </>
        )}
      </main>
    </div>
  );
}
