import { DecisiveMomentCard, type DecisiveMoment } from '../common/DecisiveMomentCard';
import { useEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { ArrowLeft, LogOut, Volume2, VolumeX, X } from 'lucide-react';
import { GAMES_REGISTRY, getGameById } from '../../games/registry';
import { GAME_HOOKS } from '../../games/hooks';
import type { GameId, SoundEffects } from '../../games/types';
import type { UseRoomSyncResult } from '../../hooks/useRoomSync';
import { useWakeLock } from '../../hooks/useWakeLock';
import { fireConfetti } from '../../utils/confetti';
import { buildRoomJoinUrl } from '../../utils/qrJoin';
import { GameEmblem } from '../common/GameEmblem';
import { isMultiplayerReady } from '../../multiplayer/engines';
import { safeParse } from '../../multiplayer/engine';
import { EngineDisplay } from '../../multiplayer/views';
import { AutoFit } from './arena/AutoFit';
import { ArenaStage, ChamferBox, HexPiece, HudTag, Nameplate, P_THEME, PIECE_IMG } from './arena/Arena';
import { CountdownOverlay, useCountdownOnStart } from './arena/Countdown';
import { ResultSequence, useResultOnFinish, type ResultPhase } from './arena/ResultSequence';
import { celebrateOnce } from '../../multiplayer/seriesSeason';
import { showingLastMove, type SeriesHostState, type SeriesPublicView } from '../../multiplayer/seriesEngine';
import { MatchPreview } from './MatchPreview';
import { SeriesDisplay, SeriesScoreHeader } from './SeriesViews';

interface DisplayRoomViewProps {
  roomSync: UseRoomSyncResult;
  sound: SoundEffects;
}

type Role = 'p1' | 'p2';
const u = (n: number) => `calc(var(--u)*${n})`;

/** 참가자가 막 들어온 순간을 몇 초 동안 기억 (입장 점등 연출용) */
function useJustJoined(connected: Record<Role, boolean>, onJoin: () => void) {
  const prev = useRef(connected);
  const [just, setJust] = useState<Record<Role, boolean>>({ p1: false, p2: false });
  useEffect(() => {
    (['p1', 'p2'] as const).forEach((r) => {
      if (connected[r] && !prev.current[r]) {
        setJust((j) => ({ ...j, [r]: true }));
        onJoin();
        window.setTimeout(() => setJust((j) => ({ ...j, [r]: false })), 4000);
      }
    });
    prev.current = connected;
  }, [connected.p1, connected.p2]); // eslint-disable-line react-hooks/exhaustive-deps
  return just;
}

function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="hdp-chamfer hdp-chamfer-sm flex items-center justify-center bg-[#D4A84B]/70 transition-colors hover:bg-[#F5DC93] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5DC93]"
      style={{ width: u(3.6), height: u(3.6), padding: 2 }}
    >
      <span className="hdp-chamfer hdp-chamfer-sm flex h-full w-full items-center justify-center bg-[#0E0B0A] text-[#F2ECE1]">
        {children}
      </span>
    </button>
  );
}

