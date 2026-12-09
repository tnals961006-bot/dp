import { useEffect, useMemo, useRef, useState } from 'react';
import type { EngineDisplayProps, EnginePhoneProps } from '../../../multiplayer/views';
import { P_STYLE } from '../../../multiplayer/views';
import type { PlayerRole } from '../../../multiplayer/types';
import type { PlayersMap } from '../../types';
import { ANIMAL_CARDS, getMovablePieceIds, getPieceAt, getValidMovesForPiece } from '../logic';
import type { AnimalCardId, JanggiPiece } from '../types';
import { JanggiBoard } from '../JanggiBoard';
import { AnimalCardTile, MovementDiagram } from '../AnimalCardView';
import { QueueSetupScreen } from '../QueueSetupPhase';
import type { CJPhase } from './engine';

interface CJPublic {
  phase: CJPhase;
  round: number;
  wins: { p1: number; p2: number };
  targetWins: number;
  pieces: JanggiPiece[];
  turn: PlayerRole | null;
  firstPlayer: PlayerRole;
  activeCard: AnimalCardId | null;
  remaining: { p1: number; p2: number };
  used: { p1: AnimalCardId[]; p2: AnimalCardId[] };
  setupDone: { p1: boolean; p2: boolean };
  lastMove: any;
  outcome: { winner: PlayerRole; reason: string; card: AnimalCardId } | null;
  winner: PlayerRole | null;
  endReason: string | null;
  lastAction: string | null;
}

const ROLES: PlayerRole[] = ['p1', 'p2'];
const pidOf = (r: PlayerRole) => (r === 'p1' ? 'player1' : 'player2') as 'player1' | 'player2';

function playersMap(names: { p1: string; p2: string }): PlayersMap {
  return {
    player1: { id: 'player1', name: names.p1, pieces: 0, color: P_STYLE.p1.accent },
    player2: { id: 'player2', name: names.p2, pieces: 0, color: P_STYLE.p2.accent },
  };
}

function SidePanel({ v, role, names }: { v: CJPublic; role: PlayerRole; names: { p1: string; p2: string } }) {
  const st = P_STYLE[role];
  const active = v.turn === role;
  return (
    <div className={`border bg-[#141824] p-4 ${active ? 'border-[#D4A84B]' : 'border-[#283044]'}`}>
      <div className="flex items-center justify-between">
        <p className="text-lg font-bold" style={{ color: st.text }}>
          {st.symbol} {names[role]}
        </p>
        <p className="font-display text-2xl font-bold text-[#F3F4F6]">
          {v.wins[role]}
          <span className="text-sm text-[#6B7280]">/{v.targetWins}승</span>
        </p>
      </div>
      <p className="mt-1 text-xs text-[#8B93A7]">
        {v.firstPlayer === role ? '선공' : '후공'} · 남은 비밀 카드 {v.remaining[role]}장
        {v.phase === 'setup' ? (v.setupDone[role] ? ' · 배치 완료 ✓' : ' · 배치 중…') : ''}
      </p>
      {active && v.activeCard && (
        <div className="mt-3 flex items-center gap-3 border border-[#283044] bg-[#0B0D14] p-3">
          <MovementDiagram cardId={v.activeCard} accentHex={st.accent} size="sm" />
          <div>
            <p className="text-xs text-[#8B93A7]">이번 공개 카드</p>
            <p className="text-xl font-bold text-[#F3F4F6]">{ANIMAL_CARDS[v.activeCard].name}</p>
            <p className="text-xs text-[#B4BCCF]">{ANIMAL_CARDS[v.activeCard].summary}</p>
          </div>
        </div>
      )}
      {v.used[role].length > 0 && (
        <p className="mt-2 text-xs text-[#6B7280]">사용: {v.used[role].map((c) => ANIMAL_CARDS[c].name).join(' → ')}</p>
      )}
    </div>
  );
}

