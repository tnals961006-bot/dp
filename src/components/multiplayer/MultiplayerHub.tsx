import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  KeyRound,
  QrCode,
  Smartphone,
  Tv,
} from 'lucide-react';
import type { PlayersMap, SoundEffects } from '../../games/types';
import type { UseRoomSyncResult } from '../../hooks/useRoomSync';
import { isValidRoomCode } from '../../multiplayer/protocol';
import type { ParsedRoomJoinQuery } from '../../utils/qrJoin';
import { BorderBeamCard } from '../common/BorderBeamCard';
import { DisplayRoomView } from './DisplayRoomView';
import { PhoneRoomView } from './PhoneRoomView';

interface MultiplayerHubProps {
  players: PlayersMap;
  sound: SoundEffects;
  roomSync: UseRoomSyncResult;
  onSwitchToLocalMode: () => void;
  initialQrJoin?: ParsedRoomJoinQuery | null;
}

export function MultiplayerHub({
  players,
  sound,
  roomSync,
  onSwitchToLocalMode,
  initialQrJoin = null,
}: MultiplayerHubProps) {
  const [p1Code, setP1Code] = useState<string>(
    initialQrJoin?.role === 'p1' ? initialQrJoin.roomCode : ''
  );
  const [p2Code, setP2Code] = useState<string>(
    initialQrJoin?.role === 'p2' ? initialQrJoin.roomCode : ''
  );
  const [p1Name, setP1Name] = useState<string>(players.player1.name);
  const [p2Name, setP2Name] = useState<string>(players.player2.name);

  useEffect(() => {
    if (!initialQrJoin) return;
    if (initialQrJoin.role === 'p1') {
      setP1Code(initialQrJoin.roomCode);
    } else if (initialQrJoin.role === 'p2') {
      setP2Code(initialQrJoin.roomCode);
    }
  }, [initialQrJoin]);

  // Active room view routing (auto-restored on refresh via localStorage)
  if (roomSync.roomCode && roomSync.role === 'display') {
    return <DisplayRoomView roomSync={roomSync} sound={sound} />;
  }
  if (
    roomSync.roomCode &&
    (roomSync.role === 'p1' || roomSync.role === 'p2')
  ) {
    return (
      <PhoneRoomView
        role={roomSync.role}
        roomSync={roomSync}
        sound={sound}
      />
    );
  }

  const isBusy = roomSync.status === 'connecting';

  return (
    <div className="flex flex-1 flex-col gap-5">
      {/* QR Auto-Join Detected Banner */}
      {initialQrJoin && (
        <div
          role="status"
          data-testid="qr-autojoin-notice"
          className="flex items-center gap-2.5 border border-[#D4A84B]/70 bg-[#D4A84B]/12 px-4 py-3 text-xs font-semibold text-[#F3F4F6] break-keep"
        >
          <QrCode
            className="h-4 w-4 shrink-0 text-[#D4A84B]"
            aria-hidden="true"
          />
          <span>
            QR 자동 입장 감지 — 방{' '}
            <strong className="font-mono tabular-nums text-[#D4A84B]">
              {initialQrJoin.roomCode}
            </strong>{' '}
            (
            {initialQrJoin.role === 'p1'
              ? 'P1 ● 골드'
              : 'P2 ◆ 스틸 블루'}
            ) 코드가 자동 입력되었습니다.
          </span>
        </div>
      )}

      {/* Firebase Placeholder Configuration Guide Banner */}
      {!roomSync.isConfigured && (
        <div
          role="status"
          data-testid="firebase-placeholder-banner"
          className="flex flex-col items-start justify-between gap-4 border border-[#D4A84B]/60 bg-[#D4A84B]/10 p-4 sm:flex-row sm:items-center sm:p-5"
        >
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <AlertTriangle
              className="mt-0.5 h-5 w-5 shrink-0 text-[#D4A84B]"
              aria-hidden="true"
            />
            <div className="min-w-0 break-keep">
              <p className="text-sm font-bold text-[#F3F4F6]">
                Firebase Realtime Database 설정이 필요합니다 (플레이스홀더 상태)
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#B4BCCF]">
                실시간 3기기 멀티플레이를 사용하려면{' '}
                <code className="border border-[#283044] bg-[#0B0D14] px-1.5 py-0.5 font-mono text-[11px] text-[#D4A84B]">
                  src/config/firebase.ts
                </code>
                의 <code className="font-mono text-[#F3F4F6]">firebaseConfig</code>에
                본인 프로젝트의 <code className="font-mono">apiKey</code>,{' '}
                <code className="font-mono">databaseURL</code>,{' '}
                <code className="font-mono">projectId</code>,{' '}
                <code className="font-mono">appId</code>를 입력해 주세요. 설정 전에도{' '}
                <strong className="text-[#F3F4F6]">1기기 같이하기</strong> 모드는
                그대로 플레이할 수 있습니다.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              sound.click();
              onSwitchToLocalMode();
            }}
            className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 border border-[#D4A84B] bg-[#0B0D14] px-3.5 text-xs font-bold text-[#D4A84B] transition-colors hover:bg-[#D4A84B] hover:text-[#0B0D14] whitespace-nowrap"
          >
            <span>1기기 모드로 돌아가기</span>
          </button>
        </div>
      )}

      {/* Connection / Validation Error Notice */}
      {roomSync.connectionError && (
        <div
          role="alert"
          className="flex items-center gap-2.5 border border-[#C0392B] bg-[#C0392B]/15 px-4 py-3 text-xs font-semibold text-[#FCA5A5] break-keep"
        >
          <AlertTriangle
            className="h-4 w-4 shrink-0 text-[#EF4444]"
            aria-hidden="true"
          />
          <span>{roomSync.connectionError}</span>
        </div>
      )}

      {/* 3-Role Selection Grid: DISPLAY + P1 Phone + P2 Phone */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Role 1: DISPLAY (StandbyME / TV / Shared Screen) */}
        <BorderBeamCard
          active={!initialQrJoin}
          variant="gold"
          innerClassName="flex flex-col justify-between p-5"
        >
          <section aria-label="공용 화면 역할" className="flex h-full flex-col justify-between">
            <div>
              <div className="flex items-center gap-2.5">
                <div className="flex h-11 w-11 items-center justify-center border border-[#D4A84B] bg-[#0B0D14]">
                  <Tv className="h-5 w-5 text-[#D4A84B]" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#C8A24C]">스탠바이미에서</p>
                  <h2 className="text-lg font-bold text-[#F3F4F6]">
                    TV 화면 열기
                  </h2>
                </div>
              </div>

              <p className="mt-3 text-xs leading-relaxed text-[#B4BCCF] break-keep">
                방을 만들면 TV에 방 코드와 QR 두 개가 나와요. 폰으로 각자 QR을 찍으면 바로 들어와요.
              </p>

              <ul className="mt-4 space-y-1.5 border-t border-[#283044] pt-3 text-xs text-[#8B93A7]">
                <li>QR을 찍으면 내 자리로 바로 입장</li>
                <li>게임 중에는 화면이 꺼지지 않아요</li>
                <li>새로고침해도 진행 중인 게임이 이어져요</li>
              </ul>
            </div>

            <button
              type="button"
              disabled={isBusy}
              onClick={() => {
                sound.click();
                void roomSync.createRoomAsDisplay({
                  names: {
                    p1: players.player1.name,
                    p2: players.player2.name,
                  },
                  pieces: {
                    p1: players.player1.pieces,
                    p2: players.player2.pieces,
                  },
                });
              }}
              className="mt-5 inline-flex min-h-[48px] w-full items-center justify-center gap-2 bg-[#D4A84B] px-5 py-3 text-sm font-bold text-[#0B0D14] transition-colors hover:bg-[#EAC46D] disabled:opacity-50 whitespace-nowrap"
            >
              <span>{isBusy ? '방 생성 중...' : 'TV에 방 만들기'}</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
          </section>
        </BorderBeamCard>

        {/* Role 2: Player 1 Phone (Gold) */}
        <BorderBeamCard
          active={initialQrJoin?.role === 'p1'}
          variant="gold"
          innerClassName="flex flex-col justify-between p-5"
        >
          <section aria-label="플레이어 1 역할" className="flex h-full flex-col justify-between">
            <div>
              <div className="flex items-center gap-2.5">
                <div className="flex h-11 w-11 items-center justify-center border border-[#D4A84B] bg-[#0B0D14]">
                  <Smartphone
                    className="h-5 w-5 text-[#D4A84B]"
                    aria-hidden="true"
                  />
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#C8A24C]">폰으로 · 플레이어 1 ●</p>
                  <h2 className="text-lg font-bold text-[#F3F4F6]">
                    {players.player1.name}
                  </h2>
                </div>
              </div>

              <p className="mt-3 text-xs leading-relaxed text-[#B4BCCF] break-keep">
                TV의 플레이어 1 QR을 찍거나 방 코드 4자리를 입력하세요. 내 비밀 정보는 이 폰에만 보여요.
              </p>

              <div className="mt-4 space-y-3">
                <div>
                  <label
                    htmlFor="p1-join-name"
                    className="text-[11px] font-semibold text-[#8B93A7]"
                  >
                    닉네임
                  </label>
                  <input
                    id="p1-join-name"
                    type="text"
                    maxLength={12}
                    value={p1Name}
                    onChange={(e) => setP1Name(e.target.value)}
                    className="mt-1 min-h-[42px] w-full border border-[#283044] bg-[#0B0D14] px-3 text-sm font-medium text-[#F3F4F6] focus:border-[#D4A84B] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="p1-room-code"
                    className="flex items-center gap-1 text-[11px] font-semibold text-[#8B93A7]"
                  >
                    <KeyRound className="h-3 w-3" aria-hidden="true" />
                    <span>4자리 방 코드</span>
                  </label>
                  <input
                    id="p1-room-code"
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    placeholder="0000"
                    value={p1Code}
                    onChange={(e) =>
                      setP1Code(e.target.value.replace(/\D/g, '').slice(0, 4))
                    }
                    className="mt-1 min-h-[44px] w-full border border-[#283044] bg-[#0B0D14] px-3 font-mono text-lg font-bold tracking-[0.3em] text-[#D4A84B] tabular-nums placeholder:text-[#4A5268] focus:border-[#D4A84B] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={isBusy || !isValidRoomCode(p1Code)}
              onClick={() => {
                sound.click();
                void roomSync.joinRoomAsPlayer(p1Code, 'p1', p1Name);
              }}
              className="mt-5 inline-flex min-h-[48px] w-full items-center justify-center gap-2 border border-[#D4A84B] bg-[#0B0D14] px-5 py-3 text-sm font-bold text-[#D4A84B] transition-colors hover:bg-[#D4A84B] hover:text-[#0B0D14] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
            >
              <span>플레이어 1로 입장</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
          </section>
        </BorderBeamCard>

        {/* Role 3: Player 2 Phone (Steel Blue) */}
        <BorderBeamCard
          active={initialQrJoin?.role === 'p2'}
          variant="steel"
          innerClassName="flex flex-col justify-between p-5"
        >
          <section aria-label="플레이어 2 역할" className="flex h-full flex-col justify-between">
            <div>
              <div className="flex items-center gap-2.5">
                <div className="flex h-11 w-11 items-center justify-center border border-[#6B8CAE] bg-[#0B0D14]">
                  <Smartphone
                    className="h-5 w-5 text-[#93B5D6]"
                    aria-hidden="true"
                  />
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#8FA9C4]">폰으로 · 플레이어 2 ◆</p>
                  <h2 className="text-lg font-bold text-[#F3F4F6]">
                    {players.player2.name}
                  </h2>
                </div>
              </div>

              <p className="mt-3 text-xs leading-relaxed text-[#B4BCCF] break-keep">
                TV의 플레이어 2 QR을 찍거나 방 코드 4자리를 입력하세요. 내 비밀 정보는 이 폰에만 보여요.
              </p>

              <div className="mt-4 space-y-3">
                <div>
                  <label
                    htmlFor="p2-join-name"
                    className="text-[11px] font-semibold text-[#8B93A7]"
                  >
                    닉네임
                  </label>
                  <input
                    id="p2-join-name"
                    type="text"
                    maxLength={12}
                    value={p2Name}
                    onChange={(e) => setP2Name(e.target.value)}
                    className="mt-1 min-h-[42px] w-full border border-[#283044] bg-[#0B0D14] px-3 text-sm font-medium text-[#F3F4F6] focus:border-[#6B8CAE] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="p2-room-code"
                    className="flex items-center gap-1 text-[11px] font-semibold text-[#8B93A7]"
                  >
                    <KeyRound className="h-3 w-3" aria-hidden="true" />
                    <span>4자리 방 코드</span>
                  </label>
                  <input
                    id="p2-room-code"
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    placeholder="0000"
                    value={p2Code}
                    onChange={(e) =>
                      setP2Code(e.target.value.replace(/\D/g, '').slice(0, 4))
                    }
                    className="mt-1 min-h-[44px] w-full border border-[#283044] bg-[#0B0D14] px-3 font-mono text-lg font-bold tracking-[0.3em] text-[#93B5D6] tabular-nums placeholder:text-[#4A5268] focus:border-[#6B8CAE] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={isBusy || !isValidRoomCode(p2Code)}
              onClick={() => {
                sound.click();
                void roomSync.joinRoomAsPlayer(p2Code, 'p2', p2Name);
              }}
              className="mt-5 inline-flex min-h-[48px] w-full items-center justify-center gap-2 border border-[#6B8CAE] bg-[#0B0D14] px-5 py-3 text-sm font-bold text-[#93B5D6] transition-colors hover:bg-[#6B8CAE] hover:text-[#0B0D14] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
            >
              <span>플레이어 2로 입장</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
          </section>
        </BorderBeamCard>
      </div>
    </div>
  );
}
