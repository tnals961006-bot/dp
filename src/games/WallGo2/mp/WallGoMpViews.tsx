import { useEffect, useMemo, useRef, useState } from 'react';
import type { EngineDisplayProps, EnginePhoneProps } from '../../../multiplayer/views';
import { P_STYLE } from '../../../multiplayer/views';
import type { PlayerRole } from '../../../multiplayer/types';
import type { PlayersMap } from '../../types';
import { getAvailableWallsAt, getPieceAt, getValidMovesForPiece } from '../logic';
import type { Piece, TerritoryAnalysis, WallGoPhase, WallOwner } from '../types';
import { WallGoBoard } from '../WallGoBoard';
import type { WGPhase } from './engine';

interface WGPublic {
  phase: WGPhase;
  placementOwner: PlayerRole | null;
  pieces: Piece[];
  hWalls: WallOwner[][];
  vWalls: WallOwner[][];
  turn: PlayerRole | null;
  movedPieceId: string | null;
  lastTurn: any;
  analysis: TerritoryAnalysis | null;
  wallCount: number;
  winner: PlayerRole | null;
  endReason: string | null;
}

const BASE_URL = import.meta.env.BASE_URL;

const pidOf = (r: PlayerRole) =>
  (r === 'p1' ? 'player1' : 'player2') as 'player1' | 'player2';
const boardPhase = (p: WGPhase): WallGoPhase =>
  p === 'placement'
    ? 'placement'
    : p === 'move'
      ? 'select-piece'
      : p === 'wall'
        ? 'place-wall'
        : 'territory-reveal';

function playersMap(names: { p1: string; p2: string }): PlayersMap {
  return {
    player1: {
      id: 'player1',
      name: names.p1,
      pieces: 0,
      color: P_STYLE.p1.accent,
    },
    player2: {
      id: 'player2',
      name: names.p2,
      pieces: 0,
      color: P_STYLE.p2.accent,
    },
  };
}

function activeRole(v: WGPublic): PlayerRole | null {
  return v.phase === 'placement' ? v.placementOwner : v.turn;
}

