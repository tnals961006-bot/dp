import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Crown,
  LogOut,
  Send,
  Smartphone,
  Tv,
  X,
} from 'lucide-react';
import { getGameById } from '../../games/registry';
import type { SoundEffects } from '../../games/types';
import type { UseRoomSyncResult } from '../../hooks/useRoomSync';
import type { PlayerRole } from '../../multiplayer/types';
import { vibrateTurnArrival } from '../../utils/haptics';
import { BorderBeamCard } from '../common/BorderBeamCard';
import { CountUpNumber } from '../common/CountUpNumber';
import { HoldToConfirmButton } from '../common/HoldToConfirmButton';
import { HoldToPeekBox } from '../common/HoldToPeekBox';
import { safeParse } from '../../multiplayer/engine';
import { EnginePhone } from '../../multiplayer/views';
import { CountdownOverlay, useCountdownOnStart } from './arena/Countdown';

interface PhoneRoomViewProps {
  role: PlayerRole;
  roomSync: UseRoomSyncResult;
  sound: SoundEffects;
}

export function PhoneRoomView({ role, roomSync, sound }: PhoneRoomViewProps) {
  const [selectedValue, setSelectedValue] = useState<number>(5);
  const { roomCode, publicState, privateState, presence, toastError } = roomSync;
  const enginePublic = safeParse<unknown>(publicState?.gameViewJson);
  const enginePrivate = safeParse<unknown>(privateState?.gameViewJson);
  // 같은 화면 상태에서 두 번 누르는 중복 전송 방지 (화면이 바뀌거나 오류가 오면 다시 허용)
  const viewKey = `${publicState?.gameViewJson ?? ''}|${privateState?.gameViewJson ?? ''}`;
  const sentForRef = useRef<string | null>(null);
  useEffect(() => {
    sentForRef.current = null;
  }, [toastError?.id]);
  const sendEngineAction = (a: unknown) => {
    if (sentForRef.current === viewKey) return;
    sentForRef.current = viewKey;
    void roomSync.sendGameAction(a);
  };
  const prevCanActRef = useRef<boolean>(false);
  const [counting, endCount] = useCountdownOnStart(publicState?.stage);

  useEffect(() => {
    const canActNow = Boolean(privateState?.canAct);
    if (canActNow && !prevCanActRef.current) {
      vibrateTurnArrival();
    }
    prevCanActRef.current = canActNow;
  }, [privateState?.canAct, publicState?.round, publicState?.stage]);

  const isP1 = role === 'p1';
  const accent = isP1 ? '#D4A84B' : '#6B8CAE';
  const textHex = isP1 ? '#D4A84B' : '#93B5D6';
  const roleSymbol = isP1 ? 'P1 ●' : 'P2 ◆';
  const beamVariant = isP1 ? 'gold' : 'steel';

  const selectedGameDef = publicState?.selectedGame
    ? getGameById(publicState.selectedGame)
    : null;
  const readyMap = (publicState?.gamePublic?.ready as
    | { p1?: boolean; p2?: boolean }
    | undefined) ?? { p1: false, p2: false };
  const isReady = Boolean(readyMap[role]);

  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4">
      {counting && (
        <CountdownOverlay
          onStart={() => {
            if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
              try {
                navigator.vibrate(150);
              } catch {
                // 진동을 막는 브라우저는 그냥 넘어감
              }
            }
          }}
          onDone={endCount}
        />
      )}
      {/* Error Toast pushed from DISPLAY to `/rooms/{code}/private/{myRole}/error` */}
      {toastError && (
        <div
          role="alert"
          className="flex items-start justify-between gap-2.5 border border-[#C0392B] bg-[#C0392B]/20 px-4 py-3 text-xs font-semibold text-[#FCA5A5]"
        >
          <div className="flex items-start gap-2">
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-[#EF4444]"
              aria-hidden="true"
            />
            <span>{toastError.message}</span>
          </div>
          <button
            type="button"
            onClick={() => roomSync.dismissToastError()}
            aria-label="오류 안내 닫기"
            className="text-[#FCA5A5] hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Compact Player Controller Header */}
      <BorderBeamCard
        active={Boolean(privateState?.canAct)}
        variant={beamVariant}
        innerClassName="flex items-center justify-between gap-3 px-4 py-3"
      >
        <div className="flex items-center gap-2.5">
          <Smartphone
            className="h-5 w-5 shrink-0"
            style={{ color: textHex }}
            aria-hidden="true"
          />
          <div>
            <p
              className="font-mono text-[11px] font-bold tabular-nums"
              style={{ color: textHex }}
            >
              {roleSymbol} · {isP1 ? 'GOLD' : 'STEEL'} · 방 {roomCode}
            </p>
            <p className="text-sm font-bold text-[#F3F4F6]">
              {publicState?.names[role] ??
                presence[role]?.name ??
                (isP1 ? '플레이어 1' : '플레이어 2')}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            void roomSync.leaveRoom();
          }}
          className="inline-flex h-9 items-center gap-1 border border-[#283044] bg-[#0B0D14] px-2.5 text-xs text-[#B4BCCF] hover:border-[#C0392B] hover:text-[#FCA5A5] whitespace-nowrap"
        >
          <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>나가기</span>
        </button>
      </BorderBeamCard>

      {/* Auto-Switched Content driven strictly by publicState.stage */}
      {!publicState ? (
        <div className="flex flex-1 items-center justify-center border border-[#283044] bg-[#141824] p-8 text-center text-sm text-[#8B93A7]">
          공용 화면(DISPLAY)의 방 정보를 동기화하고 있습니다...
        </div>
      ) : publicState.stage === 'lobby' ? (
        <div className="flex flex-1 flex-col justify-between gap-4 border border-[#283044] bg-[#141824] p-5">
          <div>
            <p className="text-xs font-semibold text-[#8B93A7]">
              공용 화면(DISPLAY) 대기실 연동 중
            </p>
            <h2 className="mt-1.5 text-xl font-bold text-[#F3F4F6]">
              {selectedGameDef
                ? `선택된 게임: ${selectedGameDef.title}`
                : '게임 선택 대기 중'}
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#B4BCCF] break-keep">
              {privateState?.prompt ??
                '공용 화면에서 게임을 시작하면 휴대폰 컨트롤러가 자동으로 전환됩니다.'}
            </p>

          </div>

          <button
            type="button"
            onClick={() => {
              void roomSync.sendInput('READY_TOGGLE', {}, 0);
            }}
            className="inline-flex min-h-[56px] w-full items-center justify-center gap-2 px-5 py-3 text-sm font-bold transition-colors whitespace-nowrap"
            style={{
              backgroundColor: isReady ? '#2ECC71' : accent,
              color: '#0B0D14',
            }}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{isReady ? '준비 완료됨 (눌러서 해제)' : '경기 준비 완료'}</span>
          </button>
        </div>
      ) : (publicState.stage === 'game' || publicState.stage === 'result') &&
        enginePublic &&
        publicState.selectedGame ? (
        <div className="flex flex-1 flex-col gap-3">
          <EnginePhone
            gameId={publicState.selectedGame}
            role={role}
            view={enginePrivate}
            publicView={enginePublic}
            names={publicState.names}
            sound={sound}
            send={sendEngineAction}
          />
        </div>
      ) : publicState.stage === 'game' ? (
        <div className="flex flex-1 flex-col justify-between gap-4 border border-[#283044] bg-[#141824] p-5">
          <div>
            <div className="flex items-center justify-between text-xs text-[#8B93A7]">
              <span
                className="font-mono font-bold tabular-nums"
                style={{ color: textHex }}
              >
                ROUND {publicState.round}
              </span>
              <span className="font-mono tabular-nums">
                내 점수 <CountUpNumber value={publicState.scores[role]} />점
              </span>
            </div>
            <h2 className="mt-1 text-lg font-bold text-[#F3F4F6]">
              {selectedGameDef?.title ?? '실시간 대결'} · 내 비밀 컨트롤러
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#B4BCCF] break-keep">
              {privateState?.prompt ?? publicState.statusBanner}
            </p>

            {/* Anti-peeking HoldToPeekBox for secret private information */}
            {privateState?.secretLabel &&
              privateState.secretValue !== null &&
              privateState.secretValue !== undefined && (
                <div className="mt-4">
                  <HoldToPeekBox
                    label={`${privateState.secretLabel} (길게 눌러 확인)`}
                    hint="거실 훔쳐보기 방지 · 손을 떼면 즉시 가려집니다"
                    accentColor={accent}
                  >
                    <div className="py-2 text-center">
                      <p className="text-[11px] text-[#8B93A7]">
                        {privateState.secretLabel}
                      </p>
                      <p
                        className="mt-1 font-mono text-3xl font-bold tabular-nums"
                        style={{ color: textHex }}
                      >
                        {String(privateState.secretValue)}
                      </p>
                    </div>
                  </HoldToPeekBox>
                </div>
              )}

            {/* Interactive Integer Selection Keypad when privateState allows acting */}
            {privateState?.canAct && privateState.numericBounds && (
              <div className="mt-5">
                <p className="mb-2 text-xs font-semibold text-[#8B93A7]">
                  {privateState.numericBounds.label} 선택 (
                  {privateState.numericBounds.min}~
                  {privateState.numericBounds.max})
                </p>
                <div className="grid grid-cols-5 gap-2">
                  {Array.from(
                    {
                      length:
                        privateState.numericBounds.max -
                        privateState.numericBounds.min +
                        1,
                    },
                    (_, i) => privateState.numericBounds!.min + i
                  ).map((num) => {
                    const isPicked = selectedValue === num;
                    return (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setSelectedValue(num)}
                        className="flex h-12 items-center justify-center border font-mono text-base font-bold tabular-nums transition-colors"
                        style={{
                          borderColor: isPicked ? accent : '#283044',
                          backgroundColor: isPicked ? accent : '#0B0D14',
                          color: isPicked ? '#0B0D14' : '#F3F4F6',
                        }}
                      >
                        {num}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {privateState?.canAct && privateState.numericBounds ? (
            <HoldToConfirmButton
              variant={beamVariant}
              holdDurationMs={600}
              className="min-h-[56px]"
              onConfirm={() => {
                void roomSync.sendInput(
                  'SUBMIT_SECRET_VALUE',
                  { [privateState.numericBounds!.field]: selectedValue },
                  publicState.round
                );
              }}
            >
              <Send className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>비밀 선택 ({selectedValue}) 확정 전송</span>
            </HoldToConfirmButton>
          ) : (
            <div className="flex min-h-[56px] items-center justify-center gap-2 border border-dashed border-[#2ECC71]/50 bg-[#0B0D14] px-4 py-4 text-center text-sm font-bold text-[#2ECC71]">
              <Tv className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>확정 잠금 · 스탠바이미를 보세요 👀</span>
            </div>
          )}
        </div>
      ) : (
        <BorderBeamCard
          active={publicState.winnerRole === role}
          variant={beamVariant}
          innerClassName="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center"
        >
          <Crown
            className="h-9 w-9"
            style={{
              color: publicState.winnerRole === role ? '#2ECC71' : '#C0392B',
            }}
            aria-hidden="true"
          />
          <h2 className="text-xl font-bold text-[#F3F4F6]">
            {publicState.winnerRole === role ? '승리했습니다!' : '패배했습니다'}
          </h2>
          <p className="font-mono text-xs tabular-nums text-[#B4BCCF]">
            최종 점수 {publicState.scores.p1} : {publicState.scores.p2}
          </p>
          <p className="mt-2 text-xs text-[#8B93A7]">
            공용 화면(DISPLAY)에서 다음 게임을 시작하면 자동으로 전환됩니다.
          </p>
        </BorderBeamCard>
      )}
    </div>
  );
}
