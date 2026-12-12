import { DecisiveMomentCard, type DecisiveMoment } from '../common/DecisiveMomentCard';
import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Crown,
  BookOpen,
  Send,

  Tv,
  X,
} from 'lucide-react';
import { GAMES_REGISTRY, getGameById } from '../../games/registry';
import type { SoundEffects } from '../../games/types';
import type { UseRoomSyncResult } from '../../hooks/useRoomSync';
import { useWakeLock } from '../../hooks/useWakeLock';
import type { PlayerRole } from '../../multiplayer/types';
import { vibrateTurnArrival } from '../../utils/haptics';
import { BorderBeamCard } from '../common/BorderBeamCard';
import { CountUpNumber } from '../common/CountUpNumber';
import { HoldToConfirmButton } from '../common/HoldToConfirmButton';
import { HoldToPeekBox } from '../common/HoldToPeekBox';
import { safeParse } from '../../multiplayer/engine';
import { canReturnToLobby } from '../../multiplayer/protocol';
import { isMultiplayerReady } from '../../multiplayer/engines';
import { GameArt } from '../common/GameArt';
import { RuleModal } from '../common/RuleModal';
import { RoomMenu } from './RoomMenu';
import { QUICK_RULES } from '../../games/quickRules';
import { EnginePhone } from '../../multiplayer/views';
import { CountdownOverlay, useCountdownOnStart } from './arena/Countdown';
import { showingLastMove, type SeriesPrivateView, type SeriesPublicView } from '../../multiplayer/seriesEngine';
import { RoundGuide } from './RoundGuide';
import { SeriesPhone } from './SeriesViews';

interface PhoneRoomViewProps {
  role: PlayerRole;
  roomSync: UseRoomSyncResult;
  sound: SoundEffects;
}

