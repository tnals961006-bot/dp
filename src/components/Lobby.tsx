import { GAME_HOOKS } from '../games/hooks';
import { useState } from 'react';
import { Trophy, RotateCcw, Volume2, VolumeX, EyeOff, ChevronRight } from 'lucide-react';
import { GAMES_REGISTRY } from '../games/registry';
import type { GameId, PlayerId, PlayersMap, SoundEffects } from '../games/types';
import type { ConnectionMode } from '../multiplayer/types';
import type { UseRoomSyncResult } from '../hooks/useRoomSync';
import type { ParsedRoomJoinQuery } from '../utils/qrJoin';
import { BrandCrest, GameEmblem } from './common/GameEmblem';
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
  const isInActiveRoom = roomSync.restoring || Boolean(roomSync.roomCode && roomSync.role);
  const base = import.meta.env.BASE_URL;

  const p1 = players.player1.pieces;
  const p2 = players.player2.pieces;
  const total = p1 + p2;
  // 피스 줄다리기: 아무도 없으면 반반, 한쪽이 0이어도 조금은 남겨 둠
  const p1Pct = total === 0 ? 50 : Math.max(10, Math.min(90, Math.round((p1 / total) * 100)));

  const side = (playerId: PlayerId) => {
    const player = players[playerId];
    const isP1 = playerId === 'player1';
    return (
      <div className={`min-w-0 ${isP1 ? 'text-left' : 'text-right'}`}>
        <label htmlFor={`nickname-${playerId}`} className="block text-[11px] font-medium sm:text-xs" style={{ color: isP1 ? '#D9BE7E' : '#9DC2E8' }}>
          {isP1 ? '플레이어 1' : '플레이어 2'}
        </label>
        <input
          id={`nickname-${playerId}`}
          type="text"
          value={player.name}
          maxLength={12}
          onChange={(event) => onUpdateNickname(playerId, event.target.value)}
          aria-label={isP1 ? '플레이어 1 이름 (눌러서 바꾸기)' : '플레이어 2 이름 (눌러서 바꾸기)'}
          className={`mt-0.5 w-full min-w-0 border-b border-transparent bg-transparent font-kr-display text-xl font-black text-[#F6EEDC] transition-colors hover:border-white/15 focus:border-[#D9BE7E] focus:outline-none sm:text-3xl ${isP1 ? '' : 'text-right'}`}
        />
        <div className={`mt-2 flex items-center gap-2 ${isP1 ? '' : 'flex-row-reverse'}`}>
          <img src={`${base}piece-${isP1 ? 'gold' : 'blue'}-3d.webp`} alt="" aria-hidden="true" className="h-7 w-7 drop-shadow-[0_0_10px_rgba(245,220,147,0.35)] sm:h-9 sm:w-9" />
          <span className="font-display text-2xl font-semibold tabular-nums leading-none text-[#F6EEDC] sm:text-3xl" aria-label={`${player.name} 피스 ${player.pieces}개`}>
            {player.pieces}
          </span>
          <span className="text-xs text-[#9F9378]">피스</span>
        </div>
      </div>
    );
  };

  const modeTab = (mode: ConnectionMode, title: string, desc: string) => {
    const active = connectionMode === mode;
    return (
      <button
        type="button"
        role="tab"
        id={`mode-tab-${mode}`}
        aria-selected={active}
        onClick={() => {
          sound.click();
          onChangeConnectionMode(mode);
        }}
        className={`border-b-2 px-1 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9BE7E] ${
          active ? 'border-[#D13838] text-[#F6EEDC]' : 'border-transparent text-[#8C8578] hover:text-[#CFC6B4]'
        }`}
      >
        <span className="block text-sm font-bold sm:text-base">{title}</span>
        <span className="mt-0.5 block truncate text-[11px] opacity-80 sm:text-xs">{desc}</span>
      </button>
    );
  };

  return (
    <div className="flex min-h-dvh flex-col text-[#F3F4F6]">
      <header className="border-b border-white/[0.07] bg-[#0A0809]/90 backdrop-blur-sm">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-2 px-4 py-2.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <BrandCrest className="h-8 w-8 shrink-0" />
            <div className="min-w-0">
              <p className="hdp-gold-text truncate font-display text-base font-semibold leading-none sm:text-lg">Home Devil&apos;s Plan</p>
              <p className="mt-1 truncate text-[11px] text-[#9F9378]">세트 승리 +1피스 · 결승전 우승 +3피스</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <ScaleControl onClick={() => sound.click()} />
            <button
              type="button"
              onClick={() => sound.toggleMute()}
              aria-label={sound.isMuted ? '효과음 켜기' : '효과음 끄기'}
              title={sound.isMuted ? '효과음 켜기' : '효과음 끄기'}
              className="flex h-10 w-10 items-center justify-center border border-white/10 text-[#CFC6B4] transition-colors hover:border-[#D9BE7E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9BE7E]"
            >
              {sound.isMuted ? <VolumeX className="h-4 w-4" aria-hidden="true" /> : <Volume2 className="h-4 w-4 text-[#D9BE7E]" aria-hidden="true" />}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 pb-24 pt-4 sm:gap-8 sm:px-6 sm:pb-8 sm:pt-6">
        {!isInActiveRoom && (
          <section
            aria-labelledby="stage-title"
            className="hdp-goldline relative"
          >
            <h1 id="stage-title" className="sr-only">HOME DEVIL&apos;S PLAN — 오늘의 대결</h1>
            <div
              className="hdp-noise relative overflow-hidden px-4 pt-4 sm:px-8 sm:pt-7"
              style={{
                backgroundImage: `linear-gradient(180deg, rgba(11,9,10,0.55) 0%, rgba(11,9,10,0.9) 75%), url(${base}bg-stage-arena.webp)`,
                backgroundSize: 'cover',
                backgroundPosition: 'center 40%',
                boxShadow: 'inset 0 1px 0 rgba(255,240,200,0.22)',
              }}
            >
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-8">
                {side('player1')}
                <span className="font-display text-xl font-semibold italic text-[#D13838] sm:text-4xl" aria-hidden="true">vs</span>
                {side('player2')}
              </div>

              {/* 피스 줄다리기 */}
              <div className="mt-4 sm:mt-6" aria-hidden="true">
                <div className="flex h-1.5 w-full overflow-hidden bg-[#5DA2E8]/25">
                  <div className="h-full bg-gradient-to-r from-[#8C6A2E] to-[#E8CF92] transition-all duration-500" style={{ width: `${p1Pct}%` }} />
                  <div className="h-full flex-1 bg-gradient-to-r from-[#9DC2E8] to-[#3E78B8]" />
                </div>
              </div>

              <div role="tablist" aria-label="플레이 방식" className="mt-3 grid grid-cols-2 gap-3 border-t border-white/10 sm:mt-5">
                {modeTab('local', '한 기기로 함께', '화면 하나를 번갈아 보며')}
                {modeTab('multiplayer', 'TV + 각자 폰', '스탠바이미에 띄우고 폰으로 조작')}
              </div>
            </div>
          </section>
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
          <section aria-labelledby="game-collection-heading" className="flex-1">
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <h2 id="game-collection-heading" className="font-kr-display text-xl font-black text-[#F6EEDC] sm:text-3xl">
                  어떤 게임으로 붙을까요?
                </h2>
                <p className="mt-1 text-xs text-[#9F9378] sm:text-sm">게임을 누르면 바로 시작해요</p>
              </div>
              <div className="flex items-center gap-2">
                {confirmingReset ? (
                  <>
                    <button type="button" onClick={() => { sound.click(); onResetPieces(); setConfirmingReset(false); }} className="h-10 bg-[#B23A2B] px-3 text-xs font-bold text-white hover:bg-[#C8483A]">
                      피스 0으로
                    </button>
                    <button type="button" onClick={() => { sound.click(); setConfirmingReset(false); }} className="h-10 border border-white/10 px-3 text-xs text-[#CFC6B4] hover:text-white">
                      취소
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => { sound.click(); setConfirmingReset(true); }}
                    className="inline-flex h-10 items-center gap-1.5 px-2 text-xs text-[#9F9378] transition-colors hover:text-[#E56B5E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9BE7E]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    피스 초기화
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => { sound.click(); onOpenFinalsSetup(); }}
                  aria-label="결승전 3판 2선승 모드 열기"
                  className="hdp-goldline fixed inset-x-4 bottom-4 z-30 shadow-[0_12px_30px_rgba(0,0,0,0.6)] sm:static sm:shadow-none"
                  style={{ paddingBottom: 1 }}
                >
                  <span className="flex h-12 items-center justify-center gap-2 bg-gradient-to-b from-[#2A2113] to-[#17110A] px-5 font-kr-display text-base font-black text-[#EFDDB0] shadow-[inset_0_1px_0_rgba(255,240,200,0.3)] sm:h-10 sm:text-sm">
                    <Trophy className="h-4 w-4" aria-hidden="true" />
                    결승전 3판 2선승
                  </span>
                </button>
              </div>
            </div>

            <ul className="grid grid-cols-1 lg:grid-cols-2 lg:gap-x-10">
              {GAMES_REGISTRY.map((game) => (
                <li key={game.id} className="border-b border-white/10">
                  <button
                    type="button"
                    onClick={() => { sound.click(); onSelectGame(game.id); }}
                    className="group flex w-full items-center gap-3.5 py-3.5 text-left transition-colors hover:bg-white/[0.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9BE7E] sm:gap-5 sm:py-5"
                  >
                    <GameEmblem gameId={game.id} className="h-11 w-11 shrink-0 sm:h-14 sm:w-14" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-kr-display text-lg font-black text-[#F6EEDC] sm:text-2xl">{game.title}</span>
                      <span className="mt-0.5 block truncate text-xs text-[#B5AC98] sm:text-sm">{GAME_HOOKS[game.id]}</span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1 text-[11px] text-[#9F9378]">
                      <span>{game.duration}</span>
                      {game.hiddenInfo && (
                        <span className="inline-flex items-center gap-1">
                          <EyeOff className="h-3 w-3" aria-hidden="true" />
                          비밀
                        </span>
                      )}
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[#6E6656] transition-transform group-hover:translate-x-0.5 group-hover:text-[#D9BE7E]" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>

      <footer className="mx-auto w-full max-w-6xl px-4 pb-24 text-center text-[11px] text-[#5B5548] sm:px-6 sm:pb-5">
        게임 아이콘:{' '}
        <a href="https://game-icons.net" target="_blank" rel="noreferrer" className="underline decoration-dotted hover:text-[#B5AC98]">
          game-icons.net
        </a>{' '}
        (Delapouite, Lorc, CC BY 3.0) · v12.11
      </footer>
    </div>
  );
}
