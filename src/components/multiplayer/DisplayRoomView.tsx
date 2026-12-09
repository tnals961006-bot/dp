import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { QRCodeSVG } from 'qrcode.react';
import {
  ArrowLeft,
  Crown,
  Flame,
  LogOut,
  Play,
  QrCode,
  Radio,
  Tv,
  Volume2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { GAMES_REGISTRY, getGameById } from '../../games/registry';
import type { SoundEffects } from '../../games/types';
import type { UseRoomSyncResult } from '../../hooks/useRoomSync';
import { useWakeLock } from '../../hooks/useWakeLock';
import { fireConfetti } from '../../utils/confetti';
import { buildRoomJoinUrl } from '../../utils/qrJoin';
import { BorderBeamCard } from '../common/BorderBeamCard';
import { CountUpNumber } from '../common/CountUpNumber';
import { GameEmblem } from '../common/GameEmblem';

interface DisplayRoomViewProps {
  roomSync: UseRoomSyncResult;
  sound: SoundEffects;
}

export function DisplayRoomView({ roomSync, sound }: DisplayRoomViewProps) {
  const [audioUnlocked, setAudioUnlocked] = useState<boolean>(false);
  const { isActive: wakeLockActive } = useWakeLock(true);
  const lastCelebratedKeyRef = useRef<string | null>(null);

  const { roomCode, publicState, presence } = roomSync;

  // Fire confetti & victory fanfare ONLY on DISPLAY when a match concludes
  useEffect(() => {
    if (!publicState || publicState.stage !== 'result' || !publicState.winnerRole) {
      return;
    }
    const key = `${publicState.roomCode}-${publicState.round}-${publicState.winnerRole}`;
    if (lastCelebratedKeyRef.current === key) return;
    lastCelebratedKeyRef.current = key;
    fireConfetti(publicState.winnerRole, false);
    sound.gameVictory();
  }, [publicState, sound]);

  if (!roomCode || !publicState) {
    return (
      <div className="flex flex-1 items-center justify-center border border-[#283044] bg-[#141824] p-8 text-sm text-[#8B93A7]">
        방 상태를 불러오는 중입니다...
      </div>
    );
  }

  const p1Connected = Boolean(presence.p1?.connected);
  const p2Connected = Boolean(presence.p2?.connected);
  const selectedGameDef = publicState.selectedGame
    ? getGameById(publicState.selectedGame)
    : null;

  const submittedMap = (publicState.gamePublic?.submitted as
    | { p1?: boolean; p2?: boolean }
    | undefined) ?? { p1: false, p2: false };
  const lastReveal = publicState.gamePublic?.lastReveal as
    | { p1: number; p2: number }
    | null
    | undefined;
  const readyMap = (publicState.gamePublic?.ready as
    | { p1?: boolean; p2?: boolean }
    | undefined) ?? { p1: false, p2: false };

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://localhost';
  const pathname =
    typeof window !== 'undefined' ? window.location.pathname : '/';
  const p1JoinUrl = buildRoomJoinUrl(origin, pathname, roomCode, 'p1');
  const p2JoinUrl = buildRoomJoinUrl(origin, pathname, roomCode, 'p2');

  return (
    <div className="flex flex-1 flex-col gap-4">
      {/* StandbyME First-Screen Audio Autoplay Unlock Banner */}
      {!audioUnlocked && (
        <BorderBeamCard active variant="gold" innerClassName="px-5 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Volume2
                className="h-5 w-5 shrink-0 text-[#D4A84B]"
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-bold text-[#F3F4F6]">
                  스탠바이미 공용 화면 사운드 활성화
                </p>
                <p className="text-xs text-[#B4BCCF]">
                  브라우저 자동재생 제한을 해제해야 카운트다운·공개 효과음이 공용
                  화면에서 출력됩니다.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setAudioUnlocked(true);
                if (sound.isMuted) {
                  sound.toggleMute();
                }
                sound.reveal();
              }}
              className="inline-flex min-h-[44px] items-center gap-2 bg-[#D4A84B] px-5 py-2.5 text-sm font-bold text-[#0B0D14] transition-colors hover:bg-[#EAC46D] whitespace-nowrap"
            >
              <Volume2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>소리 켜고 시작</span>
            </button>
          </div>
        </BorderBeamCard>
      )}

      {/* Top Row: Giant Room Code + Side-by-Side P1/P2 QR Codes + Connected Status Cards */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Room Code & Host Exit */}
        <BorderBeamCard
          active={publicState.stage === 'lobby'}
          variant="gold"
          className="xl:col-span-4"
          innerClassName="flex flex-col justify-between gap-4 p-5"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2 text-xs text-[#D4A84B]">
                <Tv className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="font-semibold">공용 화면 (DISPLAY)</span>
                {wakeLockActive && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#2ECC71]">Wake Lock</span>
                  </>
                )}
              </div>
              <p className="mt-1 text-xs text-[#8B93A7]">
                QR을 스캔하거나 아래 4자리 코드로 바로 입장하세요
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                sound.click();
                void roomSync.leaveRoom();
              }}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 border border-[#283044] bg-[#0B0D14] px-2.5 text-xs font-semibold text-[#B4BCCF] transition-colors hover:border-[#C0392B] hover:text-[#FCA5A5] whitespace-nowrap"
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>나가기</span>
            </button>
          </div>

          <div
            data-testid="display-room-code"
            className="border border-[#D4A84B]/80 bg-[#0B0D14] px-5 py-3 text-center font-mono text-4xl font-bold tracking-[0.28em] text-[#D4A84B] tabular-nums sm:text-5xl"
          >
            {roomCode}
          </div>
        </BorderBeamCard>

        {/* P1 ● Gold & P2 ◆ Steel Blue QR + Animated Connection Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:col-span-8">
          {(
            [
              {
                role: 'p1' as const,
                symbol: 'P1 ●',
                title: 'P1 골드 입장 QR',
                subtitle: 'PLAYER 1 · GOLD',
                accent: '#D4A84B',
                textHex: '#D4A84B',
                variant: 'gold' as const,
                joinUrl: p1JoinUrl,
                connected: p1Connected,
                ready: Boolean(readyMap.p1),
              },
              {
                role: 'p2' as const,
                symbol: 'P2 ◆',
                title: 'P2 스틸 블루 입장 QR',
                subtitle: 'PLAYER 2 · STEEL',
                accent: '#6B8CAE',
                textHex: '#93B5D6',
                variant: 'steel' as const,
                joinUrl: p2JoinUrl,
                connected: p2Connected,
                ready: Boolean(readyMap.p2),
              },
            ] as const
          ).map((slot) => (
            <motion.div
              key={slot.role}
              initial={false}
              animate={
                slot.connected
                  ? { scale: [0.97, 1.02, 1], opacity: 1 }
                  : { scale: 1, opacity: 0.95 }
              }
              transition={{ duration: 0.45, ease: 'easeOut' }}
            >
              <BorderBeamCard
                active={slot.connected}
                variant={slot.variant}
                className="h-full"
                innerClassName="flex items-center justify-between gap-4 p-4"
              >
                <div className="flex min-w-0 flex-1 flex-col justify-between self-stretch">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className="font-mono text-xs font-bold tracking-wider"
                        style={{ color: slot.textHex }}
                      >
                        {slot.symbol}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-bold ${
                          slot.connected ? 'text-[#2ECC71]' : 'text-[#6B7280]'
                        }`}
                      >
                        {slot.connected ? (
                          <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>{slot.connected ? '접속 완료' : '스캔 대기'}</span>
                      </span>
                    </div>

                    <p className="mt-1.5 truncate text-base font-bold text-[#F3F4F6]">
                      {publicState.names[slot.role]}
                    </p>
                    <p className="mt-0.5 font-mono text-xs tabular-nums text-[#8B93A7]">
                      보유 피스{' '}
                      <CountUpNumber
                        value={publicState.pieces[slot.role]}
                        className="font-bold text-[#F3F4F6]"
                      />
                      P
                    </p>
                  </div>

                  <div className="mt-3 flex items-center gap-1.5 text-[11px]">
                    <QrCode
                      className="h-3.5 w-3.5 shrink-0"
                      style={{ color: slot.textHex }}
                      aria-hidden="true"
                    />
                    <span className="truncate font-semibold" style={{ color: slot.textHex }}>
                      {publicState.stage === 'lobby' && slot.connected
                        ? slot.ready
                          ? '경기 준비 완료'
                          : '입장 완료 · 준비 대기'
                        : slot.title}
                    </span>
                  </div>
                </div>

                {/* High-contrast Scannable QR Code (shown prominently in Lobby) */}
                {publicState.stage === 'lobby' && (
                  <div
                    data-testid={`display-qr-${slot.role}`}
                    className="shrink-0 border-2 bg-white p-2"
                    style={{ borderColor: slot.accent }}
                    title={slot.joinUrl}
                  >
                    <QRCodeSVG
                      value={slot.joinUrl}
                      size={104}
                      level="M"
                      bgColor="#FFFFFF"
                      fgColor="#0B0D14"
                    />
                  </div>
                )}
              </BorderBeamCard>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Stage 1: DISPLAY LOBBY (Penalty + Game Picker + Launch) */}
      {publicState.stage === 'lobby' && (
        <div className="flex flex-1 flex-col gap-4 border border-[#283044] bg-[#141824] p-5">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#283044] pb-4">
            <div className="min-w-0 flex-1">
              <label
                htmlFor="mp-display-penalty"
                className="flex items-center gap-1.5 text-xs font-bold text-[#F3F4F6]"
              >
                <Flame
                  className="h-3.5 w-3.5 text-[#C0392B]"
                  aria-hidden="true"
                />
                <span>오늘의 감옥동 벌칙 (실시간 동기화)</span>
              </label>
              <input
                id="mp-display-penalty"
                type="text"
                value={publicState.penalty}
                maxLength={40}
                onChange={(e) =>
                  void roomSync.displayUpdatePenalty(e.target.value)
                }
                className="mt-2 min-h-[42px] w-full max-w-md border border-[#283044] bg-[#0B0D14] px-3 text-sm text-[#F3F4F6] focus:border-[#D4A84B] focus:outline-none"
              />
            </div>

            <button
              type="button"
              disabled={!publicState.selectedGame}
              onClick={() => {
                sound.reveal();
                void roomSync.displayStartSelectedGame();
              }}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 bg-[#D4A84B] px-6 py-2.5 text-sm font-bold text-[#0B0D14] transition-colors hover:bg-[#EAC46D] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
            >
              <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {selectedGameDef
                  ? `[${selectedGameDef.title}] 경기 시작`
                  : '아래에서 게임을 선택하세요'}
              </span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {GAMES_REGISTRY.map((game) => {
              const isSelected = publicState.selectedGame === game.id;
              return (
                <BorderBeamCard
                  key={game.id}
                  active={isSelected}
                  variant="gold"
                >
                  <button
                    type="button"
                    onClick={() => {
                      sound.click();
                      void roomSync.displaySelectGame(game.id);
                    }}
                    className="flex h-full w-full items-start gap-3 p-4 text-left transition-colors hover:bg-[#1C2233]/60"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center border border-[#283044] bg-[#0B0D14]">
                      <GameEmblem gameId={game.id} className="h-6 w-6" />
                    </div>
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-bold ${
                          isSelected ? 'text-[#D4A84B]' : 'text-[#F3F4F6]'
                        }`}
                      >
                        {game.title}
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-xs text-[#8B93A7]">
                        {game.tagline}
                      </p>
                    </div>
                  </button>
                </BorderBeamCard>
              );
            })}
          </div>
        </div>
      )}

      {/* Stage 2 & 3: DISPLAY LIVE GAME STAGE / RESULT */}
      {(publicState.stage === 'game' || publicState.stage === 'result') && (
        <div className="flex flex-1 flex-col justify-between gap-4 border border-[#283044] bg-[#141824] p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#283044] pb-4">
            <div className="flex items-center gap-3">
              {selectedGameDef && (
                <GameEmblem gameId={selectedGameDef.id} className="h-8 w-8" />
              )}
              <div>
                <p className="font-mono text-xs tabular-nums text-[#D4A84B]">
                  ROUND {publicState.round} · LIVE MULTIPLAYER
                </p>
                <h2 className="text-xl font-bold text-[#F3F4F6]">
                  {selectedGameDef?.title ?? '실시간 대결'}
                </h2>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                sound.click();
                void roomSync.displayReturnToLobby();
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 border border-[#283044] bg-[#0B0D14] px-4 text-xs font-semibold text-[#F3F4F6] transition-colors hover:border-[#D4A84B] hover:text-[#D4A84B] whitespace-nowrap"
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>로비로 돌아가기</span>
            </button>
          </div>

          {/* Center Scoreboard & Live Submission Indicators */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {(
              [
                {
                  role: 'p1' as const,
                  symbol: 'P1 ●',
                  accent: '#D4A84B',
                  variant: 'gold' as const,
                  submitted: Boolean(submittedMap.p1),
                  revealVal: lastReveal?.p1 ?? null,
                },
                {
                  role: 'p2' as const,
                  symbol: 'P2 ◆',
                  accent: '#93B5D6',
                  variant: 'steel' as const,
                  submitted: Boolean(submittedMap.p2),
                  revealVal: lastReveal?.p2 ?? null,
                },
              ] as const
            ).map((p) => {
              const isActiveTurn =
                publicState.stage === 'game' &&
                (publicState.turn === p.role || publicState.turn === 'both') &&
                !p.submitted;
              const isWinner =
                publicState.stage === 'result' &&
                publicState.winnerRole === p.role;

              return (
                <BorderBeamCard
                  key={p.role}
                  active={isActiveTurn || isWinner}
                  variant={p.variant}
                  innerClassName="flex flex-col items-center p-6 text-center"
                >
                  <p className="text-sm font-bold" style={{ color: p.accent }}>
                    <span className="mr-1.5 font-mono text-xs">{p.symbol}</span>
                    {publicState.names[p.role]}
                  </p>
                  <p className="mt-2 text-4xl font-bold text-[#F3F4F6]">
                    <CountUpNumber value={publicState.scores[p.role]} />
                    <span className="ml-1 text-sm font-normal text-[#8B93A7]">
                      점
                    </span>
                  </p>

                  {publicState.stage === 'game' && (
                    <p
                      className={`mt-3 inline-flex items-center gap-1.5 text-xs font-semibold ${
                        p.submitted ? 'text-[#2ECC71]' : 'text-[#8B93A7]'
                      }`}
                    >
                      <Radio className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {p.submitted ? '비밀 제출 완료' : '폰 입력 대기 중...'}
                      </span>
                    </p>
                  )}

                  {p.revealVal !== null && (
                    <p className="mt-2 font-mono text-xs tabular-nums text-[#B4BCCF]">
                      직전 라운드 공개:{' '}
                      <strong style={{ color: p.accent }}>{p.revealVal}</strong>
                    </p>
                  )}
                </BorderBeamCard>
              );
            })}
          </div>

          {/* Status Banner / Result Footer */}
          <div className="border border-[#283044] bg-[#0B0D14] p-4 text-center">
            {publicState.stage === 'result' && publicState.winnerRole ? (
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 text-lg font-bold text-[#D4A84B]">
                  <Crown className="h-5 w-5" aria-hidden="true" />
                  <span>
                    {publicState.winnerRole === 'p1' ? 'P1 ●' : 'P2 ◆'}{' '}
                    {publicState.names[publicState.winnerRole]} 최종 승리! (+1
                    피스)
                  </span>
                </div>
                <p className="text-xs text-[#FCA5A5]">
                  오늘의 감옥동 벌칙 확정: {publicState.penalty || '벌칙 없음'}
                </p>
              </div>
            ) : (
              <>
                <p className="text-sm font-semibold text-[#F3F4F6]">
                  {publicState.statusBanner}
                </p>
                {publicState.lastActionLog && (
                  <p className="mt-1 text-xs text-[#8B93A7]">
                    {publicState.lastActionLog}
                  </p>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