export function CardJanggiMpDisplay({ view, names, sound, onAction }: EngineDisplayProps) {
  const v = view as CJPublic;
  const prevMove = useRef<string>('');
  const prevPhase = useRef(v.phase);
  useEffect(() => {
    const key = JSON.stringify(v.lastMove);
    if (prevMove.current && key !== prevMove.current) {
      if (v.lastMove?.captured) sound.playPiece();
      else sound.click();
    }
    prevMove.current = key;
  }, [v.lastMove, sound]);
  useEffect(() => {
    if (prevPhase.current !== v.phase) {
      if (v.phase === 'round-over') sound.roundWin();
      if (v.phase === 'finished') sound.gameVictory();
      if (v.phase === 'playing' && prevPhase.current !== 'playing') sound.cardFlip();
    }
    prevPhase.current = v.phase;
  }, [v.phase, sound]);

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="flex items-center justify-between text-xs">
        <span className="font-display tracking-[0.2em] text-[#D4A84B]">ROUND {v.round} · 3판 2선승</span>
        {v.lastAction && <span className="text-[#8B93A7]">직전: {v.lastAction}</span>}
      </div>
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[1fr_minmax(380px,460px)_1fr]">
        <SidePanel v={v} role="p2" names={names} />
        <div className="mx-auto w-full max-w-[420px]">
          <JanggiBoard
            players={playersMap(names)}
            pieces={v.pieces}
            turnPlayer={pidOf(v.turn ?? v.firstPlayer)}
            movablePieceIds={[]}
            selectedPieceId={null}
            validMoves={[]}
            interactive={false}
            onCellClick={() => undefined}
            lastMove={v.lastMove}
          />
        </div>
        <SidePanel v={v} role="p1" names={names} />
      </div>
      <div className="border border-[#283044] bg-[#0B0D14] p-4 text-center">
        {v.phase === 'setup' && <p className="text-xl font-bold text-[#F3F4F6]">각자 폰에서 행마 카드 순서를 비밀로 정하세요 (선공 5장 · 후공 4장)</p>}
        {v.phase === 'refill' && v.turn && <p className="text-xl font-bold" style={{ color: P_STYLE[v.turn].text }}>{names[v.turn]}의 카드 소진 · 5장 다시 배치 중…</p>}
        {v.phase === 'playing' && v.turn && <p className="text-xl font-bold" style={{ color: P_STYLE[v.turn].text }}>{names[v.turn]}이(가) 폰에서 말을 움직이는 중…</p>}
        {v.phase === 'round-over' && v.outcome && (
          <div className="space-y-3">
            <p className="text-3xl font-bold" style={{ color: P_STYLE[v.outcome.winner].text }}>
              {names[v.outcome.winner]} {v.round}라운드 승리! ({v.outcome.reason === 'capture-king' ? '王 포획' : '본진 입성'})
            </p>
            <button type="button" onClick={() => { sound.click(); onAction({ type: 'NEXT_ROUND' }); }} className="min-h-[52px] bg-[#D4A84B] px-8 font-bold text-[#0B0D14]">
              다음 라운드 시작
            </button>
          </div>
        )}
        {v.phase === 'finished' && v.winner && (
          <div>
            <p className="font-display text-sm tracking-[0.3em] text-[#8B93A7]">WINNER</p>
            <p className="mt-1 text-4xl font-bold" style={{ color: P_STYLE[v.winner].text }}>{names[v.winner]}</p>
            <p className="mt-1 text-[#B4BCCF]">{v.endReason}</p>
          </div>
        )}
      </div>
    </div>
  );
}

