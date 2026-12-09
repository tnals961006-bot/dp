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

const pidOf = (r: PlayerRole) => (r === 'p1' ? 'player1' : 'player2') as 'player1' | 'player2';
const boardPhase = (p: WGPhase): WallGoPhase =>
  p === 'placement' ? 'placement' : p === 'move' ? 'select-piece' : p === 'wall' ? 'place-wall' : 'territory-reveal';

function playersMap(names: { p1: string; p2: string }): PlayersMap {
  return {
    player1: { id: 'player1', name: names.p1, pieces: 0, color: P_STYLE.p1.accent },
    player2: { id: 'player2', name: names.p2, pieces: 0, color: P_STYLE.p2.accent },
  };
}

function activeRole(v: WGPublic): PlayerRole | null {
  return v.phase === 'placement' ? v.placementOwner : v.turn;
}

export function WallGoMpDisplay({ view, names, sound, onAction }: EngineDisplayProps) {
  const v = view as WGPublic;
  const prevWalls = useRef(v.wallCount);
  const prevPhase = useRef(v.phase);
  useEffect(() => {
    if (v.wallCount > prevWalls.current) sound.playPiece();
    prevWalls.current = v.wallCount;
  }, [v.wallCount, sound]);
  useEffect(() => {
    if (prevPhase.current !== v.phase && (v.phase === 'finished' || v.phase === 'draw')) sound.gameVictory();
    prevPhase.current = v.phase;
  }, [v.phase, sound]);
  const act = activeRole(v);

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[1fr_minmax(420px,560px)_1fr]">
        {(['p1', 'p2'] as const).map((r, i) => (
          <div key={r} className={`${i === 1 ? 'lg:order-3' : ''} border bg-[#141824] p-4 ${act === r ? 'border-[#D4A84B]' : 'border-[#283044]'}`}>
            <p className="text-lg font-bold" style={{ color: P_STYLE[r].text }}>
              {P_STYLE[r].symbol} {names[r]}
            </p>
            <p className="mt-1 text-sm text-[#8B93A7]">
              {act === r ? <span className="text-[#2ECC71]">● 폰에서 진행 중</span> : '대기'}
            </p>
            {v.analysis && (
              <p className="mt-3 font-display text-4xl font-bold text-[#F3F4F6]">
                {r === 'p1' ? v.analysis.p1Score : v.analysis.p2Score}
                <span className="text-sm text-[#6B7280]">칸</span>
              </p>
            )}
          </div>
        ))}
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
      <div className="border border-[#283044] bg-[#0B0D14] p-4 text-center">
        {v.phase === 'placement' && act && (
          <p className="text-xl font-bold" style={{ color: P_STYLE[act].text }}>사각 말 배치 · {names[act]}이(가) 폰에서 놓을 칸을 고르는 중</p>
        )}
        {(v.phase === 'move' || v.phase === 'wall') && act && (
          <p className="text-xl font-bold" style={{ color: P_STYLE[act].text }}>
            {names[act]}이(가) 폰에서 {v.phase === 'move' ? '말을 움직이는 중' : '벽을 세우는 중'} · 벽 {v.wallCount}개
          </p>
        )}
        {v.phase === 'finished' && v.winner && (
          <div>
            <p className="font-display text-sm tracking-[0.3em] text-[#8B93A7]">WINNER</p>
            <p className="mt-1 text-4xl font-bold" style={{ color: P_STYLE[v.winner].text }}>{names[v.winner]}</p>
            <p className="mt-1 text-[#B4BCCF]">{v.endReason}</p>
          </div>
        )}
        {v.phase === 'draw' && (
          <div className="space-y-3">
            <p className="text-3xl font-bold text-[#F3F4F6]">무승부! {v.endReason}</p>
            <button type="button" onClick={() => { sound.click(); onAction({ type: 'REMATCH' }); }} className="min-h-[52px] bg-[#D4A84B] px-8 font-bold text-[#0B0D14]">
              다시 하기
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function WallGoMpPhone({ role, publicView, names, sound, send }: EnginePhoneProps) {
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
  const selPiece = v && selected ? v.pieces.find((p) => p.id === selected) ?? null : null;
  const validMoves = useMemo(
    () => (v && myTurn && v.phase === 'move' && selPiece ? getValidMovesForPiece(selPiece, v.pieces, v.hWalls, v.vWalls) : []),
    [v, myTurn, selPiece]
  );
  const movedPiece = v?.movedPieceId ? v.pieces.find((p) => p.id === v.movedPieceId) ?? null : null;
  const availableWalls = useMemo(
    () => (v && myTurn && v.phase === 'wall' && movedPiece ? getAvailableWallsAt(movedPiece.r, movedPiece.c, v.hWalls, v.vWalls) : []),
    [v, myTurn, movedPiece]
  );
  if (!v) return null;
  const st = P_STYLE[role];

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
        setNotice('이 말은 이동 후 벽을 세울 수 있는 변이 없습니다. 다른 말을 고르세요.');
        setSelected(null);
        return;
      }
      sound.click();
      setSelected(p.id);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="border border-[#283044] bg-[#141824] p-4">
        <p className="text-sm font-bold" style={{ color: st.text }}>{st.symbol} {names[role]}</p>
        <p className="mt-1 text-base font-semibold text-[#F3F4F6]">
          {v.phase === 'placement' && (myTurn ? '사각 말을 놓을 빈 칸을 누르세요' : '상대가 사각 말을 놓는 중…')}
          {v.phase === 'move' && (myTurn ? (selPiece ? '갈 칸을 누르세요 (제자리도 가능)' : '움직일 내 말을 고르세요') : '상대 차례…')}
          {v.phase === 'wall' && (myTurn ? '말 주변에 세울 벽을 누르세요' : '상대가 벽을 세우는 중…')}
          {v.phase === 'finished' && (v.winner === role ? '🏆 최종 승리!' : '경기 종료 · 다음엔 꼭!')}
          {v.phase === 'draw' && '무승부!'}
        </p>
        {notice && <p className="mt-2 text-xs text-[#E74C3C]">{notice}</p>}
      </div>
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
          send({ type: 'WALL', orientation: slot.orientation, r: slot.r, c: slot.c });
        }}
        lastTurn={v.lastTurn}
      />
      {v.phase === 'wall' && myTurn && (
        <button type="button" onClick={() => send({ type: 'UNDO' })} className="min-h-[44px] border border-[#283044] bg-[#0B0D14] text-sm font-semibold text-[#F3F4F6]">
          이동 되돌리기
        </button>
      )}
    </div>
  );
}