export function WallGoMpDisplay({
  view,
  names,
  sound,
  onAction,
}: EngineDisplayProps) {
  const v = view as WGPublic;
  const prevWalls = useRef(v.wallCount);
  const prevPhase = useRef(v.phase);

  useEffect(() => {
    if (v.wallCount > prevWalls.current) sound.playPiece();
    prevWalls.current = v.wallCount;
  }, [v.wallCount, sound]);

  useEffect(() => {
    if (
      prevPhase.current !== v.phase &&
      (v.phase === 'finished' || v.phase === 'draw')
    ) {
      sound.dramaticReveal();
    }
    prevPhase.current = v.phase;
  }, [v.phase, sound]);

  const act = activeRole(v);

  return (
    <div className="flex flex-1 flex-col gap-4">
      {/* 아레나 무대: 좌측 참가자 1 | 중앙 7x7 바둑판 | 우측 참가자 2 */}
      <div
        className="grid grid-cols-1 items-center gap-4 border border-[#2C344A] bg-[#0E111A] bg-cover bg-center p-4 sm:p-5 lg:grid-cols-[1fr_minmax(420px,540px)_1fr]"
        style={{
          backgroundImage: `linear-gradient(180deg, rgba(11, 13, 20, 0.88) 0%, rgba(14, 17, 26, 0.84) 50%, rgba(11, 13, 20, 0.92) 100%), url('${BASE_URL}bg-stage-arena.webp')`,
          boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.18)',
        }}
      >
        {(['p1', 'p2'] as const).map((r, i) => {
          const st = P_STYLE[r];
          const isTurn = act === r;
          const pieceFile =
            r === 'p1' ? 'piece-gold-3d.webp' : 'piece-blue-3d.webp';
          const score = v.analysis
            ? r === 'p1'
              ? v.analysis.p1Score
              : v.analysis.p2Score
            : null;

          return (
            <div
              key={r}
              className={`${i === 1 ? 'lg:order-3' : ''} flex flex-col justify-between border bg-[#0B0D14]/85 p-5 backdrop-blur-[2px] transition-all`}
              style={{
                borderColor: isTurn ? st.accent : 'rgba(44, 52, 74, 0.9)',
                boxShadow: isTurn
                  ? `inset 0 1px 0 rgba(255, 240, 200, 0.24), 0 0 28px -10px ${st.accent}`
                  : 'inset 0 1px 0 rgba(255, 240, 200, 0.12)',
              }}
            >
              <div className="flex items-center gap-3">
                <img
                  src={`${BASE_URL}${pieceFile}`}
                  alt=""
                  aria-hidden="true"
                  className="h-11 w-11 shrink-0 object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.75)]"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
                <div>
                  <p
                    className="font-kr-display text-lg font-bold"
                    style={{ color: st.text }}
                  >
                    {st.symbol} {names[r]}
                  </p>
                  <p className="mt-0.5 font-sans text-xs text-[#9CA3AF]">
                    {isTurn ? (
                      <span className="font-semibold" style={{ color: st.text }}>
                        기기에서 진행 중
                      </span>
                    ) : (
                      '대기 중'
                    )}
                  </p>
                </div>
              </div>

              <div className="mt-4 border-t border-[#283044] pt-3">
                {score !== null ? (
                  <div>
                    <p className="font-sans text-xs text-[#9CA3AF]">
                      확보 영토
                    </p>
                    <p
                      className="mt-0.5 font-display text-4xl font-bold tabular-nums leading-none"
                      style={{ color: st.text }}
                    >
                      {score}
                      <span className="ml-1 font-sans text-sm font-semibold text-[#CBD2E1]">
                        칸
                      </span>
                    </p>
                  </div>
                ) : (
                  <div className="flex items-center justify-between font-sans text-xs text-[#9CA3AF]">
                    <span>말 구성</span>
                    <span className="font-semibold text-[#F6EEDC]">
                      원형 2 · 사각 2
                    </span>
                  </div>
                )}
              </div>
            </div>
          );
        })}

        <div className="lg:order-2">
          <WallGoBoard
            players={playersMap(names)}
            pieces={v.pieces}
            hWalls={v.hWalls}
            vWalls={v.vWalls}
            phase={boardPhase(v.phase)}
            currentTurn={pidOf(act ?? 'p1')}
            selectedPieceId={null}
            movedPieceId={v.movedPieceId}
            validMoves={[]}
            availableWalls={[]}
            territoryAnalysis={v.analysis}
            onCellClick={() => undefined}
            onWallClick={() => undefined}
            lastTurn={v.lastTurn}
          />
        </div>
      </div>

      {/* 하단 무대 중계 상태 바 */}
      <div className="hdp-goldline">
        <div
          className="bg-[#0E111A] p-4 text-center sm:p-5"
          style={{
            backgroundImage:
              'radial-gradient(60% 80% at 50% 0%, rgba(212, 168, 75, 0.12), transparent 70%)',
            boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.2)',
          }}
        >
          {v.phase === 'placement' && act && (
            <p
              className="font-kr-display text-xl font-bold"
              style={{ color: P_STYLE[act].text }}
            >
              사각 말 배치 · {P_STYLE[act].symbol} {names[act]}이(가) 놓을 칸을
              고르는 중
            </p>
          )}
          {(v.phase === 'move' || v.phase === 'wall') && act && (
            <p
              className="font-kr-display text-xl font-bold"
              style={{ color: P_STYLE[act].text }}
            >
              {P_STYLE[act].symbol} {names[act]}이(가){' '}
              {v.phase === 'move' ? '말을 움직이는 중' : '벽을 세우는 중'} ·
              설치된 벽{' '}
              <span className="font-display text-2xl">{v.wallCount}</span>개
            </p>
          )}
          {v.phase === 'finished' && v.winner && (
            <div>
              <p className="font-sans text-xs font-semibold tracking-wider text-[#EAC46D]">
                최종 승자
              </p>
              <p
                className="font-kr-display mt-1 text-4xl font-bold"
                style={{ color: P_STYLE[v.winner].text }}
              >
                {P_STYLE[v.winner].symbol} {names[v.winner]}
              </p>
              <p className="mt-1 font-sans text-sm text-[#CBD2E1]">
                {v.endReason}
              </p>
            </div>
          )}
          {v.phase === 'draw' && (
            <div className="space-y-3">
              <p className="font-kr-display text-3xl font-bold text-[#F6EEDC]">
                무승부 · {v.endReason}
              </p>
              <button
                data-tv-advance=""
                type="button"
                onClick={() => {
                  sound.click();
                  onAction({ type: 'REMATCH' });
                }}
                className="min-h-[52px] bg-gradient-to-b from-[#EAC46D] to-[#C89B3C] px-8 font-sans text-base font-bold text-[#0B0D14] transition-all hover:brightness-105"
                style={{
                  boxShadow:
                    'inset 0 1px 0 rgba(255, 248, 225, 0.5), 0 10px 24px -8px rgba(212, 168, 75, 0.45)',
                }}
              >
                다시 하기
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function WallGoMpPhone({
  role,
  publicView,
  names,
  sound,
  send,
}: EnginePhoneProps) {
  const v = publicView as WGPublic | null;
  const [selected, setSelected] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const key = `${v?.phase}|${v?.turn}|${v?.wallCount}|${v?.placementOwner}`;

  useEffect(() => {
    setSelected(null);
    setNotice(null);
  }, [key]);

  const act = v ? activeRole(v) : null;
  const myTurn = act === role;
  const selPiece =
    v && selected ? v.pieces.find((p) => p.id === selected) ?? null : null;
  const validMoves = useMemo(
    () =>
      v && myTurn && v.phase === 'move' && selPiece
        ? getValidMovesForPiece(selPiece, v.pieces, v.hWalls, v.vWalls)
        : [],
    [v, myTurn, selPiece]
  );
  const movedPiece = v?.movedPieceId
    ? v.pieces.find((p) => p.id === v.movedPieceId) ?? null
    : null;
  const availableWalls = useMemo(
    () =>
      v && myTurn && v.phase === 'wall' && movedPiece
        ? getAvailableWallsAt(movedPiece.r, movedPiece.c, v.hWalls, v.vWalls)
        : [],
    [v, myTurn, movedPiece]
  );

  if (!v) return null;
  const st = P_STYLE[role];
  const pieceFile =
    role === 'p1' ? 'piece-gold-3d.webp' : 'piece-blue-3d.webp';

  const onCell = (r: number, c: number) => {
    if (!myTurn) return;
    if (v.phase === 'placement') {
      if (getPieceAt(v.pieces, r, c)) return;
      sound.click();
      send({ type: 'PLACE', r, c });
      return;
    }
    if (v.phase !== 'move') return;
    setNotice(null);
    if (selPiece && validMoves.some((m) => m.r === r && m.c === c)) {
      sound.click();
      send({ type: 'MOVE', pieceId: selPiece.id, r, c });
      return;
    }
    const p = getPieceAt(v.pieces, r, c);
    if (p && p.owner === pidOf(role)) {
      if (getValidMovesForPiece(p, v.pieces, v.hWalls, v.vWalls).length === 0) {
        sound.playLose();
        setNotice(
          '이 말은 이동 후 벽을 세울 수 있는 변이 없습니다. 다른 말을 고르세요.'
        );
        setSelected(null);
        return;
      }
      sound.click();
      setSelected(p.id);
    }
  };

  return (
    <div className="flex flex-col gap-3 pb-24 sm:pb-4">
      {/* 상단 내 차례 및 안내 패널 */}
      <div className={myTurn ? 'hdp-goldline' : ''}>
        <div
          className="border border-[#2C344A] bg-[#10131D] p-4"
          style={{
            backgroundImage:
              'linear-gradient(180deg, rgba(255,240,200,0.03) 0%, transparent 35%)',
            boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.18)',
          }}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <img
                src={`${BASE_URL}${pieceFile}`}
                alt=""
                aria-hidden="true"
                className="h-5 w-5 object-contain"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
              <p
                className="font-kr-display text-sm font-bold"
                style={{ color: st.text }}
              >
                {st.symbol} {names[role]}
              </p>
            </div>
            <span className="font-sans text-xs tabular-nums text-[#9CA3AF]">
              설치된 벽{' '}
              <strong className="font-display text-sm text-[#F6EEDC]">
                {v.wallCount}
              </strong>
              개
            </span>
          </div>

          <p className="mt-1.5 font-sans text-base font-semibold text-[#F6EEDC]">
            {v.phase === 'placement' &&
              (myTurn
                ? '사각 말을 놓을 빈 칸을 누르세요'
                : '상대가 사각 말을 놓는 중')}
            {v.phase === 'move' &&
              (myTurn
                ? selPiece
                  ? '갈 칸을 누르세요 (제자리도 가능)'
                  : '움직일 내 말을 고르세요'
                : '상대 차례')}
            {v.phase === 'wall' &&
              (myTurn
                ? '말 주변에 세울 벽을 누르세요'
                : '상대가 벽을 세우는 중')}
            {v.phase === 'finished' &&
              (v.winner === role ? '최종 승리' : '경기 종료')}
            {v.phase === 'draw' && '영토 동점 무승부'}
          </p>

          {notice && (
            <p className="mt-2 font-sans text-xs font-semibold text-[#FCA5A5]">
              {notice}
            </p>
          )}
        </div>
      </div>

      {/* 7x7 조작 보드 */}
      <WallGoBoard
        players={playersMap(names)}
        pieces={v.pieces}
        hWalls={v.hWalls}
        vWalls={v.vWalls}
        phase={boardPhase(v.phase)}
        currentTurn={pidOf(act ?? role)}
        selectedPieceId={selected}
        movedPieceId={v.movedPieceId}
        validMoves={validMoves}
        availableWalls={availableWalls}
        territoryAnalysis={v.analysis}
        onCellClick={onCell}
        onWallClick={(slot) => {
          if (!myTurn || v.phase !== 'wall') return;
          sound.playPiece();
          send({
            type: 'WALL',
            orientation: slot.orientation,
            r: slot.r,
            c: slot.c,
          });
        }}
        lastTurn={v.lastTurn}
      />

      {/* 벽 설치 단계 이동 되돌리기 버튼 */}
      {v.phase === 'wall' && myTurn && (
        <button
          type="button"
          onClick={() => send({ type: 'UNDO' })}
          className="min-h-[52px] border border-[#2C344A] bg-[#0B0D14] font-sans text-sm font-bold text-[#F6EEDC] transition-colors hover:border-[#EAC46D] hover:text-[#EAC46D]"
          style={{ boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.14)' }}
        >
          이동 되돌리기
        </button>
      )}
    </div>
  );
}