export function DisplayRoomView({ roomSync, sound }: DisplayRoomViewProps) {
  const [audioUnlocked, setAudioUnlocked] = useState<boolean>(!!sound.audioReady);
  const [pickerOpen, setPickerOpen] = useState<boolean>(false);
  useWakeLock(true);

  const { roomCode, publicState, presence } = roomSync;
  const moment = safeParse<DecisiveMoment>(publicState?.momentJson);
  const series = safeParse<SeriesPublicView>(publicState?.seriesViewJson);
  const connected = { p1: Boolean(presence.p1?.connected), p2: Boolean(presence.p2?.connected) };
  const justJoined = useJustJoined(connected, () => sound.click());

  // 대기실→게임: 카운트다운 / 게임→판 결과: 결과 연출과 피스 이동
  const [counting, endCount] = useCountdownOnStart(publicState?.stage);
  const [showResult, closeResult] = useResultOnFinish(series ? undefined : publicState?.stage);
  const [resultPhase, setResultPhase] = useState<ResultPhase>('landed');

  useEffect(() => {
    if (publicState?.stage !== 'lobby' || publicState.seriesViewJson || !connected.p1 || !connected.p2) setPickerOpen(false);
  }, [publicState?.stage, publicState?.seriesViewJson, connected.p1, connected.p2]);

  const readyNow = publicState?.gamePublic?.ready as Partial<Record<Role, boolean>> | undefined;
  const readyCount = Number(!!readyNow?.p1) + Number(!!readyNow?.p2);
  const prevReadyCount = useRef(readyCount);
  const prevGame = useRef(publicState?.selectedGame);
  useEffect(() => {
    if (publicState?.stage === 'lobby' && !series) {
      if (publicState.selectedGame && publicState.selectedGame !== prevGame.current) sound.cardFlip();
      else if (readyCount > prevReadyCount.current) sound.lockAction();
    }
    prevGame.current = publicState?.selectedGame;
    prevReadyCount.current = readyCount;
  }, [publicState?.selectedGame, publicState?.stage, readyCount, sound, series]);

  if (!roomCode || !publicState) {
    return (
      <ArenaStage dim={0.5}>
        <div className="flex h-full items-center justify-center" style={{ fontSize: u(1.8) }}>
          무대를 준비하는 중이에요…
        </div>
      </ArenaStage>
    );
  }

  const bothIn = connected.p1 && connected.p2;
  const engineView = safeParse<unknown>(publicState.gameViewJson);
  const selectedGameDef = publicState.selectedGame ? getGameById(publicState.selectedGame) : null;
  const readyMap = (publicState.gamePublic?.ready as { p1?: boolean; p2?: boolean } | undefined) ?? {};

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://localhost';
  const pathname = typeof window !== 'undefined' ? window.location.pathname : '/';
  const joinUrl = buildRoomJoinUrl(origin, pathname, roomCode);
  const shortUrl = `${window.location.host}${pathname.replace(/\/$/, '')}`;

  const soundButton = !audioUnlocked && !sound.audioReady ? (
    <button
      type="button"
      onClick={() => {
        setAudioUnlocked(true);
        if (sound.isMuted) sound.toggleMute();
        sound.click();
      }}
      className="hdp-chamfer hdp-chamfer-sm bg-[#D4A84B] font-bold text-[#1A1206] transition-colors hover:bg-[#F5DC93]"
      style={{ height: u(3.6), padding: `0 ${u(1.4)}`, fontSize: u(1.2) }}
    >
      <span className="inline-flex items-center" style={{ gap: u(0.5) }}>
        <Volume2 style={{ width: u(1.5), height: u(1.5) }} aria-hidden="true" />
        소리 켜기
      </span>
    </button>
  ) : (
    <IconButton label={sound.isMuted ? '소리 켜기' : '소리 끄기'} onClick={() => sound.toggleMute()}>
      {sound.isMuted ? <VolumeX style={{ width: u(1.6), height: u(1.6) }} /> : <Volume2 style={{ width: u(1.6), height: u(1.6) }} />}
    </IconButton>
  );

  const hud = (left: string, extra?: React.ReactNode) => (
    <div className="absolute flex items-start justify-between" style={{ left: u(2.5), right: u(2.5), top: u(2) }}>
      <HudTag>{left}</HudTag>
      <div className="flex items-center" style={{ gap: u(0.8) }}>
        <HudTag>
          방 코드 <strong className="font-bold tracking-[0.12em] text-[#F5DC93]" data-testid="display-room-code">{roomCode}</strong>
        </HudTag>
        {soundButton}
        {extra}
      </div>
    </div>
  );

  if (series && series.phase !== 'in-game' && !showingLastMove(series)) {
    return (
      <ArenaStage dim={0.62}>
        <div className="absolute z-10" style={{ right: u(.5), top: u(.25) }}>{soundButton}</div>
        <SeriesDisplay profiles={safeParse<SeriesHostState>(roomSync.hostState?.seriesJson)?.profiles} s={series} names={publicState.names} paused={roomSync.paused} sound={sound} />
      </ArenaStage>
    );
  }

  /* ───────────── 대기실 (입장 대기 → 두 명 입장) ───────────── */
  if (publicState.stage === 'lobby') {
    const playerCard = (role: Role) => {
      const t = P_THEME[role];
      const on = connected[role];
      const name = publicState.names[role];
      const pieces = publicState.pieces[role];
      const ready = Boolean(readyMap[role]);
      if (!on) {
        return (
          <ChamferBox
            border="rgba(160,180,205,0.28)"
            bg="rgba(15,22,32,0.78)"
            style={{ height: u(13.5) }}
            innerClassName="relative flex flex-col items-center justify-center"
            innerStyle={{ gap: u(0.8) }}
          >
            <span className="absolute rounded-full border border-white/15 text-[#A9B6C4]" style={{ left: u(1.4), top: u(1.1), fontSize: u(1.05), padding: `${u(0.2)} ${u(0.8)}` }}>
              {t.label}
            </span>
            <svg aria-hidden="true" viewBox="0 0 120 138" className="hdp-breathe" style={{ width: u(4), height: u(4.6) }}>
              <polygon points="60,4 116,36 116,102 60,134 4,102 4,36" fill="none" stroke="#C9E2FA" strokeWidth="5" strokeDasharray="14 10" />
            </svg>
            <span className="text-[#C8C0B0]" style={{ fontSize: u(1.35) }}>
              {t.label} 자리가 비어 있어요
            </span>
          </ChamferBox>
        );
      }
      return (
        <ChamferBox
          key={`${role}-${justJoined[role]}`}
          border={t.main}
          bg={t.panel}
          className={justJoined[role] ? 'hdp-join' : ''}
          style={{ height: u(13.5), boxShadow: `0 0 ${u(2.4)} ${t.glow}`, filter: `drop-shadow(0 0 ${u(1)} ${t.glow})` }}
          innerClassName="flex flex-col justify-between"
          innerStyle={{ padding: `${u(1.1)} ${u(1.6)}` }}
        >
          <div className="flex items-center justify-between">
            <span className="rounded-full bg-black/35" style={{ fontSize: u(1.05), padding: `${u(0.2)} ${u(0.8)}`, color: t.bright }}>
              {t.label}
              {justJoined[role] ? ' · 방금 들어옴' : ''}
            </span>
            <span className="flex items-center rounded-full bg-black/35" style={{ gap: u(0.35), padding: `${u(0.15)} ${u(0.8)} ${u(0.15)} ${u(0.4)}`, fontSize: u(1.1) }}>
              {Array.from({ length: Math.min(pieces, 5) }).map((_, i) => (
                <HexPiece key={i} color={role === 'p1' ? 'gold' : 'blue'} size={1.4} />
              ))}
              <span className="text-[#F2ECE1]">피스 {pieces}</span>
            </span>
          </div>
          <p className="truncate font-kr-display font-bold" style={{ fontSize: u(4), lineHeight: 1.05, color: role === 'p1' ? '#FFF6D8' : '#F2F7FC' }}>
            {name}
          </p>
          <p style={{ fontSize: u(1.05), color: t.bright }}>
            {ready ? '준비 완료' : '접속 완료'} · {t.label}
          </p>
        </ChamferBox>
      );
    };

    const canStart = Boolean(publicState.selectedGame && isMultiplayerReady(publicState.selectedGame));

    return (
      <ArenaStage dim={0.18}>
        {hud(bothIn ? '대기실 · 무대 준비 완료' : '대기실 · 참가자 입장 중', (
          <IconButton
            label="방 닫고 나가기"
            onClick={() => {
              sound.click();
              void roomSync.leaveRoom();
            }}
          >
            <LogOut style={{ width: u(1.5), height: u(1.5) }} />
          </IconButton>
        ))}

        {/* 로고 */}
        <div className="pointer-events-none absolute inset-x-0 flex flex-col items-center" style={{ top: u(3.2) }}>
          <img src={PIECE_IMG.gold} alt="" aria-hidden="true" style={{ width: u(5.2), height: u(5.2), filter: 'drop-shadow(0 0 calc(var(--u)*1.6) rgba(245,220,147,0.55))' }} />
          <h1 className="hdp-gold-text font-display font-bold" style={{ fontSize: u(4.6), lineHeight: 1.1, letterSpacing: '0.04em', filter: 'drop-shadow(0 6px 20px rgba(0,0,0,0.85))' }}>
            HOME DEVIL&apos;S PLAN
          </h1>
          <div className="flex items-center text-[#E9DDBF]" style={{ gap: u(1), marginTop: u(0.4) }}>
            <span aria-hidden="true" className="h-px bg-gradient-to-r from-transparent to-[#D4A84B]" style={{ width: u(6) }} />
            <span aria-hidden="true" className="rotate-45 bg-[#D4A84B]" style={{ width: u(0.6), height: u(0.6) }} />
            <span className="font-kr-display font-semibold" style={{ fontSize: u(1.7) }}>둘만의 두뇌 서바이벌</span>
            <span aria-hidden="true" className="rotate-45 bg-[#D4A84B]" style={{ width: u(0.6), height: u(0.6) }} />
            <span aria-hidden="true" className="h-px bg-gradient-to-l from-transparent to-[#D4A84B]" style={{ width: u(6) }} />
          </div>
        </div>

        {bothIn ? !pickerOpen && (
          <MatchPreview game={selectedGameDef} names={publicState.names} pieces={publicState.pieces} ready={readyMap}/>
        ) : <>
        {/* 왼쪽: QR 카드 */}
        <ChamferBox
          border="linear-gradient(160deg,#F5DC93,#8A6421)"
          bg="rgba(18,15,13,0.85)"
          className="absolute transition-opacity duration-500"
          style={{ left: u(5), top: u(17), width: u(22), height: u(29) }}
          innerClassName="flex flex-col items-center justify-between"
          innerStyle={{ padding: `${u(1.3)} ${u(1.2)}` }}
        >
          <p className="text-[#E9DDBF]" style={{ fontSize: u(1.3) }}>스마트폰 카메라로 QR 스캔</p>
          <div className="rounded-[calc(var(--u)*1.2)] bg-white" style={{ padding: u(0.9) }} data-testid="display-qr" title={joinUrl}>
            <QRCodeSVG
              value={joinUrl}
              size={512}
              level="H"
              bgColor="#FFFFFF"
              fgColor="#120E10"
              imageSettings={{ src: PIECE_IMG.gold, height: 110, width: 110, excavate: true }}
              style={{ width: u(15.5), height: u(15.5), display: 'block' }}
            />
          </div>
          <div className="text-center">
            <p className="text-[#C8C0B0]" style={{ fontSize: u(1.1) }}>{shortUrl}</p>
            <p className="font-bold text-[#F5DC93]" style={{ fontSize: u(1.75) }}>방 코드 {roomCode}</p>
          </div>
        </ChamferBox>

        {/* 오른쪽: 참가자 카드 */}
        <div className="absolute flex flex-col" style={{ right: u(5), top: u(17), width: u(26), gap: u(2) }}>
          {playerCard('p1')}
          {playerCard('p2')}
        </div>

        </>}

        {/* 게임 고르기 (두 명 입장 후) */}
        {pickerOpen && (
          <ChamferBox
            border="linear-gradient(160deg,#F5DC93,#8A6421)"
            bg="rgba(12,10,9,0.94)"
            className="absolute"
            style={{ left: u(12), right: u(12), top: u(16.6), height: u(29.6) }}
            innerClassName="flex flex-col"
            innerStyle={{ padding: `${u(1.4)} ${u(1.8)}`, gap: u(1.2) }}
          >
            <div className="flex items-center justify-between">
              <p className="font-kr-display font-bold text-[#F5DC93]" style={{ fontSize: u(2) }}>어떤 게임으로 붙을까요?</p>
              <IconButton label="닫기" onClick={() => setPickerOpen(false)}>
                <X style={{ width: u(1.5), height: u(1.5) }} />
              </IconButton>
            </div>
            <div className="grid flex-1 grid-cols-3" style={{ gap: u(1) }}>
              {GAMES_REGISTRY.map((game) => {
                const sel = publicState.selectedGame === game.id;
                return (
                  <button
                    key={game.id}
                    type="button"
                    onClick={() => {
                      sound.click();
                      void roomSync.displaySelectGame(game.id as GameId);
                    }}
                    className={`hdp-chamfer hdp-chamfer-sm text-left transition-transform ${sel ? 'scale-[1.03]' : ''}`}
                    style={{ padding: 2, background: sel ? '#F5DC93' : 'rgba(212,168,75,0.35)' }}
                  >
                    <span
                      className="hdp-chamfer hdp-chamfer-sm flex h-full w-full items-center"
                      style={{ gap: u(1), padding: `${u(0.8)} ${u(1)}`, background: sel ? 'linear-gradient(160deg,#3A2C14,#1C150C)' : 'rgba(20,16,14,0.95)' }}
                    >
                      <GameEmblem gameId={game.id} className="h-[calc(var(--u)*4)] w-[calc(var(--u)*4)] shrink-0" />
                      <span className="min-w-0">
                        <span className="block font-kr-display font-bold" style={{ fontSize: u(1.7), color: sel ? '#FFF6D8' : '#F2ECE1' }}>{game.title}</span>
                        <span className="block text-[#C8C0B0]" style={{ fontSize: u(1.1) }}>{GAME_HOOKS[game.id]}</span>
                        <span className="block text-[#8E8779]" style={{ fontSize: u(1), marginTop: u(0.2) }}>약 {game.duration}</span>
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </ChamferBox>
        )}

        {/* 아래: 안내 + 버튼 */}
        <div className="absolute inset-x-0 flex flex-col items-center" style={{ top: u(47.2), gap: u(1) }}>
          <ChamferBox small border="rgba(212,168,75,0.45)" bg="rgba(11,9,10,0.85)" innerStyle={{ padding: `${u(0.5)} ${u(2.4)}` }}>
            <p className="text-[#F2ECE1]" style={{ fontSize: u(1.35) }}>
              {bothIn
                ? selectedGameDef
                  ? readyCount ? `${publicState.names[readyMap.p1 ? 'p2' : 'p1']} 님이 폰에서 준비를 누르면 시작합니다`
                    : '두 사람 모두 폰에서 준비를 누르면 시작합니다'
                  : '폰에서 3판 2선승 결승전을 열거나 단판 종목을 골라 주세요'
                : <>폰 카메라로 QR을 찍거나 {shortUrl} 에서 코드 <strong className="text-[#F5DC93]">{roomCode}</strong></>}
            </p>
          </ChamferBox>
          {!bothIn ? (
            <div
              className="hdp-chamfer flex items-center bg-[#3A2E1C]/90 font-kr-display font-bold text-[#B9AE98]"
              style={{ height: u(4.2), padding: `0 ${u(3.4)}`, gap: u(0.8), fontSize: u(1.75) }}
            >
              {connected.p1 ? '참가자 2를' : '참가자를'} 기다리는 중
              <span aria-hidden="true"><span className="hdp-dot">.</span><span className="hdp-dot">.</span><span className="hdp-dot">.</span></span>
            </div>
          ) : !pickerOpen ? (
            <button
              type="button"
              onClick={() => {
                sound.click();
                setPickerOpen(true);
              }}
              className="hdp-chamfer font-kr-display font-bold text-[#1A1206] transition-transform hover:scale-[1.02]"
              style={{ height: u(4.2), padding: `0 ${u(4)}`, fontSize: u(1.9), background: 'linear-gradient(180deg,#FFF2C6,#D4A84B 60%,#A97B28)', boxShadow: `0 0 ${u(3)} rgba(212,168,75,0.55)` }}
            >
              {selectedGameDef ? 'TV에서 종목 변경' : 'TV에서 종목 선택'}
            </button>
          ) : (
            <button
              type="button"
              disabled={!canStart}
              onClick={() => {
                sound.reveal();
                void roomSync.displayStartSelectedGame();
              }}
              className="hdp-chamfer font-kr-display font-bold text-[#1A1206] transition-transform hover:scale-[1.02] disabled:cursor-not-allowed disabled:opacity-40"
              style={{ height: u(4.2), padding: `0 ${u(4)}`, fontSize: u(1.9), background: 'linear-gradient(180deg,#FFF2C6,#D4A84B 60%,#A97B28)' }}
            >
              {selectedGameDef ? `${selectedGameDef.title}로 경기 시작 ▶` : '게임을 골라 주세요'}
            </button>
          )}
        </div>
      </ArenaStage>
    );
  }

  /* ───────────── 게임 진행 · 판 결과 ───────────── */
  const isResult = publicState.stage === 'result';
  const gameTitle = selectedGameDef?.title ?? '실시간 대결';
  const turn = publicState.turn;
  const caption = isResult ? null : publicState.statusBanner || publicState.lastActionLog || null;
  const winner = publicState.winnerRole;
  const flying = isResult && showResult && resultPhase !== 'landed';
  const shownPieces = (r: Role) => publicState.pieces[r] - (flying && winner === r ? 1 : 0);
  const summary = (publicState.statusBanner ?? '').split(' · ').slice(1).join(' · ');

  return (
    <ArenaStage dim={0.6}>
      {series && <SeriesScoreHeader s={series} />}
      {hud(isResult ? `판 결과 · ${gameTitle}` : gameTitle, !series && (
        <IconButton
          label="대기실로 돌아가기"
          onClick={() => {
            sound.click();
            void roomSync.displayReturnToLobby();
          }}
        >
          <ArrowLeft style={{ width: u(1.5), height: u(1.5) }} />
        </IconButton>
      ))}

      <ChamferBox
        border="rgba(212,168,75,0.55)"
        bg="rgba(10,8,9,0.86)"
        className="absolute"
        style={{ left: u(2.5), right: u(2.5), top: u(6.8), bottom: u(9.6) }}
        innerClassName={`overflow-hidden duel-stage stage-${publicState.selectedGame}${series ? ' series-board' : ''}`}
        innerStyle={{ padding: `${u(1.2)} ${u(1.6)}` }}
      >
        {roomSync.paused && (
          <div role="status" className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-[#0B0907]/90 text-center">
            <strong className="font-kr-display text-[#F5DC93]" style={{ fontSize: u(2.8) }}>잠시 멈춤</strong>
            <span className="text-[#E9DDBF]" style={{ fontSize: u(1.6) }}>같은 브라우저로 다시 연결하면 이어서 진행해요.</span>
          </div>
        )}
        {engineView && selectedGameDef ? (
          <AutoFit>
            <EngineDisplay
              gameId={selectedGameDef.id}
              view={engineView}
              names={publicState.names}
              sound={sound}
              onAction={(a) => void roomSync.displayGameAction(a)}
            />
          </AutoFit>
        ) : (
          <div className="flex h-full items-center justify-center text-center" style={{ fontSize: u(1.8) }}>
            {publicState.statusBanner}
          </div>
        )}
      </ChamferBox>

      <div className="absolute z-40 flex items-end justify-between" style={{ left: u(2.5), right: u(2.5), bottom: u(1.4), gap: u(1.5) }}>
        <div key={`p1-${resultPhase === 'landed' && winner === 'p1' && showResult}`} className={resultPhase === 'landed' && winner === 'p1' && showResult ? 'hdp-land' : ''}>
        <Nameplate
          role="p1"
          name={publicState.names.p1}
          pieces={shownPieces('p1')}
          connected={connected.p1}
          active={isResult ? showResult && winner === 'p1' : turn === 'p1' || turn === 'both'}
          status={isResult ? (showResult && winner === 'p1' ? ' · 이번 판 승리' : '') : undefined}
        />
        </div>
        <div className="min-w-0 flex-1 text-center">
          {caption && (
            <ChamferBox small border="rgba(212,168,75,0.45)" bg="rgba(11,9,10,0.85)" className="inline-block max-w-full" innerStyle={{ padding: `${u(0.5)} ${u(1.2)}` }}>
              <p className="break-keep leading-tight" style={{ fontSize: u(1.25) }}>{caption}</p>
            </ChamferBox>
          )}
        </div>
        <div key={`p2-${resultPhase === 'landed' && winner === 'p2' && showResult}`} className={resultPhase === 'landed' && winner === 'p2' && showResult ? 'hdp-land' : ''}>
        <Nameplate
          role="p2"
          align="right"
          name={publicState.names.p2}
          pieces={shownPieces('p2')}
          connected={connected.p2}
          active={isResult ? showResult && winner === 'p2' : turn === 'p2' || turn === 'both'}
          status={isResult ? (showResult && winner === 'p2' ? ' · 이번 판 승리' : '') : undefined}
        />
        </div>
      </div>

      {isResult && showResult && winner && (
        <ResultSequence
          winner={winner}
          recap={moment && <DecisiveMomentCard moment={moment} names={publicState.names} tv />}
          winnerName={publicState.names[winner]}
          summary={summary}
          onPhase={(ph) => {
            setResultPhase(ph);
            if (ph === 'title') sound.roundWin();
          }}
          onLand={() => {
            celebrateOnce(`${roomCode}-${publicState.sessionId}`, () => {
              sound.gameVictory();
              fireConfetti(winner, false);
            });
          }}
          onNext={() => {
            sound.click();
            void roomSync.displayReturnToLobby();
          }}
          onClose={() => {
            sound.click();
            closeResult();
          }}
        />
      )}

      {counting && (
        <CountdownOverlay
          unit="var(--u)"
          onTick={(n) => sound.heartbeatTick(n)}
          onStart={() => sound.dramaticReveal()}
          onDone={endCount}
        />
      )}
    </ArenaStage>
  );
}