export function CardJanggiMpPhone({ role, view, publicView, names, sound, send }: EnginePhoneProps) {
  const v = publicView as CJPublic | null;
  const me = view as { queue: AnimalCardId[]; needSetup: boolean; requiredCount: 4 | 5 | null } | null;
  const [selected, setSelected] = useState<string | null>(null);
  const moveKey = JSON.stringify(v?.lastMove ?? null) + (v?.activeCard ?? '') + (v?.turn ?? '');
  useEffect(() => setSelected(null), [moveKey]);
  const myTurn = !!v && v.phase === 'playing' && v.turn === role && !!v.activeCard;
  const movable = useMemo(() => (myTurn && v ? getMovablePieceIds(pidOf(role), v.activeCard!, v.pieces) : []), [myTurn, v, role]);
  const selPiece = v && selected ? v.pieces.find((p) => p.id === selected) ?? null : null;
  const validMoves = useMemo(() => (myTurn && v && selPiece ? getValidMovesForPiece(selPiece, v.activeCard!, v.pieces) : []), [myTurn, v, selPiece]);
  if (!v || !me) return null;
  const st = P_STYLE[role];

  if (me.needSetup && me.requiredCount) {
    return (
      <QueueSetupScreen
        player={playersMap(names)[pidOf(role)]}
        requiredCount={me.requiredCount}
        isRefill={v.phase === 'refill'}
        roundNumber={v.round}
        sound={sound}
        onConfirmQueue={(queue) => send({ type: 'QUEUE', queue })}
      />
    );
  }

  const onCell = (r: number, c: number) => {
    if (!myTurn) return;
    if (selPiece && validMoves.some((m) => m.r === r && m.c === c)) {
      sound.click();
      send({ type: 'MOVE', pieceId: selPiece.id, r, c });
      return;
    }
    const p = getPieceAt(v.pieces, r, c);
    if (p && movable.includes(p.id)) {
      sound.click();
      setSelected(p.id);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="border border-[#283044] bg-[#141824] p-4">
        <div className="flex items-center justify-between text-sm">
          <span className="font-bold" style={{ color: st.text }}>{st.symbol} {names[role]}</span>
          <span className="font-mono text-[#B4BCCF]">{v.wins[role]} : {v.wins[role === 'p1' ? 'p2' : 'p1']} (3판 2선승)</span>
        </div>
        <p className="mt-1 text-base font-semibold text-[#F3F4F6]">
          {v.phase === 'setup' && '배치 완료! 상대를 기다리는 중…'}
          {v.phase === 'refill' && '상대가 카드를 다시 배치하는 중…'}
          {v.phase === 'playing' && (myTurn ? (movable.length ? (selPiece ? '갈 칸을 누르세요' : '움직일 말을 고르세요') : '움직일 수 있는 말이 없습니다') : '상대 차례…')}
          {v.phase === 'round-over' && (v.outcome?.winner === role ? '라운드 승리!' : '라운드 패배')}
          {v.phase === 'finished' && (v.winner === role ? '🏆 최종 승리!' : '경기 종료 · 다음엔 꼭!')}
        </p>
        {myTurn && v.activeCard && (
          <div className="mt-2 flex items-center gap-3">
            <MovementDiagram cardId={v.activeCard} accentHex={st.accent} size="xs" />
            <span className="text-sm text-[#B4BCCF]">이번 카드: <b className="text-[#F3F4F6]">{ANIMAL_CARDS[v.activeCard].name}</b></span>
          </div>
        )}
      </div>

      <JanggiBoard
        players={playersMap(names)}
        pieces={v.pieces}
        turnPlayer={pidOf(role)}
        movablePieceIds={myTurn ? movable : []}
        selectedPieceId={selected}
        validMoves={validMoves}
        interactive={myTurn}
        onCellClick={onCell}
        lastMove={v.lastMove}
      />

      {myTurn && movable.length === 0 && (
        <button type="button" onClick={() => send({ type: 'PASS' })} className="min-h-[48px] bg-[#C0392B] font-bold text-white">
          패스 (카드만 소모)
        </button>
      )}

      {me.queue.length > 0 && (
        <div className="border border-[#283044] bg-[#141824] p-3">
          <p className="mb-2 text-xs text-[#8B93A7]">내 다음 카드 순서 (나만 보임)</p>
          <div className="flex flex-wrap gap-2">
            {me.queue.map((c, i) => (
              <AnimalCardTile key={`${c}-${i}`} cardId={c} accentHex={st.accent} orderNumber={i + 1} disabled />
            ))}
          </div>
        </div>
      )}

      {v.phase === 'round-over' && (
        <button type="button" onClick={() => send({ type: 'NEXT_ROUND' })} className="min-h-[48px] bg-[#D4A84B] font-bold text-[#0B0D14]">
          다음 라운드
        </button>
      )}
    </div>
  );
}