export function PhoneRoomView({ role, roomSync, sound }: PhoneRoomViewProps) {
  useWakeLock(true);
  const [selectedValue, setSelectedValue] = useState<number>(5);
  const { roomCode, publicState, privateState, presence, toastError } = roomSync;
  const enginePublic = safeParse<unknown>(publicState?.gameViewJson);
  const inSync = (privateState?.sessionId ?? 0) === (publicState?.sessionId ?? 0)
    && privateState?.revision === publicState?.revision;
  const choosing = inSync && !roomSync.paused && publicState?.stage === 'game' && privateState?.canAct;
  const actionLabel = !inSync || roomSync.paused || publicState?.stage !== 'game' ? ''
    : publicState.simultaneous ? (choosing ? ' · 선택 중' : ' · 제출 완료')
    : choosing ? ' · 내 차례' : '';
  const enginePrivate = inSync ? safeParse<unknown>(privateState?.gameViewJson) : null;
  const moment = safeParse<DecisiveMoment>(publicState?.momentJson);
  const series = safeParse<SeriesPublicView>(publicState?.seriesViewJson);
  const mine = inSync ? safeParse<SeriesPrivateView>(privateState?.seriesViewJson) : null;
  const lastMove = !!series && showingLastMove(series);
  // 같은 화면 상태에서 두 번 누르는 중복 전송 방지 (화면이 바뀌거나 오류가 오면 다시 허용)
  const viewKey = [publicState?.sessionId, publicState?.revision, publicState?.gameViewJson, privateState?.gameViewJson,
    publicState?.seriesViewJson, privateState?.seriesViewJson].join('|');
  const sentForRef = useRef<string | null>(null);
  useEffect(() => {
    sentForRef.current = null;
  }, [toastError?.id, publicState?.sessionId]);
  const sendEngineAction = (a: unknown) => {
    if (sentForRef.current === viewKey) return;
    sentForRef.current = viewKey;
    void roomSync.sendGameAction(a).then(ok => {
      if (!ok && sentForRef.current === viewKey) sentForRef.current = null;
    });
  };
  const prevCanActRef = useRef<boolean>(false);
  const [counting, endCount] = useCountdownOnStart(publicState?.stage);

  useEffect(() => {
    const canActNow = publicState?.stage === 'game' && Boolean(privateState?.canAct);
    if (canActNow && !prevCanActRef.current) {
      vibrateTurnArrival();
    }
    prevCanActRef.current = canActNow;
  }, [privateState?.canAct, publicState?.round, publicState?.stage]);

  const [rules, setRules] = useState(false);
  useEffect(() => {
    setRules(false);
    window.scrollTo(0, 0);
  }, [publicState?.sessionId, publicState?.stage, series?.phase]);
  const isP1 = role === 'p1';
  const accent = isP1 ? '#D4A84B' : '#5DA2E8';
  const textHex = isP1 ? '#D9BE7E' : '#9DC2E8';
  const roleSymbol = isP1 ? '●' : '◆';
  const beamVariant = isP1 ? 'gold' : 'steel';

  const selectedGameDef = publicState?.selectedGame
    ? getGameById(publicState.selectedGame)
    : null;
  const readyMap = (publicState?.gamePublic?.ready as
    | { p1?: boolean; p2?: boolean }
    | undefined) ?? { p1: false, p2: false };
  const isReady = Boolean(readyMap[role]);
  const opponent = isP1 ? 'p2' : 'p1';
  const opponentReady = Boolean(readyMap[opponent]);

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

      {/* 내 자리 표시줄 */}
      <div className="hdp-goldline" style={isP1 ? undefined : { background: 'linear-gradient(160deg,#DCEBFA 0%,#7FA9D6 35%,#2C4E78 100%)' }}>
        <div
          className="flex items-center justify-between gap-3 bg-gradient-to-b from-[#1E1912] to-[#0E0B09] px-3.5 py-2.5"
          style={{ boxShadow: choosing ? `inset 0 0 0 1px ${textHex}, 0 0 18px ${textHex}55` : 'inset 0 1px 0 rgba(255,240,200,0.2)' }}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <img src={`${import.meta.env.BASE_URL}piece-${isP1 ? 'gold' : 'blue'}-3d.webp`} alt="" aria-hidden="true" className="h-9 w-9 shrink-0" />
            <div className="min-w-0">
              <p className="text-[11px]" style={{ color: textHex }}>
                {isP1 ? '플레이어 1' : '플레이어 2'} · 방 <span className="font-display tabular-nums">{roomCode}</span>
                {actionLabel}
              </p>
              <p className="truncate font-kr-display text-lg font-black text-[#F6EEDC]">{publicState?.names[role] ?? presence[role]?.name ?? (isP1 ? '플레이어 1' : '플레이어 2')}</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {selectedGameDef && (!series || series.phase === 'in-game') && (
              <button type="button" onClick={() => setRules(true)} className="flex h-11 items-center gap-1 border border-white/15 px-3 text-sm text-[#f0d289]">
                <BookOpen size={16}/>규칙
              </button>
            )}
            <RoomMenu sync={roomSync} role={role}/>
          </div>
        </div>
      </div>

      <RuleModal key={selectedGameDef?.id} remote inFinals={!!series} game={selectedGameDef}
        open={rules && !publicState?.exitRequest} onClose={() => setRules(false)}/>
      {/* Auto-Switched Content driven strictly by publicState.stage */}
      {!publicState || (publicState.phase === 'engine' && !enginePrivate) || (series && !mine) ? (
        <div className="flex flex-1 items-center justify-center border border-[#283044] bg-[#141824] p-8 text-center text-sm text-[#8B93A7]">
          경기 정보를 불러오고 있어요…
        </div>
      ) : series && mine && series.phase !== 'in-game' && !lastMove ? (
        <SeriesPhone key={series.id + series.phase} s={series} mine={mine} role={role}
          names={publicState.names} paused={roomSync.paused} send={sendEngineAction} />
      ) : publicState.stage === 'lobby' ? (
        <div className="flex flex-col gap-4">
          <div aria-live="polite">
            <p className="text-xs text-[#9F9378]">
              {presence[opponent]?.connected
                ? `${publicState.names[opponent]} · ${opponentReady ? '준비 완료' : '접속 중'}`
                : '상대방 입장 대기 중'}
            </p>
            <h2 className="mt-1 font-kr-display text-2xl font-black text-[#F6EEDC]">
              {selectedGameDef?.title ?? '어떤 게임을 할까요?'}
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-[#CFC6B4] break-keep">
              {isReady ? '상대가 준비하면 바로 시작해요.' : selectedGameDef
                ? QUICK_RULES[selectedGameDef.id].first : '종목을 고른 뒤 두 사람 모두 준비를 누르세요.'}
            </p>
          </div>
          <button type="button" data-testid="open-series" disabled={!presence[opponent]?.connected || !presence.display?.connected}
            onClick={() => sendEngineAction({ type: 'SERIES', command: 'OPEN' })}
            className="hdp-chamfer flex min-h-[62px] items-center justify-center gap-3 border border-[#D4A84B] bg-gradient-to-r from-[#30220F] via-[#1D1610] to-[#30220F] px-3 py-2 text-[#F5DC93] disabled:opacity-50">
            <Crown aria-hidden="true" />
            <span><strong className="block font-kr-display text-lg">3판 2선승 결승전</strong>
              <span className="block text-xs text-[#E2D4B9]">{presence[opponent]?.connected ? '비밀 밴 · 픽으로 대진 정하기' : '두 사람이 입장하면 열려요'}</span>
            </span>
          </button>
          <div role="group" aria-label="이번 경기 선택" className="grid grid-cols-2 gap-2">
            {GAMES_REGISTRY.filter((game) => isMultiplayerReady(game.id)).map((game) => {
              const selected = publicState.selectedGame === game.id;
              return (
                <button
                  key={game.id}
                  type="button"
                  aria-pressed={selected}
                  className="flex min-h-[68px] items-center gap-2 border border-white/15 bg-gradient-to-tr from-[#121a28] to-[#192639] px-2 py-2 text-left text-[#E9DFCC]"
                  style={selected ? { borderColor: textHex, color: textHex, background: `${textHex}18` } : undefined}
                  onClick={() => {
                    if (selected) return;
                    sound.click();
                    void roomSync.sendInput('SELECT_GAME', { gameId: game.id }, 0);
                  }}
                >
                  <span className="w-[37%] shrink-0"><GameArt id={game.id}/></span>
                  <span>
                    <span className="block text-sm font-bold break-keep">{game.title}</span>
                    <span className="text-xs opacity-75">{selected ? '선택됨' : game.duration}</span>
                  </span>
                </button>
              );
            })}
          </div>
          {selectedGameDef && <RoundGuide id={selectedGameDef.id} />}
          <button
            type="button"
            disabled={!selectedGameDef || !presence.display?.connected}
            onClick={() => {
              void roomSync.sendInput('READY_TOGGLE', { ready: !isReady }, 0);
            }}
            aria-pressed={isReady}
            className="sticky bottom-2 z-10 flex min-h-[56px] w-full items-center justify-center gap-2 border font-kr-display text-lg font-black transition-colors disabled:opacity-40"
            style={
              isReady
                ? { borderColor: textHex, color: textHex, background: 'rgba(16,12,9,0.8)', boxShadow: `0 0 18px ${textHex}55` }
                : { borderColor: 'transparent', color: '#1A1206', background: isP1 ? 'linear-gradient(180deg,#F3E3B8,#D9BE7E 55%,#A9873F)' : 'linear-gradient(180deg,#E6F1FC,#9DC2E8 55%,#4F82BC)' }
            }
          >
            <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
            {!selectedGameDef ? '게임을 골라 주세요' : isReady ? '준비 완료 (다시 누르면 취소)' : '경기 준비 완료'}
          </button>
        </div>
      ) : (publicState.stage === 'game' || publicState.stage === 'result') &&
        enginePublic &&
        publicState.selectedGame ? (
        <div className="flex flex-1 flex-col gap-3">
          {roomSync.paused && (
            <p role="status" className="border border-[#D9BE7E]/40 bg-[#171411] p-4 text-center text-sm text-[#F5DC93]">
              연결을 기다리고 있어요. TV와 두 사람이 다시 연결되면 이어서 진행해요.
            </p>
          )}
          {!lastMove && publicState.stage === 'game' && publicState.statusBanner && (
            <p role="status" className="break-keep text-center text-sm text-[#EAD29A]">{publicState.statusBanner}</p>
          )}
          {lastMove && <p role="status" className="text-center text-sm text-[#F5DC93]">경기 종료 · 잠시 후 결과를 공개합니다.</p>}
          <div inert={roomSync.paused || lastMove || counting} className={roomSync.paused ? 'opacity-40' : 'contents'}>
            <EnginePhone
              key={publicState.sessionId}
              gameId={publicState.selectedGame}
              role={role}
              view={enginePrivate}
              publicView={enginePublic}
              names={publicState.names}
              sound={sound}
              send={sendEngineAction}
            />
          </div>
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
            <div className="flex min-h-[56px] items-center justify-center gap-2 border border-dashed bg-[#0B0D14] px-4 py-4 text-center text-sm font-bold" style={{ borderColor: accent, color: textHex }}>
              <Tv className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>확정 잠금 · TV 화면을 보세요</span>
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
              color: publicState.winnerRole === role ? textHex : '#D13838',
            }}
            aria-hidden="true"
          />
          <h2 className="text-xl font-bold text-[#F3F4F6]">
            {publicState.winnerRole === role ? '승리했습니다!' : '패배했습니다'}
          </h2>
          <p className="font-mono text-xs tabular-nums text-[#B4BCCF]">
            최종 점수 {publicState.scores.p1} : {publicState.scores.p2}
          </p>
        </BorderBeamCard>
      )}
      {!series && publicState?.stage === 'result' && moment && (
        <DecisiveMomentCard moment={moment} names={publicState.names} />
      )}
      {publicState && !roomSync.paused && canReturnToLobby(publicState) && (
        <button
          type="button"
          className="mb-4 min-h-[54px] w-full border bg-[#171411] font-kr-display text-lg font-black"
          style={{ color: textHex, borderColor: textHex }}
          onClick={() => void roomSync.sendInput('RETURN_LOBBY')}
        >
          다음 경기 고르기
        </button>
      )}
    </div>
  );
}
