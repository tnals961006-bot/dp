import { useState } from 'react';
import type { GameId as _GameId } from '../games/types';

/** 로비 게임 타일에 쓰는 한 줄 소개 */
const GAME_HOOKS: Record<_GameId, string> = {
  gradation: '색만 보고 숫자를 읽어라',
  'hit-stay': '한계 직전에서 멈춰라',
  'formula-light': '신호등으로 상대 수식을 풀어라',
  'wall-baduk': '벽을 세워 더 넓은 땅을 가둬라',
  'card-janggi': '숨긴 카드 순서로 왕을 노려라',
  'point-omok': '포인트를 걸고 정확히 5목',
};
import {
  Trophy,
  RotateCcw,
  Volume2,
  VolumeX,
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

  const plate = (playerId: PlayerId) => {
    const player = players[playerId];
    const isP1 = playerId === 'player1';
    const accent = isP1 ? '#C8A24C' : '#8FA9C4';
    return (
      <div
        className={`hdp-plate min-w-0 px-3 py-3 sm:px-6 sm:py-5 ${isP1 ? 'hdp-anim-left' : 'hdp-anim-right text-right'}`}
        data-side={isP1 ? 'p1' : 'p2'}
        style={{ ['--plate-accent' as string]: accent }}
      >
        <label htmlFor={`nickname-${playerId}`} className="block text-[11px] font-semibold sm:text-xs" style={{ color: accent }}>
          {isP1 ? '플레이어 1 ●' : '◆ 플레이어 2'}
        </label>
        <div className={`group mt-1 flex items-center gap-2 ${isP1 ? '' : 'flex-row-reverse'}`}>
          <input
            id={`nickname-${playerId}`}
            type="text"
            value={player.name}
            maxLength={12}
            onChange={(event) => onUpdateNickname(playerId, event.target.value)}
            aria-label={isP1 ? '플레이어 1 닉네임' : '플레이어 2 닉네임'}
            className={`w-full min-w-0 border-b border-transparent bg-transparent pb-0.5 font-kr-display text-lg font-bold text-[#F5F1E6] transition-colors hover:border-[#3A4258] focus:border-[#C8A24C] focus:outline-none sm:text-3xl ${isP1 ? '' : 'text-right'}`}
          />
          <Pencil className="hidden h-3.5 w-3.5 shrink-0 text-[#5B6378] opacity-60 group-hover:opacity-100 sm:block" aria-hidden="true" />
        </div>
        <div className={`mt-2 flex items-center gap-2 ${isP1 ? '' : 'justify-end'}`}>
          <PieceBadge count={player.pieces} variant={isP1 ? 'gold' : 'steel'} size="md" label={`${player.name} 보유 피스 ${player.pieces}개`} />
        </div>
      </div>
    );
  };

  const modeOption = (mode: ConnectionMode, title: string, desc: string, Icon: typeof Users) => {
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
        className={`flex min-h-[64px] items-center gap-3 border px-4 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A24C] ${
          active ? 'border-[#C8A24C] bg-[#C8A24C]/10' : 'border-[#262C3B] bg-[#0B0D13]/70 hover:border-[#3A4258]'
        }`}
      >
        <Icon className={`h-5 w-5 shrink-0 ${active ? 'text-[#F1DFA8]' : 'text-[#6B7489]'}`} aria-hidden="true" />
        <span className="min-w-0">
          <span className={`block text-sm font-bold sm:text-base ${active ? 'text-[#F5F1E6]' : 'text-[#B4BCCF]'}`}>{title}</span>
          <span className="block text-xs text-[#8B93A7]">{desc}</span>
        </span>
      </button>
    );
  };

  return (
    <div className="flex min-h-dvh flex-col text-[#F3F4F6]">
      <header className="border-b border-[#1E2330] bg-[#07080C]/90 backdrop-blur-sm">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-2 px-4 py-2.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <BrandCrest className="h-7 w-7 shrink-0" />
            <span className="truncate font-display text-sm font-bold tracking-[0.12em] text-[#E9E3D3] sm:text-base">
              HOME DEVIL&apos;S PLAN
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <ScaleControl onClick={() => sound.click()} />
            <button
              type="button"
              onClick={() => sound.toggleMute()}
              aria-label={sound.isMuted ? '효과음 켜기' : '효과음 끄기'}
              title={sound.isMuted ? '효과음 켜기' : '효과음 끄기'}
              className="flex h-10 w-10 items-center justify-center border border-[#262C3B] bg-[#10131C] text-[#B4BCCF] transition-colors hover:border-[#C8A24C] hover:text-[#F3F4F6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A24C]"
            >
              {sound.isMuted ? <VolumeX className="h-4 w-4" aria-hidden="true" /> : <Volume2 className="h-4 w-4 text-[#C8A24C]" aria-hidden="true" />}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-4 sm:gap-8 sm:px-6 sm:py-6">
        {!isInActiveRoom && (
          <section aria-labelledby="stage-title" className="hdp-stage px-3 pb-4 pt-5 sm:px-8 sm:pb-7 sm:pt-8">
            <h1 id="stage-title" className="sr-only">HOME DEVIL&apos;S PLAN — 오늘의 대결</h1>
            <div className="relative flex flex-col items-center">
              <BrandCrest className="hdp-anim-crest hdp-crest-glow h-16 w-16 sm:h-24 sm:w-24" />
              <p className="mt-2 font-display text-lg font-bold tracking-[0.18em] text-[#F1DFA8] sm:text-3xl">
                HOME DEVIL&apos;S PLAN
              </p>
              <p className="mt-1 text-xs text-[#8B93A7] sm:text-sm">둘만의 두뇌 서바이벌 · 이기면 피스 1개</p>
            </div>

            <div className="relative mt-5 grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:mt-7 sm:gap-6">
              {plate('player1')}
              <span className="hdp-anim-vs font-display text-lg font-bold text-[#C8A24C] sm:text-3xl" aria-hidden="true">
                VS
              </span>
              {plate('player2')}
            </div>

            <div role="tablist" aria-label="플레이 방식" className="relative mt-5 grid grid-cols-1 gap-2 sm:mt-6 sm:grid-cols-2 sm:gap-3">
              {modeOption('local', '한 기기로 함께', '화면 하나를 번갈아 보며 플레이', Users)}
              {modeOption('multiplayer', 'TV + 각자 폰', '스탠바이미에 띄우고 폰으로 조작', Radio)}
            </div>
            <span className="hdp-stage-floor" aria-hidden="true" />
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
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 id="game-collection-heading" className="font-kr-display text-xl font-bold text-[#F5F1E6] sm:text-2xl">
                  어떤 게임으로 붙을까요?
                </h2>
                <p className="mt-1 text-xs text-[#8B93A7] sm:text-sm">게임을 누르면 바로 시작해요. 규칙은 게임 화면 위쪽에서 볼 수 있어요</p>
              </div>
              <div className="flex items-center gap-2">
                {confirmingReset ? (
                  <>
                    <button type="button" onClick={() => { sound.click(); onResetPieces(); setConfirmingReset(false); }} className="h-10 bg-[#B23A2B] px-3 text-xs font-bold text-white hover:bg-[#C8483A]">
                      피스 0으로
                    </button>
                    <button type="button" onClick={() => { sound.click(); setConfirmingReset(false); }} className="h-10 border border-[#262C3B] px-3 text-xs text-[#B4BCCF] hover:text-[#F3F4F6]">
                      취소
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => { sound.click(); setConfirmingReset(true); }}
                    className="inline-flex h-10 items-center gap-1.5 px-2 text-xs text-[#8B93A7] transition-colors hover:text-[#E56B5E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A24C]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    피스 초기화
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => { sound.click(); onOpenFinalsSetup(); }}
                  aria-label="결승전 3판 2선승 모드 열기"
                  className="inline-flex h-10 items-center gap-2 border border-[#C8A24C] bg-[#C8A24C]/10 px-4 text-sm font-bold text-[#F1DFA8] transition-colors hover:bg-[#C8A24C] hover:text-[#0B0D14] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A24C]"
                >
                  <Trophy className="h-4 w-4" aria-hidden="true" />
                  결승전 3판 2선승
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-3">
              {GAMES_REGISTRY.map((game) => (
                <button
                  key={game.id}
                  type="button"
                  onClick={() => { sound.click(); onSelectGame(game.id); }}
                  className="hdp-tile group flex flex-col break-keep p-3 text-left focus-visible:outline-none sm:p-5"
                  style={{ ['--tile-accent' as string]: GAME_ACCENT[game.id] }}
                >
                  <div className="flex items-center gap-3 sm:items-start">
                    <GameEmblem gameId={game.id} className="h-11 w-11 shrink-0 sm:h-16 sm:w-16" />
                    <div className="min-w-0">
                      <h3 className="font-kr-display text-base font-bold leading-tight text-[#F5F1E6] sm:text-2xl">{game.title}</h3>
                      <p className="mt-1 hidden text-sm font-medium text-[#E2C982] sm:block">{GAME_HOOKS[game.id]}</p>
                    </div>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[#C9CDD8] sm:hidden">{GAME_HOOKS[game.id]}</p>
                  <p className="mt-3 hidden text-sm leading-relaxed text-[#9AA2B4] sm:line-clamp-2">{game.tagline}</p>
                  <div className="mt-auto flex flex-wrap gap-1.5 pt-3">
                    <span className="border border-[#2A3142] px-2 py-0.5 text-[11px] text-[#AEB5C5]">{game.duration}</span>
                    <span className="hidden border border-[#2A3142] px-2 py-0.5 text-[11px] text-[#AEB5C5] sm:inline">{game.category}</span>
                    {game.hiddenInfo && (
                      <span className="inline-flex items-center gap-1 border border-[#2A3142] px-2 py-0.5 text-[11px] text-[#AEB5C5]">
                        <EyeOff className="h-3 w-3" aria-hidden="true" />
                        비밀 정보
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}
      </main>

      <footer className="mx-auto w-full max-w-6xl px-4 pb-5 text-center text-[11px] text-[#5B6378] sm:px-6">
        게임 아이콘:{' '}
        <a href="https://game-icons.net" target="_blank" rel="noreferrer" className="underline decoration-dotted hover:text-[#B4BCCF]">
          game-icons.net
        </a>{' '}
        (Delapouite, Lorc, CC BY 3.0) · v12.09
      </footer>
    </div>
  );
}
